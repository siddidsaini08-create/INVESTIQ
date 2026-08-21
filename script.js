// ═══════════════════════════════════════════
//  InvestIQ — app.js  (Redesigned & Styled)
// ═══════════════════════════════════════════

// ── API Keys ──
// API Keys have been securely moved to the backend .env file

// Auto-detect backend URL (supports Live Server on different ports)
const BACKEND_PORT = 3000;
const API_BASE = (location.port && location.port !== String(BACKEND_PORT))
  ? `http://localhost:${BACKEND_PORT}`
  : '';

// Patch fetch so all /api/ calls always reach the backend, even from Live Server
const _origFetch = window.fetch;
window.fetch = function(url, opts = {}) {
  if (typeof url === 'string' && url.startsWith('/api/')) {
    url = API_BASE + url;
    opts.credentials = opts.credentials || 'include'; // Always send cookies
  }
  return _origFetch.call(this, url, opts);
};

const FINNHUB_BASE_URL = '/api/finnhub';
const YAHOO_CHART_BASE_URL = '/api/yahoo/quote';
let USD_INR_RATE = 83; // Fallback; updated live from /api/exchange-rate

// Fetch live USD/INR rate from backend (cached server-side, refreshes every 30 min)
async function refreshUsdInrRate() {
  try {
    const res = await fetch('/api/exchange-rate');
    if (res.ok) {
      const data = await res.json();
      if (data.rate && data.rate > 0) {
        USD_INR_RATE = data.rate;
        console.log(`💱 USD/INR rate: ₹${USD_INR_RATE}`);
      }
    }
  } catch (e) { /* use cached fallback */ }
}
refreshUsdInrRate();
setInterval(refreshUsdInrRate, 30 * 60 * 1000); // Refresh every 30 minutes
const WATCHLIST_RENDER_LIMIT = 80;
const VISIBLE_QUOTE_LIMIT = 12;
const QUOTE_REFRESH_MS = 15000;
const QUOTE_BATCH_SIZE = 3;
const MARKET_API = {
  indian: { exchanges: ['NS', 'NSE'], suffix: '.NS', sector: 'NSE Equity', currency: 'INR', vol: 0.014 },
  global: { exchanges: ['US'], suffix: '', sector: 'US Equity', currency: 'USD', vol: 0.014 },
};

// ── Custom Cursor Overlay ──
const cur = document.getElementById('cur'), curR = document.getElementById('cur-r');
if (cur && curR) {
  let mx = 0, my = 0, rx = 0, ry = 0;
  let isHovering = false;

  document.addEventListener('mousemove', e => {
    mx = e.clientX;
    my = e.clientY;
    cur.style.transform = `translate3d(calc(${mx}px - 50%), calc(${my}px - 50%), 0) scale(${isHovering ? 2.5 : 1})`;
  });

  (function tc() {
    rx += (mx - rx) * 0.15;
    ry += (my - ry) * 0.15;
    curR.style.transform = `translate3d(calc(${rx}px - 50%), calc(${ry}px - 50%), 0)`;
    requestAnimationFrame(tc);
  })();

  document.addEventListener('mouseover', e => {
    if (e.target.matches('button, a, [onclick], input, .stock-item, .sb-nav-item')) {
      isHovering = true;
      cur.style.transform = `translate3d(calc(${mx}px - 50%), calc(${my}px - 50%), 0) scale(2.5)`;
      curR.style.width = '42px'; curR.style.height = '42px';
      curR.style.borderColor = 'rgba(57,255,20,.55)';
    }
  });

  document.addEventListener('mouseout', e => {
    if (e.target.matches('button, a, [onclick], input, .stock-item, .sb-nav-item')) {
      isHovering = false;
      cur.style.transform = `translate3d(calc(${mx}px - 50%), calc(${my}px - 50%), 0) scale(1)`;
      curR.style.width = '28px'; curR.style.height = '28px';
      curR.style.borderColor = 'rgba(57,255,20,.32)';
    }
  });
}

// ── Market Database ──
const MARKET_DB = {
  indian: [
    { symbol: 'RELIANCE', name: 'Reliance Industries', sector: 'Energy', price: 1350.20, vol: 0.012, cap: '₹19.3L Cr' },
    { symbol: 'TCS', name: 'Tata Consultancy', sector: 'IT', price: 2524.30, vol: 0.010, cap: '₹12.9L Cr' },
    { symbol: 'INFY', name: 'Infosys', sector: 'IT', price: 1292.50, vol: 0.013, cap: '₹7.1L Cr' },
    { symbol: 'HDFCBANK', name: 'HDFC Bank', sector: 'Banking', price: 810.30, vol: 0.009, cap: '₹12.4L Cr' },
    { symbol: 'ICICIBANK', name: 'ICICI Bank', sector: 'Banking', price: 1321.90, vol: 0.011, cap: '₹8.6L Cr' },
    { symbol: 'BAJFINANCE', name: 'Bajaj Finance', sector: 'Finance', price: 924.55, vol: 0.017, cap: '₹4.1L Cr' },
    { symbol: 'ITC', name: 'ITC Ltd', sector: 'FMCG', price: 304.25, vol: 0.008, cap: '₹5.5L Cr' },
    { symbol: 'SBIN', name: 'State Bank of India', sector: 'Banking', price: 1066.70, vol: 0.015, cap: '₹7.2L Cr' },
    { symbol: 'WIPRO', name: 'Wipro', sector: 'IT', price: 492.20, vol: 0.014, cap: '₹2.3L Cr' },
    { symbol: 'AXISBANK', name: 'Axis Bank', sector: 'Banking', price: 1350.80, vol: 0.013, cap: '₹3.4L Cr' },
    { symbol: 'MARUTI', name: 'Maruti Suzuki', sector: 'Auto', price: 13709.0, vol: 0.011, cap: '₹3.9L Cr' },
    { symbol: 'TITAN', name: 'Titan Company', sector: 'Consumer', price: 3250.00, vol: 0.014, cap: '₹2.9L Cr' },
    { symbol: 'TATAMOTORS', name: 'Tata Motors', sector: 'Auto', price: 945.60, vol: 0.020, cap: '₹2.5L Cr' },
    { symbol: 'NESTLEIND', name: 'Nestle India', sector: 'FMCG', price: 2380.00, vol: 0.009, cap: '₹2.3L Cr' },
    { symbol: 'HINDUNILVR', name: 'Hindustan Unilever', sector: 'FMCG', price: 2155.30, vol: 0.008, cap: '₹6.3L Cr' },
    { symbol: 'ADANIENT', name: 'Adani Enterprises', sector: 'Conglomerate', price: 2490.50, vol: 0.025, cap: '₹2.6L Cr' },
    { symbol: 'KOTAKBANK', name: 'Kotak Mahindra Bank', sector: 'Banking', price: 1780.20, vol: 0.012, cap: '₹3.5L Cr' },
    { symbol: 'ASIANPAINT', name: 'Asian Paints', sector: 'Consumer', price: 2640.80, vol: 0.010, cap: '₹2.1L Cr' },
  ],
  global: [
    { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Technology', price: 22010.56, vol: 0.013, cap: '$2.95T' },
    { symbol: 'NVDA', name: 'NVIDIA Corp.', sector: 'Semiconductor', price: 15939.23, vol: 0.028, cap: '$2.15T' },
    { symbol: 'MSFT', name: 'Microsoft', sector: 'Technology', price: 31338.51, vol: 0.012, cap: '$3.08T' },
    { symbol: 'TSLA', name: 'Tesla Inc.', sector: 'Auto/Tech', price: 29486.27, vol: 0.035, cap: '$546B' },
    { symbol: 'GOOGL', name: 'Alphabet Inc.', sector: 'Technology', price: 26806.78, vol: 0.014, cap: '$2.04T' },
    { symbol: 'META', name: 'Meta Platforms', sector: 'Technology', price: 53223.17, vol: 0.020, cap: '$1.23T' },
    { symbol: 'AMZN', name: 'Amazon.com', sector: 'E-Commerce', price: 20143.11, vol: 0.017, cap: '$1.94T' },
    { symbol: 'BRK', name: 'Berkshire Hath.', sector: 'Finance', price: 40551.55, vol: 0.008, cap: '$862B' },
  ],
  crypto: [
    { symbol: 'BTC', name: 'Bitcoin', id: 'bitcoin', price: 7200000, vol: 0.04, cap: '₹140L Cr' },
    { symbol: 'ETH', name: 'Ethereum', id: 'ethereum', price: 280000, vol: 0.05, cap: '₹33L Cr' },
    { symbol: 'BNB', name: 'Binance Coin', id: 'binancecoin', price: 55000, vol: 0.04, cap: '₹8.4L Cr' },
    { symbol: 'SOL', name: 'Solana', id: 'solana', price: 14500, vol: 0.06, cap: '₹6.6L Cr' },
    { symbol: 'XRP', name: 'Ripple', id: 'ripple', price: 53, vol: 0.05, cap: '₹2.5L Cr' },
    { symbol: 'ADA', name: 'Cardano', id: 'cardano', price: 42, vol: 0.06, cap: '₹1.5L Cr' },
    { symbol: 'DOGE', name: 'Dogecoin', id: 'dogecoin', price: 18, vol: 0.07, cap: '₹2.6L Cr' },
    { symbol: 'AVAX', name: 'Avalanche', id: 'avalanche-2', price: 3100, vol: 0.07, cap: '₹1.3L Cr' },
  ],
};

// ── App State ──
const S = {
  user: null,
  prices: {},    // symbol → {price, change24h, high, low, vol, cap, isLive}
  history: {},   // symbol → [price points]
  portfolio: { cash: 50000, holdings: {}, trades: [] },
  tradeLogs: [], // {trade, behavior, timestamp}
  notifications: [], // {id, type, title, msg, time, read}
  marketTab: 'indian',
  selectedSymbol: null,
  filterText: '',
  charts: {},
  tickInterval: null,
  cryptoInterval: null,
  finnhubInterval: null,
  tradeMode: 'qty', // 'qty' | 'value'
  chartType: 'area', // 'area' | 'candlestick'
  ohlcCache: {},
  histCache: {},
  catalogStatus: { indian: 'idle', global: 'idle', crypto: 'loaded' },
  catalogLoadedAt: {},
  quoteCache: {},
  quotePending: {},
  visibleSymbols: [],
  searchStatus: { indian: 'idle', global: 'idle', crypto: 'idle' },
  searchTimer: null,
  searchSeq: 0,
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

function stockDomId(sym) {
  return String(sym).replace(/[^a-zA-Z0-9_-]/g, ch => '_' + ch.charCodeAt(0).toString(16) + '_');
}

function getAllStocks() {
  return Object.values(MARKET_DB).flat();
}

function getStockBySymbol(sym) {
  return getAllStocks().find(s => s.symbol === sym);
}

function getMarketForSymbol(sym) {
  return Object.keys(MARKET_DB).find(tab => MARKET_DB[tab].some(s => s.symbol === sym));
}

function getFinnhubSymbol(stock) {
  if (!stock) return '';
  const tab = getMarketForSymbol(stock.symbol);
  if (stock.finnhubSymbol) {
    return tab === 'indian' && !stock.finnhubSymbol.endsWith('.NS')
      ? stock.finnhubSymbol + '.NS'
      : stock.finnhubSymbol;
  }
  if (tab === 'indian' && !stock.symbol.endsWith('.NS')) return stock.symbol + '.NS';
  return stock.symbol;
}

function getYahooSymbol(stock) {
  if (!stock) return '';
  const tab = getMarketForSymbol(stock.symbol);
  if (tab === 'indian') return stock.symbol.endsWith('.NS') ? stock.symbol : stock.symbol + '.NS';
  return stock.symbol;
}

function toDisplayPrice(stock, value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  const currency = stock?.currency || MARKET_API[getMarketForSymbol(stock?.symbol)]?.currency;
  return currency === 'USD' ? n * USD_INR_RATE : n;
}

function fallbackPriceForStock(stock) {
  if (Number.isFinite(stock?.price) && stock.price > 0) return stock.price;
  const key = String(stock?.symbol || stock?.name || 'STOCK');
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = ((hash << 5) - hash) + key.charCodeAt(i);
  hash = Math.abs(hash);
  const currency = stock?.currency || MARKET_API[getMarketForSymbol(stock?.symbol)]?.currency;
  return currency === 'USD' ? (40 + (hash % 460)) * USD_INR_RATE : 80 + (hash % 4200);
}

function seedStockPrice(stock, priceOverride) {
  if (!stock || S.prices[stock.symbol]) return;
  const price = Number(priceOverride) > 0 ? Number(priceOverride) : fallbackPriceForStock(stock);
  if (!Number.isFinite(stock.price) || stock.price <= 0) stock.price = price;
  const vol = stock.vol || MARKET_API[getMarketForSymbol(stock.symbol)]?.vol || 0.014;
  const drift = (Math.random() - 0.48) * 0.06;
  S.prices[stock.symbol] = {
    price,
    change24h: drift,
    high: price * (1 + Math.abs(drift) + 0.005),
    low: price * (1 - Math.abs(drift) - 0.005),
    vol,
    cap: stock.cap || '—',
    isLive: false,
    quoteSource: 'sim',
    lastUpdated: Date.now(),
  };
  let p = price * 0.96;
  S.history[stock.symbol] = [];
  for (let i = 0; i < 60; i++) {
    p *= 1 + (Math.random() - 0.49) * vol * 0.4;
    S.history[stock.symbol].push(p);
  }
}

function mapFinnhubStock(item, tab) {
  const cfg = MARKET_API[tab];
  const rawSymbol = String(item?.symbol || item?.displaySymbol || '').trim().toUpperCase();
  if (!rawSymbol) return null;
  let displaySymbol = String(item?.displaySymbol || rawSymbol).trim().toUpperCase();
  if (tab === 'indian') displaySymbol = displaySymbol.replace(/\.NS$/, '');
  if (!displaySymbol || /\s/.test(displaySymbol)) return null;
  const name = String(item?.description || displaySymbol).trim();
  return {
    symbol: displaySymbol,
    finnhubSymbol: rawSymbol,
    name,
    sector: item?.type || cfg.sector,
    price: null,
    vol: cfg.vol,
    cap: '—',
    currency: item?.currency || cfg.currency,
    source: 'api',
  };
}

function mapFinnhubSearchStock(item, tab) {
  const cfg = MARKET_API[tab];
  if (!cfg) return null;

  const rawCandidates = [
    String(item?.symbol || '').trim().toUpperCase(),
    String(item?.displaySymbol || '').trim().toUpperCase(),
  ].filter(Boolean);
  let rawSymbol = rawCandidates[0] || '';
  let displaySymbol = String(item?.displaySymbol || rawSymbol).trim().toUpperCase();

  if (tab === 'indian') {
    const indianSymbol = rawCandidates.find(sym => sym.endsWith('.NS'));
    if (!indianSymbol) return null;
    rawSymbol = indianSymbol;
    displaySymbol = indianSymbol.replace(/\.NS$/, '');
  } else if (tab === 'global') {
    if (!rawSymbol || rawCandidates.some(sym => sym.endsWith('.NS'))) return null;
    if (rawSymbol.includes(':')) return null;
    displaySymbol = displaySymbol.replace(/^\w+:/, '');
  }

  if (!rawSymbol || !displaySymbol || /\s/.test(displaySymbol)) return null;

  return {
    symbol: displaySymbol,
    finnhubSymbol: rawSymbol,
    name: String(item?.description || displaySymbol).trim(),
    sector: item?.type || cfg.sector,
    price: null,
    vol: cfg.vol,
    cap: '—',
    currency: cfg.currency,
    source: 'api',
  };
}

function mergeApiStocks(tab, apiStocks) {
  const existing = new Map();
  MARKET_DB[tab].forEach(stock => existing.set(stock.symbol, stock));
  apiStocks
    .filter(Boolean)
    .sort((a, b) => a.symbol.localeCompare(b.symbol))
    .forEach(stock => {
      if (!existing.has(stock.symbol)) existing.set(stock.symbol, stock);
    });
  MARKET_DB[tab] = Array.from(existing.values());
}

async function loadMarketCatalog(tab) {
  const cfg = MARKET_API[tab];
  if (!cfg || S.catalogStatus[tab] === 'loading' || S.catalogStatus[tab] === 'loaded') return;

  S.catalogStatus[tab] = 'loading';
  renderWatchlist();

  try {
    let apiStocks = [];
    for (const exchange of cfg.exchanges) {
      const url = `${FINNHUB_BASE_URL}/stock/symbol?exchange=${encodeURIComponent(exchange)}`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data) && data.length) {
        apiStocks = data.map(item => mapFinnhubStock(item, tab)).filter(Boolean);
        break;
      }
    }

    if (apiStocks.length) {
      mergeApiStocks(tab, apiStocks);
      S.catalogStatus[tab] = 'loaded';
      S.catalogLoadedAt[tab] = Date.now();
    } else {
      S.catalogStatus[tab] = 'error';
    }
  } catch (err) {
    console.error('Finnhub catalog load failed:', err);
    S.catalogStatus[tab] = 'error';
  }

  renderWatchlist();
}

