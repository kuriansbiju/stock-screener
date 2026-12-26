const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')

const { createApp } = require('../app')

const STOCKS = [
    { symbol: 'AAPL', price: 189.3, change: 1.25, changePercent: '0.66%', volume: 52345678, peRatio: 28.5, dividendYield: 0.0055 },
    { symbol: 'JPM', price: 198.4, change: 1.1, changePercent: '0.56%', volume: 9234567, peRatio: 11.8, dividendYield: 0.0235 },
    { symbol: 'BRK-B', price: 385.2, change: 1.5, changePercent: '0.39%', volume: 3456789, peRatio: 21.3, dividendYield: null }
]

let server
let baseUrl

before(async () => {
    server = createApp({ stocks: STOCKS }).listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    baseUrl = `http://localhost:${server.address().port}`
})

after(() => server.close())

const screen = (filters) =>
    fetch(`${baseUrl}/api/stocks/screen`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filters })
    })

test('screen returns every stock when no filters are set', async () => {
    const res = await screen({})
    const body = await res.json()

    assert.equal(res.status, 200)
    assert.equal(body.total, 3)
    assert.equal(body.universeSize, 3)
    assert.equal(body.source, 'sample')
})

test('screen applies filters', async () => {
    const body = await (await screen({ maxPERatio: 25, minDividendYield: 0.01 })).json()
    assert.deepEqual(body.stocks.map((s) => s.symbol), ['JPM'])
})

test('screen rejects a non-numeric filter', async () => {
    const res = await screen({ minPrice: 'abc' })
    assert.equal(res.status, 400)
    assert.equal((await res.json()).error, 'minPrice must be a number')
})

test('quote returns a known symbol, including share classes', async () => {
    const res = await fetch(`${baseUrl}/api/stocks/quote/brk-b`)
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { symbol: 'BRK-B', price: 385.2, change: 1.5, changePercent: '0.39%', volume: 3456789 })
})

test('quote returns 404 for a symbol outside the universe', async () => {
    const res = await fetch(`${baseUrl}/api/stocks/quote/ZZZZ`)
    assert.equal(res.status, 404)
})

test('quote returns 400 for an invalid symbol', async () => {
    const res = await fetch(`${baseUrl}/api/stocks/quote/123456`)
    assert.equal(res.status, 400)
})

test('status reports the data set size and source', async () => {
    const body = await (await fetch(`${baseUrl}/api/stocks/status`)).json()
    assert.deepEqual(body, { stockCount: 3, source: 'sample' })
})
