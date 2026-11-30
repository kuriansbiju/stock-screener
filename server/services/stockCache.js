// In-memory cache of stock data for the screening universe.
//
// Alpha Vantage's free tier is heavily rate limited, so instead of calling the
// API on every screen request we fetch the whole universe in the background,
// keep it in memory, and serve screens instantly from the cache.
const { fetchQuote, fetchOverview, RateLimitError } = require('./alphaVantage')
const mockStocks = require('../mockData')

const STOCK_UNIVERSE = [
    'AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL',
    'META', 'TSLA', 'BRK', 'JPM', 'V',
    'JNJ', 'WMT', 'XOM', 'MA', 'PG',
    'LLY', 'HD', 'MRK', 'AVGO', 'COST'
]

const REFRESH_INTERVAL_MS = 60 * 60 * 1000 // 1 hour
const DELAY_BETWEEN_CALLS_MS = 1200
const DELAY_BETWEEN_SYMBOLS_MS = 15000

const useMockData = () => process.env.USE_MOCK_DATA === 'true'

const cache = {
    data: [],
    lastUpdated: null,
    isFetching: false,
    source: null
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const fetchStockData = async (symbol) => {
    const quote = await fetchQuote(symbol)
    if (!quote) return null

    await delay(DELAY_BETWEEN_CALLS_MS)
    const overview = await fetchOverview(symbol)

    return { ...quote, ...(overview || {}) }
}

const refresh = async () => {
    if (useMockData()) {
        cache.data = mockStocks
        cache.lastUpdated = new Date()
        cache.source = 'mock'
        console.log(`Using mock data: ${mockStocks.length} stocks loaded`)
        return
    }

    if (cache.isFetching) return
    cache.isFetching = true
    console.log('Cache refresh started...')

    const freshData = []
    try {
        for (const symbol of STOCK_UNIVERSE) {
            try {
                const stock = await fetchStockData(symbol)
                if (stock) freshData.push(stock)
                console.log(`Fetched ${symbol}`)
            } catch (err) {
                if (err instanceof RateLimitError) {
                    console.warn(`Rate limit reached at ${symbol}: ${err.message}`)
                    break
                }
                console.error(`Failed to fetch ${symbol}: ${err.message}`)
            }
            await delay(DELAY_BETWEEN_SYMBOLS_MS)
        }

        // Keep the previous data if this run came back empty (e.g. rate limited)
        if (freshData.length > 0) {
            cache.data = freshData
            cache.lastUpdated = new Date()
            cache.source = 'alphavantage'
        }
        console.log(`Cache refresh finished with ${freshData.length} stocks`)
    } finally {
        cache.isFetching = false
    }
}

const startAutoRefresh = () => {
    refresh()
    setInterval(refresh, REFRESH_INTERVAL_MS)
}

const getStocks = () => cache.data

const getStatus = () => ({
    stockCount: cache.data.length,
    lastUpdated: cache.lastUpdated,
    isFetching: cache.isFetching,
    source: cache.source
})

module.exports = { startAutoRefresh, getStocks, getStatus, STOCK_UNIVERSE }
