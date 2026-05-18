const express = require('express')
const router = express.Router()
const axios = require('axios')

const mockStocks = require('../mockData')
const USE_MOCK_DATA = false

const API_KEY = process.env.ALPHA_VANTAGE_API_KEY
const BASE_URL = 'https://www.alphavantage.co/query'

const STOCK_UNIVERSE = [
    'AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL',
    'META', 'TSLA', 'BRK', 'JPM', 'V',
    'JNJ', 'WMT', 'XOM', 'MA', 'PG',
    'LLY', 'HD', 'MRK', 'AVGO', 'COST'
]

// Cache object — stores fetched stock data in memory
let stockCache = {
    data: [],
    lastUpdated: null,
    isFetching: false
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

const fetchQuote = async (symbol) => {
    const response = await axios.get(BASE_URL, {
        params: {
            function: 'GLOBAL_QUOTE',
            symbol: symbol,
            apikey: API_KEY
        }
    })

    const quote = response.data['Global Quote']
    if (!quote || Object.keys(quote).length === 0) return null

    return {
        symbol: quote['01. symbol'],
        price: parseFloat(quote['05. price']),
        change: parseFloat(quote['09. change']),
        changePercent: quote['10. change percent'],
        volume: parseInt(quote['06. volume'])
    }
}

const fetchOverview = async (symbol) => {
    const response = await axios.get(BASE_URL, {
        params: {
            function: 'OVERVIEW',
            symbol: symbol,
            apikey: API_KEY
        }
    })

    const data = response.data
    if (!data || !data.Symbol) return null

    return {
        peRatio: parseFloat(data.PERatio) || null,
        dividendYield: parseFloat(data.DividendYield) || null,
        eps: parseFloat(data.EPS) || null,
        marketCap: parseInt(data.MarketCapitalization) || null,
        week52High: parseFloat(data['52WeekHigh']) || null,
        week52Low: parseFloat(data['52WeekLow']) || null
    }
}

const fetchStockData = async (symbol) => {
    const quote = await fetchQuote(symbol)
    await delay(1200)
    const overview = await fetchOverview(symbol)

    if (!quote) return null

    return {
        ...quote,
        ...(overview || {})
    }
}

// Fetches all stocks and populates the cache
const refreshCache = async () => {
    if (USE_MOCK_DATA) {
        stockCache.data = mockStocks
        stockCache.lastUpdated = new Date()
        console.log('Using mock data —', mockStocks.length, 'stocks loaded')
        return
    }

    if (stockCache.isFetching) return
    stockCache.isFetching = true
    console.log('Cache refresh started...')

    const freshData = []

    for (const symbol of STOCK_UNIVERSE) {
        try {
            const stock = await fetchStockData(symbol)
            if (stock) freshData.push(stock)
            console.log(`Fetched ${symbol}`)
        } catch (err) {
            console.error(`Failed to fetch ${symbol}:`, err.message)
        }
        await delay(15000)
    }

    stockCache.data = freshData
    stockCache.lastUpdated = new Date()
    stockCache.isFetching = false
    console.log(`Cache refreshed with ${freshData.length} stocks`)
}

// Refresh cache every hour
const ONE_HOUR = 60 * 60 * 1000
setInterval(refreshCache, ONE_HOUR)

// Start fetching immediately when server boots
refreshCache()

const passesFilters = (stock, filters) => {
    const {
        minPrice, maxPrice,
        minVolume, minChange,
        maxPERatio, minDividendYield,
        minEPS, minMarketCap
    } = filters

    if (minPrice !== undefined && stock.price < minPrice) return false
    if (maxPrice !== undefined && stock.price > maxPrice) return false
    if (minVolume !== undefined && stock.volume < minVolume) return false
    if (minChange !== undefined && stock.change < minChange) return false
    if (maxPERatio !== undefined && stock.peRatio > maxPERatio) return false
    if (minDividendYield !== undefined && stock.dividendYield < minDividendYield) return false
    if (minEPS !== undefined && stock.eps < minEPS) return false
    if (minMarketCap !== undefined && stock.marketCap < minMarketCap) return false

    return true
}

// GET /api/stocks/quote/:symbol
router.get('/quote/:symbol', async (req, res) => {
    const symbol = req.params.symbol.toUpperCase().trim()

    if (!symbol.match(/^[A-Z]{1,5}$/)) {
        return res.status(400).json({ error: 'Invalid stock symbol' })
    }

    try {
        const response = await axios.get(BASE_URL, {
            params: {
                function: 'GLOBAL_QUOTE',
                symbol: symbol,
                apikey: API_KEY
            }
        })

        const quote = response.data['Global Quote']

        if (!quote || Object.keys(quote).length === 0) {
            return res.status(404).json({ error: `Stock symbol ${symbol} not found` })
        }

        res.json({
            symbol: quote['01. symbol'],
            price: parseFloat(quote['05. price']),
            change: parseFloat(quote['09. change']),
            changePercent: quote['10. change percent'],
            volume: parseInt(quote['06. volume'])
        })

    } catch (error) {
        console.error('Alpha Vantage error:', error.message)
        res.status(500).json({ error: 'Failed to fetch stock data' })
    }
})

// GET /api/stocks/cache/status
router.get('/cache/status', (req, res) => {
    res.json({
        stockCount: stockCache.data.length,
        lastUpdated: stockCache.lastUpdated,
        isFetching: stockCache.isFetching
    })
})

// POST /api/stocks/screen
router.post('/screen', (req, res) => {
    if (!req.body) {
        return res.status(400).json({ error: 'Request body is missing' })
    }

    // If cache is empty, tell the client to wait
    if (stockCache.data.length === 0) {
        return res.status(503).json({
            error: 'Stock data is still loading. Please wait a few minutes and try again.',
            isFetching: stockCache.isFetching
        })
    }

    const { filters } = req.body
    const cleanFilters = {}

    if (filters) {
        const filterDefs = [
            { key: 'minPrice', parse: parseFloat },
            { key: 'maxPrice', parse: parseFloat },
            { key: 'minVolume', parse: parseInt },
            { key: 'minChange', parse: parseFloat },
            { key: 'maxPERatio', parse: parseFloat },
            { key: 'minDividendYield', parse: parseFloat },
            { key: 'minEPS', parse: parseFloat },
            { key: 'minMarketCap', parse: parseInt }
        ]

        for (const { key, parse } of filterDefs) {
            if (filters[key] !== undefined) {
                const val = parse(filters[key])
                if (isNaN(val)) {
                    return res.status(400).json({ error: `${key} must be a number` })
                }
                cleanFilters[key] = val
            }
        }
    }

    const results = stockCache.data.filter(stock => passesFilters(stock, cleanFilters))

    res.json({
        total: results.length,
        lastUpdated: stockCache.lastUpdated,
        stocks: results
    })
})

module.exports = router