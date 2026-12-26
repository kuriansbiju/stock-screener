const express = require('express')
const cors = require('cors')
const { createStockRouter } = require('./routes/stocks')
const sampleStocks = require('./data/sampleStocks')

// Builds the Express app. Kept separate from index.js so tests can run it
// without opening a fixed port.
const createApp = ({ stocks = sampleStocks, corsOrigin = process.env.CORS_ORIGIN } = {}) => {
    const app = express()

    // Restrict CORS to configured origins in production; allow all in development.
    const allowedOrigins = corsOrigin ? corsOrigin.split(',').map((o) => o.trim()) : '*'

    app.use(cors({ origin: allowedOrigins }))
    app.use(express.json())

    app.get('/', (req, res) => {
        res.json({ status: 'ok', service: 'stock-screener-api' })
    })

    app.use('/api/stocks', createStockRouter({ stocks }))

    // Fallback error handler so unexpected errors return JSON, not HTML
    app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
        console.error(err)
        res.status(500).json({ error: 'Internal server error' })
    })

    return app
}

module.exports = { createApp }