function scheduleMarketSearch(tab, query) {
  if (S.searchTimer) clearTimeout(S.searchTimer);
  if (!MARKET_API[tab] || query.length < 2) return;
  S.searchTimer = setTimeout(() => searchMarketSymbols(tab, query), 300);
}

async function searchMarketSymbols(tab, query) {
  const cfg = MARKET_API[tab];
  if (!cfg || query.length < 2) return;

  const seq = ++S.searchSeq;
  S.searchStatus[tab] = 'loading';
  renderWatchlist();

  try {
    const terms = tab === 'indian' ? [query, `${query}.NS`] : [query];
    const allResults = [];

    for (const term of [...new Set(terms)]) {
      const res = await fetch(`${FINNHUB_BASE_URL}/search?q=${encodeURIComponent(term)}`);
      if (res.status === 401) throw new Error('Invalid API key');
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data?.result)) allResults.push(...data.result);
    }

    if (seq !== S.searchSeq) return;

    const mapped = allResults.map(item => mapFinnhubSearchStock(item, tab)).filter(Boolean);
    if (mapped.length) mergeApiStocks(tab, mapped);
    S.searchStatus[tab] = mapped.length ? 'loaded' : 'empty';
  } catch (err) {
    if (seq === S.searchSeq) {
      console.error('Finnhub symbol search failed:', err);
      S.searchStatus[tab] = 'error';
      if (err.message && err.message.includes('Invalid API key')) {
        S.searchStatus[tab] = 'invalid_key';
      }
    }
  }

  if (seq === S.searchSeq) renderWatchlist();
}

async function fetchFinnhubQuote(sym, opts = {}) {
  const stock = getStockBySymbol(sym);
  const tab = getMarketForSymbol(sym);
  if (!stock || !MARKET_API[tab]) return null;

  const lastFetch = S.quoteCache[sym];
  if (!opts.force && lastFetch && Date.now() - lastFetch < QUOTE_REFRESH_MS && S.prices[sym]?.isLive) {
    return S.prices[sym];
  }
  if (S.quotePending[sym]) return S.quotePending[sym];

  S.quotePending[sym] = (async () => {
    const quote = await fetchBestQuote(stock);
    if (!quote?.price) throw new Error('quote missing current price');

    const price = quote.price;
    const old = S.prices[sym]?.price || price;
    const change24h = Number.isFinite(quote.change24h) ? quote.change24h : 0;
    const high = quote.high || Math.max(price, old);
    const low = quote.low || Math.min(price, old);

    stock.price = price;
    seedStockPrice(stock, price);
    S.prices[sym] = {
      price,
      change24h,
      high,
      low,
      vol: stock.vol || MARKET_API[tab].vol,
      cap: stock.cap || '—',
      isLive: true,
      quoteSource: quote.source,
      liveUpdatedAt: Date.now(),
      lastUpdated: Date.now(),
    };
    S.history[sym] = S.history[sym] || [];
    S.history[sym].push(price);
    if (S.history[sym].length > 61) S.history[sym].shift();
    S.quoteCache[sym] = Date.now();
    flashPrice(sym, price >= old);
    return S.prices[sym];
  })();

  try {
    return await S.quotePending[sym];
  } catch (err) {
    if (!opts.silent) console.error(`Finnhub quote failed for ${sym}:`, err);
    seedStockPrice(stock);
    return S.prices[sym] || null;
  } finally {
    delete S.quotePending[sym];
  }
}

async function fetchBestQuote(stock) {
  const yahooQuote = await fetchYahooQuoteRaw(stock).catch(() => null);
  if (yahooQuote) return yahooQuote;

  const finnhubQuote = await fetchFinnhubQuoteRaw(stock).catch(() => null);
  if (finnhubQuote) return finnhubQuote;

  return null;
}

async function fetchFinnhubQuoteRaw(stock) {

  const finSymbol = getFinnhubSymbol(stock);
  const res = await fetch(`${FINNHUB_BASE_URL}/quote?symbol=${encodeURIComponent(finSymbol)}`);
  if (!res.ok) return null;
  const data = await res.json();
  const price = toDisplayPrice(stock, data.c);
  if (!price) return null;
  const prevClose = toDisplayPrice(stock, data.pc);
  return {
    source: 'finnhub',
    price,
    change24h: Number.isFinite(data.dp) ? data.dp / 100 : (prevClose ? (price - prevClose) / prevClose : 0),
    high: toDisplayPrice(stock, data.h),
    low: toDisplayPrice(stock, data.l),
  };
}

async function fetchYahooQuoteRaw(stock) {
  const yahooSymbol = getYahooSymbol(stock);
  if (!yahooSymbol) return null;
  
  const proxyUrl = `/api/yahoo/quote?symbol=${encodeURIComponent(yahooSymbol)}`;
  const res = await fetch(proxyUrl);
  if (!res.ok) return null;
  
  const data = await res.json();
  
  const result = data?.chart?.result?.[0];
  const meta = result?.meta || {};
  const quote = result?.indicators?.quote?.[0] || {};
  const closes = (quote.close || []).filter(v => Number.isFinite(v) && v > 0);
  const highs = (quote.high || []).filter(v => Number.isFinite(v) && v > 0);
  const lows = (quote.low || []).filter(v => Number.isFinite(v) && v > 0);
  const latestRaw = meta.regularMarketPrice || closes[closes.length - 1];
  const price = toDisplayPrice(stock, latestRaw);
  if (!price) return null;
  const prevClose = toDisplayPrice(stock, meta.chartPreviousClose || meta.previousClose);
  const high = highs.length ? toDisplayPrice(stock, Math.max(...highs)) : null;
  const low = lows.length ? toDisplayPrice(stock, Math.min(...lows)) : null;
  return {
    source: 'yahoo',
    price,
    change24h: prevClose ? (price - prevClose) / prevClose : 0,
    high,
    low,
  };
}

function requestVisibleQuotes(stocks) {
  S.visibleSymbols = stocks.map(stock => stock.symbol);
  finnhubQueue = [];
  if (!MARKET_API[S.marketTab]) return;
  stocks.slice(0, VISIBLE_QUOTE_LIMIT).forEach((stock, index) => {
    const price = S.prices[stock.symbol];
    const fresh = S.quoteCache[stock.symbol] && Date.now() - S.quoteCache[stock.symbol] < QUOTE_REFRESH_MS;
    if (price?.isLive && fresh) return;
    setTimeout(() => {
      fetchFinnhubQuote(stock.symbol, { silent: true })
        .then(() => {
          if (getMarketForSymbol(stock.symbol) === S.marketTab) updateWatchlistPrices();
          if (S.selectedSymbol === stock.symbol) {
            refreshDetailPanel();
            renderDetailChart(stock.symbol);
          }
        });
    }, index * 250);
  });
}

function toggleChartType(type) {
  S.chartType = type;
  if (S.selectedSymbol) {
    renderDetailChart(S.selectedSymbol);
    const activeTabEl = document.querySelector('.chart-tab.active');
    const activeTab = activeTabEl ? activeTabEl.id.replace('ctab-', '') : 'live';
    if (activeTab !== 'live') renderPerfChart(S.selectedSymbol, activeTab);
  }
}

async function fetchHistoricalData(sym, period) {
  const cacheKey = `${sym}_${period}`;
  if (S.histCache[cacheKey] && Date.now() - S.histCache[cacheKey].time < 600000) { // 10 minutes cache
    return S.histCache[cacheKey].data;
  }

  const stock = getStockBySymbol(sym);
  const tab = getMarketForSymbol(sym);
  const isEquity = tab === 'indian' || tab === 'global';
  const isCrypto = tab === 'crypto';
  
  const to = Math.floor(Date.now() / 1000);
  let from, resolution, cryptoDays;
  
  if (period === 'week') {
    from = to - (7 * 24 * 60 * 60);
    resolution = 'D';
    cryptoDays = 7;
  } else if (period === 'month') {
    from = to - (30 * 24 * 60 * 60);
    resolution = 'D';
    cryptoDays = 30;
  } else {
    from = to - (365 * 24 * 60 * 60);
    resolution = 'W';
    cryptoDays = 365;
  }

  try {
    if (isEquity) {
      const finSymbol = getFinnhubSymbol(stock);
      const res = await fetch(`${FINNHUB_BASE_URL}/stock/candle?symbol=${encodeURIComponent(finSymbol)}&resolution=${resolution}&from=${from}&to=${to}`);
      if (res.ok) {
        const data = await res.json();
        if (data.s === 'ok' && data.t) {
          const formatted = data.t.map((t, i) => ({
            x: t * 1000,
            y: [
              toDisplayPrice(stock, data.o[i]),
              toDisplayPrice(stock, data.h[i]),
              toDisplayPrice(stock, data.l[i]),
              toDisplayPrice(stock, data.c[i])
            ],
            c: toDisplayPrice(stock, data.c[i])
          })).filter(d => d.c && d.y.every(Boolean));
          S.histCache[cacheKey] = { time: Date.now(), data: formatted };
          return formatted;
        }
      }
    } else if (isCrypto) {
      const res = await fetch(`https://api.coingecko.com/api/v3/coins/${stock.id}/ohlc?vs_currency=inr&days=${cryptoDays}`);
      if (res.ok) {
        const data = await res.json();
        const formatted = data.map(d => ({
          x: d[0],
          y: [d[1], d[2], d[3], d[4]],
          c: d[4]
        }));
        S.histCache[cacheKey] = { time: Date.now(), data: formatted };
        return formatted;
      }
    }
  } catch (err) {
    console.error('Historical Fetch Error:', err);
  }

  // Fallback to synthetic
  const p = S.prices[sym];
  if (!p) return [];
  const cur = p.price;
  
  const points = period === 'week' ? 7 : period === 'month' ? 30 : 52;
  const vol = p.vol * (period === 'week' ? 1.5 : period === 'month' ? 3.5 : 8);
  let startPrice = cur / (1 + (Math.random() - 0.4) * vol);
  
  const formatted = [];
  for (let i = 0; i < points; i++) {
    const d = new Date();
    if (period === 'week') d.setDate(d.getDate() - (points - i));
    else if (period === 'month') d.setDate(d.getDate() - (points - i));
    else d.setDate(d.getDate() - ((points - i) * 7)); // weekly for year
    
    let o = i === 0 ? startPrice : formatted[i-1].c;
    let c = i === points - 1 ? cur : o * (1 + (Math.random() - 0.45) * p.vol);
    let h = Math.max(o, c) * (1 + 0.01);
    let l = Math.min(o, c) * (1 - 0.01);
    
    formatted.push({ 
      x: d.getTime(), 
      y: [Number(o.toFixed(2)), Number(h.toFixed(2)), Number(l.toFixed(2)), Number(c.toFixed(2))],
      c: Number(c.toFixed(2))
    });
  }
  
  S.histCache[cacheKey] = { time: Date.now(), data: formatted };
  return formatted;
}

async function fetchOHLC(sym) {
  if (S.ohlcCache[sym] && Date.now() - S.ohlcCache[sym].time < 60000) {
    return S.ohlcCache[sym].data;
  }

  const stock = getStockBySymbol(sym);
  const tab = getMarketForSymbol(sym);
  const isEquity = tab === 'indian' || tab === 'global';
  const isCrypto = tab === 'crypto';

  try {
    if (isEquity) {
      const to = Math.floor(Date.now() / 1000);
      const from = to - (60 * 60);
      const finSymbol = getFinnhubSymbol(stock);
      const res = await fetch(`${FINNHUB_BASE_URL}/stock/candle?symbol=${encodeURIComponent(finSymbol)}&resolution=1&from=${from}&to=${to}`);
      if (res.ok) {
        const data = await res.json();
        if (data.s === 'ok' && data.t) {
          const formatted = data.t.map((t, i) => ({
            x: t * 1000,
            y: [
              toDisplayPrice(stock, data.o[i]),
              toDisplayPrice(stock, data.h[i]),
              toDisplayPrice(stock, data.l[i]),
              toDisplayPrice(stock, data.c[i])
            ]
          })).filter(d => d.y.every(Boolean));
          S.ohlcCache[sym] = { time: Date.now(), data: formatted };
          return formatted;
        }
      }
    } else if (isCrypto) {
      const res = await fetch(`https://api.coingecko.com/api/v3/coins/${stock.id}/ohlc?vs_currency=inr&days=1`);
      if (res.ok) {
        const data = await res.json();
        const formatted = data.slice(-60).map(d => ({
          x: d[0],
          y: [d[1], d[2], d[3], d[4]]
        }));
        S.ohlcCache[sym] = { time: Date.now(), data: formatted };
        return formatted;
      }
    }
  } catch (err) {
    console.error('OHLC Fetch Error:', err);
  }

  // Fallback to synthetic
  const hist = S.history[sym] || [];
  const formatted = hist.map((p, i) => {
    const o = i === 0 ? p : hist[i-1];
    const c = p;
    const h = Math.max(o, c) * (1 + 0.001);
    const l = Math.min(o, c) * (1 - 0.001);
    
    // Format to 2 decimal places to avoid overly long floats
    return { 
      x: new Date(Date.now() - (60 - i) * 60000).getTime(), 
      y: [Number(o.toFixed(2)), Number(h.toFixed(2)), Number(l.toFixed(2)), Number(c.toFixed(2))] 
    };
  });
  return formatted;
}

// ── Utilities ──
const fmt = {
  price(p, sym) {
    if (p >= 100000) return '₹' + (p / 100000).toFixed(2) + 'L';
    if (p >= 1000) return '₹' + p.toLocaleString('en-IN', { maximumFractionDigits: 1 });
    if (p < 10) return '₹' + p.toFixed(2);
    return '₹' + p.toFixed(1);
  },
  currency(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); },
  pct(n) { return (n >= 0 ? '+' : '') + (n * 100).toFixed(2) + '%'; },
};

function randNormal() {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function destroyChart(key) {
  if (S.charts[key + 'Obj']) { S.charts[key + 'Obj'].remove(); delete S.charts[key + 'Obj']; }
  if (S.charts[key]) { if (S.charts[key].destroy) S.charts[key].destroy(); delete S.charts[key]; }
}

function showAlert(id, msg, type) {
  const el = document.getElementById(id);
  el.textContent = msg; el.className = 'alert-msg show ' + type;
}
function hideAlert(id) { document.getElementById(id).className = 'alert-msg'; }

// ── Auth ──
const getSession = () => JSON.parse(localStorage.getItem('iq_session') || 'null');
const saveSession = u => localStorage.setItem('iq_session', JSON.stringify(u));
const clearSession = () => localStorage.removeItem('iq_session');

async function getPortfolio(e) {
  try {
    const res = await fetch(`/api/db/userdata/${encodeURIComponent(e)}`, { credentials: 'include' });
    const data = await res.json();
    return data.portfolio;
  } catch (err) { return null; }
}
async function savePortfolio(e, p) {
  await fetch(`/api/db/userdata/${encodeURIComponent(e)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ portfolio: p }), credentials: 'include' }).catch(()=>{});
}
async function getLogs(e) {
  try {
    const res = await fetch(`/api/db/userdata/${encodeURIComponent(e)}`, { credentials: 'include' });
    const data = await res.json();
    return data.logs || [];
  } catch (err) { return []; }
}
async function saveLogs(e, l) {
  await fetch(`/api/db/userdata/${encodeURIComponent(e)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ logs: l }), credentials: 'include' }).catch(()=>{});
}

