# Full-Stack Stock Screener

**React · Node.js · Express · REST API · the 20 largest US stocks**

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

I built and deployed a full-stack web app that screens the largest US companies by price, volume, valuation, dividends and earnings. The React frontend talks to an Express REST API that I designed. The API validates every filter and runs the screening logic in a small, fully unit-tested module, where adding a new filter takes one line. The app is deployed on free hosting, so I designed the frontend around cold starts: it wakes the API as soon as the page opens, and it tells the user what's happening if the first request is slow. The app screens a built-in sample data set of 20 stocks, and the page labels results as sample data.

**[Try the live demo →](https://stock-screener-eight-pi.vercel.app)**
<sub>The API runs on Render's free tier, so the first request after a quiet period can take up to a minute while it wakes up.</sub>

## At a glance

| | |
|---|---|
| **Filters** | 7 combinable filters: price range, volume, P/E, dividend yield, EPS, market cap |
| **API** | Express REST API with input validation and JSON error responses |
| **Data** | Built-in sample data set of the 20 largest US stocks |
| **Testing** | 16 tests covering the filter logic and every API endpoint |
| **CI** | GitHub Actions runs the tests, lint and build on every push |
| **Hosting** | Frontend on Vercel, API on Render |

<p align="center">
  <img src="docs/screenshot.png" alt="Stock Screener screenshot" width="600">
</p>

## Features

- **Seven combinable filters:** price range, daily volume, P/E ratio, dividend yield, EPS and market cap
- **Input validation:** the API validates every filter and returns clear `4xx` errors
- **Handles missing data correctly:** a stock without a value for an active filter, such as no dividend, is excluded instead of silently passing
- **Built for free hosting:** the page wakes the API when it opens and explains slow wake-ups
- **Responsive UI:** works on phones, with readable formatting for market caps and percentages

## Tech Stack

| Layer    | Technology                                   |
| -------- | -------------------------------------------- |
| Frontend | React 19, Vite, CSS                          |
| Backend  | Node.js, Express 5                           |
| Data     | Built-in sample data set (20 stocks)         |
| Testing  | Node's built-in test runner (`node:test`)    |
| CI       | GitHub Actions (lint, build, test)           |
| Hosting  | Vercel (frontend), Render (API)              |

## Architecture

```
┌──────────────┐   POST /api/stocks/screen   ┌─────────────────────────┐
│ React client │ ──────────────────────────▶ │ Express API             │
│  (Vercel)    │ ◀────────────────────────── │  (Render)               │
└──────────────┘      filtered results       │                         │
                                             │  routes/stocks.js       │
                                             │       │                 │
                                             │       ▼                 │
                                             │  lib/filters.js         │
                                             │       │                 │
                                             │       ▼                 │
                                             │  data/sampleStocks.js   │
                                             └─────────────────────────┘
```

### Design decisions

- **Pure filtering module.** All screening logic lives in `server/lib/filters.js` and does no I/O, so it is easy to unit test and extend. Adding a filter is a one-line entry in `FILTER_DEFS`.
- **Missing data excludes a stock.** If a filter is active and a stock has no value for that field, the stock is excluded rather than silently passing.
- **Testable app setup.** `app.js` builds the Express app without starting a server, so the endpoint tests run it on a random port with their own data.
- **Designed for cold starts.** Render's free tier puts the API to sleep when idle. The frontend sends a warm-up request when the page loads and shows a "waking up" message if a screen takes more than a few seconds.

## Getting Started

### Prerequisites

- Node.js 20+

### 1. Start the API

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `PORT` | `5000` | API port |
| `CORS_ORIGIN` | all origins | Comma-separated allowed frontend origins |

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
| `GET`  | `/api/stocks/quote/:symbol`  | Quote for a stock in the universe             |
| `GET`  | `/api/stocks/status`         | Size and source of the data set               |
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
  "source": "sample",
  "stocks": [
    { "symbol": "JPM", "price": 198.4, "peRatio": 11.8, "dividendYield": 0.0235, "eps": 16.23, "...": "..." }
  ]
}
```

Supported filters: `minPrice`, `maxPrice`, `minVolume`, `minChange`, `maxPERatio`, `minDividendYield`, `minEPS`, `minMarketCap`.

## Project Structure

```
stock-screener/
├── client/                    # React frontend
│   └── src/
│       ├── App.jsx            # State, API calls, layout
│       └── components/        # FilterPanel, ResultsTable
└── server/                    # Express API
    ├── index.js               # Starts the server
    ├── app.js                 # App setup, CORS, error handling
    ├── routes/stocks.js       # HTTP endpoints
    ├── lib/filters.js         # Filter parsing & matching
    ├── data/sampleStocks.js   # Sample data set
    └── test/                  # Filter and endpoint tests
```

## Roadmap

- Connect a live market data API
- Sortable result columns
- Saved screens and CSV export
- Additional technical indicators (moving averages, RSI)
