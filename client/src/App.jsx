import { useState } from 'react'
import './App.css'
import FilterPanel from './components/FilterPanel'
import ResultsTable from './components/ResultsTable'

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

    const activeFilters = {}
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== '') {
        activeFilters[key] = parseFloat(value)
      }
    })

    setLoading(true)

    try {
      const response = await fetch('https://stock-screener-tl3q.onrender.com/api/stocks/screen', {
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

      <FilterPanel
        filters={filters}
        onFilterChange={handleFilterChange}
      />

      <button
        className="screen-button"
        onClick={handleSubmit}
        disabled={loading}
      >
        {loading ? 'Screening stocks... (this takes a few minutes)' : 'Screen Stocks'}
      </button>

      <ResultsTable
        results={results}
        loading={loading}
        hasSearched={hasSearched}
        error={error}
      />
    </div>
  )
}

export default App