const express = require('express')
const router = express.Router()
const axios = require('axios')

const API_KEY = process.env.ALPHA_VANTAGE_API_KEY
const BASE_URL = 'https://www.alphavantage.co/query'

// The universe of stocks to screen against
const STOCK_UNIVERSE = [
    'AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL',
    'META', 'TSLA', 'BRK', 'JPM', 'V',
    'JNJ', 'WMT', 'XOM', 'MA', 'PG',
    'LLY', 'HD', 'MRK', 'AVGO', 'COST'
]

// Helper — pause execution for ms milliseconds
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

// Helper — fetch live quote data for a symbol
const fetchQuote = async (symbol) => {
    const response = await axios.get(BASE_URL, {
        params: {
            function: 'GLOBAL_QUOTE',
            symbol: symbol,
            apikey: API_KEY
        }
    })

    const quote = response.data['Global Quote']

    if (!quote || Object.keys(quote).length === 0) {
        return null
    }

    return {
        symbol: quote['01. symbol'],
        price: parseFloat(quote['05. price']),
        change: parseFloat(quote['09. change']),
        changePercent: quote['10. change percent'],
        volume: parseInt(quote['06. volume'])
    }
}

// Helper — fetch fundamental overview data for a symbol
const fetchOverview = async (symbol) => {
    const response = await axios.get(BASE_URL, {
        params: {
            function: 'OVERVIEW',
            symbol: symbol,
            apikey: API_KEY
        }
    })

    const data = response.data

    if (!data || !data.Symbol) {
        return null
    }

    return {
        peRatio: parseFloat(data.PERatio) || null,
        dividendYield: parseFloat(data.DividendYield) || null,
        eps: parseFloat(data.EPS) || null,
        marketCap: parseInt(data.MarketCapitalization) || null,
        week52High: parseFloat(data['52WeekHigh']) || null,
        week52Low: parseFloat(data['52WeekLow']) || null
    }
}

// Helper — fetch both quote and overview, combine into one object
const fetchStockData = async (symbol) => {
    const quote = await fetchQuote(symbol)
    await delay(1200)
    const overview = await fetchOverview(symbol)

    if (!quote) return null

    return {
        ...quote,
        ...overview
    }
}

// Helper — check if a stock passes all active filters
const passesFilters = (stock, filters) => {
    const {
        minPrice, maxPrice,
        minVolume,
        minChange,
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

        const stockData = {
            symbol: quote['01. symbol'],
            price: parseFloat(quote['05. price']),
            change: parseFloat(quote['09. change']),
            changePercent: quote['10. change percent'],
            volume: parseInt(quote['06. volume'])
        }

        res.json(stockData)

    } catch (error) {
        console.error('Alpha Vantage error:', error.message)
        res.status(500).json({ error: 'Failed to fetch stock data' })
    }
})

// POST /api/stocks/screen
router.post('/screen', async (req, res) => {

    if (!req.body) {
        return res.status(400).json({ error: 'Request body is missing' })
    }

    const { filters } = req.body

    // Validate and clean filters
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

    try {
        const results = []

        for (const symbol of STOCK_UNIVERSE) {
            const stock = await fetchStockData(symbol)

            if (stock && passesFilters(stock, cleanFilters)) {
                results.push(stock)
            }

            await delay(15000)
        }

        res.json({
            total: results.length,
            stocks: results
        })

    } catch (error) {
        console.error('Screener error:', error.message)
        res.status(500).json({ error: 'Failed to screen stocks' })
    }
})

module.exports = router