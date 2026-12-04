import type { Candle, MarketTicker, Timeframe, TradingSymbol } from '../shared/types.ts';

interface CachedEntry<T> {
  data: T;
  fetchedAt: number;
}

const tickerCache = new Map<TradingSymbol, CachedEntry<MarketTicker>>();
const candleCache = new Map<string, CachedEntry<{ candles: Candle[]; source: string }>>();

const TICKER_TTL_MS = 3500;
const CANDLE_TTL_MS = 8000;

const KRAKEN_INTERVALS: Record<Timeframe, number> = {
  M1: 1,
  M5: 5,
  M15: 15,
  M30: 30,
  H1: 60,
  H4: 240,
  D1: 1440,
};

const YAHOO_CONFIG: Record<Timeframe, { interval: string; range: string }> = {
  M1: { interval: '1m', range: '1d' },
  M5: { interval: '5m', range: '5d' },
  M15: { interval: '15m', range: '5d' },
  M30: { interval: '30m', range: '1mo' },
  H1: { interval: '60m', range: '1mo' },
  H4: { interval: '60m', range: '3mo' },
  D1: { interval: '1d', range: '1y' },
};

function isForexGoldWeekendUtc(now = new Date()): boolean {
  const day = now.getUTCDay();
  const hour = now.getUTCHours();
  // COMEX/FX Gold closes Friday ~22:00 UTC and opens Sunday ~23:00 UTC
  if (day === 6) return true;
  if (day === 5 && hour >= 22) return true;
  if (day === 0 && hour < 23) return true;
  return false;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'AIScalpingBot/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function getLiveTicker(symbol: TradingSymbol): Promise<MarketTicker> {
  const cached = tickerCache.get(symbol);
  if (cached && Date.now() - cached.fetchedAt < TICKER_TTL_MS) {
    return cached.data;
  }

  if (symbol === 'BTCUSD') {
    try {
      const json = (await fetchJsonWithTimeout(
        'https://api.kraken.com/0/public/Ticker?pair=XBTUSD'
      )) as {
        error?: string[];
        result?: Record<
          string,
          {
            a: [string, string, string];
            b: [string, string, string];
            c: [string, string];
            o: string;
            h: [string, string];
            l: [string, string];
          }
        >;
      };

      const pairData = json.result?.XXBTZUSD ?? Object.values(json.result ?? {})[0];
      if (!pairData) throw new Error('Empty Kraken BTC response');

      const ask = Number(pairData.a[0]);
      const bid = Number(pairData.b[0]);
      const last = Number(pairData.c[0]);
      const open24 = Number(pairData.o);
      const high24h = Number(pairData.h[1]);
      const low24h = Number(pairData.l[1]);
      const change24hPct = open24 > 0 ? ((last - open24) / open24) * 100 : null;

      const ticker: MarketTicker = {
        symbol: 'BTCUSD',
        bid,
        ask,
        last,
        spread: Number((ask - bid).toFixed(2)),
        change24hPct: change24hPct !== null ? Number(change24hPct.toFixed(2)) : null,
        high24h,
        low24h,
        source: 'Kraken Spot (XBT/USD)',
        marketStatus: 'OPEN',
        connectionStatus: 'CONNECTED',
        updatedAt: new Date().toISOString(),
      };
      tickerCache.set(symbol, { data: ticker, fetchedAt: Date.now() });
      return ticker;
    } catch (err) {
      return {
        symbol: 'BTCUSD',
        bid: 0,
        ask: 0,
        last: 0,
        spread: 0,
        change24hPct: null,
        high24h: null,
        low24h: null,
        source: 'Kraken Spot (XBT/USD)',
        marketStatus: 'UNAVAILABLE',
        connectionStatus: 'DISCONNECTED',
        updatedAt: new Date().toISOString(),
        errorMessage: err instanceof Error ? err.message : 'Unable to reach BTC feed',
      };
    }
  }

  // XAUUSD: Try Yahoo Finance COMEX GC=F first during market open, or Kraken PAXG/USD 24/7 physical-gold proxy
  const weekend = isForexGoldWeekendUtc();
  if (!weekend) {
    try {
      const yahoo = (await fetchJsonWithTimeout(
        'https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=1m&range=1d'
      )) as {
        chart?: {
          result?: Array<{
            meta?: {
              regularMarketPrice?: number;
              chartPreviousClose?: number;
              regularMarketDayHigh?: number;
              regularMarketDayLow?: number;
            };
          }>;
        };
      };
      const meta = yahoo.chart?.result?.[0]?.meta;
      const price = meta?.regularMarketPrice;
      if (typeof price === 'number' && Number.isFinite(price) && price > 0) {
        const prev = meta?.chartPreviousClose ?? price;
        const spread = 0.35;
        const ticker: MarketTicker = {
          symbol: 'XAUUSD',
          bid: Number((price - spread / 2).toFixed(2)),
          ask: Number((price + spread / 2).toFixed(2)),
          last: Number(price.toFixed(2)),
          spread,
          change24hPct: prev > 0 ? Number((((price - prev) / prev) * 100).toFixed(2)) : null,
          high24h: meta?.regularMarketDayHigh ? Number(meta.regularMarketDayHigh.toFixed(2)) : null,
          low24h: meta?.regularMarketDayLow ? Number(meta.regularMarketDayLow.toFixed(2)) : null,
          source: 'COMEX Gold (GC=F)',
          marketStatus: 'OPEN',
          connectionStatus: 'CONNECTED',
          updatedAt: new Date().toISOString(),
        };
        tickerCache.set(symbol, { data: ticker, fetchedAt: Date.now() });
        return ticker;
      }
    } catch {
      // Fall through to Kraken PAXG/USD live gold spot proxy
    }
  }

  try {
    const json = (await fetchJsonWithTimeout(
      'https://api.kraken.com/0/public/Ticker?pair=PAXGUSD'
    )) as {
      result?: Record<
        string,
        {
          a: [string, string, string];
          b: [string, string, string];
          c: [string, string];
          o: string;
          h: [string, string];
          l: [string, string];
        }
      >;
    };
    const pairData = json.result?.PAXGUSD ?? Object.values(json.result ?? {})[0];
    if (!pairData) throw new Error('Empty Kraken PAXG response');

    const ask = Number(pairData.a[0]);
    const bid = Number(pairData.b[0]);
    const last = Number(pairData.c[0]);
    const open24 = Number(pairData.o);
    const high24h = Number(pairData.h[1]);
    const low24h = Number(pairData.l[1]);
    const change24hPct = open24 > 0 ? ((last - open24) / open24) * 100 : null;

    const ticker: MarketTicker = {
      symbol: 'XAUUSD',
      bid: Number(bid.toFixed(2)),
      ask: Number(ask.toFixed(2)),
      last: Number(last.toFixed(2)),
      spread: Number((ask - bid).toFixed(2)),
      change24hPct: change24hPct !== null ? Number(change24hPct.toFixed(2)) : null,
      high24h: Number(high24h.toFixed(2)),
      low24h: Number(low24h.toFixed(2)),
      source: weekend ? 'Kraken Spot Gold Proxy (PAXG/USD)' : 'Kraken Spot Gold (PAXG/USD)',
      marketStatus: weekend ? 'WEEKEND_PROXY' : 'OPEN',
      connectionStatus: 'CONNECTED',
      updatedAt: new Date().toISOString(),
    };
    tickerCache.set(symbol, { data: ticker, fetchedAt: Date.now() });
    return ticker;
  } catch (err) {
    return {
      symbol: 'XAUUSD',
      bid: 0,
      ask: 0,
      last: 0,
      spread: 0,
      change24hPct: null,
      high24h: null,
      low24h: null,
      source: 'Gold Market Feed',
      marketStatus: 'UNAVAILABLE',
      connectionStatus: 'DISCONNECTED',
      updatedAt: new Date().toISOString(),
      errorMessage: err instanceof Error ? err.message : 'Unable to reach Gold feed',
    };
  }
}

