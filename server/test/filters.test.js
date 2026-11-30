const { test } = require('node:test')
const assert = require('node:assert/strict')

const { parseFilters, passesFilters, FilterValidationError } = require('../lib/filters')

const AAPL = { symbol: 'AAPL', price: 189.3, volume: 52345678, change: 1.25, peRatio: 28.5, dividendYield: 0.0055, eps: 6.43, marketCap: 2.8e12 }
const AMZN = { symbol: 'AMZN', price: 182.5, volume: 31456789, change: 0.85, peRatio: 58.3, dividendYield: null, eps: 2.9, marketCap: 1.9e12 }

test('parseFilters returns empty object for missing input', () => {
    assert.deepEqual(parseFilters(undefined), {})
    assert.deepEqual(parseFilters(null), {})
})

test('parseFilters converts numeric strings and skips empty values', () => {
    assert.deepEqual(
        parseFilters({ minPrice: '100', maxPrice: '', minVolume: '1000.7' }),
        { minPrice: 100, minVolume: 1000 }
    )
})

test('parseFilters ignores unknown keys', () => {
    assert.deepEqual(parseFilters({ minPrice: 5, hack: 'x' }), { minPrice: 5 })
})

test('parseFilters rejects non-numeric values', () => {
    assert.throws(() => parseFilters({ minPrice: 'abc' }), FilterValidationError)
})

test('parseFilters rejects non-object input', () => {
    assert.throws(() => parseFilters('minPrice=5'), FilterValidationError)
    assert.throws(() => parseFilters([1, 2]), FilterValidationError)
})

test('passesFilters accepts any stock when no filters are set', () => {
    assert.equal(passesFilters(AAPL, {}), true)
})

test('passesFilters applies min and max bounds inclusively', () => {
    assert.equal(passesFilters(AAPL, { minPrice: 189.3 }), true)
    assert.equal(passesFilters(AAPL, { maxPrice: 189.3 }), true)
    assert.equal(passesFilters(AAPL, { minPrice: 190 }), false)
    assert.equal(passesFilters(AAPL, { maxPrice: 150 }), false)
})

test('passesFilters requires every filter to match', () => {
    assert.equal(passesFilters(AAPL, { minPrice: 100, maxPERatio: 30 }), true)
    assert.equal(passesFilters(AMZN, { minPrice: 100, maxPERatio: 30 }), false)
})

test('passesFilters excludes stocks missing data for an active filter', () => {
    assert.equal(passesFilters(AMZN, { minDividendYield: 0 }), false)
    assert.equal(passesFilters({ ...AAPL, peRatio: null }, { maxPERatio: 30 }), false)
})
