// Daily data job: refreshes the stock snapshot from Alpha Vantage, staying
// within the free tier's limits, and writes it to a JSON file.
//
//   node scripts/updateSnapshot.js path/to/stocks.json
//
// The file is read first so each run only fetches what is out of date.
// In production this runs from .github/workflows/update-data.yml, which
// publishes the file to the repository's `data` branch for the API to read.
require('dotenv').config({ quiet: true })

const path = require('path')
const { createStockCache } = require('../services/stockCache')
const { createFileStore } = require('../services/cacheStore')

const main = async () => {
    const file = path.resolve(process.argv[2] || 'stocks.json')

    if (!process.env.ALPHA_VANTAGE_API_KEY) {
        console.error('ALPHA_VANTAGE_API_KEY is not set')
        process.exit(1)
    }

    // This job is the only thing that calls the API, once a day, so each run
    // starts with the full daily budget rather than a saved call history.
    const fileStore = createFileStore(file)
    const store = {
        load: () => {
            const saved = fileStore.load()
            return saved && { entries: saved.entries }
        },
        save: ({ entries }) => fileStore.save({ generatedAt: new Date().toISOString(), entries })
    }

    const cache = createStockCache({ store })
    const { due, applied, stoppedBy } = await cache.refresh()
    const status = cache.getStatus()

    console.log(`Snapshot: ${status.stockCount}/${status.universeSize} stocks, ${applied}/${due} updates applied`)

    if (stoppedBy === 'invalid_api_key') {
        console.error('Check the ALPHA_VANTAGE_API_KEY secret.')
        process.exit(1)
    }
    if (due > 0 && applied === 0) {
        console.error(`No data could be updated (${stoppedBy || 'no successful calls'}).`)
        process.exit(1)
    }
}

main().catch((err) => {
    console.error(err)
    process.exit(1)
})
