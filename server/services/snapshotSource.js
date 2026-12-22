// Supplies the API with stock data from the snapshot that the daily data job
// publishes (see scripts/updateSnapshot.js and .github/workflows/update-data.yml).
//
// The API never calls Alpha Vantage itself. Free hosting puts the server to
// sleep when it's idle and wipes its memory on every wake-up, so fetching
// inside the server would re-spend the 25 calls/day on each wake. Reading a
// published snapshot makes a wake-up instant and costs no API calls.
//
// If no snapshot can be loaded, it falls back to bundled sample data so the
// app always works, and reports source: 'sample' so the UI can say so.
const fs = require('fs/promises')
const mockStocks = require('../mockData')
const { toStocks, latestQuoteTime, STOCK_UNIVERSE } = require('./stockCache')

const DEFAULT_SNAPSHOT_URL = 'https://raw.githubusercontent.com/kuriansbiju/stock-screener/data/stocks.json'
const RELOAD_INTERVAL_MS = 30 * 60 * 1000

// Reads JSON from an http(s) URL or, for local development, a file path.
const defaultFetchJson = async (location) => {
    if (!/^https?:\/\//.test(location)) {
        return JSON.parse(await fs.readFile(location, 'utf8'))
    }
    const response = await fetch(location, { signal: AbortSignal.timeout(10000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.json()
}

const createSnapshotSource = ({
    url = process.env.SNAPSHOT_URL || DEFAULT_SNAPSHOT_URL,
    useMockData = process.env.USE_MOCK_DATA === 'true',
    fetchJson = defaultFetchJson,
    symbols = STOCK_UNIVERSE,
    reloadIntervalMs = RELOAD_INTERVAL_MS
} = {}) => {
    let snapshot = null // { stocks, lastUpdated }
    let lastCheckedAt = null
    let lastError = null
    let timer = null

    // Loads the latest snapshot. On failure keeps whatever was loaded before.
    const load = async () => {
        if (useMockData) return
        try {
            const data = await fetchJson(url)
            const stocks = toStocks(data && data.entries, symbols)
            if (stocks.length === 0) throw new Error('snapshot contains no stocks')

            snapshot = { stocks, lastUpdated: latestQuoteTime(data.entries) }
            lastError = null
            console.log(`Loaded snapshot: ${stocks.length} stocks, data as of ${snapshot.lastUpdated}`)
        } catch (err) {
            lastError = err.message
            console.warn(`Could not load snapshot (${err.message}); ${snapshot ? 'keeping previous data' : 'using sample data'}`)
        } finally {
            lastCheckedAt = new Date().toISOString()
        }
    }

    const source = () => (useMockData ? 'mock' : snapshot ? 'snapshot' : 'sample')

    const getStocks = () => (snapshot ? snapshot.stocks : mockStocks)

    const getStatus = () => ({
        stockCount: getStocks().length,
        universeSize: symbols.length,
        source: source(),
        lastUpdated: snapshot ? snapshot.lastUpdated : null,
        lastCheckedAt,
        lastError
    })

    const getQuote = (symbol) => {
        const stock = getStocks().find((s) => s.symbol === symbol)
        if (!stock) return null
        const { price, change, changePercent, volume } = stock
        return { symbol, price, change, changePercent, volume }
    }

    const start = async () => {
        if (useMockData) {
            console.log(`Using mock data: ${mockStocks.length} stocks`)
            return
        }
        await load()
        timer = setInterval(load, reloadIntervalMs)
        timer.unref()
    }

    const stop = () => clearInterval(timer)

    return { load, start, stop, getStocks, getStatus, getQuote }
}

module.exports = { createSnapshotSource, DEFAULT_SNAPSHOT_URL }
