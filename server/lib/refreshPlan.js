// Decides which API calls to make next, most important first.
//
// Each symbol needs two kinds of data:
//   - quote:    price/volume, changes daily
//   - overview: fundamentals (P/E, EPS, dividend), changes roughly quarterly
//
// Priority order:
//   1. Quotes never fetched     (a stock can't be screened without a price)
//   2. Overviews never fetched  (needed for fundamental filters)
//   3. Stale quotes, oldest first
//   4. Stale overviews, oldest first
//
// "Fetched" means attempted. A symbol the API doesn't recognise is not retried
// until its TTL expires, so a bad ticker can't drain the daily budget.

const planRefresh = (entries, symbols, now, { quoteTtlMs, overviewTtlMs }) => {
    const missingQuotes = []
    const missingOverviews = []
    const staleQuotes = []
    const staleOverviews = []

    for (const symbol of symbols) {
        const entry = entries[symbol] || {}

        if (entry.quoteFetchedAt == null) {
            missingQuotes.push({ symbol, type: 'quote' })
        } else if (now - entry.quoteFetchedAt >= quoteTtlMs) {
            staleQuotes.push({ symbol, type: 'quote', age: now - entry.quoteFetchedAt })
        }

        if (entry.overviewFetchedAt == null) {
            missingOverviews.push({ symbol, type: 'overview' })
        } else if (now - entry.overviewFetchedAt >= overviewTtlMs) {
            staleOverviews.push({ symbol, type: 'overview', age: now - entry.overviewFetchedAt })
        }
    }

    const oldestFirst = (a, b) => b.age - a.age
    const strip = ({ symbol, type }) => ({ symbol, type })

    return [
        ...missingQuotes,
        ...missingOverviews,
        ...staleQuotes.sort(oldestFirst).map(strip),
        ...staleOverviews.sort(oldestFirst).map(strip)
    ]
}

module.exports = { planRefresh }