function aggregateFourHourCandles(hourly: Candle[]): Candle[] {
  const buckets = new Map<number, Candle>();
  for (const c of hourly) {
    const bucketTime = Math.floor(c.time / 14400) * 14400;
    const existing = buckets.get(bucketTime);
    if (!existing) {
      buckets.set(bucketTime, { ...c, time: bucketTime });
    } else {
      existing.high = Math.max(existing.high, c.high);
      existing.low = Math.min(existing.low, c.low);
      existing.close = c.close;
      existing.volume += c.volume;
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

export async function getLiveCandles(
  symbol: TradingSymbol,
  timeframe: Timeframe
): Promise<{ candles: Candle[]; source: string; connectionStatus: 'CONNECTED' | 'DISCONNECTED'; errorMessage?: string }> {
  const cacheKey = `${symbol}:${timeframe}`;
  const cached = candleCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CANDLE_TTL_MS) {
    return {
      candles: cached.data.candles,
      source: cached.data.source,
      connectionStatus: 'CONNECTED',
    };
  }

  if (symbol === 'BTCUSD') {
    try {
      const interval = KRAKEN_INTERVALS[timeframe];
      const json = (await fetchJsonWithTimeout(
        `https://api.kraken.com/0/public/OHLC?pair=XBTUSD&interval=${interval}`
      )) as {
        result?: Record<string, Array<[number, string, string, string, string, string, string, number]>>;
      };
      const rows = json.result?.XXBTZUSD ?? Object.values(json.result ?? {}).find(Array.isArray);
      if (!rows || rows.length === 0) throw new Error('No BTC OHLC candles returned');

      const candles: Candle[] = rows.slice(-160).map((r) => ({
        time: Number(r[0]),
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: Number(r[6]),
      }));
      const source = 'Kraken Spot (XBT/USD)';
      candleCache.set(cacheKey, { data: { candles, source }, fetchedAt: Date.now() });
      return { candles, source, connectionStatus: 'CONNECTED' };
    } catch (err) {
      return {
        candles: [],
        source: 'Kraken Spot (XBT/USD)',
        connectionStatus: 'DISCONNECTED',
        errorMessage: err instanceof Error ? err.message : 'BTC candles unavailable',
      };
    }
  }

  // XAUUSD: Try Yahoo COMEX GC=F if not weekend, fallback to Kraken PAXGUSD OHLC
  const weekend = isForexGoldWeekendUtc();
  if (!weekend) {
    try {
      const cfg = YAHOO_CONFIG[timeframe];
      const yahoo = (await fetchJsonWithTimeout(
        `https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=${cfg.interval}&range=${cfg.range}`
      )) as {
        chart?: {
          result?: Array<{
            timestamp?: number[];
            indicators?: {
              quote?: Array<{
                open?: Array<number | null>;
                high?: Array<number | null>;
                low?: Array<number | null>;
                close?: Array<number | null>;
                volume?: Array<number | null>;
              }>;
            };
          }>;
        };
      };
      const result = yahoo.chart?.result?.[0];
      const ts = result?.timestamp ?? [];
      const quote = result?.indicators?.quote?.[0];
      if (ts.length > 10 && quote?.open && quote.high && quote.low && quote.close) {
        let candles: Candle[] = [];
        for (let i = 0; i < ts.length; i++) {
          const o = quote.open[i];
          const h = quote.high[i];
          const l = quote.low[i];
          const c = quote.close[i];
          if (o != null && h != null && l != null && c != null) {
            candles.push({
              time: ts[i],
              open: Number(o.toFixed(2)),
              high: Number(h.toFixed(2)),
              low: Number(l.toFixed(2)),
              close: Number(c.toFixed(2)),
              volume: Number(quote.volume?.[i] ?? 0),
            });
          }
        }
        if (timeframe === 'H4') {
          candles = aggregateFourHourCandles(candles);
        }
        if (candles.length >= 30) {
          const sliced = candles.slice(-160);
          const source = 'COMEX Gold (GC=F)';
          candleCache.set(cacheKey, { data: { candles: sliced, source }, fetchedAt: Date.now() });
          return { candles: sliced, source, connectionStatus: 'CONNECTED' };
        }
      }
    } catch {
      // Fallback to Kraken PAXGUSD
    }
  }

  try {
    const interval = KRAKEN_INTERVALS[timeframe];
    const json = (await fetchJsonWithTimeout(
      `https://api.kraken.com/0/public/OHLC?pair=PAXGUSD&interval=${interval}`
    )) as {
      result?: Record<string, Array<[number, string, string, string, string, string, string, number]>>;
    };
    const rows = json.result?.PAXGUSD ?? Object.values(json.result ?? {}).find(Array.isArray);
    if (!rows || rows.length === 0) throw new Error('No Gold OHLC candles returned');

    const candles: Candle[] = rows.slice(-160).map((r) => ({
      time: Number(r[0]),
      open: Number(Number(r[1]).toFixed(2)),
      high: Number(Number(r[2]).toFixed(2)),
      low: Number(Number(r[3]).toFixed(2)),
      close: Number(Number(r[4]).toFixed(2)),
      volume: Number(r[6]),
    }));
    const source = weekend ? 'Kraken Spot Gold Proxy (PAXG/USD)' : 'Kraken Spot Gold (PAXG/USD)';
    candleCache.set(cacheKey, { data: { candles, source }, fetchedAt: Date.now() });
    return { candles, source, connectionStatus: 'CONNECTED' };
  } catch (err) {
    return {
      candles: [],
      source: 'Gold Market Feed',
      connectionStatus: 'DISCONNECTED',
      errorMessage: err instanceof Error ? err.message : 'Gold candles unavailable',
    };
  }
}
