const { test } = require('node:test')
const assert = require('node:assert/strict')

const { createSnapshotSource } = require('../services/snapshotSource')
const mockStocks = require('../mockData')

const SNAPSHOT = {
    generatedAt: '2026-12-01T22:20:00.000Z',
    entries: {
        AAPL: {
            quote: { symbol: 'AAPL', price: 200, change: 1, changePercent: '0.5%', volume: 1000 },
            quoteFetchedAt: Date.parse('2026-12-01T22:18:00Z'),
            overview: { peRatio: 30, eps: 6.5 },
            overviewFetchedAt: Date.parse('2026-11-28T22:18:00Z')
        },
        MSFT: {
            quote: { symbol: 'MSFT', price: 400, change: -2, changePercent: '-0.5%', volume: 2000 },
            quoteFetchedAt: Date.parse('2026-12-01T22:19:00Z')
        }
    }
}

const quiet = (fn) => async () => {
    const { log, warn } = console
    console.log = console.warn = () => {}
    try { await fn() } finally { Object.assign(console, { log, warn }) }
}

test('serves stocks from the published snapshot', quiet(async () => {
    const source = createSnapshotSource({ fetchJson: async () => SNAPSHOT })
    await source.load()

    const stocks = source.getStocks()
    assert.deepEqual(stocks.map((s) => s.symbol), ['AAPL', 'MSFT'])
    assert.equal(stocks[0].peRatio, 30)

    const status = source.getStatus()
    assert.equal(status.source, 'snapshot')
    assert.equal(status.lastUpdated, '2026-12-01T22:19:00.000Z')
}))

test('falls back to sample data when no snapshot can be loaded', quiet(async () => {
    const source = createSnapshotSource({ fetchJson: async () => { throw new Error('HTTP 404') } })
    await source.load()

    assert.equal(source.getStocks(), mockStocks)
    assert.equal(source.getStatus().source, 'sample')
    assert.equal(source.getStatus().lastError, 'HTTP 404')
}))

test('treats an empty snapshot as unavailable', quiet(async () => {
    const source = createSnapshotSource({ fetchJson: async () => ({ entries: {} }) })
    await source.load()
    assert.equal(source.getStatus().source, 'sample')
}))

test('keeps the last good snapshot if a later reload fails', quiet(async () => {
    let fail = false
    const source = createSnapshotSource({
        fetchJson: async () => { if (fail) throw new Error('timeout'); return SNAPSHOT }
    })
    await source.load()
    fail = true
    await source.load()

    assert.equal(source.getStatus().source, 'snapshot')
    assert.equal(source.getStocks().length, 2)
}))

test('mock mode never fetches', quiet(async () => {
    let fetched = false
    const source = createSnapshotSource({ useMockData: true, fetchJson: async () => { fetched = true } })
    await source.start()

    assert.equal(fetched, false)
    assert.equal(source.getStatus().source, 'mock')
}))

test('getQuote returns quote fields for a known symbol only', quiet(async () => {
    const source = createSnapshotSource({ fetchJson: async () => SNAPSHOT })
    await source.load()

    assert.deepEqual(source.getQuote('MSFT'), { symbol: 'MSFT', price: 400, change: -2, changePercent: '-0.5%', volume: 2000 })
    assert.equal(source.getQuote('ZZZZ'), null)
}))
