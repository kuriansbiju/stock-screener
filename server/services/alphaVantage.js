// Thin client for the Alpha Vantage API.
const axios = require('axios')

const BASE_URL = 'https://www.alphavantage.co/query'

class RateLimitError extends Error {}

const request = async (params) => {
    const response = await axios.get(BASE_URL, {
        params: { ...params, apikey: process.env.ALPHA_VANTAGE_API_KEY },
        timeout: 10000
    })

    // Alpha Vantage returns HTTP 200 with a "Note" or "Information" message
    // when the rate limit is hit, so detect that explicitly.
    const data = response.data || {}
    if (data.Note || data.Information) {
        throw new RateLimitError(data.Note || data.Information)
    }
    return data
}

const toNumber = (value) => {
    const n = parseFloat(value)
    return Number.isFinite(n) ? n : null
}

// Real-time price and volume for a single symbol.
const fetchQuote = async (symbol) => {
    const data = await request({ function: 'GLOBAL_QUOTE', symbol })
    const quote = data['Global Quote']
    if (!quote || Object.keys(quote).length === 0) return null

    return {
        symbol: quote['01. symbol'],
        price: toNumber(quote['05. price']),
        change: toNumber(quote['09. change']),
        changePercent: quote['10. change percent'],
        volume: toNumber(quote['06. volume'])
    }
}

// Company fundamentals (valuation, dividends, earnings).
const fetchOverview = async (symbol) => {
    const data = await request({ function: 'OVERVIEW', symbol })
    if (!data.Symbol) return null

    return {
        name: data.Name || null,
        sector: data.Sector || null,
        peRatio: toNumber(data.PERatio),
        dividendYield: toNumber(data.DividendYield),
        eps: toNumber(data.EPS),
        marketCap: toNumber(data.MarketCapitalization),
        week52High: toNumber(data['52WeekHigh']),
        week52Low: toNumber(data['52WeekLow'])
    }
}

module.exports = { fetchQuote, fetchOverview, RateLimitError }
