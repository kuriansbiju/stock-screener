// Screening filter definitions and logic.
// Kept free of I/O so it can be unit tested in isolation.

// Each filter maps to a stock field and a comparison direction.
const FILTER_DEFS = {
    minPrice:         { field: 'price',         op: 'min', parse: parseFloat },
    maxPrice:         { field: 'price',         op: 'max', parse: parseFloat },
    minVolume:        { field: 'volume',        op: 'min', parse: parseInt },
    minChange:        { field: 'change',        op: 'min', parse: parseFloat },
    maxPERatio:       { field: 'peRatio',       op: 'max', parse: parseFloat },
    minDividendYield: { field: 'dividendYield', op: 'min', parse: parseFloat },
    minEPS:           { field: 'eps',           op: 'min', parse: parseFloat },
    minMarketCap:     { field: 'marketCap',     op: 'min', parse: parseInt }
}

class FilterValidationError extends Error {}

// Validates raw client input and returns a clean object of numeric filters.
// Unknown keys are ignored; empty values are skipped; non-numeric values throw.
const parseFilters = (rawFilters) => {
    const clean = {}
    if (rawFilters == null) return clean

    if (typeof rawFilters !== 'object' || Array.isArray(rawFilters)) {
        throw new FilterValidationError('filters must be an object')
    }

    for (const [key, { parse }] of Object.entries(FILTER_DEFS)) {
        const raw = rawFilters[key]
        if (raw === undefined || raw === null || raw === '') continue

        const value = parse(raw)
        if (Number.isNaN(value)) {
            throw new FilterValidationError(`${key} must be a number`)
        }
        clean[key] = value
    }

    return clean
}

// Returns true if the stock satisfies every active filter.
// A stock missing data for an active filter (e.g. no P/E ratio) is excluded,
// since we can't confirm it meets the criteria.
const passesFilters = (stock, filters) => {
    for (const [key, threshold] of Object.entries(filters)) {
        const def = FILTER_DEFS[key]
        if (!def) continue

        const value = stock[def.field]
        if (value === null || value === undefined || Number.isNaN(value)) return false
        if (def.op === 'min' && value < threshold) return false
        if (def.op === 'max' && value > threshold) return false
    }
    return true
}

module.exports = { FILTER_DEFS, FilterValidationError, parseFilters, passesFilters }
