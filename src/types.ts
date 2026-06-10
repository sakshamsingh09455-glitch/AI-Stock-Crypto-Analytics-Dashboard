export type StockQuote = {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
};

export type CryptoQuote = {
  id: string;
  symbol: string;
  name: string;
  price: number;
  changePercent24h: number;
  marketCap: number;
  volume24h: number;
};

export type NewsArticle = {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
};

export type HistoryPoint = {
  date: string;
  close: number;
};

export type PortfolioItem = {
  symbol: string;
  type: 'stock' | 'crypto';
  quantity: number;
  averageCost: number;
};

export type AlertRule = {
  id: string;
  symbol: string;
  direction: 'above' | 'below';
  target: number;
  enabled: boolean;
};
