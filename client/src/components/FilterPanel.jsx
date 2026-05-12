function FilterPanel({ filters, onFilterChange }) {
  return (
    <div className="card">
      <h2>Filters</h2>
      <div className="filters-grid">

        <label className="filter-label">
          Min Price ($)
          <input type="number" name="minPrice" value={filters.minPrice}
            onChange={onFilterChange} placeholder="e.g. 100" />
        </label>

        <label className="filter-label">
          Max Price ($)
          <input type="number" name="maxPrice" value={filters.maxPrice}
            onChange={onFilterChange} placeholder="e.g. 500" />
        </label>

        <label className="filter-label">
          Max P/E Ratio
          <input type="number" name="maxPERatio" value={filters.maxPERatio}
            onChange={onFilterChange} placeholder="e.g. 30" />
        </label>

        <label className="filter-label">
          Min Dividend Yield
          <input type="number" name="minDividendYield" value={filters.minDividendYield}
            onChange={onFilterChange} placeholder="e.g. 0.01" />
        </label>

        <label className="filter-label">
          Min EPS ($)
          <input type="number" name="minEPS" value={filters.minEPS}
            onChange={onFilterChange} placeholder="e.g. 5" />
        </label>

        <label className="filter-label">
          Min Market Cap ($)
          <input type="number" name="minMarketCap" value={filters.minMarketCap}
            onChange={onFilterChange} placeholder="e.g. 1000000000" />
        </label>

      </div>
    </div>
  )
}

export default FilterPanel