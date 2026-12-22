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

I built and deployed a full-stack web app that screens the largest US companies by price, volume, valuation, dividends and earnings, using live market data. The React frontend talks to an Express REST API that I designed. The main engineering challenge was getting reliable data on free infrastructure. Alpha Vantage's free tier allows only **25 API calls a day**, but a full refresh of 20 stocks needs 40. On top of that, the free API host sleeps when idle and loses its memory on every wake-up. I solved this by separating data collection from serving. A **scheduled GitHub Actions job** refreshes the most out-of-date data once a day within a tracked call budget, and publishes a JSON snapshot. The API loads that snapshot on startup, so it wakes instantly and never spends API quota. If no snapshot can be loaded, it falls back to built-in sample data and the page says so.

**[Try the live demo →](https://stock-screener-eight-pi.vercel.app)**
<sub>The API runs on Render's free tier, so the first request after a quiet period can take up to a minute while it wakes up.</sub>

## At a glance

| | |
|---|---|
| **Filters** | 7 combinable filters: price range, volume, P/E, dividend yield, EPS, market cap |
| **Data pipeline** | Daily GitHub Actions job, about 23 Alpha Vantage calls/day, under the 25/day and 5/minute limits |
| **Screen speed** | Served from memory; the API never calls Alpha Vantage |
| **Testing** | 37 unit tests, including a 14-day simulation of API usage |
| **CI** | GitHub Actions runs the tests, lint and build on every push |
| **Hosting** | Frontend on Vercel, API on Render |

<p align="center">
  <img src="docs/screenshot.png" alt="Stock Screener screenshot" width="600">
</p>

## Features

- **Seven combinable filters:** price range, daily volume, P/E ratio, dividend yield, EPS and market cap
- **Market data pipeline:** daily quotes merged with company fundamentals for each stock
- **Instant results:** screens run against data held in memory, so a screen never waits on the API
- **Input validation:** the API validates every filter and returns clear `4xx` errors
- **Built for the free API tier:** a call budget keeps the data job inside Alpha Vantage's 25 requests/day and 5/minute limits
- **Built for free hosting:** the API wakes from sleep instantly, and the page warms it up as soon as it opens
- **Always works:** if live data is unavailable, the app serves sample data and tells the user
- **Mock data mode:** develop and demo offline without an API key
- **Responsive UI:** human-readable formatting for market caps, percentages and timestamps

## Tech Stack

| Layer    | Technology                                   |
| -------- | -------------------------------------------- |
| Frontend | React 19, Vite, CSS                          |
| Backend  | Node.js, Express 5, Axios                    |
| Data     | Alpha Vantage (`GLOBAL_QUOTE`, `OVERVIEW`)   |
| Testing  | Node's built-in test runner (`node:test`)    |
| CI       | GitHub Actions (lint, build, test, daily data job) |
| Hosting  | Vercel (frontend), Render (API)              |

## Architecture

```
  Once a day                                         On every request
  ──────────                                         ────────────────
┌──────────────────────────┐                      ┌──────────────┐
│ GitHub Actions           │                      │ React client │
│ update-data.yml          │                      │ (Vercel)     │
│                          │                      └──────┬───────┘
│ scripts/updateSnapshot.js│                             │ POST /api/stocks/screen
│   stockCache.js          │                             ▼
│   lib/refreshPlan.js     │                      ┌─────────────────────────┐
│   lib/requestBudget.js   │                      │ Express API (Render)    │
│   alphaVantage.js ───────┼──▶ Alpha Vantage     │                         │
└────────────┬─────────────┘                      │  routes/stocks.js       │
             │ publishes                          │  lib/filters.js         │
             ▼                                    │  snapshotSource.js      │
   stocks.json on the `data` branch ─────────────▶│   (falls back to sample │
                                    loaded on     │    data if unavailable) │
                                    startup and   └─────────────────────────┘
                                    every 30 min
```

### Design decisions

- **Collect data separately from serving it.** Render's free tier puts the API to sleep when idle and wipes its memory on every wake-up. If the API fetched its own data, each wake-up would spend the day's 25 calls again and leave later visitors with nothing. Instead, a scheduled job does all the fetching and publishes a snapshot, and the API only reads it. Wake-ups are instant and cost no API calls.
- **Budgeted, prioritised refreshes.** A full reload of 20 stocks needs 40 calls, but the free tier allows 25 a day. Instead of reloading everything, each daily run:
  - refreshes prices daily and fundamentals weekly, since P/E and EPS rarely change;
  - paces calls within the 5-per-minute limit (`lib/requestBudget.js`);
  - spends calls on the most important data first: missing prices, then missing fundamentals, then the oldest data (`lib/refreshPlan.js`);
  - updates stocks one at a time, so a run cut short by the limit never loses data.

  Steady state is about 23 calls a day. On a fresh start, every price loads on day one and the fundamentals fill in over the next few days.
- **Fail loudly, degrade gracefully.** The job tells an invalid API key apart from throttling and fails visibly in GitHub Actions for either one, while keeping the last good snapshot. The API keeps its last good snapshot when a reload fails, and serves labelled sample data if it has never loaded one. Alpha Vantage's own error messages can contain the API key, so they are never logged.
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
cp .env.example .env
npm run dev
```

With no further setup, the API loads the published snapshot, or sample data if it can't reach it. To build your own snapshot from live data, add your `ALPHA_VANTAGE_API_KEY` to `server/.env`, run `npm run update-data`, and set `SNAPSHOT_URL=.cache/stocks.json`.

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `SNAPSHOT_URL` | the `data` branch's `stocks.json` | Where the API loads data from (URL or file path) |
| `USE_MOCK_DATA` | `false` | Always serve the bundled sample data |
| `CORS_ORIGIN` | all origins | Comma-separated allowed frontend origins |
| `PORT` | `5000` | API port |
| `ALPHA_VANTAGE_API_KEY` | none | Data job only: your API key |
| `ALPHA_VANTAGE_DAILY_LIMIT` | `25` | Data job only: calls allowed per run |
| `ALPHA_VANTAGE_PER_MINUTE_LIMIT` | `5` | Data job only: calls allowed per minute |

### Daily data job

`.github/workflows/update-data.yml` runs on weekdays after the US market closes, and can also be started by hand from the Actions tab. It needs an `ALPHA_VANTAGE_API_KEY` repository secret (Settings → Secrets and variables → Actions). Each run updates `stocks.json` on the `data` branch.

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
| `POST` | `/api/stocks/screen`         | Screen the stock universe with filters        |
| `GET`  | `/api/stocks/quote/:symbol`  | Latest quote for a stock in the universe      |
| `GET`  | `/api/stocks/status`         | Data source (`snapshot` or `sample`) and age  |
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
  "source": "snapshot",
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
    │   ├── snapshotSource.js # Loads the published snapshot for the API
    │   ├── stockCache.js     # Budgeted refresh used by the data job
    │   ├── alphaVantage.js   # Alpha Vantage API client
    │   └── cacheStore.js     # Reads and writes the snapshot file
    ├── scripts/
    │   └── updateSnapshot.js # Daily data job entry point
    ├── mockData.js           # Sample data for fallback and offline development
    └── test/                 # Unit tests
```

## Roadmap

- Sortable result columns
- Expand the stock universe (e.g. the full S&P 500), which would need a premium API plan
- Saved screens and CSV export
- Additional technical indicators (moving averages, RSI)
