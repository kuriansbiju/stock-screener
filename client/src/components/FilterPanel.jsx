const FILTER_FIELDS = [
  { name: 'minPrice', label: 'Min Price ($)', placeholder: 'e.g. 100' },
  { name: 'maxPrice', label: 'Max Price ($)', placeholder: 'e.g. 500' },
  { name: 'minVolume', label: 'Min Daily Volume', placeholder: 'e.g. 5000000' },
  { name: 'maxPERatio', label: 'Max P/E Ratio', placeholder: 'e.g. 30' },
  { name: 'minDividendYield', label: 'Min Dividend Yield (decimal)', placeholder: 'e.g. 0.02 = 2%', step: 'any' },
  { name: 'minEPS', label: 'Min EPS ($)', placeholder: 'e.g. 5', step: 'any' },
  { name: 'minMarketCap', label: 'Min Market Cap ($)', placeholder: 'e.g. 1000000000000' }
]

function FilterPanel({ filters, onFilterChange }) {
  return (
    <section className="card">
      <h2>Filters</h2>
      <div className="filters-grid">
        {FILTER_FIELDS.map(({ name, label, placeholder, step }) => (
          <label key={name} className="filter-label">
            {label}
            <input
              type="number"
              name={name}
              value={filters[name]}
              onChange={onFilterChange}
              placeholder={placeholder}
              step={step}
            />
          </label>
        ))}
      </div>
    </section>
  )
}

export default FilterPanel