async function handleSignUp() {
  hideAlert('su-alert');
  const name = document.getElementById('su-name').value.trim();
  const email = document.getElementById('su-email').value.trim().toLowerCase();
  const pass = document.getElementById('su-password').value;
  const confirm = document.getElementById('su-confirm').value;
  if (!name || !email || !pass || !confirm) return showAlert('su-alert', 'Please fill all fields.', 'err');
  if (pass.length < 6) return showAlert('su-alert', 'Password must be at least 6 characters.', 'err');
  if (pass !== confirm) return showAlert('su-alert', 'Passwords do not match.', 'err');
  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, pass })
  });
  
  const data = await res.json();
  if (!res.ok) return showAlert('su-alert', data.error || 'Signup failed', 'err');

  showAlert('su-alert', 'Account created! Please log in.', 'success');
  setTimeout(() => showAuth('login'), 1500);
}

async function requestOTP() {
  hideAlert('si-alert');
  const email = document.getElementById('si-email').value.trim().toLowerCase();
  if (!email) return showAlert('si-alert', 'Please enter your email.', 'err');
  const btn = document.getElementById('btn-send-otp');
  const originalText = btn.textContent;
  btn.textContent = 'Sending...';
  btn.disabled = true;

  try {
    const res = await fetch('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await res.json();
    if (res.ok) {
      document.getElementById('si-step-1').style.display = 'none';
      document.getElementById('si-step-2').style.display = 'block';
      
      // Dev mode: server sends OTP for convenience (not sent in production)
      if (data.otp) console.log('🔑 OTP:', data.otp);
      if (data.testUrl) console.log('📧 Ethereal Email URL:', data.testUrl);
      
      const devHint = data.otp ? ` (Dev code: ${data.otp})` : '';
      showAlert('si-alert', `OTP sent to your email!${devHint}`, 'success');
    } else {
      showAlert('si-alert', data.error || 'Failed to send OTP.', 'err');
    }
  } catch (err) {
    showAlert('si-alert', 'Could not connect to backend. Is the server running?', 'err');
  } finally {
    btn.textContent = originalText;
    btn.disabled = false;
  }
}

async function verifyOTP() {
  hideAlert('si-alert');
  const email = document.getElementById('si-email').value.trim().toLowerCase();
  const otp = document.getElementById('si-otp').value.trim();
  if (!otp || otp.length !== 6) return showAlert('si-alert', 'Please enter a valid 6-digit OTP.', 'err');

  const btn = document.getElementById('btn-verify-otp');
  const originalText = btn.textContent;
  btn.textContent = 'Verifying...';
  btn.disabled = true;

  try {
    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp }),
      credentials: 'include'
    });
    const data = await res.json();
    
    if (res.ok) {
      saveSession({ name: data.user.name, email: data.user.email });
      showAlert('si-alert', 'Welcome back! Loading…', 'success');
      setTimeout(() => launchApp({ name: data.user.name, email: data.user.email }), 700);
    } else {
      showAlert('si-alert', data.error || 'Invalid OTP.', 'err');
    }
  } catch (err) {
    showAlert('si-alert', 'Could not connect to backend.', 'err');
  } finally {
    btn.textContent = originalText;
    btn.disabled = false;
  }
}

function resetOTPForm() {
  hideAlert('si-alert');
  document.getElementById('si-step-1').style.display = 'block';
  document.getElementById('si-step-2').style.display = 'none';
  document.getElementById('si-otp').value = '';
}

async function handleSignOut() {
  // Clear JWT cookie on the backend
  try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }); } catch (e) { /* ignore */ }
  clearSession();
  if (S.tickInterval) { clearInterval(S.tickInterval); S.tickInterval = null; }
  if (S.cryptoInterval) { clearInterval(S.cryptoInterval); S.cryptoInterval = null; }
  if (S.finnhubInterval) { clearInterval(S.finnhubInterval); S.finnhubInterval = null; }
  if (S.newsInterval) { clearInterval(S.newsInterval); S.newsInterval = null; }
  S.user = null;
  document.getElementById('app-shell').classList.remove('active');
  document.getElementById('view-landing').classList.add('active');
}

// ── Navigation ──
function showLanding() {
  document.getElementById('app-shell').classList.remove('active');
  document.getElementById('view-auth').classList.remove('active');
  document.getElementById('view-landing').classList.add('active');
}

function showAuth(tab) {
  document.getElementById('view-landing').classList.remove('active');
  document.getElementById('view-auth').classList.add('active');
  switchTab(tab);
}

function switchTab(tab) {
  document.getElementById('form-signin').style.display = tab === 'signin' ? 'block' : 'none';
  document.getElementById('form-signup').style.display = tab === 'signup' ? 'block' : 'none';
  document.getElementById('tab-signin').className = 'auth-tab' + (tab === 'signin' ? ' active' : '');
  document.getElementById('tab-signup').className = 'auth-tab' + (tab === 'signup' ? ' active' : '');
  hideAlert('si-alert'); hideAlert('su-alert');
}

function navigate(view) {
  sessionStorage.setItem('iq_last_view', view);
  ['dashboard', 'simulator', 'portfolio', 'notifications'].forEach(v => {
    const el = document.getElementById('view-' + v);
    const nav = document.getElementById('nav-' + v);
    if (el) el.style.display = v === view ? (v === 'simulator' ? 'flex' : 'block') : 'none';
    if (nav) nav.classList.toggle('active', v === view);
  });
  const titles = { dashboard: 'Dashboard', simulator: 'Simulator', portfolio: 'AI Portfolio', notifications: 'Notifications' };
  document.getElementById('page-title').textContent = titles[view] || view;

  // Mark all notifications read when opening notifications view
  if (view === 'notifications') {
    S.notifications.forEach(n => n.read = true);
    updateNotifBadge();
    renderNotificationsPage();
  }
  if (view === 'simulator') initMarket();
  if (view === 'portfolio') runPortfolioAI();
  if (view === 'dashboard') updateDashboard();
  if (view === 'leaderboard') updateLeaderboard();
}

function updateLeaderboard() {
  if (!S.user) return;
  const score = S.tradeLogs.length > 0 ? calcRationalityScore() : 0;

  let invested = 0, curVal = 0;
  Object.entries(S.portfolio.holdings).forEach(([sym, h]) => {
    invested += h.qty * h.avgPrice;
    curVal += h.qty * (S.prices[sym]?.price || h.avgPrice);
  });
  const pnl = curVal - invested;
  const pnlPct = invested > 0 ? (pnl / invested) : 0;

  const you = {
    isYou: true, avatar: S.user.name[0].toUpperCase(), name: S.user.name + ' (You)',
    score: score, returnStr: (pnlPct >= 0 ? '+' : '') + (pnlPct * 100).toFixed(2) + '%',
    returnPos: pnlPct >= 0, badges: ['⚡']
  };

  const fakeUsers = [
    { isYou: false, avatar: 'KT', name: 'Kai T.', score: 94, returnStr: '+42.1%', returnPos: true, badges: ['🧘', '⚡'] },
    { isYou: false, avatar: 'SS', name: 'Sarah S.', score: 82, returnStr: '+38.5%', returnPos: true, badges: ['🧠'] },
    { isYou: false, avatar: 'MR', name: 'Marcus R.', score: 75, returnStr: '+24.2%', returnPos: true, badges: ['⚡'] },
    { isYou: false, avatar: 'JL', name: 'Jamie L.', score: 71, returnStr: '+31.2%', returnPos: true, badges: ['🧘'] },
    { isYou: false, avatar: 'PC', name: 'Priya C.', score: 68, returnStr: '+28.8%', returnPos: true, badges: ['🧠'] },
    { isYou: false, avatar: 'DK', name: 'Dan K.', score: 62, returnStr: '+9.4%', returnPos: true, badges: [] },
    { isYou: false, avatar: 'EM', name: 'Emma M.', score: 54, returnStr: '-2.1%', returnPos: false, badges: ['🧠'] },
    { isYou: false, avatar: 'TN', name: 'Tom N.', score: 45, returnStr: '+4.8%', returnPos: true, badges: [] },
    { isYou: false, avatar: 'BW', name: 'Belle W.', score: 32, returnStr: '-7.3%', returnPos: false, badges: [] }
  ];

  const allUsers = [...fakeUsers, you].sort((a, b) => b.score - a.score);
  const podiumTop = [allUsers[1], allUsers[0], allUsers[2]];

  document.querySelector('.lb-podium').innerHTML = podiumTop.map((u, i) => {
    if (!u) return '';
    const rank = i === 1 ? 1 : i === 0 ? 2 : 3;
    const isFirst = rank === 1;
    return `<div class="pod-card ${isFirst ? 'first' : ''}">
      <div class="pod-rank" style="${isFirst ? 'color:var(--cyan)' : ''}">${rank}</div>
      <div class="pod-avatar" style="${isFirst ? 'width:60px;height:60px;font-size:22px;' : ''} ${u.isYou ? 'border-color:var(--cyan);color:var(--cyan)' : ''}">${u.avatar}</div>
      <div class="pod-name" style="${isFirst ? 'font-size:15px;font-weight:400;' : ''} ${u.isYou ? 'color:var(--cyan)' : ''}">${u.name}</div>
      <div class="pod-pts" style="${isFirst ? 'font-size:24px' : ''}">${u.score} <span>pts</span></div>
      <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center">
        ${u.badges.map(b => `<span class="badge ${b === '🧘' ? 'badge-green' : b === '🧠' ? 'badge-blue' : 'badge-orange'}" style="font-size:10px">${b}</span>`).join('')}
      </div>
    </div>`;
  }).join('');

  let tableHTML = `<div class="lb-row" style="border-bottom:1px solid var(--border);background:rgba(42,42,46,.2)">
    <span style="font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--t2)">Rank</span>
    <span style="font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--t2)">Investor</span>
    <span style="font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--t2)">Rationality Score</span>
    <span style="font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--t2)">Badges</span>
    <span style="font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--t2)">Return</span>
  </div>`;
  for (let i = 3; i < allUsers.length; i++) {
    const u = allUsers[i];
    tableHTML += `<div class="lb-row ${u.isYou ? 'you' : ''}">
      <span class="lb-rank" style="${u.isYou ? 'color:var(--cyan)' : ''}">${i + 1}</span>
      <div class="lb-user">
        <div class="lb-avatar-sm" style="${u.isYou ? 'border-color:var(--cyan);color:var(--cyan)' : ''}">${u.avatar}</div>
        <span class="lb-name" style="${u.isYou ? 'color:var(--cyan)' : ''}">${u.name}</span>
      </div>
      <span class="lb-pts-val" style="${u.isYou ? 'color:var(--cyan)' : ''}">${u.score}</span>
      <div class="lb-badges-col">
        ${u.badges.map(b => `<span class="badge ${b === '🧘' ? 'badge-green' : b === '🧠' ? 'badge-blue' : 'badge-orange'}" style="font-size:10px">${b}</span>`).join('')}
      </div>
      <span class="${u.returnPos ? 'pos stat-change up' : 'neg stat-change down'}">${u.returnStr}</span>
    </div>`;
  }
  document.querySelector('.lb-table-wrap').innerHTML = tableHTML;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  return 'evening';
}

async function launchApp(user) {
  S.user = user;
  // Restore portfolio
  const saved = await getPortfolio(user.email);
  if (saved && saved.cash > 100000) {
    // Force reset legacy accounts to 50k
    S.portfolio = { cash: 50000, holdings: {}, trades: [] };
    S.tradeLogs = [];
    await savePortfolio(user.email, S.portfolio);
    await saveLogs(user.email, S.tradeLogs);
  } else if (saved) {
    S.portfolio = saved;
    S.tradeLogs = await getLogs(user.email);
  }

  document.getElementById('view-landing').classList.remove('active');
  document.getElementById('view-auth').classList.remove('active');
  document.getElementById('app-shell').classList.add('active');

  document.getElementById('sb-name').textContent = user.name;
  document.getElementById('sb-email-display').textContent = user.email;
  document.getElementById('sb-avatar').textContent = user.name[0].toUpperCase();
  document.getElementById('topbar-name').textContent = user.name.split(' ')[0];
  document.getElementById('dash-name').textContent = user.name.split(' ')[0];

  // Time-based greeting
  const tod = getGreeting();
  document.getElementById('topbar-tod').textContent = tod;
  const greetEl = document.getElementById('dash-greeting');
  if (greetEl) greetEl.childNodes[0].textContent = `Good ${tod}, `;

  startClock();
  loadTipOfDay();
  addNotification('welcome', '👋 Welcome back!', `Good ${tod}, ${user.name.split(' ')[0]}! Ready to trade?`);
  const lastView = sessionStorage.getItem('iq_last_view') || 'dashboard';
  navigate(lastView);
}

function startClock() {
  const tick = () => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    document.getElementById('live-clock').textContent = `${dateStr}  |  ${timeStr}`;

    // Update dash datetime
    const dtEl = document.getElementById('dash-datetime');
    if (dtEl) dtEl.textContent = `${dateStr} — ${timeStr}`;

    // Keep greeting in sync with time of day
    const tod = getGreeting();
    const todEl = document.getElementById('topbar-tod');
    if (todEl) todEl.textContent = tod;
    const greetEl = document.getElementById('dash-greeting');
    if (greetEl) greetEl.childNodes[0].textContent = `Good ${tod}, `;
  };
  tick();
  setInterval(tick, 1000);
}

// ── Notifications System ──
function addNotification(type, title, msg) {
  const n = {
    id: Date.now(),
    type, // 'trade' | 'ai' | 'market' | 'welcome'
    title,
    msg,
    time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    read: false
  };
  S.notifications.unshift(n);
  if (S.notifications.length > 50) S.notifications.pop();
  updateNotifBadge();
  renderNotifDropdown();
  if (document.getElementById('view-notifications')?.style.display !== 'none') {
    if (typeof renderNotificationsPage === 'function') renderNotificationsPage();
  }
  if (typeof showToastPopup === 'function') showToastPopup(n);
}

function updateNotifBadge() {
  const unread = S.notifications.filter(n => !n.read).length;
  const dot = document.getElementById('notif-dot');
  const badge = document.getElementById('sb-notif-badge');
  if (dot) dot.style.display = unread > 0 ? 'block' : 'none';
  if (badge) {
    badge.style.display = unread > 0 ? 'inline-flex' : 'none';
    badge.textContent = unread > 9 ? '9+' : unread;
  }
}

const NOTIF_ICONS = { trade: '💸', ai: '🤖', market: '📈', welcome: '👋' };
const NOTIF_COLORS = { trade: 'rgba(57,255,20,.15)', ai: 'rgba(74,158,255,.15)', market: 'rgba(255,140,0,.15)', welcome: 'rgba(57,255,20,.1)' };

function showToastPopup(n) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.style.borderLeftColor = NOTIF_COLORS[n.type] || 'var(--cyan)';
  
  const icon = NOTIF_ICONS[n.type] || '🔔';
  
  toast.innerHTML = `
    <div class="toast-icon">${icon}</div>
    <div class="toast-body">
      <div class="toast-title">${n.title}</div>
      <div class="toast-msg">${n.msg}</div>
    </div>
  `;
  
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.classList.add('removing');
    setTimeout(() => {
      if (container.contains(toast)) container.removeChild(toast);
    }, 300);
  }, 5000);
}

function renderNotifDropdown() {
  const list = document.getElementById('notif-list');
  if (!list) return;
  if (S.notifications.length === 0) {
    list.innerHTML = '<div class="notif-empty">No notifications yet</div>';
    return;
  }
  list.innerHTML = S.notifications.slice(0, 8).map(n => `
    <div class="notif-item ${n.read ? '' : 'unread'}" style="border-left-color:${NOTIF_COLORS[n.type] || 'var(--border)'}">
      <span class="notif-icon">${NOTIF_ICONS[n.type] || '🔔'}</span>
      <div class="notif-body">
        <div class="notif-title">${n.title}</div>
        <div class="notif-msg">${n.msg}</div>
      </div>
      <div class="notif-time">${n.date}<br>${n.time}</div>
    </div>`).join('');
}

