# AI Stock & Crypto Analytics Dashboard

A React + TypeScript dashboard for tracking stocks, crypto markets, portfolio performance, market news, technical indicators, alerts, and AI-style market summaries.

## Features

- Live stock quote support through Alpha Vantage
- Crypto market tracking through CoinGecko
- Market news through NewsAPI
- Portfolio management with value and profit/loss tracking
- Configurable price alerts
- AI-style market summary endpoint
- Price trend chart with technical indicators
- Local demo authentication gate
- Demo data fallbacks when API keys are not configured

## Tech Stack

- React 19
- TypeScript
- Vite
- Express
- Chart.js
- Lucide React
- Alpha Vantage API
- CoinGecko API
- NewsAPI

## Getting Started

Install dependencies:

```bash
npm install
```

Create a local environment file:

```bash
cp .env.example .env
```

Add your API keys to `.env`:

```bash
ALPHA_VANTAGE_API_KEY=your_alpha_vantage_key
NEWS_API_KEY=your_newsapi_key
PORT=8787
```

Run the dashboard:

```bash
npm run dev
```

Open:

```text
http://localhost:8787
```

## Scripts

```bash
npm run dev      # Start the Express + Vite development server
npm run build    # Type-check and build production assets
npm run start    # Serve the production build
npm run preview  # Preview the Vite build
```

## API Behavior

The server keeps API keys out of the browser and exposes local endpoints under `/api`.

- `/api/stocks` fetches Alpha Vantage stock quotes or returns demo data
- `/api/crypto` fetches CoinGecko market data
- `/api/news` fetches NewsAPI articles or returns demo data
- `/api/history/:symbol` returns price history
- `/api/indicators/:symbol` returns computed indicators
- `/api/summary` returns an AI-style market summary

## Notes

CoinGecko data can work without a key. Alpha Vantage and NewsAPI require keys for live data. If keys are missing or an upstream request fails, the app falls back to demo data so the dashboard remains usable.
