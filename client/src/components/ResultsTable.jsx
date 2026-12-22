const formatMarketCap = (value) => {
  if (value == null) return '—'
  if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`
  if (value >= 1e9) return `$${(value / 1e9).toFixed(1)}B`
  if (value >= 1e6) return `$${(value / 1e6).toFixed(1)}M`
  return `$${value.toLocaleString()}`
}

const formatPercent = (value) => (value == null ? '—' : `${(value * 100).toFixed(2)}%`)
const formatNumber = (value, digits = 2) => (value == null ? '—' : value.toFixed(digits))

function ResultsTable({ results, loading, slow, dataSource, hasSearched, error, lastUpdated }) {
  if (loading) {
    return (
      <div className="card results-card">
        <p className="loading-text">
          {slow ? (
            <>
              Waking up the server…<br />
              <small>It sleeps when idle on free hosting, so the first request can take up to a minute.</small>
            </>
          ) : 'Screening stocks…'}
        </p>
      </div>
    )
  }

  if (error) {
    return <p className="error-message" role="alert">{error}</p>
  }

  if (hasSearched && results.length === 0) {
    return (
      <div className="card results-card">
        <p className="no-results">No stocks matched your filters. Try relaxing your criteria.</p>
      </div>
    )
  }

  if (results.length === 0) return null

  return (
    <section className="card results-card">
      <h2>Results</h2>
      {(dataSource === 'sample' || dataSource === 'mock') && (
        <p className="sample-notice">
          Live market data is unavailable right now, so these results use built-in sample data.
        </p>
      )}
      <p className="results-count">
        {results.length} stock{results.length !== 1 ? 's' : ''} matched your filters
        {lastUpdated && (
          <span className="last-updated"> · Data as of {new Date(lastUpdated).toLocaleString()}</span>
        )}
      </p>
      <div className="table-wrapper">
        <table className="results-table">
          <thead>
            <tr>
              <th>Symbol</th>
              <th>Price</th>
              <th>Change</th>
              <th>Volume</th>
              <th>Market Cap</th>
              <th>P/E</th>
              <th>Div Yield</th>
              <th>EPS</th>
            </tr>
          </thead>
          <tbody>
            {results.map(stock => (
              <tr key={stock.symbol}>
                <td className="symbol-cell" title={stock.name || undefined}>{stock.symbol}</td>
                <td>${formatNumber(stock.price)}</td>
                <td className={stock.change >= 0 ? 'change-positive' : 'change-negative'}>
                  {stock.change >= 0 ? '+' : ''}{formatNumber(stock.change)}
                </td>
                <td>{stock.volume?.toLocaleString() ?? '—'}</td>
                <td>{formatMarketCap(stock.marketCap)}</td>
                <td>{formatNumber(stock.peRatio, 1)}</td>
                <td>{formatPercent(stock.dividendYield)}</td>
                <td>{formatNumber(stock.eps)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default ResultsTable
