const { test } = require('node:test')
const assert = require('node:assert/strict')

const { RequestBudget, MINUTE_MS, DAY_MS } = require('../lib/requestBudget')

test('allows calls immediately while under both limits', () => {
    const budget = new RequestBudget({ dailyLimit: 25, perMinuteLimit: 5 })
    assert.equal(budget.waitTime(0), 0)
    assert.equal(budget.remainingToday(0), 25)
})

test('waits for the per-minute window once 5 calls are made', () => {
    const budget = new RequestBudget({ dailyLimit: 25, perMinuteLimit: 5 })
    for (let t = 0; t < 5; t++) budget.record(t * 1000)

    assert.equal(budget.waitTime(5000), MINUTE_MS - 5000)
    assert.equal(budget.waitTime(MINUTE_MS), 0)
})

test('blocks for the day once the daily limit is used', () => {
    const budget = new RequestBudget({ dailyLimit: 3, perMinuteLimit: 5 })
    budget.record(0)
    budget.record(1)
    budget.record(2)

    assert.equal(budget.remainingToday(10), 0)
    assert.equal(budget.waitTime(10), Infinity)
})

test('frees daily budget as calls age past 24 hours', () => {
    const budget = new RequestBudget({ dailyLimit: 2, perMinuteLimit: 5, timestamps: [0, 1000] })
    assert.equal(budget.remainingToday(DAY_MS - 1), 0)
    assert.equal(budget.remainingToday(DAY_MS), 1)
    assert.equal(budget.remainingToday(DAY_MS + 1000), 2)
})

test('exhaust marks the rest of the day as used', () => {
    const budget = new RequestBudget({ dailyLimit: 25, perMinuteLimit: 5 })
    budget.record(0)
    budget.exhaust(10)
    assert.equal(budget.remainingToday(10), 0)
})
