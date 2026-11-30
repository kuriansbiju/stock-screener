const { test } = require('node:test')
const assert = require('node:assert/strict')

const { planRefresh } = require('../lib/refreshPlan')

const TTL = { quoteTtlMs: 100, overviewTtlMs: 1000 }

test('fetches missing quotes before missing overviews', () => {
    const plan = planRefresh({}, ['A', 'B'], 0, TTL)
    assert.deepEqual(plan, [
        { symbol: 'A', type: 'quote' },
        { symbol: 'B', type: 'quote' },
        { symbol: 'A', type: 'overview' },
        { symbol: 'B', type: 'overview' }
    ])
})

test('skips data that is still fresh', () => {
    const entries = { A: { quoteFetchedAt: 950, overviewFetchedAt: 500 } }
    assert.deepEqual(planRefresh(entries, ['A'], 1000, TTL), [])
})

test('refreshes stale data oldest first, quotes before overviews', () => {
    const entries = {
        A: { quoteFetchedAt: 800, overviewFetchedAt: 0 },
        B: { quoteFetchedAt: 500, overviewFetchedAt: 900 }
    }
    assert.deepEqual(planRefresh(entries, ['A', 'B'], 1000, TTL), [
        { symbol: 'B', type: 'quote' },
        { symbol: 'A', type: 'quote' },
        { symbol: 'A', type: 'overview' }
    ])
})

test('does not retry a symbol with no data until its TTL expires', () => {
    // An unknown ticker was attempted (fetchedAt set) but returned no data
    const entries = { BAD: { quoteFetchedAt: 990, overviewFetchedAt: 990 } }
    assert.deepEqual(planRefresh(entries, ['BAD'], 1000, TTL), [])
})