function renderNotificationsPage() {
  const list = document.getElementById('notif-page-list');
  if (!list) return;
  if (S.notifications.length === 0) {
    list.innerHTML = '<div class="notif-empty" style="padding:80px 0;text-align:center;color:var(--t3);font-size:14px;">🔔 No notifications yet.<br><span style="font-size:12px;margin-top:8px;display:block;font-weight:300">They\'ll appear here after your first trade.</span></div>';
    return;
  }
  list.innerHTML = S.notifications.map(n => `
    <div class="notif-page-item" style="border-left: 2px solid ${NOTIF_COLORS[n.type] || 'var(--cyan)'}">
      <div class="notif-page-icon" style="background:${NOTIF_COLORS[n.type] || 'rgba(57,255,20,.1)'}">${NOTIF_ICONS[n.type] || '🔔'}</div>
      <div class="notif-body">
        <div class="notif-title">${n.title} <span class="notif-badge-type" style="color:${NOTIF_COLORS[n.type] || 'var(--cyan)'}">${n.type}</span></div>
        <div class="notif-msg">${n.msg}</div>
      </div>
      <div class="notif-time">${n.date}<br>${n.time}</div>
    </div>`).join('');
}

function toggleNotifPanel() {
  const panel = document.getElementById('notif-panel');
  if (!panel) return;
  const visible = panel.style.display !== 'none';
  panel.style.display = visible ? 'none' : 'block';
  if (!visible) {
    // mark as read when opening panel
    S.notifications.forEach(n => n.read = true);
    updateNotifBadge();
    renderNotifDropdown();
  }
}

function clearNotifications() {
  S.notifications = [];
  updateNotifBadge();
  renderNotifDropdown();
  renderNotificationsPage();
}

// Close notif panel when clicking outside
document.addEventListener('click', e => {
  const panel = document.getElementById('notif-panel');
  const bell = document.getElementById('notif-bell');
  if (panel && bell && !panel.contains(e.target) && !bell.contains(e.target)) {
    panel.style.display = 'none';
  }
});

// ── Dashboard ──
function updateDashboard() {
  const port = S.portfolio;
  let invested = 0, curVal = 0;
  Object.entries(port.holdings).forEach(([sym, h]) => {
    invested += h.qty * h.avgPrice;
    curVal += h.qty * (S.prices[sym]?.price || h.avgPrice);
  });
  const pnl = curVal - invested;
  const totalCap = port.cash + curVal;

  document.getElementById('ds-capital').textContent = fmt.currency(totalCap);
  document.getElementById('ds-pnl').textContent = (pnl >= 0 ? '+' : '') + fmt.currency(pnl);
  document.getElementById('ds-pnl').style.color = pnl >= 0 ? 'var(--green)' : 'var(--red)';
  document.getElementById('ds-pnl-pct').textContent = invested > 0
    ? fmt.pct(pnl / invested)
    : 'No positions yet';
  document.getElementById('ds-pnl-pct').className = 'stat-change ' + (pnl >= 0 ? 'up' : 'down');
  document.getElementById('ds-trades').textContent = port.trades.length;

  // Rationality score
  if (S.tradeLogs.length === 0) {
    document.getElementById('ds-rational').textContent = '—';
    document.getElementById('ds-rational-label').textContent = 'Make your first trade';
  } else {
    const score = calcRationalityScore();
    const el = document.getElementById('ds-rational');
    el.textContent = score + '/100';
    el.style.color = score >= 70 ? 'var(--green)' : score >= 40 ? 'var(--yellow)' : 'var(--red)';
    document.getElementById('ds-rational-label').textContent =
      score >= 70 ? 'Disciplined investor' : score >= 40 ? 'Somewhat emotional' : 'Highly emotional';
  }

  // AI Insight
  if (S.tradeLogs.length > 0) {
    const latest = S.tradeLogs[0];
    document.getElementById('ai-insight-title').textContent = latest.behavior.emotion;
    document.getElementById('ai-insight-text').textContent =
      `Your last detected behavior was "${latest.behavior.emotion}" on ${latest.trade.symbol}. ${latest.behavior.insight}`;
  }

  // Recent detections
  const detEl = document.getElementById('dash-detections');
  if (!S.tradeLogs.length) {
    detEl.innerHTML = '<div class="empty-inline">🧠 No detections yet</div>';
  } else {
    detEl.innerHTML = S.tradeLogs.slice(0, 5).map(log => `
      <div class="detection-item" style="border-left-color: ${log.behavior.color}">
        <span class="detection-icon">${log.behavior.icon}</span>
        <div>
          <div class="detection-emotion" style="color:${log.behavior.color}">${log.behavior.emotion}</div>
          <div class="detection-sym">${log.trade.action.toUpperCase()} ${log.trade.qty}× ${log.trade.symbol}</div>
        </div>
        <div class="bp-score-val" style="margin-left:auto;font-size:14px;color:${log.behavior.color}">${log.behavior.score}/10</div>
      </div>
    `).join('');
  }

  // Load the tip of the day
  if (typeof loadTipOfDay === 'function') {
    loadTipOfDay();
  }
}

function initMarket() {
  if (Object.keys(S.prices).length === 0) seedPrices();
  renderWatchlist();
  loadMarketCatalog(S.marketTab);
  renderSimPortfolio();
  initTickerBar();
  fetchCryptoLive();
  fetchFinnhubLive();
  if (!S.tickInterval) S.tickInterval = setInterval(tickPrices, 3000);
  if (!S.cryptoInterval) S.cryptoInterval = setInterval(fetchCryptoLive, 30000);
  if (!S.finnhubInterval) S.finnhubInterval = setInterval(fetchFinnhubLive, 5000);
  if (!S.newsInterval) S.newsInterval = setInterval(simulateMarketNews, 45000);
}

function simulateMarketNews() {
  if (!S.user || Object.keys(S.prices).length === 0) return;
  const headlines = [
    { src: "Global Finance", headlines: ["Central bank hints at rate cuts next quarter.", "Inflation data beats expectations across major economies.", "Tech sector rallies amid strong earnings reports."] },
    { src: "Market Watch", headlines: ["Volatility spikes as geopolitical tensions re-emerge.", "Retail investors pouring into emerging markets.", "Energy stocks surge following supply chain disruptions."] },
    { src: "Crypto Today", headlines: ["Major regulatory framework proposed for digital assets.", "Institutional adoption continues to drive crypto markets.", "New scalability upgrades boost network efficiency."] },
    { src: "InvestIQ Alert", headlines: ["Unusual options activity detected in the technology sector.", "Market sentiment index flashes extreme optimism.", "Economic calendar shows major catalyst arriving soon."] }
  ];
  const category = headlines[Math.floor(Math.random() * headlines.length)];
  const headline = category.headlines[Math.floor(Math.random() * category.headlines.length)];
  addNotification('market', `News: ${category.src}`, headline);
}

function seedPrices() {
  Object.values(MARKET_DB).flat().forEach(s => {
    if (Number.isFinite(s.price) && s.price > 0) seedStockPrice(s, s.price);
  });
}

