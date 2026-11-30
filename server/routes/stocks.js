const express = require('express')

const { RateLimitError } = require('../services/alphaVantage')
const { parseFilters, passesFilters, FilterValidationError } = require('../lib/filters')

// Tickers like AAPL, plus share classes like BRK-B / BRK.B
const SYMBOL_PATTERN = /^[A-Z]{1,5}([.-][A-Z])?$/

const createStockRouter = (stockCache) => {
    const router = express.Router()

    // GET /api/stocks/quote/:symbol: live quote for a single symbol
    router.get('/quote/:symbol', async (req, res) => {
        const symbol = req.params.symbol.toUpperCase().trim()

        if (!SYMBOL_PATTERN.test(symbol)) {
            return res.status(400).json({ error: 'Invalid stock symbol' })
        }

        try {
            const quote = await stockCache.getQuote(symbol)
            if (!quote) {
                return res.status(404).json({ error: `Stock symbol ${symbol} not found` })
            }
            res.json(quote)
        } catch (err) {
            if (err instanceof RateLimitError) {
                return res.status(429).json({ error: 'API rate limit reached. Try again later.' })
            }
            console.error('Alpha Vantage error:', err.message)
            res.status(502).json({ error: 'Failed to fetch stock data' })
        }
    })

    // GET /api/stocks/cache/status: cache health and freshness
    router.get('/cache/status', (req, res) => {
        res.json(stockCache.getStatus())
    })

    // POST /api/stocks/screen: filter the cached universe
    router.post('/screen', (req, res) => {
        let filters
        try {
            filters = parseFilters(req.body?.filters)
        } catch (err) {
            if (err instanceof FilterValidationError) {
                return res.status(400).json({ error: err.message })
            }
            throw err
        }

        const stocks = stockCache.getStocks()
        const status = stockCache.getStatus()

        if (stocks.length === 0) {
            return res.status(503).json({
                error: 'Stock data is still loading. Please wait a few minutes and try again.',
                isFetching: status.isFetching
            })
        }

        const results = stocks.filter((stock) => passesFilters(stock, filters))

        res.json({
            total: results.length,
            universeSize: stocks.length,
            lastUpdated: status.lastUpdated,
            stocks: results
        })
    })

    return router
}

module.exports = { createStockRouter, SYMBOL_PATTERN }
