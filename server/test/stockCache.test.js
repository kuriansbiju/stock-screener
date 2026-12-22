const { test } = require('node:test')
const assert = require('node:assert/strict')

const { createStockCache, STOCK_UNIVERSE } = require('../services/stockCache')
const { memoryStore } = require('../services/cacheStore')

class RateLimitError extends Error {}
class ApiKeyError extends Error {}

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

// Fake Alpha Vantage client that records calls and advances a fake clock.
const setup = ({ symbols = STOCK_UNIVERSE, store = memoryStore(), quote, overview } = {}) => {
    const clock = { t: 0 }
    const calls = []
    const api = {
        RateLimitError,
        ApiKeyError,
        fetchQuote: async (symbol) => {
            calls.push({ symbol, type: 'quote', at: clock.t })
            return quote ? quote(symbol) : { symbol, price: 100, volume: 1000, change: 1 }
        },
        fetchOverview: async (symbol) => {
            calls.push({ symbol, type: 'overview', at: clock.t })
            return overview ? overview(symbol) : { peRatio: 20, eps: 5 }
        }
    }
    const cache = createStockCache({
        symbols,
        api,
        store,
        now: () => clock.t,
        wait: async (ms) => { clock.t += ms }
    })
    return { cache, calls, clock, store }
}

test('first refresh stays within 25 calls/day and loads every price', async () => {
    const { cache, calls } = setup()
    await cache.refresh()

    assert.equal(calls.length, 25)
    assert.equal(calls.filter((c) => c.type === 'quote').length, 20)
    assert.equal(cache.getStocks().length, 20)
    assert.equal(cache.getStatus().apiCallsRemaining, 0)
})

test('never makes more than 5 calls in any minute', async () => {
    const { cache, calls } = setup()
    await cache.refresh()

    for (const call of calls) {
        const inWindow = calls.filter((c) => c.at >= call.at && c.at < call.at + 60 * 1000)
        assert.ok(inWindow.length <= 5, `${inWindow.length} calls in one minute`)
    }
})

test('makes no calls while the daily budget is spent', async () => {
    const { cache, calls, clock } = setup()
    await cache.refresh()
    const before = calls.length

    clock.t += HOUR
    await cache.refresh()
    assert.equal(calls.length, before)
})

test('fills in all fundamentals within a few days and then stays under budget', async () => {
    const { cache, calls, clock } = setup()
    for (let hour = 0; hour < 24 * 14; hour++) {
        await cache.refresh()
        clock.t = (hour + 1) * HOUR
    }

    const stocks = cache.getStocks()
    assert.ok(stocks.every((s) => s.peRatio === 20), 'every stock has fundamentals')

    // No rolling 24h window ever exceeds the free-tier limit
    for (const call of calls) {
        const inDay = calls.filter((c) => c.at >= call.at && c.at < call.at + DAY)
        assert.ok(inDay.length <= 25, `${inDay.length} calls in one day`)
    }
})

test('stops immediately when Alpha Vantage reports a rate limit', async () => {
    let n = 0
    const { cache, calls } = setup({
        quote: (symbol) => {
            if (++n === 3) throw new RateLimitError('Thank you for using Alpha Vantage!')
            return { symbol, price: 100 }
        }
    })
    await cache.refresh()

    assert.equal(calls.length, 3)
    assert.equal(cache.getStocks().length, 2)
    assert.equal(cache.getStatus().apiCallsRemaining, 0)
})

test('refresh reports what it did', async () => {
    const { cache } = setup()
    assert.deepEqual(await cache.refresh(), { due: 40, applied: 25, stoppedBy: 'budget_spent' })
})

test('stops on an invalid API key without using up the budget', async () => {
    const { cache, calls } = setup({
        quote: () => { throw new ApiKeyError('Alpha Vantage rejected the API key') }
    })
    const result = await cache.refresh()

    assert.equal(result.stoppedBy, 'invalid_api_key')
    assert.equal(calls.length, 1)
    assert.equal(cache.getStatus().apiCallsRemaining, 24)
})

test('pauses after repeated network failures instead of burning the budget', async () => {
    const { cache, calls } = setup({
        quote: () => { throw new Error('connect ECONNREFUSED') }
    })
    await cache.refresh()

    assert.equal(calls.length, 3)
    assert.equal(cache.getStatus().apiCallsRemaining, 22)
})

test('an unknown ticker is not retried every cycle', async () => {
    const { cache, calls, clock } = setup({
        symbols: ['BAD'],
        quote: () => null,
        overview: () => null
    })
    await cache.refresh()
    clock.t += HOUR
    await cache.refresh()

    assert.equal(calls.length, 2) // one quote + one overview attempt, no retries
    assert.equal(cache.getStocks().length, 0)
})

test('restores data and call history after a restart', async () => {
    const store = memoryStore()
    const first = setup({ store })
    await first.cache.refresh()

    const second = setup({ store })
    second.clock.t = first.clock.t
    assert.equal(second.cache.getStocks().length, 20)

    await second.cache.refresh()
    assert.equal(second.calls.length, 0, 'restart does not re-spend the budget')
})