// ── Live Crypto Fallback ──
async function fetchCryptoLive() {
  try {
    const urls = ["bitcoin", "ethereum", "binancecoin", "solana", "ripple", "cardano", "dogecoin", "avalanche-2"];
    const res = await fetch(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=inr&ids=${urls.join(',')}`);
    if (!res.ok) throw new Error('rate-limited');
    const data = await res.json();
    data.forEach(d => {
      const c = MARKET_DB.crypto.find(x => x.id === d.id);
      if (!c) return;
      const p = d.current_price;
      const old = S.prices[c.symbol]?.price || p;
      S.prices[c.symbol] = { price: p, change24h: d.price_change_percentage_24h / 100, high: d.high_24h, low: d.low_24h, vol: c.vol, cap: c.cap, isLive: true };
      S.history[c.symbol].push(p);
      if (S.history[c.symbol].length > 61) S.history[c.symbol].shift();
      flashPrice(c.symbol, p > old);
    });
    if (S.marketTab === 'crypto') updateWatchlistPrices();
    updateTickerPrices();
    if (S.selectedSymbol && MARKET_DB.crypto.find(c => c.symbol === S.selectedSymbol)) refreshDetailPanel();
  } catch (e) {
    // If live API is rate-limited, fail over so local simulation takes over
    MARKET_DB.crypto.forEach(c => {
      if (S.prices[c.symbol]) S.prices[c.symbol].isLive = false;
    });
  }
}

let finnhubQueue = [];

async function fetchFinnhubLive() {
  if (finnhubQueue.length === 0) finnhubQueue = buildQuoteQueue();

  const batch = finnhubQueue.splice(0, QUOTE_BATCH_SIZE);
  for (const sym of batch) {
    try { await fetchFinnhubQuote(sym, { force: true, silent: true }); }
    catch (e) { /* silent fail, drift sim continues */ }
  }

  updateWatchlistPrices();
  updateTickerPrices();
  if (S.selectedSymbol) refreshDetailPanel();
}

function buildQuoteQueue() {
  const priority = [
    S.selectedSymbol,
    ...S.visibleSymbols,
    ...Object.keys(S.portfolio.holdings || {}),
    ...MARKET_DB.indian.slice(0, 8).map(s => s.symbol),
    ...MARKET_DB.global.slice(0, 4).map(s => s.symbol),
  ].filter(Boolean);

  const unique = [...new Set(priority)].filter(sym => MARKET_API[getMarketForSymbol(sym)]);
  const now = Date.now();
  return unique.sort((a, b) => (S.quoteCache[a] || 0) - (S.quoteCache[b] || 0))
    .filter(sym => !S.quoteCache[sym] || now - S.quoteCache[sym] >= QUOTE_REFRESH_MS);
}

// ── Price Tick ──
function isMarketOpen(symbol) {
  const tab = getMarketForSymbol(symbol);
  if (tab === 'crypto') return true; // Crypto 24/7
  const now = new Date();
  const day = now.getDay();
  if (day === 0 || day === 6) return false; // Weekend closed
  const time = now.getHours() * 100 + now.getMinutes();
  if (tab === 'indian') return time >= 915 && time <= 1530;
  if (tab === 'global') return time >= 1900 || time <= 130;
  return true;
}

function tickPrices() {
  Object.keys(S.prices).forEach(sym => {
    const s = getStockBySymbol(sym);
    if (!s) return;
    const p = S.prices[s.symbol];
    if (!p) return;

    const isOpen = isMarketOpen(s.symbol);
    const liveAge = p.liveUpdatedAt ? Date.now() - p.liveUpdatedAt : Infinity;
    const liveMultiplier = p.isLive ? (liveAge < 8000 ? 0.08 : 0.25) : 1;
    const activityMultiplier = (isOpen ? 1 : 0.05) * liveMultiplier; // keep ui alive even between quote polls
    const basePrice = Number.isFinite(s.price) && s.price > 0 ? s.price : p.price;
    const driftCorrection = (basePrice - p.price) * (0.05 * activityMultiplier);
    const chg = (Math.random() - 0.5) * (p.vol || s.vol || 0.014) * activityMultiplier;
    const np = Math.max(p.price * (1 + chg) + driftCorrection, 0.01);
    const old = p.price;
    p.price = np;
    p.high = Math.max(p.high, np);
    p.low = Math.min(p.low, np);
    p.lastUpdated = Date.now();
    S.history[s.symbol].push(np);
    if (S.history[s.symbol].length > 61) S.history[s.symbol].shift();
    if (Math.abs(chg) > 0.0018) flashPrice(s.symbol, np > old);

    // Stop Loss Auto-Execution (server-side validated)
    const h = S.portfolio.holdings[s.symbol];
    if (h && h.sl && h.qty > 0 && np <= h.sl) {
      const slQty = h.qty;
      const slLog = { trade: { symbol: s.symbol, action: 'sell', qty: slQty, price: np, time: new Date().toISOString() }, behavior: { emotion: 'Stop Loss Hit', icon: '🛑', color: '#A1A1AA', bias: 'Automated', score: 95, insight: 'Disciplined exit according to pre-set stop loss levels.' }, timestamp: new Date().toISOString() };
      // Execute stop-loss via server
      fetch('/api/trade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sell', symbol: s.symbol, qty: slQty, price: np, log: slLog }),
        credentials: 'include'
      }).then(r => r.json()).then(data => {
        if (data.success) {
          S.portfolio = data.portfolio;
          S.tradeLogs = data.logs || S.tradeLogs;
          addNotification('trade', `🛑 STOP LOSS HIT — ${s.symbol}`, `Sold ${slQty >= 1 ? slQty.toFixed(2) : slQty.toFixed(4)} shares @ ${fmt.price(np, s.symbol)}`);
          showBehaviorPopup(slLog.behavior, slLog.trade);
          addToAIFeed(slLog);
          renderSimPortfolio();
          updateDashboard();
        }
      }).catch(() => { /* silent fail for stop-loss, will retry next tick */ });
    }
  });

  updateWatchlistPrices();
  if (S.selectedSymbol) refreshDetailPanel();
  updateTickerPrices();
  renderSimPortfolio();
  updateDashboard();
  if (document.getElementById('view-portfolio')?.style.display !== 'none') runPortfolioAI();
}

// ── Watchlist ──
function switchMarketTab(tab) {
  S.searchSeq++;
  if (S.searchTimer) clearTimeout(S.searchTimer);
  S.marketTab = tab;
  document.getElementById('stock-search').value = '';
  S.filterText = '';
  S.searchStatus[tab] = 'idle';
  ['indian', 'global', 'crypto'].forEach(t =>
    document.getElementById('tab-' + t).classList.toggle('active', t === tab));
  renderWatchlist();
  loadMarketCatalog(tab);
}

function filterStocks(val) {
  S.filterText = val.toLowerCase().trim();
  S.searchSeq++;
  if (S.searchTimer) clearTimeout(S.searchTimer);
  S.searchStatus[S.marketTab] = S.filterText.length >= 2 ? 'queued' : 'idle';
  renderWatchlist();
  if (S.filterText.length >= 2) {
    scheduleMarketSearch(S.marketTab, S.filterText);
  } else {
    loadMarketCatalog(S.marketTab);
  }
}

function renderWatchlist() {
  const stocks = MARKET_DB[S.marketTab].filter(s =>
    !S.filterText ||
    s.symbol.toLowerCase().includes(S.filterText) ||
    s.name.toLowerCase().includes(S.filterText)
  );
  document.getElementById('stock-list').innerHTML = stocks.map(s => {
    const p = S.prices[s.symbol] || {};
    const up = (p.change24h || 0) >= 0;
    const active = S.selectedSymbol === s.symbol;
    return `<div class="stock-item${active ? ' active' : ''}" id="si-${s.symbol}" onclick="selectStock('${s.symbol}')">
      <div><div class="si-sym">${s.symbol}</div><div class="si-name">${s.name}</div></div>
      <div class="si-right">
        <div class="si-price" id="sip-${s.symbol}">${fmt.price(p.price || s.price, s.symbol)}</div>
        <div class="si-chg ${up ? 'up' : 'down'}" id="sic-${s.symbol}">${up ? '▲' : '▼'} ${(Math.abs(p.change24h || 0) * 100).toFixed(2)}%</div>
      </div>
    </div>`;
  }).join('');
}

function updateWatchlistPrices() {
  MARKET_DB[S.marketTab].forEach(s => {
    const pEl = document.getElementById('sip-' + s.symbol);
    const cEl = document.getElementById('sic-' + s.symbol);
    if (!pEl || !cEl) return;
    const p = S.prices[s.symbol];
    if (!p) return;
    pEl.textContent = fmt.price(p.price, s.symbol);
    const up = p.change24h >= 0;
    cEl.textContent = (up ? '▲ ' : '▼ ') + (Math.abs(p.change24h) * 100).toFixed(2) + '%';
    cEl.className = 'si-chg ' + (up ? 'up' : 'down');
  });
}

function flashPrice(sym, up) {
  const el = document.getElementById('sip-' + sym);
  if (!el) return;
  el.classList.remove('flash-up', 'flash-down');
  void el.offsetWidth;
  el.classList.add(up ? 'flash-up' : 'flash-down');
  setTimeout(() => el.classList.remove('flash-up', 'flash-down'), 400);
}

// ── Ticker Bar ──
function initTickerBar() {
  const all = [...MARKET_DB.indian.slice(0, 8), ...MARKET_DB.global.slice(0, 4), ...MARKET_DB.crypto.slice(0, 4)];
  const generateItems = (offset) => all.map(s => {
    return `<span class="ticker-item">
      <span class="t-sym">${s.symbol}</span>
      <span class="t-price" id="t-pr-${s.symbol}-${offset}">—</span>
      <span class="t-chg" id="t-chg-${s.symbol}-${offset}">—</span>
    </span>`;
  }).join('');
  const bar = document.getElementById('ticker-bar');
  if (bar) bar.innerHTML = `<div class="ticker-inner">${generateItems(1)}${generateItems(2)}</div>`;
  updateTickerPrices();
}

function updateTickerPrices() {
  const all = [...MARKET_DB.indian.slice(0, 8), ...MARKET_DB.global.slice(0, 4), ...MARKET_DB.crypto.slice(0, 4)];
  all.forEach(s => {
    const p = S.prices[s.symbol]; if (!p) return;
    const up = p.change24h >= 0;
    const priceStr = fmt.price(p.price, s.symbol);
    const chgStr = `${up ? '▲' : '▼'}${(Math.abs(p.change24h) * 100).toFixed(2)}%`;
    const chgColor = up ? 'var(--green)' : 'var(--red)';
    [1, 2].forEach(offset => {
      const prEl = document.getElementById(`t-pr-${s.symbol}-${offset}`);
      const chgEl = document.getElementById(`t-chg-${s.symbol}-${offset}`);
      if (prEl) prEl.textContent = priceStr;
      if (chgEl) { chgEl.textContent = chgStr; chgEl.style.color = chgColor; }
    });
  });
}

// ── Stock Selection & Chart ──
function selectStock(sym) {
  S.selectedSymbol = sym;
  document.querySelectorAll('.stock-item').forEach(el => el.classList.remove('active'));
  const el = document.getElementById('si-' + sym);
  if (el) el.classList.add('active');

  document.getElementById('detail-placeholder').style.display = 'none';
  const dc = document.getElementById('detail-content');
  dc.style.display = 'flex';
  dc.style.flexDirection = 'column';

  refreshDetailPanel();
  renderDetailChart(sym);
  
  const activeTabEl = document.querySelector('.chart-tab.active');
  const activeTab = activeTabEl ? activeTabEl.id.replace('ctab-', '') : 'live';
  if (activeTab !== 'live') renderPerfChart(sym, activeTab);

  updateTradeTotal();
}

// Dynamic API-backed watchlist overrides. These sit after the original small
// static watchlist functions so the simulator uses the Finnhub catalog at run time.
function renderWatchlist() {
  const status = S.catalogStatus[S.marketTab];
  const searchStatus = S.searchStatus[S.marketTab];
  const filtered = MARKET_DB[S.marketTab].filter(s => {
    const filterText = S.filterText || '';
    if (!filterText) return true;
    const symMatch = s.symbol && s.symbol.toLowerCase().includes(filterText);
    const nameMatch = s.name && s.name.toLowerCase().includes(filterText);
    return symMatch || nameMatch;
  });
  const stocks = filtered.slice(0, WATCHLIST_RENDER_LIMIT);
  stocks.forEach(stock => seedStockPrice(stock));

  let note = '';
  if (searchStatus === 'loading' || searchStatus === 'queued') {
    note = `<div class="stock-list-note">Searching Finnhub for "${escapeHtml(S.filterText)}"...</div>`;
  } else if (searchStatus === 'empty' && S.filterText.length >= 2) {
    note = `<div class="stock-list-note">No new API matches for "${escapeHtml(S.filterText)}". Showing local matches.</div>`;
  } else if (searchStatus === 'invalid_key' && S.filterText.length >= 2) {
    note = '<div class="stock-list-note warn">Finnhub API returned an error. Check server logs.</div>';
  } else if (searchStatus === 'error' && S.filterText.length >= 2) {
    note = '<div class="stock-list-note warn">Symbol search failed. Showing local matches.</div>';
  } else if (status === 'loading') {
    note = '<div class="stock-list-note">Loading more symbols from Finnhub...</div>';
  } else if (filtered.length > WATCHLIST_RENDER_LIMIT) {
    note = `<div class="stock-list-note">Showing ${WATCHLIST_RENDER_LIMIT} of ${filtered.length}. Type more to narrow results.</div>`;
  }

  const rows = stocks.map(s => {
    const p = S.prices[s.symbol] || {};
    const up = (p.change24h || 0) >= 0;
    const active = S.selectedSymbol === s.symbol;
    const id = stockDomId(s.symbol);
    const price = p.price || s.price;
    const priceText = price ? fmt.price(price, s.symbol) : fmt.price(fallbackPriceForStock(s), s.symbol);
    const changeText = p.price ? `${up ? '+' : '-'} ${(Math.abs(p.change24h || 0) * 100).toFixed(2)}%` : (s.source === 'api' ? 'API result' : 'Simulated');
    const clickArg = escapeHtml(JSON.stringify(s.symbol));
    return `<div class="stock-item${active ? ' active' : ''}" id="si-${id}" onclick="selectStock(${clickArg})">
      <div><div class="si-sym">${escapeHtml(s.symbol)}</div><div class="si-name">${escapeHtml(s.name)}</div></div>
      <div class="si-right">
        <div class="si-price" id="sip-${id}">${escapeHtml(priceText)}</div>
        <div class="si-chg ${up ? 'up' : 'down'}" id="sic-${id}">${escapeHtml(changeText)}</div>
      </div>
    </div>`;
  }).join('');

  const empty = !stocks.length ? '<div class="stock-list-note">No matching symbols found.</div>' : '';
  document.getElementById('stock-list').innerHTML = note + rows + empty;
  requestVisibleQuotes(stocks);
}

function updateWatchlistPrices() {
  Object.keys(S.prices).forEach(sym => {
    const id = stockDomId(sym);
    const pEl = document.getElementById('sip-' + id);
    const cEl = document.getElementById('sic-' + id);
    if (!pEl || !cEl) return;
    const p = S.prices[sym];
    if (!p) return;
    pEl.textContent = fmt.price(p.price, sym);
    const up = p.change24h >= 0;
    cEl.textContent = (up ? '+ ' : '- ') + (Math.abs(p.change24h) * 100).toFixed(2) + '%';
    cEl.className = 'si-chg ' + (up ? 'up' : 'down');
  });
}

function flashPrice(sym, up) {
  const el = document.getElementById('sip-' + stockDomId(sym));
  if (!el) return;
  el.classList.remove('flash-up', 'flash-down');
  void el.offsetWidth;
  el.classList.add(up ? 'flash-up' : 'flash-down');
  setTimeout(() => el.classList.remove('flash-up', 'flash-down'), 400);
}

function getTickerStocks() {
  return [
    ...MARKET_DB.indian.filter(s => S.prices[s.symbol]).slice(0, 8),
    ...MARKET_DB.global.filter(s => S.prices[s.symbol]).slice(0, 4),
    ...MARKET_DB.crypto.filter(s => S.prices[s.symbol]).slice(0, 4),
  ];
}

function initTickerBar() {
  const all = getTickerStocks();
  const generateItems = (offset) => all.map(s => {
    const id = stockDomId(s.symbol);
    return `<span class="ticker-item">
      <span class="t-sym">${escapeHtml(s.symbol)}</span>
      <span class="t-price" id="t-pr-${id}-${offset}">-</span>
      <span class="t-chg" id="t-chg-${id}-${offset}">-</span>
    </span>`;
  }).join('');
  const bar = document.getElementById('ticker-bar');
  if (bar) bar.innerHTML = `<div class="ticker-inner">${generateItems(1)}${generateItems(2)}</div>`;
  updateTickerPrices();
}

function updateTickerPrices() {
  getTickerStocks().forEach(s => {
    const p = S.prices[s.symbol]; if (!p) return;
    const up = p.change24h >= 0;
    const priceStr = fmt.price(p.price, s.symbol);
    const chgStr = `${up ? '+' : '-'}${(Math.abs(p.change24h) * 100).toFixed(2)}%`;
    const chgColor = up ? 'var(--green)' : 'var(--red)';
    const id = stockDomId(s.symbol);
    [1, 2].forEach(offset => {
      const prEl = document.getElementById(`t-pr-${id}-${offset}`);
      const chgEl = document.getElementById(`t-chg-${id}-${offset}`);
      if (prEl) prEl.textContent = priceStr;
      if (chgEl) { chgEl.textContent = chgStr; chgEl.style.color = chgColor; }
    });
  });
}

async function selectStock(sym) {
  const stock = getStockBySymbol(sym);
  if (!stock) return;

  S.selectedSymbol = sym;
  seedStockPrice(stock);
  document.querySelectorAll('.stock-item').forEach(el => el.classList.remove('active'));
  const el = document.getElementById('si-' + stockDomId(sym));
  if (el) el.classList.add('active');

  document.getElementById('detail-placeholder').style.display = 'none';
  const dc = document.getElementById('detail-content');
  dc.style.display = 'flex';
  dc.style.flexDirection = 'column';

  refreshDetailPanel();
  renderDetailChart(sym);

  if (MARKET_API[getMarketForSymbol(sym)]) {
    await fetchFinnhubQuote(sym, { force: true, silent: true });
    if (S.selectedSymbol === sym) {
      refreshDetailPanel();
      renderDetailChart(sym);
      updateWatchlistPrices();
    }
  }

  const activeTabEl = document.querySelector('.chart-tab.active');
  const activeTab = activeTabEl ? activeTabEl.id.replace('ctab-', '') : 'live';
  if (activeTab !== 'live') renderPerfChart(sym, activeTab);

  updateTradeTotal();
}

function refreshDetailPanel() {
  const sym = S.selectedSymbol; if (!sym) return;
  const stock = getStockBySymbol(sym);
  const p = S.prices[sym]; if (!p || !stock) return;

  document.getElementById('d-name').textContent = stock.name;
  document.getElementById('d-symbol').textContent = sym + ' · ' + stock.sector;
  const srcEl = document.getElementById('d-source');
  const sourceName = p.quoteSource === 'yahoo' ? 'Yahoo' : p.quoteSource === 'finnhub' ? 'Finnhub' : '';
  srcEl.textContent = p.isLive ? `Live ${sourceName}`.trim() : 'Simulated';
  srcEl.className = 'source-badge ' + (p.isLive ? 'live' : 'sim');

  const priceEl = document.getElementById('d-price');
  priceEl.textContent = fmt.price(p.price, sym);
  priceEl.style.color = p.change24h >= 0 ? 'var(--green)' : 'var(--red)';

  const chgEl = document.getElementById('d-change');
  const up = p.change24h >= 0;
  chgEl.textContent = (up ? '▲ ' : '▼ ') + (Math.abs(p.change24h) * 100).toFixed(2) + '% (24h)';
  chgEl.style.color = up ? 'var(--green)' : 'var(--red)';

  document.getElementById('d-high').textContent = fmt.price(p.high, sym);
  document.getElementById('d-low').textContent = fmt.price(p.low, sym);
  document.getElementById('d-vol').textContent = (p.vol * 100).toFixed(1) + '% σ';
  document.getElementById('d-cap').textContent = p.cap || '—';

  // Cash & holding
  document.getElementById('tm-cash').textContent = fmt.currency(S.portfolio.cash);
  const h = S.portfolio.holdings[sym];
  const holdWrap = document.getElementById('tm-holding-wrap');
  if (h && h.qty > 0) {
    holdWrap.style.display = 'flex';
    const pnlPct = ((p.price - h.avgPrice) / h.avgPrice * 100).toFixed(2);
    document.getElementById('tm-holding').textContent =
      `${h.qty} shares @ ${fmt.price(h.avgPrice, sym)} (${pnlPct >= 0 ? '+' : ''}${pnlPct}%)`;
  } else {
    holdWrap.style.display = 'none';
  }

  // Live chart update
  if (S.charts.detail) {
    const isCandle = S.chartType === 'candlestick';
    if (isCandle) {
      fetchOHLC(sym).then(seriesData => {
        if (S.selectedSymbol === sym && S.charts.detail) {
          S.charts.detail.updateSeries([{ data: seriesData }]);
        }
      });
    } else {
      const hist = S.history[sym] || [];
      const seriesData = hist.map((p, i) => {
        return { x: new Date(Date.now() - (60 - i) * 60000).getTime(), y: p };
      });
      S.charts.detail.updateSeries([{ data: seriesData }]);
    }
  }
}

async function renderDetailChart(sym) {
  const currentSym = S.selectedSymbol;
  if(sym !== currentSym) return;

  const isCandle = S.chartType === 'candlestick';
  let seriesData = [];

  if (isCandle) {
    seriesData = await fetchOHLC(sym);
  } else {
    const hist = S.history[sym] || [];
    seriesData = hist.map((p, i) => ({
      x: new Date(Date.now() - (60 - i) * 60000).getTime(), 
      y: p
    }));
  }

  if (S.selectedSymbol !== currentSym) return; // Prevent race conditions
  destroyChart('detail');

  const options = {
    series: [{ name: 'Price', data: seriesData }],
    chart: { type: isCandle ? 'candlestick' : 'area', height: '100%', background: 'transparent', toolbar: { show: false }, animations: { enabled: false } },
    theme: { mode: 'dark' },
    dataLabels: { enabled: false },
    stroke: isCandle ? { width: 1 } : { curve: 'straight', width: 2 },
    xaxis: { type: 'datetime', labels: { show: false }, axisBorder: { show: false }, axisTicks: { show: false } },
    yaxis: { tooltip: { enabled: true }, labels: { style: { colors: 'rgba(161,161,170,.7)', fontFamily: 'Jost' }, formatter: (val) => fmt.price(val, sym) } },
    grid: { borderColor: 'rgba(42,42,46,.6)', strokeDashArray: 2, xaxis: { lines: { show: false } }, yaxis: { lines: { show: true } } },
    tooltip: { theme: 'dark' }
  };

  if (!isCandle) {
    options.colors = ['#39FF14'];
    options.fill = { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: 0.4, opacityTo: 0.0, stops: [0, 100] } };
  } else {
    options.plotOptions = { candlestick: { colors: { upward: '#39FF14', downward: '#FF3B3B' } } };
  }

  S.charts.detail = new ApexCharts(document.querySelector("#detailChart"), options);
  S.charts.detail.render();
}

function switchChartTab(tab) {
  document.querySelectorAll('.chart-tab').forEach(el => el.classList.remove('active'));
  const btn = document.getElementById('ctab-' + tab);
  if (btn) btn.classList.add('active');

  const liveArea = document.getElementById('chart-live-area');
  const perfArea = document.getElementById('chart-perf-area');

  if (tab === 'live') {
    liveArea.style.display = 'flex';
    perfArea.style.display = 'none';
  } else {
    liveArea.style.display = 'none';
    perfArea.style.display = 'flex';
    renderPerfChart(S.selectedSymbol, tab);
  }
}

async function renderPerfChart(sym, period) {
  destroyChart('perf');
  const p = S.prices[sym];
  if (!p) return;

  const isCandle = S.chartType === 'candlestick';
  const histData = await fetchHistoricalData(sym, period);
  
  if (S.selectedSymbol !== sym) return; // Prevent race conditions
  if (histData.length === 0) return;

  const seriesData = histData.map(d => ({
    x: d.x,
    y: isCandle ? d.y : d.c
  }));

  const options = {
    series: [{ name: 'Price', data: seriesData }],
    chart: { type: isCandle ? 'candlestick' : 'area', height: '100%', background: 'transparent', toolbar: { show: false } },
    theme: { mode: 'dark' },
    dataLabels: { enabled: false },
    stroke: isCandle ? { width: 1 } : { curve: 'smooth', width: 2 },
    xaxis: { type: 'datetime', labels: { style: { colors: 'rgba(161,161,170,.5)', fontFamily: 'Jost' } }, axisBorder: { show: false }, axisTicks: { show: false } },
    yaxis: { labels: { style: { colors: 'rgba(161,161,170,.5)', fontFamily: 'Jost' }, formatter: (val) => fmt.price(val, sym) } },
    grid: { borderColor: 'rgba(42,42,46,.6)', strokeDashArray: 2 },
    tooltip: { theme: 'dark' }
  };

  if (!isCandle) {
    options.colors = ['#4A9EFF'];
    options.fill = { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: 0.3, opacityTo: 0.0, stops: [0, 100] } };
  } else {
    options.plotOptions = { candlestick: { colors: { upward: '#39FF14', downward: '#FF3B3B' } } };
  }

  S.charts.perf = new ApexCharts(document.querySelector("#perfChart"), options);
  S.charts.perf.render();

  const firstVal = histData[0].c;
  const cur = p.price;
  const ret = ((cur - firstVal) / firstVal * 100).toFixed(2);
  
  document.getElementById('year-perf-bar').innerHTML = `
    <div style="display:flex; justify-content:space-between; margin-bottom:8px; padding-top:12px; border-top:1px solid rgba(42,42,46,.5);">
      <span style="font-size:12px; color:var(--t2)">Performance (${period.toUpperCase()})</span>
      <span style="color:${ret >= 0 ? 'var(--green)' : 'var(--red)'}; font-weight:500;">${ret >= 0 ? '+' : ''}${ret}%</span>
    </div>
  `;
}

// ── Trade ──
function toggleTradeMode() {
  S.tradeMode = document.getElementById('trade-mode').value;
  document.getElementById('trade-input-label').textContent = S.tradeMode === 'qty' ? 'Qty' : 'Value (₹)';
  document.getElementById('trade-total-label').textContent = S.tradeMode === 'qty' ? 'Total Value' : 'Est. Qty';

  const qtyEl = document.getElementById('trade-qty');
  if (S.tradeMode === 'value') {
    qtyEl.step = '100';
    qtyEl.value = '1000';
  } else {
    qtyEl.step = '1';
    qtyEl.value = '1';
  }
  updateTradeTotal();
}

function adjustQty(delta) {
  const el = document.getElementById('trade-qty');
  const step = S.tradeMode === 'value' ? 100 : 1;
  el.value = Math.max(step, (parseFloat(el.value) || step) + (delta * step));
  updateTradeTotal();
}

function updateTradeTotal() {
  const inputVal = parseFloat(document.getElementById('trade-qty').value) || 0;
  const p = S.prices[S.selectedSymbol]?.price || 0;
  if (S.tradeMode === 'qty') {
    document.getElementById('trade-total').textContent = p > 0 ? fmt.price(p * inputVal, S.selectedSymbol) : '—';
  } else {
    const qty = p > 0 ? (inputVal / p).toFixed(4) : 0;
    document.getElementById('trade-total').textContent = qty ? qty + ' shares' : '—';
  }
}

async function executeTrade(action) {
  const sym = S.selectedSymbol;
  if (!sym) return;
  const inputVal = parseFloat(document.getElementById('trade-qty').value) || 0;
  if (inputVal <= 0) return;

  const price = S.prices[sym]?.price || 0;
  let qty, total;

  if (S.tradeMode === 'qty') {
    qty = inputVal;
    total = price * qty;
  } else {
    total = inputVal;
    qty = total / price;
  }

  // Client-side pre-validation (for instant UX feedback only — server is the source of truth)
  if (action === 'buy' && total > S.portfolio.cash) { alert('Insufficient cash!'); return; }
  if (action === 'sell') {
    const h = S.portfolio.holdings[sym];
    if (!h || h.qty < qty) { alert(`You only hold ${h?.qty ? h.qty.toFixed(4) : 0} shares.`); return; }
  }

  // ── Behavioral AI (runs on client for instant feedback) ──
  const trade = { symbol: sym, action, qty, price, time: new Date().toISOString() };
  const behavior = detectBehavior(trade);
  const log = { trade, behavior, timestamp: trade.time };

  // ── Server-Side Trade Execution (source of truth) ──
  try {
    const res = await fetch('/api/trade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, symbol: sym, qty, price, log }),
      credentials: 'include'
    });
    const data = await res.json();

    if (!res.ok) {
      alert(data.error || 'Trade failed on server.');
      return;
    }

    // Sync local state with server-validated portfolio
    S.portfolio = data.portfolio;
    S.tradeLogs = data.logs || S.tradeLogs;
  } catch (err) {
    alert('Could not connect to the server. Is the backend running?');
    return;
  }

  // Notification
  const actLabel = action === 'buy' ? '🟢 BUY' : action === 'sell' ? '🔴 SELL' : '⏸ HOLD';
  const qtyDisp = S.tradeMode === 'value' ? qty.toFixed(4) : qty;
  addNotification('trade', `${actLabel} — ${sym}`, `${qtyDisp} share${qty > 1 ? 's' : ''} @ ${fmt.price(price, sym)} · Total: ${fmt.price(total, sym)}`);
  if (behavior.score < 60) {
    setTimeout(() => addNotification('ai', `🤖 AI Alert: ${behavior.emotion}`, behavior.insight.slice(0, 90) + '…'), 800);
  }

  // UI
  showBehaviorPopup(behavior, trade);
  addToAIFeed(log);
  renderSimPortfolio();
  refreshDetailPanel();
  updateDashboard();
  if (document.getElementById('view-portfolio')?.style.display !== 'none') runPortfolioAI();
  updateTradeTotal();
}

// ── Behavioral AI Engine ──
function detectBehavior(trade) {
  const { symbol: sym, action, qty, price } = trade;
  const p = S.prices[sym];
  const chg = p?.change24h || 0;
  const recent = S.portfolio.trades.slice(1, 7);
  const sameSym = recent.filter(t => t.symbol === sym).length;
  const stock = getStockBySymbol(sym);
  const h = S.portfolio.holdings[sym];

  // 1. Panic Sell — selling into a big drop
  if (action === 'sell' && chg < -0.03) return {
    emotion: 'Panic Selling', icon: '😱', score: 9, color: '#FF3B3B',
    bias: 'Loss Aversion + Herding',
    insight: `You sold during a ${(Math.abs(chg) * 100).toFixed(1)}% decline. Panic selling locks in losses at the worst possible time.`,
    tips: ['Ask: has the fundamental story changed, or just the price?', 'Panic sellers statistically buy back higher after recovery.', 'Set stop-losses before entering — not during the fall.'],
  };

  // 2. FOMO Buy — buying after a big single-day spike
  if (action === 'buy' && chg > 0.05 && sameSym === 0) return {
    emotion: 'FOMO Buying', icon: '🚀', score: 8, color: '#4A9EFF',
    bias: 'Fear of Missing Out (FOMO)',
    insight: `${sym} is already up ${(chg * 100).toFixed(1)}% today. Chasing rallies means buying near the top.`,
    tips: ["Past performance doesn't predict tomorrow's price.", 'Use dollar-cost averaging — buy in tranches, not all at once.', 'Ask: would you be comfortable if this fell 15% tomorrow?'],
  };

  // 3. Revenge / Overtrading — same stock multiple times fast
  if (sameSym >= 2) return {
    emotion: 'Overtrading / Revenge', icon: '🔥', score: 8, color: '#FF8C00',
    bias: 'Gambler\'s Fallacy + Sunk Cost',
    insight: `You have traded ${sym} ${sameSym + 1} times recently. Rapid repeated trades, especially after a loss, destroy returns through emotional noise.`,
    tips: ['Set a rule: max 2 trades per asset per day.', 'Each trade needs a written rationale before execution.', 'Step away for 10 minutes after 3+ consecutive trades.'],
  };



  // 4. Endowment Effect (Sunk Cost Fallacy) — holding onto heavy losers out of stubbornness
  if (action === 'hold' && h) {
    const gain = (price - h.avgPrice) / h.avgPrice;
    if (gain < -0.15) return {
      emotion: 'Endowment Effect', icon: '🪨', score: 6, color: '#A1A1AA',
      bias: 'Endowment Effect / Sunk Cost',
      insight: `You are holding ${sym} despite a ${(gain * 100).toFixed(1)}% loss. Refusing to sell a losing asset purely because you own it is the Endowment Effect.`,
      tips: ["Cut your losses early. Don't let a 15% loss become a 50% loss.", 'Opportunity cost: that capital could be performing better elsewhere.', 'Re-evaluate the stock fundamentally. Would you still buy it today at this lower price?'],
    };
  }

  // 5. Disposition Effect — selling winner too early (5–20% gain)
  if (action === 'sell' && h) {
    const gain = (price - h.avgPrice) / h.avgPrice;
    if (gain > 0.05 && gain < 0.20) return {
      emotion: 'Disposition Effect', icon: '😤', score: 6, color: '#A1A1AA',
      bias: 'Premature Profit-Taking',
      insight: `You're selling ${sym} with only a ${(gain * 100).toFixed(1)}% gain. The disposition effect drives investors to sell winners far too early.`,
      tips: ["Use a trailing stop-loss — don't sell based on feel.", 'Pre-set a target price when you buy, then stick to it.', 'Compare: how hard would it be to sell a losing position?'],
    };
  }

  // 6. Loss Aversion — averaging down without strategy
  if (action === 'buy' && chg < -0.02 && sameSym > 0) return {
    emotion: 'Loss Aversion', icon: '😰', score: 6, color: '#FF8C00',
    bias: 'Loss Aversion + Averaging Down',
    insight: `You're adding to ${sym} while it's falling. This is often driven by the emotional refusal to accept a loss, not genuine conviction.`,
    tips: ["Ask: would you buy this Fresh today at this price? If no, don't average down.", 'Max 2 adds before you accept the thesis is broken.', 'Set a hard floor — if it falls another 10%, you cut it.'],
  };

  // 7. Rational
  return {
    emotion: 'Rational Decision', icon: '🧠', score: 2, color: '#39FF14',
    bias: 'None detected',
    insight: `Your ${action} of ${qty}× ${sym} appears measured and non-reactive. The market is ${chg >= 0 ? 'positive' : 'slightly negative'} and your sizing looks balanced.`,
    tips: ['Document why you made this trade — helps with future discipline.', 'Review it again if the position moves >10% against you.'],
  };
}

