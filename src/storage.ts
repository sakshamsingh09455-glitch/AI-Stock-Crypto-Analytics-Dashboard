import type { AlertRule, PortfolioItem } from './types';

export const defaultPortfolio: PortfolioItem[] = [
  { symbol: 'AAPL', type: 'stock', quantity: 12, averageCost: 185 },
  { symbol: 'NVDA', type: 'stock', quantity: 18, averageCost: 96 },
  { symbol: 'BTC', type: 'crypto', quantity: 0.18, averageCost: 61200 },
  { symbol: 'ETH', type: 'crypto', quantity: 2.4, averageCost: 3310 }
];

export const defaultAlerts: AlertRule[] = [
  { id: '1', symbol: 'NVDA', direction: 'above', target: 118, enabled: true },
  { id: '2', symbol: 'BTC', direction: 'below', target: 65000, enabled: true },
  { id: '3', symbol: 'TSLA', direction: 'above', target: 195, enabled: false }
];

export function readStored<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStored<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}
