import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Line } from 'react-chartjs-2';
import {
  Activity,
  Bell,
  Bot,
  Briefcase,
  Coins,
  LogIn,
  LogOut,
  Newspaper,
  Plus,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet
} from 'lucide-react';
import { getCrypto, getHistory, getIndicators, getNews, getStocks, getSummary } from './api';
import { defaultAlerts, defaultPortfolio, readStored, writeStored } from './storage';
import type { AlertRule, CryptoQuote, HistoryPoint, NewsArticle, PortfolioItem, StockQuote } from './types';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

function cls(...values: Array<string | false | undefined>) {
  return values.filter(Boolean).join(' ');
}

function changeClass(value: number) {
  return value >= 0 ? 'positive' : 'negative';
}

function evaluateAlerts(alerts: AlertRule[], quotes: Map<string, number>) {
  return alerts
    .filter((alert) => alert.enabled)
    .filter((alert) => {
      const price = quotes.get(alert.symbol);
      if (!price) return false;
      return alert.direction === 'above' ? price >= alert.target : price <= alert.target;
    })
    .map((alert) => `${alert.symbol} is ${alert.direction} ${currency.format(alert.target)}`);
}

function App() {
  const [authed, setAuthed] = useState(() => localStorage.getItem('auth') === 'true');
  const [stocks, setStocks] = useState<StockQuote[]>([]);
  const [crypto, setCrypto] = useState<CryptoQuote[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [indicators, setIndicators] = useState({ sma20: 0, sma50: 0, rsi14: 0, momentum: 0 });
  const [summary, setSummary] = useState('Loading market summary...');
  const [selectedSymbol, setSelectedSymbol] = useState('AAPL');
  const [portfolio, setPortfolio] = useState(() => readStored<PortfolioItem[]>('portfolio', defaultPortfolio));
  const [alerts, setAlerts] = useState(() => readStored<AlertRule[]>('alerts', defaultAlerts));
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState('demo');

  const quotes = useMemo(() => {
    const stockMap = stocks.map((item) => [item.symbol, item.price] as const);
    const cryptoMap = crypto.map((item) => [item.symbol, item.price] as const);
    return new Map([...stockMap, ...cryptoMap]);
  }, [stocks, crypto]);

  const triggeredAlerts = useMemo(() => {
    return evaluateAlerts(alerts, quotes);
  }, [alerts, quotes]);

  const portfolioRows = useMemo(() => {
    return portfolio.map((item) => {
      const price = quotes.get(item.symbol) ?? item.averageCost;
      const value = price * item.quantity;
      const cost = item.averageCost * item.quantity;
      return { ...item, price, value, gain: value - cost, gainPercent: ((value - cost) / cost) * 100 };
    });
  }, [portfolio, quotes]);

  const portfolioValue = portfolioRows.reduce((sum, item) => sum + item.value, 0);
  const portfolioGain = portfolioRows.reduce((sum, item) => sum + item.gain, 0);

  async function refresh() {
    setLoading(true);
    try {
      const [stockResponse, cryptoResponse, newsResponse, historyResponse, indicatorResponse] = await Promise.all([
        getStocks(),
        getCrypto(),
        getNews(),
        getHistory(selectedSymbol),
        getIndicators(selectedSymbol)
      ]);
      setStocks(stockResponse.data);
      setCrypto(cryptoResponse.data);
      setNews(newsResponse.data);
      setHistory(historyResponse.data);
      setIndicators(indicatorResponse.data);
      setSource([stockResponse.source, cryptoResponse.source, newsResponse.source].join(' / '));
      const freshQuotes = new Map([
        ...stockResponse.data.map((item) => [item.symbol, item.price] as const),
        ...cryptoResponse.data.map((item) => [item.symbol, item.price] as const)
      ]);
      const summaryResponse = await getSummary(stockResponse.data, cryptoResponse.data, evaluateAlerts(alerts, freshQuotes));
      setSummary(summaryResponse.summary);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authed) void refresh();
  }, [authed, selectedSymbol]);

  useEffect(() => writeStored('portfolio', portfolio), [portfolio]);
  useEffect(() => writeStored('alerts', alerts), [alerts]);

  if (!authed) {
    return (
      <main className="login">
        <section className="login-panel">
          <div className="brand-mark">
            <Activity size={34} />
          </div>
          <h1>AI Stock & Crypto Analytics Dashboard</h1>
          <p>Track equities, crypto, portfolio exposure, alerts, market news, and generated market summaries from one operating screen.</p>
          <button
            className="primary-action"
            onClick={() => {
              localStorage.setItem('auth', 'true');
              setAuthed(true);
            }}
          >
            <LogIn size={18} />
            Enter dashboard
          </button>
          <div className="security-note">
            <ShieldCheck size={16} />
            Local demo authentication. API keys stay server-side in .env.
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <Activity />
          <span>QuantAI</span>
        </div>
        <nav>
          <a className="active" href="#markets"><TrendingUp size={17} /> Markets</a>
          <a href="#portfolio"><Briefcase size={17} /> Portfolio</a>
          <a href="#alerts"><Bell size={17} /> Alerts</a>
          <a href="#news"><Newspaper size={17} /> News</a>
        </nav>
        <button
          className="ghost-action"
          onClick={() => {
            localStorage.removeItem('auth');
            setAuthed(false);
          }}
        >
          <LogOut size={17} />
          Sign out
        </button>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Live analytics workspace</p>
            <h1>Market command center</h1>
          </div>
          <div className="topbar-actions">
            <span className="data-source">{source}</span>
            <button className="icon-button" aria-label="Refresh data" onClick={refresh}>
              <RefreshCw className={cls(loading && 'spin')} size={18} />
            </button>
          </div>
        </header>

        <section className="metric-grid">
          <MetricCard icon={<Wallet />} label="Portfolio value" value={currency.format(portfolioValue)} tone="green" />
          <MetricCard icon={<TrendingUp />} label="Total P/L" value={currency.format(portfolioGain)} tone={portfolioGain >= 0 ? 'green' : 'red'} />
          <MetricCard icon={<Coins />} label="Crypto breadth" value={`${crypto.filter((coin) => coin.changePercent24h > 0).length}/${crypto.length || 0}`} tone="blue" />
          <MetricCard icon={<Bell />} label="Triggered alerts" value={String(triggeredAlerts.length)} tone={triggeredAlerts.length ? 'amber' : 'blue'} />
        </section>

        <section className="main-grid">
          <section id="markets" className="panel chart-panel">
            <div className="panel-header">
              <div>
                <h2>Price trend</h2>
                <p>{selectedSymbol} daily closes with computed indicators</p>
              </div>
              <select value={selectedSymbol} onChange={(event) => setSelectedSymbol(event.target.value)}>
                {stocks.map((stock) => <option key={stock.symbol}>{stock.symbol}</option>)}
              </select>
            </div>
            <div className="chart-wrap">
              <Line
                data={{
                  labels: history.map((point) => point.date.slice(5)),
                  datasets: [
                    {
                      label: selectedSymbol,
                      data: history.map((point) => point.close),
                      borderColor: '#147c6d',
                      backgroundColor: 'rgba(20, 124, 109, 0.14)',
                      fill: true,
                      tension: 0.35,
                      pointRadius: 0
                    }
                  ]
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: {
                    x: { grid: { display: false }, ticks: { maxTicksLimit: 6 } },
                    y: { grid: { color: '#e6ecf0' } }
                  }
                }}
              />
            </div>
            <div className="indicator-row">
              <Indicator label="SMA 20" value={currency.format(indicators.sma20)} />
              <Indicator label="SMA 50" value={currency.format(indicators.sma50)} />
              <Indicator label="RSI 14" value={indicators.rsi14.toFixed(1)} />
              <Indicator label="Momentum" value={indicators.momentum.toFixed(2)} />
            </div>
          </section>

          <section className="panel ai-panel">
            <div className="panel-header compact">
              <h2><Bot size={19} /> AI market summary</h2>
            </div>
            <p>{summary}</p>
            <div className="alert-list">
              {triggeredAlerts.length ? triggeredAlerts.map((alert) => <span key={alert}>{alert}</span>) : <span>No active triggers</span>}
            </div>
          </section>
        </section>

        <section className="market-lists">
          <QuoteTable title="Stocks" rows={stocks.map((stock) => ({
            key: stock.symbol,
            name: stock.symbol,
            price: currency.format(stock.price),
            change: stock.changePercent,
            meta: compact.format(stock.volume)
          }))} />
          <QuoteTable title="Crypto" rows={crypto.map((coin) => ({
            key: coin.symbol,
            name: `${coin.name} ${coin.symbol}`,
            price: currency.format(coin.price),
            change: coin.changePercent24h,
            meta: compact.format(coin.marketCap)
          }))} />
        </section>

        <section className="lower-grid">
          <section id="portfolio" className="panel">
            <PanelTitle icon={<Briefcase />} title="Portfolio" action={<button className="mini-button" onClick={() => setPortfolio([...portfolio, { symbol: 'MSFT', type: 'stock', quantity: 1, averageCost: 420 }])}><Plus size={15} /> Add</button>} />
            <div className="table">
              {portfolioRows.map((item) => (
                <div className="table-row" key={`${item.type}-${item.symbol}`}>
                  <span>{item.symbol}</span>
                  <span>{item.quantity}</span>
                  <span>{currency.format(item.value)}</span>
                  <span className={changeClass(item.gain)}>{item.gainPercent.toFixed(2)}%</span>
                </div>
              ))}
            </div>
          </section>

          <section id="alerts" className="panel">
            <PanelTitle icon={<Bell />} title="Alerts" action={<button className="mini-button" onClick={() => setAlerts([...alerts, { id: globalThis.crypto.randomUUID(), symbol: 'AAPL', direction: 'above', target: 220, enabled: true }])}><Plus size={15} /> Add</button>} />
            <div className="alert-editor">
              {alerts.map((alert) => (
                <label className="alert-rule" key={alert.id}>
                  <input
                    type="checkbox"
                    checked={alert.enabled}
                    onChange={(event) => setAlerts(alerts.map((item) => item.id === alert.id ? { ...item, enabled: event.target.checked } : item))}
                  />
                  <span>{alert.symbol}</span>
                  <select
                    value={alert.direction}
                    onChange={(event) => setAlerts(alerts.map((item) => item.id === alert.id ? { ...item, direction: event.target.value as AlertRule['direction'] } : item))}
                  >
                    <option value="above">above</option>
                    <option value="below">below</option>
                  </select>
                  <input
                    type="number"
                    value={alert.target}
                    onChange={(event) => setAlerts(alerts.map((item) => item.id === alert.id ? { ...item, target: Number(event.target.value) } : item))}
                  />
                </label>
              ))}
            </div>
          </section>

          <section id="news" className="panel news-panel">
            <PanelTitle icon={<Newspaper />} title="Market news" />
            {news.map((article) => (
              <a href={article.url} className="news-item" key={article.title} target="_blank" rel="noreferrer">
                <span>{article.title}</span>
                <small>{article.source}</small>
              </a>
            ))}
          </section>
        </section>
      </section>
    </main>
  );
}

function MetricCard({ icon, label, value, tone }: { icon: ReactNode; label: string; value: string; tone: string }) {
  return (
    <article className={cls('metric-card', tone)}>
      <div>{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function Indicator({ label, value }: { label: string; value: string }) {
  return (
    <div className="indicator">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function QuoteTable({ title, rows }: { title: string; rows: Array<{ key: string; name: string; price: string; change: number; meta: string }> }) {
  return (
    <section className="panel quote-panel">
      <PanelTitle icon={title === 'Stocks' ? <TrendingUp /> : <Coins />} title={title} />
      {rows.map((row) => (
        <div className="quote-row" key={row.key}>
          <div>
            <strong>{row.name}</strong>
            <small>{row.meta}</small>
          </div>
          <span>{row.price}</span>
          <span className={changeClass(row.change)}>
            {row.change >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {row.change.toFixed(2)}%
          </span>
        </div>
      ))}
    </section>
  );
}

function PanelTitle({ icon, title, action }: { icon: ReactNode; title: string; action?: ReactNode }) {
  return (
    <div className="panel-title">
      <h2>{icon}{title}</h2>
      {action}
    </div>
  );
}

export { App };