function showBehaviorPopup(beh, trade) {
  document.getElementById('bp-icon').textContent = beh.icon;
  document.getElementById('bp-emotion').textContent = beh.emotion;
  document.getElementById('bp-emotion').style.color = beh.color;
  document.getElementById('bp-bias-label').textContent = 'Bias: ' + beh.bias;
  document.getElementById('bp-score').textContent = beh.score + '/10';
  document.getElementById('bp-score').style.color = beh.score <= 3 ? 'var(--green)' : beh.score <= 6 ? 'var(--yellow)' : 'var(--red)';
  document.getElementById('bp-insight').textContent = beh.insight;
  document.getElementById('bp-tips').innerHTML = beh.tips.map(t => `<div class="bp-tip">💡 ${t}</div>`).join('');
  const popup = document.getElementById('behavior-popup');
  popup.style.display = 'block';
  clearTimeout(popup._timer);
  popup._timer = setTimeout(closeBehaviorPopup, 14000);
}

function closeBehaviorPopup() {
  document.getElementById('behavior-popup').style.display = 'none';
}

function addToAIFeed(log) {
  const list = document.getElementById('ai-feed-list');
  if (!list) return; // Add null check to fix crash
  const empty = list.querySelector('.ai-feed-empty');
  if (empty) empty.remove();

  const item = document.createElement('div');
  item.className = 'feed-item fade-up';
  item.style.borderLeftColor = log.behavior.color;
  item.innerHTML = `
    <div class="feed-item-top">
      <span class="feed-item-icon">${log.behavior.icon}</span>
      <span class="feed-item-emotion" style="color:${log.behavior.color}">${log.behavior.emotion}</span>
      <span class="feed-item-sym">${log.trade.action.toUpperCase()} ${log.trade.qty}× ${log.trade.symbol}</span>
    </div>
    <div class="feed-item-insight">${log.behavior.insight.slice(0, 90)}…</div>`;
  list.prepend(item);

  const count = document.getElementById('ai-feed-count');
  if (count) {
    const cur = parseInt(count.textContent) || 0;
    count.textContent = (cur + 1) + ' detection' + (cur + 1 !== 1 ? 's' : '');
  }
}

// ── Sim Portfolio Panel ──
function renderSimPortfolio() {
  const port = S.portfolio;
  document.getElementById('sp-cash').textContent = fmt.currency(port.cash);

  let invested = 0, curVal = 0;
  Object.entries(port.holdings).forEach(([sym, h]) => {
    invested += h.qty * h.avgPrice;
    curVal += h.qty * (S.prices[sym]?.price || h.avgPrice);
  });
  const pnl = curVal - invested;
  const pnlEl = document.getElementById('sp-pnl');
  pnlEl.textContent = (pnl >= 0 ? '+' : '') + fmt.currency(pnl);
  pnlEl.style.color = pnl >= 0 ? 'var(--green)' : 'var(--red)';

  const holdEl = document.getElementById('sp-holdings');
  const entries = Object.entries(port.holdings).filter(([, h]) => h.qty > 0);
  if (!entries.length) {
    holdEl.innerHTML = '<div class="sp-empty">No holdings yet</div>';
    return;
  }
  holdEl.innerHTML = entries.map(([sym, h]) => {
    const cur = S.prices[sym]?.price || h.avgPrice;
    const pnlH = (cur - h.avgPrice) / h.avgPrice;
    return `<div class="holding-row">
      <div><div class="h-sym">${sym}</div><div class="h-qty">${h.qty} shares</div></div>
      <div class="h-pnl" style="color:${pnlH >= 0 ? 'var(--green)' : 'var(--red)'}">
        ${pnlH >= 0 ? '+' : ''}${(pnlH * 100).toFixed(2)}%<br>
        <span style="font-size:10px; color:var(--t3);">${fmt.price(cur * h.qty, sym)}</span>
      </div>
    </div>`;
  }).join('');
}

// ── Rationality Score ──
function calcRationalityScore() {
  if (!S.tradeLogs.length) return null;
  const deductions = { 'Panic Selling': 15, 'FOMO Buying': 12, 'Overtrading / Revenge': 10, 'Endowment Effect': 12, 'Disposition Effect': 6, 'Loss Aversion': 8 };
  let score = 100;
  S.tradeLogs.forEach(log => { score -= (deductions[log.behavior.emotion] || 0); });
  return Math.max(0, Math.min(100, score));
}

