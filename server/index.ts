import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import axios from 'axios';
import { z } from 'zod';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const port = Number(process.env.PORT ?? 8787);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

app.use(cors());
app.use(express.json());

const stockSymbols = ['AAPL', 'MSFT', 'NVDA', 'TSLA', 'AMZN'];
const cryptoIds = ['bitcoin', 'ethereum', 'solana', 'chainlink', 'cardano'];

type StockQuote = {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
};

type CryptoQuote = {
  id: string;
  symbol: string;
  name: string;
  price: number;
  changePercent24h: number;
  marketCap: number;
  volume24h: number;
};

const stockFallback: StockQuote[] = [
  { symbol: 'AAPL', price: 212.44, change: 2.58, changePercent: 1.23, volume: 54289120 },
  { symbol: 'MSFT', price: 436.21, change: -3.84, changePercent: -0.87, volume: 23511204 },
  { symbol: 'NVDA', price: 119.63, change: 4.76, changePercent: 4.14, volume: 319482110 },
  { symbol: 'TSLA', price: 182.15, change: -1.9, changePercent: -1.03, volume: 91204188 },
  { symbol: 'AMZN', price: 188.7, change: 1.62, changePercent: 0.87, volume: 40888164 }
];

const cryptoFallback: CryptoQuote[] = [
  { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', price: 68430, changePercent24h: 1.9, marketCap: 1348000000000, volume24h: 30900000000 },
  { id: 'ethereum', symbol: 'ETH', name: 'Ethereum', price: 3642, changePercent24h: -0.8, marketCap: 437000000000, volume24h: 14100000000 },
  { id: 'solana', symbol: 'SOL', name: 'Solana', price: 158.22, changePercent24h: 3.4, marketCap: 73000000000, volume24h: 3200000000 },
  { id: 'chainlink', symbol: 'LINK', name: 'Chainlink', price: 17.61, changePercent24h: 0.6, marketCap: 10600000000, volume24h: 430000000 },
  { id: 'cardano', symbol: 'ADA', name: 'Cardano', price: 0.45, changePercent24h: -1.6, marketCap: 16100000000, volume24h: 351000000 }
];

const newsFallback = [
  {
    title: 'Markets trade mixed as AI infrastructure names hold leadership',
    source: 'Demo Market Desk',
    url: '#',
    publishedAt: new Date().toISOString()
  },
  {
    title: 'Crypto majors steady while traders watch liquidity and ETF flows',
    source: 'Demo Crypto Wire',
    url: '#',
    publishedAt: new Date().toISOString()
  },
  {
    title: 'Portfolio managers rebalance toward quality growth and cash flow',
    source: 'Demo Investing Brief',
    url: '#',
    publishedAt: new Date().toISOString()
  }
];

const historyFallback = Array.from({ length: 32 }, (_, index) => {
  const drift = Math.sin(index / 4) * 4 + index * 0.35;
  return {
    date: new Date(Date.now() - (31 - index) * 86400000).toISOString().slice(0, 10),
    close: Number((188 + drift).toFixed(2))
  };
});

function parseAlphaQuote(symbol: string, payload: unknown): StockQuote | null {
  const quote = z
    .object({
      '05. price': z.string(),
      '09. change': z.string(),
      '10. change percent': z.string(),
      '06. volume': z.string()
    })
    .safeParse((payload as Record<string, unknown>)['Global Quote']);

  if (!quote.success) return null;
  return {
    symbol,
    price: Number(quote.data['05. price']),
    change: Number(quote.data['09. change']),
    changePercent: Number(quote.data['10. change percent'].replace('%', '')),
    volume: Number(quote.data['06. volume'])
  };
}

function sma(values: number[], period: number) {
  if (values.length < period) return null;
  const slice = values.slice(-period);
  return slice.reduce((sum, value) => sum + value, 0) / period;
}

function rsi(values: number[], period = 14) {
  if (values.length <= period) return null;
  const changes = values.slice(1).map((value, index) => value - values[index]);
  const recent = changes.slice(-period);
  const gains = recent.filter((change) => change > 0).reduce((sum, change) => sum + change, 0) / period;
  const losses = Math.abs(recent.filter((change) => change < 0).reduce((sum, change) => sum + change, 0) / period);
  if (losses === 0) return 100;
  const relativeStrength = gains / losses;
  return 100 - 100 / (1 + relativeStrength);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: process.env.ALPHA_VANTAGE_API_KEY ? 'live' : 'demo' });
});

app.get('/api/stocks', async (_req, res) => {
  if (!process.env.ALPHA_VANTAGE_API_KEY) {
    res.json({ source: 'demo', data: stockFallback });
    return;
  }

  try {
    const quotes = await Promise.all(
      stockSymbols.map(async (symbol) => {
        const response = await axios.get('https://www.alphavantage.co/query', {
          params: {
            function: 'GLOBAL_QUOTE',
            symbol,
            apikey: process.env.ALPHA_VANTAGE_API_KEY
          }
        });
        return parseAlphaQuote(symbol, response.data);
      })
    );

    const data = quotes.filter((quote): quote is StockQuote => Boolean(quote));
    res.json({ source: data.length ? 'alpha-vantage' : 'demo', data: data.length ? data : stockFallback });
  } catch {
    res.json({ source: 'demo', data: stockFallback });
  }
});

