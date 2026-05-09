const express = require('express')
const router = express.Router()
const axios = require('axios')

const API_KEY = process.env.ALPHA_VANTAGE_API_KEY
const BASE_URL = 'https://www.alphavantage.co/query'

// GET /api/stocks/quote/:symbol
router.get('/quote/:symbol', async (req, res) => {
    const symbol = req.params.symbol.toUpperCase().trim()

    // Basic input sanitisation — ticker symbols are 1-5 capital letters only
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

        // If Alpha Vantage returns an empty object, the symbol doesn't exist
        if (!quote || Object.keys(quote).length === 0) {
            return res.status(404).json({ error: `Stock symbol ${symbol} not found` })
        }

        // Shape the data into something clean and usable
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

module.exports = router