// ── Portfolio AI ──
function runPortfolioAI() {
  const trades = S.portfolio.trades;
  const logs = S.tradeLogs;

  if (!trades.length) {
    document.getElementById('port-empty').style.display = 'block';
    document.getElementById('port-report').style.display = 'none';
    return;
  }
  document.getElementById('port-empty').style.display = 'none';
  document.getElementById('port-report').style.display = 'block';

  // Score
  const score = calcRationalityScore();
  const scoreEl = document.getElementById('port-rationality');
  scoreEl.textContent = score + '/100';
  scoreEl.style.color = score >= 70 ? 'var(--green)' : score >= 40 ? 'var(--yellow)' : 'var(--red)';
  document.getElementById('rationality-fill').style.width = score + '%';
  document.getElementById('port-rat-desc').textContent =
    score >= 80 ? 'Excellent — disciplined & rational' :
      score >= 60 ? 'Good — minor emotional tendencies' :
        score >= 40 ? 'Moderate — several emotional biases' :
          'High risk — strong emotional trading';

  // Primary Bias
  const biasCounts = {};
  logs.forEach(l => { biasCounts[l.behavior.emotion] = (biasCounts[l.behavior.emotion] || 0) + 1; });
  const sorted = Object.entries(biasCounts).sort((a, b) => b[1] - a[1]);
  const topBias = sorted[0];
  const topLog = topBias ? logs.find(l => l.behavior.emotion === topBias[0]) : null;
  document.getElementById('port-bias-icon').textContent = topLog?.behavior.icon || '🧠';
  document.getElementById('port-bias-name').textContent = topBias?.[0] || 'None';
  document.getElementById('port-bias-name').style.color = topLog?.behavior.color || 'var(--cyan)';
  document.getElementById('port-bias-desc').textContent =
    topBias ? `Detected ${topBias[1]} time${topBias[1] > 1 ? 's' : ''}` : 'All trades look rational';

  // P&L + Win Rate
  let invested = 0, curVal = 0, wins = 0, closed = 0;
  Object.entries(S.portfolio.holdings).forEach(([sym, h]) => {
    invested += h.qty * h.avgPrice;
    curVal += h.qty * (S.prices[sym]?.price || h.avgPrice);
  });
  const pnl = curVal - invested;
  const ret = invested > 0 ? pnl / invested : 0;
  document.getElementById('port-return').textContent = (ret >= 0 ? '+' : '') + (ret * 100).toFixed(2) + '%';
  document.getElementById('port-return').style.color = ret >= 0 ? 'var(--green)' : 'var(--red)';
  document.getElementById('port-return-desc').textContent = fmt.currency(pnl);

  // Winrate (sell trades)
  const sellTrades = trades.filter(t => t.action === 'sell');
  sellTrades.forEach(t => {
    const bought = trades.filter(b => b.symbol === t.symbol && b.action === 'buy' && b.time < t.time);
    if (!bought.length) return;
    const avgBuy = bought.reduce((s, b) => s + b.price, 0) / bought.length;
    if (t.price > avgBuy) wins++;
    closed++;
  });
  const wr = closed > 0 ? (wins / closed * 100).toFixed(0) : '—';
  document.getElementById('port-winrate').textContent = wr !== '—' ? wr + '%' : '—';
  document.getElementById('port-winrate-desc').textContent = closed > 0 ? `${wins}/${closed} sell trades profitable` : 'No closed positions yet';

  // Behavioral breakdown
  const biasColors = {
    'Panic Selling': '#FF3B3B', 'FOMO Buying': '#4A9EFF', 'Overtrading / Revenge': '#FF8C00',
    'Overconfidence': '#FF8C00', 'Disposition Effect': '#A1A1AA', 'Loss Aversion': '#FF8C00', 'Rational Decision': '#39FF14',
  };
  const biasIcons = {
    'Panic Selling': '😱', 'FOMO Buying': '🚀', 'Overtrading / Revenge': '🔥',
    'Overconfidence': '🤑', 'Disposition Effect': '😤', 'Loss Aversion': '😰', 'Rational Decision': '🧠',
  };
  const maxCount = sorted[0]?.[1] || 1;
  document.getElementById('behavior-breakdown').innerHTML = sorted.map(([name, count]) => `
    <div class="bias-row">
      <span class="bias-icon">${biasIcons[name] || '🧠'}</span>
      <div class="bias-info">
        <div class="bias-name">${name}</div>
        <div class="bias-bar-wrap"><div class="bias-bar" style="width:${(count / maxCount * 100).toFixed(0)}%;background:${biasColors[name] || 'var(--cyan)'}"></div></div>
      </div>
      <div class="bias-count">${count}</div>
    </div>
  `).join('');

  // Composition chart
  destroyChart('comp');
  const holdings = Object.entries(S.portfolio.holdings).filter(([, h]) => h.qty > 0);
  if (holdings.length) {
    document.getElementById('composition-empty').style.display = 'none';
    const labels = holdings.map(([sym]) => sym);
    const values = holdings.map(([sym, h]) => h.qty * (S.prices[sym]?.price || h.avgPrice));
    const palette = ['#39FF14', '#4A9EFF', '#8BFFB0', '#FF8C00', '#FF3B3B', '#14b8a6', '#ec4899', '#8b5cf6'];
    const ctx = document.getElementById('compositionChart').getContext('2d');
    S.charts.comp = new Chart(ctx, {
      type: 'doughnut',
      data: { labels, datasets: [{ data: values, backgroundColor: palette.slice(0, labels.length), borderColor: '#121214', borderWidth: 3, hoverOffset: 6 }] },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { backgroundColor: 'rgba(18,18,20,.95)', borderColor: 'rgba(42,42,46,.8)', borderWidth: 1, titleColor: '#fff', bodyColor: '#A1A1AA', titleFont: { family: 'Syne', size: 13 }, bodyFont: { family: 'Jost', size: 12 }, padding: 12, callbacks: { label: c => ` ${c.label}: ${fmt.currency(c.raw)}` } } },
      },
    });
    document.getElementById('comp-legend').innerHTML = labels.map((l, i) =>
      `<div class="comp-legend-item"><div class="comp-dot" style="background:${palette[i]}"></div>${l}</div>`
    ).join('');
  } else {
    document.getElementById('composition-empty').style.display = 'block';
  }

  // Trade Timeline
  document.getElementById('trade-timeline').innerHTML = logs.slice(0, 20).map(log => {
    const t = log.trade;
    const beh = log.behavior;
    const d = new Date(log.timestamp);
    const time = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ' ' +
      d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    return `<div class="timeline-item">
      <span class="tl-icon">${beh.icon}</span>
      <div class="tl-body">
        <div class="tl-top">
          <span class="tl-action ${t.action}">${t.action.toUpperCase()}</span>
          <span class="tl-sym">${t.qty}× ${t.symbol}</span>
          <span class="tl-price">@ ${fmt.price(t.price, t.symbol)}</span>
          <span class="tl-emotion" style="background:${beh.color}22;color:${beh.color};border:1px solid ${beh.color}44">${beh.emotion}</span>
          <span class="tl-time" style="margin-left:auto">${time}</span>
        </div>
        <div class="tl-insight">${beh.bias !== 'None detected' ? '⚠️ Bias: ' + beh.bias + ' — ' : '✅ '}${beh.insight.slice(0, 100)}…</div>
      </div>
    </div>`;
  }).join('') || '<div style="color:var(--t3);text-align:center;padding:20px">No trade history yet</div>';

  // AI Recommendations
  const recs = generateRecommendations(logs);
  document.getElementById('ai-recs').innerHTML = recs.map(r =>
    `<div class="ai-rec-card">
      <div class="rec-icon">${r.icon}</div>
      <div class="rec-title">${r.title}</div>
      <div class="rec-text">${r.text}</div>
    </div>`
  ).join('');
}

function generateRecommendations(logs) {
  const counts = {};
  logs.forEach(l => counts[l.behavior.emotion] = (counts[l.behavior.emotion] || 0) + 1);
  const recs = [];

  if ((counts['Panic Selling'] || 0) >= 1)
    recs.push({ icon: '😱', title: 'Control Panic Selling', text: 'Set stop-losses before entering a position — not during a decline. A pre-planned exit removes the emotion from the decision completely.' });

  if ((counts['FOMO Buying'] || 0) >= 1)
    recs.push({ icon: '🚀', title: 'Avoid Chasing Rallies', text: "Never buy an asset just because it went up today. Wait for a pullback or use a scheduled buy strategy (SIP). If you missed a 10% rally, the next entry point will come." });

  if ((counts['Overtrading / Revenge'] || 0) >= 1)
    recs.push({ icon: '🔥', title: 'Reduce Trade Frequency', text: 'Set a personal rule: maximum 2–3 trades per week. Quality over quantity. Each trade should have a written thesis — if you can\'t write it down, don\'t place it.' });

  if ((counts['Endowment Effect'] || 0) >= 1)
    recs.push({ icon: '🪨', title: 'Cut the Dead Weight', text: 'You are letting losing positions drain your portfolio just because you already own them. Re-evaluate failing positions fundamentally, independent of your entry price.' });

  if ((counts['Loss Aversion'] || 0) >= 1)
    recs.push({ icon: '😰', title: 'Cut Losers, Let Winners Run', text: 'The most expensive habit is holding losers hoping they bounce. Set a hard max-loss rule (e.g. -15%) and sell automatically. Freed capital can find better opportunities.' });

  if ((counts['Disposition Effect'] || 0) >= 1)
    recs.push({ icon: '😤', title: 'Hold Your Winners Longer', text: 'You\'re taking profits too early. Use a trailing stop instead of selling at the first sign of gain. Let the market decide when to exit — not your impatience.' });

  if (recs.length === 0)
    recs.push({ icon: '🧠', title: 'Excellent Discipline!', text: 'Your trading patterns show strong rational decision-making. Keep journaling your trades and reviewing this analysis weekly. The best investors are those who know their own biases.' });

  // Always add a structural rec
  recs.push({ icon: '📅', title: 'Use Rupee-Cost Averaging', text: 'Instead of timing the market, invest a fixed amount weekly regardless of price. Over 12+ months, this strategy consistently outperforms emotional timing for most retail investors.' });

  return recs;
}

// ── DOMContentLoaded ──
window.addEventListener('DOMContentLoaded', async () => {
  const session = getSession();
  if (session) {
    // Verify JWT cookie is still valid before auto-login
    try {
      const res = await fetch(`/api/db/userdata/${encodeURIComponent(session.email)}`, { credentials: 'include' });
      if (res.ok) {
        launchApp(session);
      } else {
        // Token expired or invalid — clear stale session and show landing
        clearSession();
        document.getElementById('view-landing').classList.add('active');
      }
    } catch (e) {
      // Server unreachable — allow offline session (graceful degradation)
      launchApp(session);
    }
  } else {
    document.getElementById('view-landing').classList.add('active');
  }

  /* ===== THREE.JS HERO ===== */
  if (typeof THREE !== 'undefined') {
    const hc = document.getElementById('hero-canvas');
    if (hc) {
      const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .1, 100);
      cam.position.z = 5;
      const renderer = new THREE.WebGLRenderer({ canvas: hc, alpha: true, antialias: true });
      renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setClearColor(0, 0);
      window.addEventListener('resize', () => {
        renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
      });
      /* Floating chart bars in 3D */
      const mkBar = (x, h, z) => {
        const g = new THREE.BoxGeometry(.12, h, .12);
        const m = new THREE.MeshBasicMaterial({ color: 0x39FF14, transparent: true, opacity: .15 + Math.random() * .2 });
        const mesh = new THREE.Mesh(g, m); mesh.position.set(x, h / 2 - 1, z); return mesh;
      };
      const barsGroup = new THREE.Group();
      const barData = [.4, .7, .5, .9, .6, .8, .4, .95, .7, .85, .55, .92, .65, .78, .45, .88, .72, .6, .82, .5];
      barData.forEach((h, i) => barsGroup.add(mkBar(-4.75 + i * .52, h * 3, 0)));
      scene.add(barsGroup);
      /* Particle field */
      const partGeo = new THREE.BufferGeometry();
      const pCount = 300; const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount * 3; i++) pPos[i] = (Math.random() - .5) * 20;
      partGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const parts = new THREE.Points(partGeo, new THREE.PointsMaterial({ color: 0x39FF14, size: .04, transparent: true, opacity: .4 }));
      scene.add(parts);
      /* Connecting lines */
      const lGeo = new THREE.BufferGeometry();
      const lPts = [];
      for (let i = 0; i < 20; i++) { lPts.push((Math.random() - .5) * 10, (Math.random() - .5) * 6, (Math.random() - .5) * 4) }
      lGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lPts), 3));
      const lines = new THREE.Line(lGeo, new THREE.LineBasicMaterial({ color: 0x39FF14, transparent: true, opacity: .07 }));
      scene.add(lines);
      let ht = 0;
      (function animHero() {
        requestAnimationFrame(animHero);
        const vl = document.getElementById('view-landing');
        if (!vl || !vl.classList.contains('active')) return;
        ht += .006;
        barsGroup.rotation.y = Math.sin(ht * .4) * .3;
        barsGroup.position.y = Math.sin(ht * .6) * .15;
        parts.rotation.y = ht * .04; parts.rotation.x = ht * .02;
        renderer.render(scene, cam);
      })();
      /* Hero parallax */
      const hi = document.getElementById('hero-inner');
      window.addEventListener('scroll', () => {
        const vl = document.getElementById('view-landing');
        if (!vl || !vl.classList.contains('active')) return;
        hi.style.transform = `translateY(${scrollY * .28}px)`;
        hi.style.opacity = Math.max(0, 1 - scrollY / (innerHeight * .65));
      }, { passive: true });
    }
  }
});

// ── Tip of the Day ──
const DAILY_TIPS = [
  { text: "Never invest money you can't afford to lose. Always maintain an emergency fund covering 6 months of expenses before investing.", category: 'Risk Management' },
  { text: "Dollar-cost averaging (DCA) means investing a fixed amount at regular intervals. It removes the pressure of timing the market and reduces average cost over time.", category: 'Strategy' },
  { text: "The P/E ratio (Price-to-Earnings) tells you how much you pay per ₹1 of earnings. A high P/E may indicate overvaluation; compare it to sector peers.", category: 'Fundamentals' },
  { text: "Diversification is your best free lunch in investing. Spread across sectors, asset classes, and geographies to reduce unsystematic risk.", category: 'Portfolio' },
  { text: "Panic selling during market dips locks in losses. Historically, every market crash has been followed by a recovery. Patience is the most underrated investing skill.", category: 'Psychology' },
  { text: "A stop-loss order automatically sells a security when it falls to a set price. Set it before entering a trade — not during a fall — to avoid emotional decisions.", category: 'Risk Management' },
  { text: "FOMO (Fear of Missing Out) causes investors to chase rallies near the top. If you already missed a 15% move, wait for the next entry point rather than chasing.", category: 'Psychology' },
  { text: "Legendary investor Warren Buffett says: 'Be fearful when others are greedy, and greedy when others are fearful.' Contrarian thinking is the edge of rational investors.", category: 'Wisdom' },
  { text: "Compound interest is the 8th wonder of the world. ₹10,000 growing at 12% annually becomes ₹96,000 in 20 years — without adding a single rupee more.", category: 'Fundamentals' },
  { text: "Before buying any stock, ask: Would I be comfortable holding this if the market closed for 5 years? If no, reconsider your rationale.", category: 'Wisdom' },
  { text: "Volume matters. A breakout on high volume is more significant than one on low volume. Volume validates price moves.", category: 'Technical Analysis' },
  { text: "The disposition effect causes investors to sell winners too early and hold losers too long. Fight it by pre-setting target prices and stop-losses before trading.", category: 'Psychology' },
  { text: "Liquidity risk means you can't exit a position easily without impacting the price. Always check average daily volume before sizing a position.", category: 'Risk Management' },
  { text: "A healthy portfolio review happens quarterly — not daily. Constant monitoring leads to overtrading, higher costs, and emotional noise.", category: 'Strategy' },
  { text: "RSI (Relative Strength Index) above 70 signals overbought conditions; below 30 signals oversold. Use it as a guide, not a guarantee.", category: 'Technical Analysis' },
  { text: "Sector rotation: Money flows from defensive sectors (FMCG, pharma) during uncertainty, and into cyclicals (metals, auto) during recovery. Follow the money.", category: 'Strategy' },
  { text: "Index funds beat 80–90% of actively managed funds over long periods due to lower fees. Consider them the foundation of your portfolio.", category: 'Fundamentals' },
  { text: "Never average down without a clear, written thesis. Adding to a losing position out of hope (not logic) is one of the most expensive habits in retail trading.", category: 'Psychology' },
  { text: "Market cap = Share price × Total shares. Large-cap stocks (>₹20,000 Cr) are more stable; small-cap stocks offer higher growth potential with higher risk.", category: 'Fundamentals' },
  { text: "The 1% rule: Never risk more than 1% of your portfolio on a single trade. This keeps you in the game long enough to build skill and compound wealth.", category: 'Risk Management' },
  { text: "Earnings season (quarterly results) causes the most volatility. Options premiums spike before results — experienced traders use this to their advantage.", category: 'Advanced' },
  { text: "The Golden Ratio of investing: Spend 80% of your time researching and only 20% trading. Your edge comes from preparation, not speed.", category: 'Strategy' },
  { text: "Central bank decisions (RBI, Fed) move entire markets. Rising interest rates generally hurt growth stocks; falling rates boost them. Always watch macro signals.", category: 'Macroeconomics' },
  { text: "A trailing stop-loss moves up with the price but never down. It locks in profits while letting winners run — the perfect blend of discipline and patience.", category: 'Risk Management' },
  { text: "Read a company's annual report before investing. Focus on: revenue growth, profit margins, debt levels, and management commentary on future outlook.", category: 'Fundamentals' },
  { text: "The market can stay irrational longer than you can stay solvent. Never fight a strong trend — trade with momentum, not against it.", category: 'Wisdom' },
  { text: "SIP (Systematic Investment Plan) in mutual funds removes the emotion from investing entirely. Set it, automate it, and ignore short-term noise.", category: 'Strategy' },
  { text: "EBITDA (Earnings Before Interest, Tax, Depreciation & Amortization) helps compare companies across industries — it strips out financing and accounting differences.", category: 'Fundamentals' },
  { text: "Behavioral finance research shows that investors feel losses 2× more intensely than equivalent gains. This 'loss aversion' is the root cause of most investing mistakes.", category: 'Psychology' },
  { text: "Promoter holding above 60% is generally considered healthy. It shows the founders have 'skin in the game' and alignment with shareholder interests.", category: 'Fundamentals' },
];

