function ResultsTable({ results, loading, hasSearched, error }) {
  if (loading) {
    return (
      <div className="card" style={{ marginTop: '24px' }}>
        <p className="loading-text">
          Fetching live data for 20 stocks...<br />
          <small>This takes a few minutes on the free API tier</small>
        </p>
      </div>
    )
  }

  if (error) {
    return <p className="error-message">{error}</p>
  }

  if (hasSearched && results.length === 0) {
    return (
      <div className="card" style={{ marginTop: '24px' }}>
        <p className="no-results">No stocks matched your filters. Try relaxing your criteria.</p>
      </div>
    )
  }

  if (results.length === 0) return null

  return (
    <div className="card" style={{ marginTop: '24px' }}>
      <h2>Results</h2>
      <p className="results-count">
        {results.length} stock{results.length !== 1 ? 's' : ''} matched your filters
      </p>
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
  )
}

export default ResultsTable