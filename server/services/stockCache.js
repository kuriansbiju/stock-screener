// In-memory cache of stock data for the screening universe.
//
// Alpha Vantage's free tier allows only 25 requests/day and 5/minute, while a
// full load of 20 stocks needs 40 calls (quote + fundamentals each). So rather
// than reloading everything, the cache:
//   - refreshes quotes daily and fundamentals weekly (they rarely change)
//   - spends calls only on the most out-of-date data, within a tracked budget
//   - updates stocks one at a time, so a partial refresh never loses data
//   - persists to disk so restarts don't re-spend the budget
// Screen requests are served instantly from memory and never call the API.
const alphaVantage = require('./alphaVantage')
const { createFileStore } = require('./cacheStore')
const { RequestBudget } = require('../lib/requestBudget')
const { planRefresh } = require('../lib/refreshPlan')
const mockStocks = require('../mockData')

const STOCK_UNIVERSE = [
    'AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL',
    'META', 'TSLA', 'BRK-B', 'JPM', 'V',
    'JNJ', 'WMT', 'XOM', 'MA', 'PG',
    'LLY', 'HD', 'MRK', 'AVGO', 'COST'
]

const HOUR_MS = 60 * 60 * 1000
const DEFAULTS = {
    refreshIntervalMs: HOUR_MS,
    quoteTtlMs: 20 * HOUR_MS,       // refresh prices about once a day
    overviewTtlMs: 7 * 24 * HOUR_MS // refresh fundamentals weekly
}

const MAX_CONSECUTIVE_FAILURES = 3

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const createStockCache = ({
    symbols = STOCK_UNIVERSE,
    api = alphaVantage,
    store = createFileStore(),
    dailyLimit = Number(process.env.ALPHA_VANTAGE_DAILY_LIMIT) || 25,
    perMinuteLimit = Number(process.env.ALPHA_VANTAGE_PER_MINUTE_LIMIT) || 5,
    useMockData = process.env.USE_MOCK_DATA === 'true',
    now = () => Date.now(),
    wait = sleep,
    options = {}
} = {}) => {
    const { refreshIntervalMs, quoteTtlMs, overviewTtlMs } = { ...DEFAULTS, ...options }

    const saved = (!useMockData && store.load()) || {}
    const entries = saved.entries || {}
    const budget = new RequestBudget({ dailyLimit, perMinuteLimit, timestamps: saved.calls })
    let isFetching = false
    let timer = null

    const persist = () => store.save({ entries, calls: budget.toJSON() })

    // Makes one budgeted API call. Returns false if the budget is spent.
    const callApi = async (fn, symbol) => {
        const waitMs = budget.waitTime(now())
        if (waitMs === Infinity) return { ok: false }
        if (waitMs > 0) await wait(waitMs)

        budget.record(now())
        persist()
        try {
            return { ok: true, data: await fn(symbol) }
        } catch (err) {
            if (err instanceof api.RateLimitError) {
                console.warn(`Alpha Vantage rate limit reached: ${err.message}`)
                budget.exhaust(now())
                return { ok: false }
            }
            console.error(`Failed to fetch ${symbol}: ${err.message}`)
            return { ok: true, data: undefined } // transient error: retry later
        }
    }

    const refresh = async () => {
        if (useMockData || isFetching) return
        isFetching = true

        try {
            const tasks = planRefresh(entries, symbols, now(), { quoteTtlMs, overviewTtlMs })
            if (tasks.length === 0) return

            console.log(`Cache refresh: ${tasks.length} updates due, ${budget.remainingToday(now())} API calls left today`)
            let done = 0
            let consecutiveFailures = 0

            for (const { symbol, type } of tasks) {
                const fn = type === 'quote' ? api.fetchQuote : api.fetchOverview
                const result = await callApi(fn, symbol)
                if (!result.ok) break
                if (result.data === undefined) {
                    // Likely an outage: stop rather than burn the day's budget
                    if (++consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
                        console.warn('Too many consecutive failures, pausing until next cycle')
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
                done++
                persist()
            }

            console.log(`Cache refresh finished: ${done}/${tasks.length} updates applied`)
        } finally {
            isFetching = false
        }
    }

    const getStocks = () => {
        if (useMockData) return mockStocks

        return symbols
            .map((symbol) => entries[symbol])
            .filter((entry) => entry && entry.quote)
            .map((entry) => ({
                ...entry.quote,
                ...(entry.overview || {}),
                quoteUpdatedAt: new Date(entry.quoteFetchedAt).toISOString()
            }))
    }

    const lastUpdated = () => {
        const times = Object.values(entries)
            .filter((e) => e.quote)
            .map((e) => e.quoteFetchedAt)
        return times.length ? new Date(Math.max(...times)).toISOString() : null
    }

    const getStatus = () => ({
        stockCount: getStocks().length,
        universeSize: symbols.length,
        lastUpdated: useMockData ? null : lastUpdated(),
        isFetching,
        source: useMockData ? 'mock' : 'alphavantage',
        apiCallsUsedLast24h: budget.usedToday(now()),
        apiCallsRemaining: budget.remainingToday(now())
    })

    // Look up a symbol's quote: cached if fresh, otherwise a budgeted API call.
    const getQuote = async (symbol) => {
        const entry = entries[symbol]
        if (entry?.quote && now() - entry.quoteFetchedAt < quoteTtlMs) return entry.quote

        if (budget.remainingToday(now()) === 0) throw new api.RateLimitError('Daily API budget used')
        if (budget.waitTime(now()) > 0) throw new api.RateLimitError('Per-minute API limit reached')

        budget.record(now())
        persist()
        return api.fetchQuote(symbol)
    }

    const startAutoRefresh = () => {
        if (useMockData) {
            console.log(`Using mock data: ${mockStocks.length} stocks loaded`)
            return
        }
        refresh()
        timer = setInterval(refresh, refreshIntervalMs)
    }

    const stop = () => clearInterval(timer)

    return { refresh, getStocks, getStatus, getQuote, startAutoRefresh, stop }
}

module.exports = { createStockCache, STOCK_UNIVERSE }
