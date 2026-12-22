import { useEffect, useState } from 'react'
import './App.css'
import FilterPanel from './components/FilterPanel'
import ResultsTable from './components/ResultsTable'

const API_URL = import.meta.env.VITE_API_URL || 'https://stock-screener-tl3q.onrender.com'

const INITIAL_FILTERS = {
  minPrice: '',
  maxPrice: '',
  minVolume: '',
  maxPERatio: '',
  minDividendYield: '',
  minEPS: '',
  minMarketCap: ''
}

function App() {
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [results, setResults] = useState([])
  const [lastUpdated, setLastUpdated] = useState(null)
  const [dataSource, setDataSource] = useState(null)
  const [loading, setLoading] = useState(false)
  const [slow, setSlow] = useState(false)
  const [error, setError] = useState('')
  const [hasSearched, setHasSearched] = useState(false)

  // The API is on free hosting that sleeps when idle. Wake it as soon as the
  // page opens so it's usually ready by the time someone clicks Screen.
  useEffect(() => {
    fetch(`${API_URL}/`).catch(() => {})
  }, [])

  // Tell the user what's happening if the server is still waking up
  useEffect(() => {
    if (!loading) return
    const timer = setTimeout(() => setSlow(true), 4000)
    return () => clearTimeout(timer)
  }, [loading])

  const handleFilterChange = (e) => {
    const { name, value } = e.target
    setFilters(prev => ({ ...prev, [name]: value }))
  }

  const handleReset = () => {
    setFilters(INITIAL_FILTERS)
    setResults([])
    setError('')
    setHasSearched(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setResults([])
    setHasSearched(true)

    const activeFilters = {}
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== '') {
        activeFilters[key] = parseFloat(value)
      }
    })

    setLoading(true)

    try {
      const response = await fetch(`${API_URL}/api/stocks/screen`, {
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
      setLastUpdated(data.lastUpdated)
      setDataSource(data.source)
    } catch {
      setError('Could not reach the server. It may be waking up, so please try again in a minute.')
    } finally {
      setLoading(false)
      setSlow(false)
    }
  }

  return (
    <div className="container">
      <header className="header">
        <h1>Stock Screener</h1>
        <p>Screen the 20 largest US stocks by price, valuation, dividends and earnings.</p>
      </header>

      <form onSubmit={handleSubmit}>
        <FilterPanel
          filters={filters}
          onFilterChange={handleFilterChange}
        />

        <div className="actions">
          <button type="submit" className="screen-button" disabled={loading}>
            {loading ? 'Screening…' : 'Screen Stocks'}
          </button>
          <button type="button" className="reset-button" onClick={handleReset} disabled={loading}>
            Reset
          </button>
        </div>
      </form>

      <ResultsTable
        results={results}
        loading={loading}
        slow={slow}
        dataSource={dataSource}
        hasSearched={hasSearched}
        error={error}
        lastUpdated={lastUpdated}
      />
    </div>
  )
}

export default App
