const express = require('express')

const { parseFilters, passesFilters, FilterValidationError } = require('../lib/filters')

// Tickers like AAPL, plus share classes like BRK-B / BRK.B
const SYMBOL_PATTERN = /^[A-Z]{1,5}([.-][A-Z])?$/

// dataSource provides getStocks(), getStatus() and getQuote(symbol)
const createStockRouter = (dataSource) => {
    const router = express.Router()

    // GET /api/stocks/quote/:symbol: latest quote for a stock in the universe
    router.get('/quote/:symbol', (req, res) => {
        const symbol = req.params.symbol.toUpperCase().trim()

        if (!SYMBOL_PATTERN.test(symbol)) {
            return res.status(400).json({ error: 'Invalid stock symbol' })
        }

        const quote = dataSource.getQuote(symbol)
        if (!quote) {
            return res.status(404).json({ error: `${symbol} is not in the screening universe` })
        }
        res.json(quote)
    })

    // GET /api/stocks/status: where the data comes from and how fresh it is
    router.get('/status', (req, res) => {
        res.json(dataSource.getStatus())
    })

    // POST /api/stocks/screen: filter the stock universe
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

        const stocks = dataSource.getStocks()
        const { source, lastUpdated } = dataSource.getStatus()
        const results = stocks.filter((stock) => passesFilters(stock, filters))

        res.json({
            total: results.length,
            universeSize: stocks.length,
            source,
            lastUpdated,
            stocks: results
        })
    })

    return router
}

module.exports = { createStockRouter, SYMBOL_PATTERN }
