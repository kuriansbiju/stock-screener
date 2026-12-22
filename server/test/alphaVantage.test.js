const { test } = require('node:test')
const assert = require('node:assert/strict')

const { classifyNotice, RateLimitError, ApiKeyError } = require('../services/alphaVantage')

test('classifies an invalid or missing key notice', () => {
    const err = classifyNotice('the parameter apikey is invalid or missing. Please claim your free API key')
    assert.ok(err instanceof ApiKeyError)
})

test('classifies a daily limit notice as a rate limit', () => {
    const err = classifyNotice('We have detected your API key as SECRET123 and our standard API rate limit is 25 requests per day.')
    assert.ok(err instanceof RateLimitError)
})

test('never includes the raw notice, which can contain the API key', () => {
    const err = classifyNotice('We have detected your API key as SECRET123 and our standard API rate limit is 25 requests per day.')
    assert.ok(!err.message.includes('SECRET123'))
})