app.get('/api/crypto', async (_req, res) => {
  try {
    const response = await axios.get('https://api.coingecko.com/api/v3/coins/markets', {
      params: {
        vs_currency: 'usd',
        ids: cryptoIds.join(','),
        order: 'market_cap_desc',
        price_change_percentage: '24h'
      }
    });
    const data = z
      .array(
        z.object({
          id: z.string(),
          symbol: z.string(),
          name: z.string(),
          current_price: z.number(),
          price_change_percentage_24h: z.number().nullable(),
          market_cap: z.number(),
          total_volume: z.number()
        })
      )
      .parse(response.data)
      .map((coin) => ({
        id: coin.id,
        symbol: coin.symbol.toUpperCase(),
        name: coin.name,
        price: coin.current_price,
        changePercent24h: coin.price_change_percentage_24h ?? 0,
        marketCap: coin.market_cap,
        volume24h: coin.total_volume
      }));
    res.json({ source: 'coingecko', data });
  } catch {
    res.json({ source: 'demo', data: cryptoFallback });
  }
});

app.get('/api/news', async (_req, res) => {
  if (!process.env.NEWS_API_KEY) {
    res.json({ source: 'demo', data: newsFallback });
    return;
  }

  try {
    const response = await axios.get('https://newsapi.org/v2/everything', {
      params: {
        q: '(stock market OR cryptocurrency OR bitcoin OR AI stocks)',
        language: 'en',
        sortBy: 'publishedAt',
        pageSize: 8,
        apiKey: process.env.NEWS_API_KEY
      }
    });
    const data = z
      .array(
        z.object({
          title: z.string(),
          url: z.string(),
          publishedAt: z.string(),
          source: z.object({ name: z.string() })
        })
      )
      .parse(response.data.articles)
      .map((article) => ({
        title: article.title,
        source: article.source.name,
        url: article.url,
        publishedAt: article.publishedAt
      }));
    res.json({ source: 'newsapi', data });
  } catch {
    res.json({ source: 'demo', data: newsFallback });
  }
});

app.get('/api/history/:symbol', async (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  if (!process.env.ALPHA_VANTAGE_API_KEY) {
    res.json({ source: 'demo', symbol, data: historyFallback });
    return;
  }

  try {
    const response = await axios.get('https://www.alphavantage.co/query', {
      params: {
        function: 'TIME_SERIES_DAILY',
        symbol,
        outputsize: 'compact',
        apikey: process.env.ALPHA_VANTAGE_API_KEY
      }
    });
    const series = z.record(z.object({ '4. close': z.string() })).safeParse(response.data['Time Series (Daily)']);
    if (!series.success) {
      res.json({ source: 'demo', symbol, data: historyFallback });
      return;
    }
    const data = Object.entries(series.data)
      .slice(0, 40)
      .reverse()
      .map(([date, value]) => ({ date, close: Number(value['4. close']) }));
    res.json({ source: 'alpha-vantage', symbol, data });
  } catch {
    res.json({ source: 'demo', symbol, data: historyFallback });
  }
});

app.get('/api/indicators/:symbol', async (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  const values = historyFallback.map((point) => point.close);
  res.json({
    symbol,
    source: 'computed',
    data: {
      sma20: Number((sma(values, 20) ?? 0).toFixed(2)),
      sma50: Number((sma(values, 30) ?? 0).toFixed(2)),
      rsi14: Number((rsi(values) ?? 0).toFixed(2)),
      momentum: Number((values.at(-1)! - values.at(-8)!).toFixed(2))
    }
  });
});

app.post('/api/summary', (req, res) => {
  const body = z
    .object({
      stocks: z.array(z.object({ symbol: z.string(), changePercent: z.number() })),
      crypto: z.array(z.object({ symbol: z.string(), changePercent24h: z.number() })),
      alerts: z.array(z.string()).default([])
    })
    .parse(req.body);

  const bestStock = [...body.stocks].sort((a, b) => b.changePercent - a.changePercent)[0];
  const weakestStock = [...body.stocks].sort((a, b) => a.changePercent - b.changePercent)[0];
  const cryptoBreadth = body.crypto.filter((coin) => coin.changePercent24h > 0).length;
  const alertText = body.alerts.length ? `Active alerts: ${body.alerts.join('; ')}.` : 'No active alert triggers are firing.';

  res.json({
    summary: `${bestStock?.symbol ?? 'Stocks'} leads the equity watchlist while ${weakestStock?.symbol ?? 'laggards'} trails. Crypto breadth is ${cryptoBreadth}/${body.crypto.length} positive over 24h. ${alertText} Risk posture is balanced: monitor trend confirmation before adding exposure.`
  });
});

async function start() {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(root, 'dist')));
    app.get('*', (_req, res) => res.sendFile(path.join(root, 'dist', 'index.html')));
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      root,
      appType: 'spa',
      server: { middlewareMode: true }
    });
    app.use(vite.middlewares);
  }

  app.listen(port, () => {
    console.log(`Dashboard listening on http://localhost:${port}`);
  });
}

void start();
