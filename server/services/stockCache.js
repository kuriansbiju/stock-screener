// Builds and refreshes the stock data snapshot from Alpha Vantage.
//
// Alpha Vantage's free tier allows only 25 requests/day and 5/minute, while a
// full load of 20 stocks needs 40 calls (quote + fundamentals each). So rather
// than reloading everything, each refresh:
//   - updates quotes daily and fundamentals weekly (they rarely change)
//   - spends calls only on the most out-of-date data, within a tracked budget
//   - updates stocks one at a time, so a refresh cut short never loses data
//   - saves progress after every call
// The daily data job (scripts/updateSnapshot.js) runs this; the API only reads
// the resulting snapshot (see snapshotSource.js).
const alphaVantage = require('./alphaVantage')
const { createFileStore } = require('./cacheStore')
const { RequestBudget } = require('../lib/requestBudget')
const { planRefresh } = require('../lib/refreshPlan')

const STOCK_UNIVERSE = [
    'AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL',
    'META', 'TSLA', 'BRK-B', 'JPM', 'V',
    'JNJ', 'WMT', 'XOM', 'MA', 'PG',
    'LLY', 'HD', 'MRK', 'AVGO', 'COST'
]

const HOUR_MS = 60 * 60 * 1000
const DEFAULTS = {
    quoteTtlMs: 20 * HOUR_MS,       // refresh prices about once a day
    overviewTtlMs: 7 * 24 * HOUR_MS // refresh fundamentals weekly
}

const MAX_CONSECUTIVE_FAILURES = 3

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Turns stored entries into the flat stock records the API serves.
const toStocks = (entries = {}, symbols = STOCK_UNIVERSE) =>
    symbols
        .map((symbol) => entries[symbol])
        .filter((entry) => entry && entry.quote)
        .map((entry) => ({
            ...entry.quote,
            ...(entry.overview || {}),
            quoteUpdatedAt: new Date(entry.quoteFetchedAt).toISOString()
        }))

// The most recent quote time across all entries, as an ISO string.
const latestQuoteTime = (entries = {}) => {
    const times = Object.values(entries)
        .filter((e) => e && e.quote)
        .map((e) => e.quoteFetchedAt)
    return times.length ? new Date(Math.max(...times)).toISOString() : null
}

const createStockCache = ({
    symbols = STOCK_UNIVERSE,
    api = alphaVantage,
    store = createFileStore(),
    dailyLimit = Number(process.env.ALPHA_VANTAGE_DAILY_LIMIT) || 25,
    perMinuteLimit = Number(process.env.ALPHA_VANTAGE_PER_MINUTE_LIMIT) || 5,
    now = () => Date.now(),
    wait = sleep,
    options = {}
} = {}) => {
    const { quoteTtlMs, overviewTtlMs } = { ...DEFAULTS, ...options }

    const saved = store.load() || {}
    const entries = saved.entries || {}
    const budget = new RequestBudget({ dailyLimit, perMinuteLimit, timestamps: saved.calls })
    let isFetching = false

    const persist = () => store.save({ entries, calls: budget.toJSON() })

    // Makes one budgeted API call.
    //   { ok: true, data }       success (data is null if the API had nothing)
    //   { ok: true }             transient failure, try again later
    //   { ok: false, reason }    stop refreshing: budget spent, throttled or bad key
    const callApi = async (fn, symbol) => {
        const waitMs = budget.waitTime(now())
        if (waitMs === Infinity) return { ok: false, reason: 'budget_spent' }
        if (waitMs > 0) await wait(waitMs)

        budget.record(now())
        persist()
        try {
            return { ok: true, data: await fn(symbol) }
        } catch (err) {
            if (err instanceof api.ApiKeyError) {
                console.error(err.message)
                return { ok: false, reason: 'invalid_api_key' }
            }
            if (err instanceof api.RateLimitError) {
                console.warn(err.message)
                budget.exhaust(now())
                return { ok: false, reason: 'rate_limited' }
            }
            console.error(`Failed to fetch ${symbol}: ${err.message}`)
            return { ok: true }
        }
    }

    // Runs one refresh. Returns a summary: { due, applied, stoppedBy }.
    const refresh = async () => {
        if (isFetching) return { due: 0, applied: 0, stoppedBy: 'already_running' }
        isFetching = true

        let applied = 0
        let stoppedBy = null
        const tasks = planRefresh(entries, symbols, now(), { quoteTtlMs, overviewTtlMs })

        try {
            if (tasks.length === 0) return { due: 0, applied: 0, stoppedBy: null }
            console.log(`Refresh: ${tasks.length} updates due, ${budget.remainingToday(now())} API calls available`)

            let consecutiveFailures = 0
            for (const { symbol, type } of tasks) {
                const fn = type === 'quote' ? api.fetchQuote : api.fetchOverview
                const result = await callApi(fn, symbol)
                if (!result.ok) {
                    stoppedBy = result.reason
                    break
                }
                if (!('data' in result)) {
                    // Likely an outage: stop rather than burn the day's budget
                    if (++consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
                        console.warn('Too many consecutive failures, stopping this refresh')
                        stoppedBy = 'network'
                        break
                    }
                    continue
                }
                consecutiveFailures = 0

                const entry = (entries[symbol] = entries[symbol] || {})
                if (result.data === null) {
                    console.warn(`No ${type} data returned for ${symbol}`)
                } else {
                    entry[type] = result.data
                }
                entry[`${type}FetchedAt`] = now()
                applied++
                persist()
            }

            console.log(`Refresh finished: ${applied}/${tasks.length} updates applied`)
            return { due: tasks.length, applied, stoppedBy }
        } finally {
            isFetching = false
        }
    }

    const getStocks = () => toStocks(entries, symbols)

    const getStatus = () => ({
        stockCount: getStocks().length,
        universeSize: symbols.length,
        lastUpdated: latestQuoteTime(entries),
        isFetching,
        apiCallsUsedLast24h: budget.usedToday(now()),
        apiCallsRemaining: budget.remainingToday(now())
    })

    return { refresh, getStocks, getStatus }
}

module.exports = { createStockCache, toStocks, latestQuoteTime, STOCK_UNIVERSE }
