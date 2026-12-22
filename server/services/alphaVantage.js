// Thin client for the Alpha Vantage API.
const axios = require('axios')

const BASE_URL = process.env.ALPHA_VANTAGE_BASE_URL || 'https://www.alphavantage.co/query'

class RateLimitError extends Error {}
class ApiKeyError extends Error {}

// Alpha Vantage reports problems as HTTP 200 with a "Note" or "Information"
// message. Work out which problem it is. The raw message can contain the API
// key, so it is never passed on or logged.
const classifyNotice = (message) => {
    if (/api ?key/i.test(message) && /invalid|missing/i.test(message)) {
        return new ApiKeyError('Alpha Vantage rejected the API key (invalid or missing)')
    }
    return new RateLimitError('Alpha Vantage rate limit reached')
}

const request = async (params) => {
    const response = await axios.get(BASE_URL, {
        params: { ...params, apikey: process.env.ALPHA_VANTAGE_API_KEY },
        timeout: 10000
    })

    const data = response.data || {}
    const notice = data.Note || data.Information
    if (notice) throw classifyNotice(notice)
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

module.exports = { fetchQuote, fetchOverview, classifyNotice, RateLimitError, ApiKeyError }
