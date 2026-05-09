const express = require('express')
const router = express.Router()

router.get('/screen', (req, res) => {
    res.json({ message: 'Stock screener endpoint is working!' })
})

module.exports = router