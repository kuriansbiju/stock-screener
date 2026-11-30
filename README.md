# Full-Stack Stock Screener

**React · Node.js · Express · Alpha Vantage API · the 20 largest US stocks**

<p>
  <a href="https://github.com/kuriansbiju/stock-screener/actions/workflows/ci.yml"><img src="https://github.com/kuriansbiju/stock-screener/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB" alt="React">
  <img src="https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/Express-000000?logo=express&logoColor=white" alt="Express">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/GitHub%20Actions-2088FF?logo=githubactions&logoColor=white" alt="GitHub Actions">
  <img src="https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white" alt="Vercel">
  <img src="https://img.shields.io/badge/Render-46E3B7?logo=render&logoColor=black" alt="Render">
</p>

I built and deployed a full-stack web app that screens the largest US companies by price, volume, valuation, dividends and earnings, using live market data. The React frontend talks to an Express REST API that I designed. The main engineering challenge was the data source: Alpha Vantage's free tier allows only **25 API calls a day**, but a full refresh of 20 stocks needs 40. I solved this with a **budgeted background cache**. It tracks every call against rolling daily and per-minute limits, prioritises the most out-of-date data, and saves its state to disk across restarts. As a result, screens return instantly without ever going over the quota.

**[Try the live demo →](https://stock-screener-eight-pi.vercel.app)**
<sub>The API runs on Render's free tier, so the first request after a quiet period can take up to a minute while it wakes up.</sub>

## At a glance

| | |
|---|---|
| **Filters** | 7 combinable filters: price range, volume, P/E, dividend yield, EPS, market cap |
| **API usage** | About 23 calls/day, kept under the 25/day and 5/minute free-tier limits |
| **Screen speed** | Served from memory, with no API call per request |
| **Testing** | 26 unit tests, including a 14-day simulation of API usage |
| **CI** | GitHub Actions runs the tests, lint and build on every push |
| **Hosting** | Frontend on Vercel, API on Render |

<p align="center">
  <img src="docs/screenshot.png" alt="Stock Screener screenshot" width="600">
</p>

## Features

- **Seven combinable filters:** price range, daily volume, P/E ratio, dividend yield, EPS and market cap
- **Live market data:** real-time quotes merged with company fundamentals for each stock
- **Instant results:** screens run against an in-memory cache, so a screen never waits on the API
- **Input validation:** the API validates every filter and returns clear `4xx` errors
- **Built for the free API tier:** a call budget keeps the app inside Alpha Vantage's 25 requests/day and 5/minute limits
- **Survives restarts:** the cache and call history are saved to disk, so a restart doesn't re-spend the day's quota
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
| Hosting  | Vercel (frontend), Render (API)              |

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

- **Background cache instead of per-request fetching.** Screen requests are served from memory in milliseconds and never call the API.
- **Budgeted, prioritised refreshes.** The free tier allows 25 calls/day, but a full reload of 20 stocks needs 40. Instead of reloading everything, the cache:
  - refreshes prices daily and fundamentals weekly, since P/E and EPS rarely change;
  - tracks every call in a rolling 24-hour and 1-minute window (`lib/requestBudget.js`);
  - spends calls on the most important data first: missing prices, then missing fundamentals, then the oldest data (`lib/refreshPlan.js`);
  - updates stocks one at a time, so a refresh cut short by the limit never loses data.

  Steady state is about 23 calls/day. On a fresh start, every price loads on day one and the fundamentals fill in over the next few days.
- **Fail-safe API usage.** If Alpha Vantage reports throttling, the refresh stops for the day. After repeated network errors it pauses until the next cycle. A ticker that returns no data isn't retried until its data would be due anyway.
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

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `ALPHA_VANTAGE_API_KEY` | none | Your API key |
| `USE_MOCK_DATA` | `false` | Serve bundled sample data instead of calling the API |
| `ALPHA_VANTAGE_DAILY_LIMIT` | `25` | Calls allowed per rolling 24 hours |
| `ALPHA_VANTAGE_PER_MINUTE_LIMIT` | `5` | Calls allowed per minute |
| `CACHE_FILE` | `server/.cache/stocks.json` | Where the cache is saved between restarts |
| `CORS_ORIGIN` | all origins | Comma-separated allowed frontend origins |
| `PORT` | `5000` | API port |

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
| `GET`  | `/api/stocks/quote/:symbol`  | Quote for one ticker (cached when fresh)      |
| `GET`  | `/api/stocks/cache/status`   | Cache freshness and remaining API calls       |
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
    ├── lib/
    │   ├── filters.js       # Filter parsing & matching
    │   ├── requestBudget.js # Rolling per-day / per-minute call limits
    │   └── refreshPlan.js   # Decides which data to refresh next
    ├── services/
    │   ├── alphaVantage.js  # Alpha Vantage API client
    │   ├── stockCache.js    # Budgeted background refresh + cache
    │   └── cacheStore.js    # Saves the cache to disk
    ├── mockData.js          # Sample data for offline development
    └── test/                # Unit tests
```

## Roadmap

- Sortable result columns
- Expand the stock universe (e.g. the full S&P 500) with a persistent cache such as Redis
- Saved screens and CSV export
- Additional technical indicators (moving averages, RSI)
