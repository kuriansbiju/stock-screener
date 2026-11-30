# Stock Screener

[![CI](https://github.com/kuriansbiju/stock-screener/actions/workflows/ci.yml/badge.svg)](https://github.com/kuriansbiju/stock-screener/actions/workflows/ci.yml)

A full-stack web app for screening the 20 largest US stocks by price, volume, valuation, dividends and earnings. It uses live market data from the [Alpha Vantage API](https://www.alphavantage.co/).

![Stock Screener screenshot](docs/screenshot.png)

## Features

- **Seven combinable filters:** price range, daily volume, P/E ratio, dividend yield, EPS and market cap
- **Live market data:** real-time quotes merged with company fundamentals for each stock
- **Instant results:** screens run against an in-memory cache that refreshes in the background every hour
- **Input validation:** the API validates every filter and returns clear `4xx` errors
- **Rate-limit aware:** detects Alpha Vantage throttling, stops the refresh early and keeps the last good data
- **Mock data mode:** develop and demo offline without spending API quota
- **Responsive UI:** human-readable formatting for market caps, percentages and timestamps

## Tech Stack

| Layer    | Technology                                   |
| -------- | -------------------------------------------- |
| Frontend | React 19, Vite, CSS                          |
| Backend  | Node.js, Express 5, Axios                    |
| Data     | Alpha Vantage (`GLOBAL_QUOTE`, `OVERVIEW`)   |
| Testing  | Node's built-in test runner (`node:test`)    |
| CI       | GitHub Actions (lint, build, test)           |
| Hosting  | Render (API)                                 |

## Architecture

```
┌──────────────┐   POST /api/stocks/screen   ┌────────────────────────────┐
│ React client │ ──────────────────────────▶ │ Express API                │
│  (Vite)      │ ◀────────────────────────── │                            │
└──────────────┘      filtered results       │  routes/stocks.js          │
                                             │      │                     │
                                             │      ▼                     │
                                             │  lib/filters.js  (pure)    │
                                             │  services/stockCache.js ◀──┼── hourly refresh
                                             │      │                     │
                                             │      ▼                     │
                                             │  services/alphaVantage.js ─┼──▶ Alpha Vantage API
                                             └────────────────────────────┘
```

### Design decisions

- **Background cache instead of per-request fetching.** The Alpha Vantage free tier is heavily rate limited, and loading 20 stocks takes several minutes. The server fetches the stock universe in the background and keeps it in memory, so a screen request responds in milliseconds and doesn't use API quota.
- **Pure filtering module.** All screening logic lives in `server/lib/filters.js` and does no I/O, so it is easy to unit test and extend. Adding a filter is a one-line entry in `FILTER_DEFS`.
- **Missing data excludes a stock.** If a filter is active and a stock has no value for that field (for example, no dividend), the stock is excluded rather than silently passing.

## Getting Started

### Prerequisites

- Node.js 20+
- A free [Alpha Vantage API key](https://www.alphavantage.co/support/#api-key). You can skip this if you use mock data.

### 1. Start the API

```bash
cd server
npm install
cp .env.example .env   # then add your ALPHA_VANTAGE_API_KEY
npm run dev
```

To run without an API key, set `USE_MOCK_DATA=true` in `server/.env`.

### 2. Start the frontend

```bash
cd client
npm install
cp .env.example .env   # points the UI at http://localhost:5000
npm run dev
```

Open http://localhost:5173.

### Running tests

```bash
cd server && npm test
cd client && npm run lint
```

## API Reference

| Method | Endpoint                     | Description                                   |
| ------ | ---------------------------- | --------------------------------------------- |
| `POST` | `/api/stocks/screen`         | Screen the cached universe with filters       |
| `GET`  | `/api/stocks/quote/:symbol`  | Live quote for a single ticker                |
| `GET`  | `/api/stocks/cache/status`   | Cache size, freshness and refresh state       |
| `GET`  | `/`                          | Health check                                  |

**Example request**

```bash
curl -X POST http://localhost:5000/api/stocks/screen \
  -H "Content-Type: application/json" \
  -d '{"filters": {"maxPERatio": 20, "minDividendYield": 0.02}}'
```

**Example response**

```json
{
  "total": 4,
  "universeSize": 20,
  "lastUpdated": "2026-11-30T16:07:11.170Z",
  "stocks": [
    { "symbol": "JPM", "price": 198.4, "peRatio": 11.8, "dividendYield": 0.0235, "eps": 16.23, "...": "..." }
  ]
}
```

Supported filters: `minPrice`, `maxPrice`, `minVolume`, `minChange`, `maxPERatio`, `minDividendYield`, `minEPS`, `minMarketCap`.

## Project Structure

```
stock-screener/
├── client/                  # React frontend
│   └── src/
│       ├── App.jsx          # State, API calls, layout
│       └── components/      # FilterPanel, ResultsTable
└── server/                  # Express API
    ├── index.js             # App setup, CORS, error handling
    ├── routes/stocks.js     # HTTP endpoints
    ├── lib/filters.js       # Filter parsing & matching (pure, tested)
    ├── services/
    │   ├── alphaVantage.js  # Alpha Vantage API client
    │   └── stockCache.js    # Background refresh + in-memory cache
    ├── mockData.js          # Sample data for offline development
    └── test/                # Unit tests
```

## Roadmap

- Sortable result columns
- Expand the stock universe (e.g. the full S&P 500) with a persistent cache such as Redis
- Saved screens and CSV export
- Additional technical indicators (moving averages, RSI)
