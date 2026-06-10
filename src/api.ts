import type { CryptoQuote, HistoryPoint, NewsArticle, StockQuote } from './types';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export function getStocks() {
  return request<{ source: string; data: StockQuote[] }>('/api/stocks');
}

export function getCrypto() {
  return request<{ source: string; data: CryptoQuote[] }>('/api/crypto');
}

export function getNews() {
  return request<{ source: string; data: NewsArticle[] }>('/api/news');
}

export function getHistory(symbol: string) {
  return request<{ source: string; symbol: string; data: HistoryPoint[] }>(`/api/history/${symbol}`);
}

export function getIndicators(symbol: string) {
  return request<{
    source: string;
    symbol: string;
    data: { sma20: number; sma50: number; rsi14: number; momentum: number };
  }>(`/api/indicators/${symbol}`);
}

export function getSummary(stocks: StockQuote[], crypto: CryptoQuote[], alerts: string[]) {
  return request<{ summary: string }>('/api/summary', {
    method: 'POST',
    body: JSON.stringify({ stocks, crypto, alerts })
  });
}
