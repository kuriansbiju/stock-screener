// Tracks API calls against rolling per-minute and per-day limits so the app
// stays inside Alpha Vantage's free tier (25 requests/day, 5 requests/minute).

const MINUTE_MS = 60 * 1000
const DAY_MS = 24 * 60 * MINUTE_MS

class RequestBudget {
    constructor({ dailyLimit, perMinuteLimit, timestamps = [] }) {
        this.dailyLimit = dailyLimit
        this.perMinuteLimit = perMinuteLimit
        this.timestamps = [...timestamps].sort((a, b) => a - b)
    }

    prune(now) {
        this.timestamps = this.timestamps.filter((t) => now - t < DAY_MS)
    }

    usedToday(now) {
        this.prune(now)
        return this.timestamps.length
    }

    remainingToday(now) {
        return Math.max(0, this.dailyLimit - this.usedToday(now))
    }

    // Milliseconds to wait before the next call is allowed by the per-minute
    // limit. Returns Infinity when the daily budget is spent.
    waitTime(now) {
        if (this.remainingToday(now) === 0) return Infinity

        const lastMinute = this.timestamps.filter((t) => now - t < MINUTE_MS)
        if (lastMinute.length < this.perMinuteLimit) return 0

        const oldest = lastMinute[lastMinute.length - this.perMinuteLimit]
        return oldest + MINUTE_MS - now
    }

    record(now) {
        this.timestamps.push(now)
    }

    // Treat the rest of the day as used, e.g. after the API reports we're throttled.
    exhaust(now) {
        while (this.remainingToday(now) > 0) this.record(now)
    }

    toJSON() {
        return this.timestamps
    }
}

module.exports = { RequestBudget, MINUTE_MS, DAY_MS }
