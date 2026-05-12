import { useState } from 'react'
import './App.css'

function App() {
  const [filters, setFilters] = useState({
    minPrice: '',
    maxPrice: '',
    minVolume: '',
    maxPERatio: '',
    minDividendYield: '',
    minEPS: '',
    minMarketCap: ''
  })

  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [hasSearched, setHasSearched] = useState(false)

  const handleFilterChange = (e) => {
    const { name, value } = e.target
    setFilters(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async () => {
    setError('')
    setResults([])
    setHasSearched(true)

    // Only send filters that have a value
    const activeFilters = {}
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== '') {
        activeFilters[key] = parseFloat(value)
      }
    })

    setLoading(true)

    try {
      const response = await fetch('http://localhost:5000/api/stocks/screen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filters: activeFilters })
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Something went wrong')
        return
      }

      setResults(data.stocks)

    } catch (err) {
      setError('Could not connect to server. Is it running?')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container">
      <div className="header">
        <h1>Stock Screener</h1>
        <p>Screen the top 20 largest US stocks. Set your criteria and find matches.</p>
      </div>

      {/* Filters */}
      <div className="card">
        <h2>Filters</h2>
        <div className="filters-grid">

          <label className="filter-label">
            Min Price ($)
            <input type="number" name="minPrice" value={filters.minPrice} onChange={handleFilterChange} placeholder="e.g. 100" />
          </label>

          <label className="filter-label">
            Max Price ($)
            <input type="number" name="maxPrice" value={filters.maxPrice} onChange={handleFilterChange} placeholder="e.g. 500" />
          </label>

          <label className="filter-label">
            Max P/E Ratio
            <input type="number" name="maxPERatio" value={filters.maxPERatio} onChange={handleFilterChange} placeholder="e.g. 30" />
          </label>

          <label className="filter-label">
            Min Dividend Yield
            <input type="number" name="minDividendYield" value={filters.minDividendYield} onChange={handleFilterChange} placeholder="e.g. 0.01" />
          </label>

          <label className="filter-label">
            Min EPS ($)
            <input type="number" name="minEPS" value={filters.minEPS} onChange={handleFilterChange} placeholder="e.g. 5" />
          </label>

          <label className="filter-label">
            Min Market Cap ($)
            <input type="number" name="minMarketCap" value={filters.minMarketCap} onChange={handleFilterChange} placeholder="e.g. 1000000000" />
          </label>

        </div>
      </div>

      {/* Button */}
      <button
        className="screen-button"
        onClick={handleSubmit}
        disabled={loading}
      >
        {loading ? 'Screening stocks... (this takes a few minutes)' : 'Screen Stocks'}
      </button>

      {/* Error */}
      {error && <p className="error-message">{error}</p>}

      {/* Loading */}
      {loading && (
        <div className="card" style={{ marginTop: '24px' }}>
          <p className="loading-text">
            Fetching live data for 20 stocks...<br />
            <small>This takes a few minutes on the free API tier</small>
          </p>
        </div>
      )}

      {/* Results */}
      {results.length > 0 && (
        <div className="card" style={{ marginTop: '24px' }}>
          <h2>Results</h2>
          <p className="results-count">{results.length} stock{results.length !== 1 ? 's' : ''} matched your filters</p>
          <table className="results-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Price</th>
                <th>Change</th>
                <th>Volume</th>
                <th>P/E</th>
                <th>Div Yield</th>
                <th>EPS</th>
              </tr>
            </thead>
            <tbody>
              {results.map(stock => (
                <tr key={stock.symbol}>
                  <td className="symbol-cell">{stock.symbol}</td>
                  <td>${stock.price?.toFixed(2)}</td>
                  <td className={stock.change >= 0 ? 'change-positive' : 'change-negative'}>
                    {stock.change >= 0 ? '+' : ''}{stock.change?.toFixed(2)}
                  </td>
                  <td>{stock.volume?.toLocaleString()}</td>
                  <td>{stock.peRatio ?? '—'}</td>
                  <td>{stock.dividendYield ?? '—'}</td>
                  <td>{stock.eps ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* No results */}
      {!loading && hasSearched && results.length === 0 && !error && (
        <div className="card" style={{ marginTop: '24px' }}>
          <p className="no-results">No stocks matched your filters. Try relaxing your criteria.</p>
        </div>
      )}

    </div>
  )
}

export default App