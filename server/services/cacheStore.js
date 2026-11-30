// Persists the stock cache and API call history to a JSON file so a server
// restart doesn't throw away data and re-spend the daily API budget.
const fs = require('fs')
const path = require('path')

const DEFAULT_FILE = path.join(__dirname, '..', '.cache', 'stocks.json')

const createFileStore = (filePath = process.env.CACHE_FILE || DEFAULT_FILE) => ({
    load() {
        try {
            return JSON.parse(fs.readFileSync(filePath, 'utf8'))
        } catch (err) {
            if (err.code !== 'ENOENT') console.warn(`Ignoring unreadable cache file: ${err.message}`)
            return null
        }
    },

    save(state) {
        try {
            fs.mkdirSync(path.dirname(filePath), { recursive: true })
            const tmp = `${filePath}.tmp`
            fs.writeFileSync(tmp, JSON.stringify(state))
            fs.renameSync(tmp, filePath)
        } catch (err) {
            console.warn(`Could not save cache file: ${err.message}`)
        }
    }
})

const memoryStore = (initial = null) => {
    let state = initial
    return {
        load: () => state,
        save: (next) => { state = JSON.parse(JSON.stringify(next)) }
    }
}

module.exports = { createFileStore, memoryStore }
