const express = require('express')
const router = express.Router()
const axios = require('axios')

const API_KEY = process.env.ALPHA_VANTAGE_API_KEY
const BASE_URL = 'https://www.alphavantage.co/query'

// Helper — pause execution for ms milliseconds
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

// Helper — fetch a single stock's quote from Alpha Vantage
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
        return null // symbol not found
    }

    return {
        symbol: quote['01. symbol'],
        price: parseFloat(quote['05. price']),
        change: parseFloat(quote['09. change']),
        changePercent: quote['10. change percent'],
        volume: parseInt(quote['06. volume'])
    }
}

// Helper — check if a stock passes all filters
const passesFilters = (stock, filters) => {
    const { minPrice, maxPrice, minVolume, minChange } = filters

    if (minPrice !== undefined && stock.price < minPrice) return false
    if (maxPrice !== undefined && stock.price > maxPrice) return false
    if (minVolume !== undefined && stock.volume < minVolume) return false
    if (minChange !== undefined && stock.change < minChange) return false

    return true
}

// GET /api/stocks/quote/:symbol (from Day 1)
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
    if (!req.body)
    {
    return res.status(400).json({ error: 'Request body is missing' })
    }
    const { symbols, filters } = req.body

    // Validate symbols
    if (!symbols || !Array.isArray(symbols) || symbols.length === 0) {
        return res.status(400).json({ error: 'Please provide an array of stock symbols' })
    }

    if (symbols.length > 5) {
        return res.status(400).json({ error: 'Maximum 5 symbols on free API tier' })
    }

    // Validate each symbol format
    for (const symbol of symbols) {
        if (!symbol.match(/^[A-Z]{1,5}$/)) {
            return res.status(400).json({ error: `Invalid symbol: ${symbol}` })
        }
    }

    // Validate filters
    const cleanFilters = {}
    if (filters) {
        const { minPrice, maxPrice, minVolume, minChange } = filters

        if (minPrice !== undefined) {
            const val = parseFloat(minPrice)
            if (isNaN(val)) return res.status(400).json({ error: 'minPrice must be a number' })
            cleanFilters.minPrice = val
        }
        if (maxPrice !== undefined) {
            const val = parseFloat(maxPrice)
            if (isNaN(val)) return res.status(400).json({ error: 'maxPrice must be a number' })
            cleanFilters.maxPrice = val
        }
        if (minVolume !== undefined) {
            const val = parseInt(minVolume)
            if (isNaN(val)) return res.status(400).json({ error: 'minVolume must be a number' })
            cleanFilters.minVolume = val
        }
        if (minChange !== undefined) {
            const val = parseFloat(minChange)
            if (isNaN(val)) return res.status(400).json({ error: 'minChange must be a number' })
            cleanFilters.minChange = val
        }
    }

    try {
        const results = []

        for (const symbol of symbols) {
            const stock = await fetchQuote(symbol)

            if (stock && passesFilters(stock, cleanFilters)) {
                results.push(stock)
            }

            // Respect Alpha Vantage rate limit — wait between calls
            await delay(1200)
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