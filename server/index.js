require('dotenv').config()

const express = require('express')
const cors = require('cors')
const stockRoutes = require('./routes/stocks')

const app = express()

app.use(cors())
app.use(express.json())

app.use('/api/stocks', stockRoutes)

app.get('/', (req, res) => {
    res.send('Hello from my server')
})

const PORT = process.env.PORT || 5000

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
})