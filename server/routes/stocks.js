const express = require('express')

const { parseFilters, passesFilters, FilterValidationError } = require('../lib/filters')

// Tickers like AAPL, plus share classes like BRK-B / BRK.B
const SYMBOL_PATTERN = /^[A-Z]{1,5}([.-][A-Z])?$/

// stocks: the data set to screen. source: label sent to the client ('sample').
const createStockRouter = ({ stocks, source = 'sample' }) => {
    const router = express.Router()

    // GET /api/stocks/quote/:symbol: quote for a stock in the universe
    router.get('/quote/:symbol', (req, res) => {
        const symbol = req.params.symbol.toUpperCase().trim()

        if (!SYMBOL_PATTERN.test(symbol)) {
            return res.status(400).json({ error: 'Invalid stock symbol' })
        }

        const stock = stocks.find((s) => s.symbol === symbol)
        if (!stock) {
            return res.status(404).json({ error: `${symbol} is not in the screening universe` })
        }

        const { price, change, changePercent, volume } = stock
        res.json({ symbol, price, change, changePercent, volume })
    })

    // GET /api/stocks/status: size of the data set and where it comes from
    router.get('/status', (req, res) => {
        res.json({ stockCount: stocks.length, source })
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

        const results = stocks.filter((stock) => passesFilters(stock, filters))

        res.json({
            total: results.length,
            universeSize: stocks.length,
            source,
            stocks: results
        })
    })

    return router
}

module.exports = { createStockRouter, SYMBOL_PATTERN }
