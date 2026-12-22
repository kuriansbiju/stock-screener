require('dotenv').config({ quiet: true })

const express = require('express')
const cors = require('cors')
const { createStockRouter } = require('./routes/stocks')
const { createSnapshotSource } = require('./services/snapshotSource')

const app = express()
const dataSource = createSnapshotSource()

// Restrict CORS to configured origins in production; allow all in development.
const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
    : '*'

app.use(cors({ origin: allowedOrigins }))
app.use(express.json())

app.get('/', (req, res) => {
    res.json({ status: 'ok', service: 'stock-screener-api' })
})

app.use('/api/stocks', createStockRouter(dataSource))

// Fallback error handler so unexpected errors return JSON, not HTML
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
})

const PORT = process.env.PORT || 5000

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
    dataSource.start()
})