function loadTipOfDay() {
  const el = document.getElementById('tip-text');
  const catEl = document.getElementById('tip-category');
  const dateEl = document.getElementById('tip-date');
  if (!el) return;

  // Deterministic daily tip (changes each day)
  const now = new Date();
  const dayIndex = Math.floor(now.getTime() / 86400000) % DAILY_TIPS.length;
  const tip = DAILY_TIPS[dayIndex];

  el.textContent = tip.text;
  catEl.textContent = tip.category;
  dateEl.textContent = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}



// ── AI Tutor ──
let _tutorOpen = false;

function toggleAITutor() {
  const panel = document.getElementById('ai-tutor-panel');
  _tutorOpen = !_tutorOpen;
  if (_tutorOpen) {
    panel.style.display = 'flex';
    // Re-trigger animation
    panel.style.animation = 'none';
    void panel.offsetWidth;
    panel.style.animation = '';
    document.getElementById('ai-tutor-input')?.focus();
  } else {
    panel.style.display = 'none';
  }
  // Highlight nav item
  const navItem = document.getElementById('nav-ai-tutor');
  if (navItem) navItem.classList.toggle('active', _tutorOpen);
}

function tutorQuick(q) {
  document.getElementById('ai-tutor-input').value = q;
  sendTutorMessage();
}

// Comprehensive local knowledge base for offline/fast responses
const TUTOR_KB = {
  keywords: {
    'dollar.cost|dca|systematic.invest|sip': {
      title: 'Dollar-Cost Averaging (DCA)',
      text: "Dollar-Cost Averaging means investing a **fixed amount at regular intervals** regardless of price. For example, investing ₹5,000 every month in NIFTY 50.\n\n✅ **Benefits:** Removes the impossible task of timing the market. You buy more units when prices are low and fewer when high — automatically lowering your average cost over time.\n\n📊 **Example:** Investing ₹5,000/month for 12 months:\n- Month 1: ₹100/unit → 50 units\n- Month 7: ₹80/unit → 62.5 units\n- Month 12: ₹110/unit → 45.5 units\n\nYour average cost per unit is **lower** than simple averaging!\n\n💡 **InvestIQ tip:** Set a SIP and automate it. The best investors are boring — disciplined, consistent, and unemotional."
    },
    'risk|manage risk|position sizing|how much': {
      title: 'Risk Management',
      text: "Risk management is **the most important skill** in trading. Here's what the professionals use:\n\n**1. The 1% Rule:** Never risk more than 1% of your total portfolio on any single trade. If you have ₹10 lakh, max loss per trade = ₹10,000.\n\n**2. Position Sizing:**\nPosition size = (Portfolio × Risk %) ÷ (Entry Price − Stop-Loss Price)\n\n**3. Stop-Loss:** Always set before entering. Not after!\n\n**4. Diversification:** Spread across 8–12 stocks across different sectors. No single stock > 10% of portfolio.\n\n**5. Risk/Reward Ratio:** Only take trades with ≥ 1:2 ratio. Risk ₹1 to make ₹2 minimum.\n\n💡 The goal is to **stay in the game long enough** to build skill. Preserving capital is more important than making gains."
    },
    'fomo|fear of missing': {
      title: 'FOMO in Trading',
      text: "FOMO (Fear of Missing Out) is one of the **most destructive emotions** in trading.\n\n🚀 **What happens:** A stock surges 15% in one day. You panic-buy at the top. It then corrects 20%. You've just lost money chasing a move that already happened.\n\n**Why FOMO is dangerous:**\n- You buy at peak valuations\n- You skip your research and due diligence\n- You overtrade and increase costs\n- You amplify losses when it reverses\n\n**How to beat FOMO:**\n✅ Make a **watchlist** of stocks you've researched — buy on pullbacks, not breakouts\n✅ Remember: a missed opportunity is better than a guaranteed loss\n✅ Ask: 'Would I buy this if it was DOWN 15% from here?' If no, you're FOMO-ing\n✅ Use limit orders — never market orders on momentum moves\n\n💡 The market **always** offers another entry point. Patience is a superpower."
    },
    'p.e|pe ratio|val': {
      title: 'Price-to-Earnings (P/E) Ratio',
      text: "The P/E ratio tells you **how much investors pay per ₹1 of earnings**.\n\n**Formula:** P/E = Market Price ÷ Earnings Per Share (EPS)\n\n**Example:** If a stock is ₹500 and EPS is ₹25 → P/E = 20\n\nThis means investors pay ₹20 for every ₹1 of profit the company earns.\n\n**How to interpret:**\n- P/E < 15: Potentially undervalued (or declining business)\n- P/E 15–25: Fair value for stable businesses\n- P/E > 40: High growth expected OR overvalued\n- P/E negative: Company is losing money\n\n**Key rules:**\n✅ Always compare P/E within the same **sector** (banking vs pharma have different norms)\n✅ Look at **forward P/E** (based on projected earnings) for growth stocks\n✅ Combine with **ROE, debt-to-equity, and revenue growth** for a complete picture\n\n💡 A low P/E isn't always cheap — a high P/E isn't always expensive. **Context is everything.**"
    },
    'stop.loss|stoploss|exit': {
      title: 'Stop-Loss Strategy',
      text: "A stop-loss is an **automatic exit order** that sells your position when price falls to a set level — before emotions can interfere.\n\n**Types:**\n1. **Fixed Stop-Loss:** Sell if price drops X% from entry (e.g., -5%)\n2. **Trailing Stop-Loss:** Moves up with price, but never down — locks in profits\n3. **Support-Based Stop:** Set just below a key support level\n\n**Example:** You buy RELIANCE at ₹1,350. You set a stop at ₹1,282 (5% below). If it falls to ₹1,282, it auto-sells — no emotion required.\n\n**Cardinal Rules:**\n✅ Set BEFORE entering the trade\n❌ Never move your stop further down to 'give it more room'\n✅ Trailing stops are ideal for managing open profits\n✅ Use the 1:2 risk-reward rule — stop at ₹50 below, target ₹100 above\n\n💡 **Professionals lose money on 40–50% of trades** — they just make sure losses are small and winners run big."
    },
    'candlestick|candle|chart|technical': {
      title: 'Reading Candlestick Charts',
      text: "Candlestick charts are the **universal language of technical analysis**. Each candle shows 4 key data points:\n\n🕯️ **Anatomy of a Candle:**\n- **Open:** Price when the period started\n- **Close:** Price when the period ended\n- **High:** Highest price reached\n- **Low:** Lowest price reached\n\n🟢 **Green/White candle:** Close > Open (buyers won)\n🔴 **Red/Black candle:** Close < Open (sellers won)\n\n**Key Patterns:**\n1. **Doji:** Open ≈ Close — indecision, trend may reverse\n2. **Hammer:** Long lower wick — buyers rejected lower prices → bullish\n3. **Shooting Star:** Long upper wick — sellers rejected higher prices → bearish\n4. **Engulfing:** Large candle swallows previous — powerful reversal signal\n5. **Morning Star (3 candles):** Bearish → Doji → Bullish → strong reversal\n\n💡 Never use candlestick patterns in isolation — combine with **volume, support/resistance, and indicators** (RSI, MACD) for higher accuracy."
    },
    'compound|compounding|power of': {
      title: 'The Power of Compounding',
      text: "Compounding is earning **returns on your returns** — Albert Einstein called it the 8th wonder of the world.\n\n📊 **The Math:**\n₹1,00,000 at 12% annual return:\n- Year 5: ₹1,76,234\n- Year 10: ₹3,10,585\n- Year 20: ₹9,64,629\n- Year 30: ₹29,95,992\n\n**Key insight:** The growth accelerates with time — the last 10 years generate more wealth than the first 20!\n\n**Compounding works best when:**\n✅ You **start early** (time is the most important variable)\n✅ You **reinvest dividends**\n✅ You avoid unnecessary withdrawals\n✅ You minimize fees (even 1% fee difference = 25% less wealth over 30 years)\n\n💡 The formula: A = P × (1 + r/n)^(nt)\nWhere P = principal, r = rate, n = compounds/year, t = years\n\n**Start today.** Every year you delay costs you exponentially."
    },
    'mutual fund|index fund|etf|nifty': {
      title: 'Index Funds & ETFs',
      text: "Index funds passively track a market index (like NIFTY 50) — they hold exactly the same stocks in the same proportions.\n\n**Why index funds beat most active funds:**\n📊 Research shows 80–90% of actively managed funds underperform their benchmark index over 10+ years.\n\n**Reasons:**\n- **Lower expense ratio:** 0.1%–0.5% vs 1.5%–2.5% for active funds\n- **No fund manager risk**\n- **Automatic rebalancing**\n- **Tax efficiency**\n\n**Types:**\n1. **Index Mutual Fund:** Invest any amount, no demat needed\n2. **ETF (Exchange Traded Fund):** Trades like a stock on exchange\n\n**Popular Indian options:**\n- NIFTY 50 Index Funds (market cap weighted)\n- NIFTY Next 50 (mid-large cap)\n- NIFTY Midcap 150\n- International funds (US S&P 500, NASDAQ)\n\n💡 **Recommendation:** Use index funds as your **core** (60–70% of portfolio) and add individual stock picks as satellite holdings."
    },
    'budget|beginner|start|new to': {
      title: 'Getting Started with Investing',
      text: "Welcome to your investing journey! Here's your **step-by-step beginner roadmap**:\n\n**Step 1: Build your foundation first**\n✅ Emergency fund: 6 months of expenses in FD/liquid fund\n✅ Insurance: Health (₹10–20L) + Term life (10× annual income)\n✅ Clear high-interest debt (credit cards, personal loans)\n\n**Step 2: Start small, learn fast**\n- Use InvestIQ simulator to practice without real risk\n- Start with ₹500–1,000/month in a NIFTY 50 index fund\n- Gradually increase as your knowledge grows\n\n**Step 3: Learn the basics**\n📚 Books: 'The Intelligent Investor' (Graham), 'Rich Dad Poor Dad' (Kiyosaki), 'Let's Talk Money' (Monika Halan)\n\n**Step 4: Diversify over time**\n- Equity: 60–80% (index + some individual stocks)\n- Debt: 10–20% (bonds, PPF, FD)\n- Gold: 5–10%\n- International: 10–15%\n\n💡 **The best time to start investing was 10 years ago. The second best time is today.** Start small, stay consistent, and let time do the work."
    },
  },
  default: "That's a great question about trading and investing! Let me share what I know...\n\nFor the most accurate and personalized guidance, I recommend:\n\n1. **Practice first** — Use the InvestIQ simulator to test strategies without real risk\n2. **Study fundamentals** — Learn P/E ratio, ROE, debt-to-equity, and revenue growth\n3. **Master your psychology** — 90% of investing success comes from emotional discipline\n4. **Start with index funds** — Before picking individual stocks, build a stable foundation\n\nFeel free to ask me about specific topics like: stop-losses, candlestick charts, risk management, FOMO, P/E ratios, or compounding — I have detailed answers ready!\n\n✨ *Powered by built-in trading knowledge. Connect a Gemini API key for live AI responses.*"
};

async function sendTutorMessage() {
  const input = document.getElementById('ai-tutor-input');
  const btn = document.getElementById('ai-tutor-send');
  const msgs = document.getElementById('ai-tutor-messages');
  const q = input.value.trim();
  if (!q) return;

  // Add user message
  input.value = '';
  btn.disabled = true;
  btn.style.opacity = '.5';
  appendTutorMsg(q, 'user');

  // Add loading indicator
  const loadId = 'tutor-load-' + Date.now();
  msgs.innerHTML += `<div class="tutor-msg tutor-ai tutor-loading" id="${loadId}"><div class="tutor-msg-inner"><div class="tutor-dots"><span></span><span></span><span></span></div></div></div>`;
  msgs.scrollTop = msgs.scrollHeight;

  // Try Backend AI API
  let answer = '';
  let apiErrorMsg = '';

  try {
    const res = await fetch(`/api/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: 'You are an expert trading and investing tutor for the InvestIQ behavioral finance simulator. Answer trading questions clearly for a beginner-intermediate investor in India. Use emojis, bullet points, and concrete examples. Keep response under 300 words.' },
          { role: 'user', content: q }
        ],
        max_tokens: 400,
        temperature: 0.7
      })
    });
    if (res.ok) {
      const data = await res.json();
      answer = data?.choices?.[0]?.message?.content || '';
    } else {
      const errorData = await res.json().catch(() => ({}));
      if (res.status === 429) {
        apiErrorMsg = "⚠️ **Groq API Error: Rate Limit Exceeded (429)**\nYour API key has reached its usage limit. Please verify your quotas in the Groq Console.";
      } else if (res.status === 401 || res.status === 403) {
        apiErrorMsg = `⚠️ **Groq API Error (${res.status})**\nThe API key appears to be invalid or restricted.`;
      } else {
        apiErrorMsg = `⚠️ **Groq API Error (${res.status})**\n${errorData?.error || errorData?.error?.message || 'Unknown error occurred.'}`;
      }
    }
  } catch (e) {
    console.error('Groq API Error:', e);
    apiErrorMsg = "⚠️ **Network Error**\nFailed to connect to the Groq API. Please check your internet connection and try again.";
  }

  // Fallback to local knowledge base if API failed
  if (!answer) {
    // If we have an explicit API failure message, use it immediately!
    if (apiErrorMsg) {
      answer = apiErrorMsg;
    } else {
      const qLower = q.toLowerCase();
      for (const [pattern, resp] of Object.entries(TUTOR_KB.keywords)) {
        const regex = new RegExp(pattern, 'i');
        if (regex.test(qLower)) {
          answer = `**${resp.title}**\n\n${resp.text}`;
          break;
        }
      }

      // Default fallback when they don't have a valid API key
      if (!answer) {
        answer = TUTOR_KB.default;
      }
    }
  }

  // Remove loading, add response
  document.getElementById(loadId)?.remove();
  appendTutorMsg(formatTutorMarkdown(answer), 'ai');
  btn.disabled = false;
  btn.style.opacity = '';
  msgs.scrollTop = msgs.scrollHeight;
}

function appendTutorMsg(text, role) {
  const msgs = document.getElementById('ai-tutor-messages');
  const div = document.createElement('div');
  div.className = `tutor-msg tutor-${role}`;
  div.innerHTML = `<div class="tutor-msg-inner">${text}</div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function formatTutorMarkdown(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>')
    .replace(/^✅ /gm, '<span style="color:var(--green)">✅ </span>')
    .replace(/^❌ /gm, '<span style="color:var(--red)">❌ </span>')
    .replace(/^📊 /gm, '<span style="color:var(--purple)">📊 </span>')
    .replace(/^💡 /gm, '<span style="color:var(--yellow)">💡 </span>');
}

// Set Gemini API key (users can call this in browser console)
window.setGeminiKey = (key) => { window.GEMINI_API_KEY = key; console.log('✅ Gemini API key set!'); };
