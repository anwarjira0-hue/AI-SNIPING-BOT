import type {
  AiSignal,
  Candle,
  IndicatorSeries,
  SignalDirection,
  Timeframe,
  TradingSymbol,
} from '../shared/types.ts';

function computeEMA(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period) return out;
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i];
  let prev = sum / period;
  out[period - 1] = prev;
  const k = 2 / (period + 1);
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function computeRSI(closes: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss += -diff;
  }
  avgGain /= period;
  avgLoss /= period;

  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

function computeMACD(closes: number[]): {
  macdLine: Array<number | null>;
  macdSignal: Array<number | null>;
  macdHist: Array<number | null>;
} {
  const ema12 = computeEMA(closes, 12);
  const ema26 = computeEMA(closes, 26);
  const macdLine: Array<number | null> = closes.map((_, i) => {
    if (ema12[i] !== null && ema26[i] !== null) {
      return (ema12[i] as number) - (ema26[i] as number);
    }
    return null;
  });

  const validStart = macdLine.findIndex((v) => v !== null);
  const macdSignal: Array<number | null> = new Array(closes.length).fill(null);
  const macdHist: Array<number | null> = new Array(closes.length).fill(null);

  if (validStart !== -1) {
    const macdSlice = macdLine.slice(validStart).map((v) => v ?? 0);
    const sigSlice = computeEMA(macdSlice, 9);
    for (let i = 0; i < sigSlice.length; i++) {
      const idx = validStart + i;
      macdSignal[idx] = sigSlice[i];
      if (macdLine[idx] !== null && sigSlice[i] !== null) {
        macdHist[idx] = (macdLine[idx] as number) - (sigSlice[i] as number);
      }
    }
  }

  return { macdLine, macdSignal, macdHist };
}

function computeATR(candles: Candle[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(candles.length).fill(null);
  if (candles.length <= period) return out;

  const tr: number[] = [candles[0].high - candles[0].low];
  for (let i = 1; i < candles.length; i++) {
    const prevClose = candles[i - 1].close;
    const range1 = candles[i].high - candles[i].low;
    const range2 = Math.abs(candles[i].high - prevClose);
    const range3 = Math.abs(candles[i].low - prevClose);
    tr.push(Math.max(range1, range2, range3));
  }

  let sum = 0;
  for (let i = 1; i <= period; i++) sum += tr[i];
  let prevAtr = sum / period;
  out[period] = prevAtr;

  for (let i = period + 1; i < candles.length; i++) {
    prevAtr = (prevAtr * (period - 1) + tr[i]) / period;
    out[i] = prevAtr;
  }
  return out;
}

export function computeIndicators(candles: Candle[]): IndicatorSeries {
  const closes = candles.map((c) => c.close);
  const ema9 = computeEMA(closes, 9);
  const ema21 = computeEMA(closes, 21);
  const ema50 = computeEMA(closes, 50);
  const rsi14 = computeRSI(closes, 14);
  const { macdLine, macdSignal, macdHist } = computeMACD(closes);
  const atr14 = computeATR(candles, 14);

  return {
    ema9,
    ema21,
    ema50,
    rsi14,
    macdLine,
    macdSignal,
    macdHist,
    atr14,
  };
}

function findSupportResistance(candles: Candle[], currentPrice: number): {
  support: number[];
  resistance: number[];
} {
  const lookback = candles.slice(-80);
  const swingLows: number[] = [];
  const swingHighs: number[] = [];

  for (let i = 2; i < lookback.length - 2; i++) {
    const c = lookback[i];
    if (
      c.low <= lookback[i - 1].low &&
      c.low <= lookback[i - 2].low &&
      c.low <= lookback[i + 1].low &&
      c.low <= lookback[i + 2].low
    ) {
      swingLows.push(c.low);
    }
    if (
      c.high >= lookback[i - 1].high &&
      c.high >= lookback[i - 2].high &&
      c.high >= lookback[i + 1].high &&
      c.high >= lookback[i + 2].high
    ) {
      swingHighs.push(c.high);
    }
  }

  const support = swingLows
    .filter((lvl) => lvl < currentPrice)
    .sort((a, b) => b - a)
    .slice(0, 2)
    .map((v) => Number(v.toFixed(2)));

  const resistance = swingHighs
    .filter((lvl) => lvl > currentPrice)
    .sort((a, b) => a - b)
    .slice(0, 2)
    .map((v) => Number(v.toFixed(2)));

  if (support.length === 0 && lookback.length > 0) {
    support.push(Number(Math.min(...lookback.map((c) => c.low)).toFixed(2)));
  }
  if (resistance.length === 0 && lookback.length > 0) {
    resistance.push(Number(Math.max(...lookback.map((c) => c.high)).toFixed(2)));
  }

  return { support, resistance };
}

function detectCandlestickPattern(candles: Candle[]): { name: string; bias: 'BULLISH' | 'BEARISH' | 'NEUTRAL' } {
  if (candles.length < 2) return { name: 'Insufficient Data', bias: 'NEUTRAL' };
  const curr = candles[candles.length - 1];
  const prev = candles[candles.length - 2];

  const currBody = Math.abs(curr.close - curr.open);
  const prevBody = Math.abs(prev.close - prev.open);
  const currRange = Math.max(curr.high - curr.low, 0.0001);
  const upperWick = curr.high - Math.max(curr.open, curr.close);
  const lowerWick = Math.min(curr.open, curr.close) - curr.low;

  const isCurrBull = curr.close > curr.open;
  const isPrevBull = prev.close > prev.open;

  if (!isPrevBull && isCurrBull && curr.open <= prev.close && curr.close >= prev.open && currBody > prevBody * 1.05) {
    return { name: 'Bullish Engulfing', bias: 'BULLISH' };
  }
  if (isPrevBull && !isCurrBull && curr.open >= prev.close && curr.close <= prev.open && currBody > prevBody * 1.05) {
    return { name: 'Bearish Engulfing', bias: 'BEARISH' };
  }
  if (lowerWick > currBody * 2 && upperWick < currBody * 0.6) {
    return { name: 'Hammer / Rejection Wick', bias: 'BULLISH' };
  }
  if (upperWick > currBody * 2 && lowerWick < currBody * 0.6) {
    return { name: 'Shooting Star / Rejection Wick', bias: 'BEARISH' };
  }
  if (currBody / currRange < 0.14) {
    return { name: 'Doji Indecision', bias: 'NEUTRAL' };
  }
  if (currBody / currRange > 0.68) {
    return {
      name: isCurrBull ? 'Bullish Momentum Bar' : 'Bearish Momentum Bar',
      bias: isCurrBull ? 'BULLISH' : 'BEARISH',
    };
  }
  return { name: 'Consolidation Bar', bias: 'NEUTRAL' };
}

export function generateAiScalpingSignal(
  symbol: TradingSymbol,
  timeframe: Timeframe,
  candles: Candle[],
  indicators: IndicatorSeries,
  livePrice: number
): AiSignal {
  const lastIdx = candles.length - 1;
  const e9 = indicators.ema9[lastIdx] ?? livePrice;
  const e21 = indicators.ema21[lastIdx] ?? livePrice;
  const e50 = indicators.ema50[lastIdx] ?? livePrice;
  const rsi = indicators.rsi14[lastIdx] ?? 50;
  const macdLine = indicators.macdLine[lastIdx] ?? 0;
  const macdSignal = indicators.macdSignal[lastIdx] ?? 0;
  const macdHist = indicators.macdHist[lastIdx] ?? 0;
  const prevHist = indicators.macdHist[Math.max(0, lastIdx - 1)] ?? macdHist;
  const rawAtr = indicators.atr14[lastIdx] ?? (symbol === 'XAUUSD' ? 2.5 : 140);
  const atr = Math.max(rawAtr, symbol === 'XAUUSD' ? 0.8 : 25);

  // ATR volatility filter relative to price
  const atrPct = livePrice > 0 ? (atr / livePrice) * 100 : 0.1;
  let atrFilter: AiSignal['atrFilter'] = 'OPTIMAL';
  if (atrPct < 0.025) atrFilter = 'LOW_VOLATILITY';
  else if (atrPct > 0.85) atrFilter = 'HIGH_VOLATILITY';

  // Trend analysis
  let trend: AiSignal['trend'] = 'RANGING';
  if (e9 > e21 && e21 > e50 && livePrice >= e21) trend = 'BULLISH';
  else if (e9 < e21 && e21 < e50 && livePrice <= e21) trend = 'BEARISH';

  const pattern = detectCandlestickPattern(candles);
  const { support, resistance } = findSupportResistance(candles, livePrice);

  let bullScore = 0;
  let bearScore = 0;
  const reasons: string[] = [];

  if (trend === 'BULLISH') {
    bullScore += 28;
    reasons.push('EMA 9 > EMA 21 > EMA 50 bullish alignment');
  } else if (trend === 'BEARISH') {
    bearScore += 28;
    reasons.push('EMA 9 < EMA 21 < EMA 50 bearish alignment');
  } else {
    if (e9 > e21) bullScore += 12;
    else if (e9 < e21) bearScore += 12;
    reasons.push('EMAs mixed (ranging price structure)');
  }

  if (rsi >= 45 && rsi <= 68) {
    bullScore += 18;
    reasons.push(`RSI(14) at ${rsi.toFixed(1)} supports bullish momentum`);
  } else if (rsi < 35) {
    bullScore += 16;
    reasons.push(`RSI(14) oversold zone (${rsi.toFixed(1)})`);
  } else if (rsi <= 55 && rsi >= 32) {
    bearScore += 18;
    reasons.push(`RSI(14) at ${rsi.toFixed(1)} supports bearish pressure`);
  } else if (rsi > 70) {
    bearScore += 16;
    reasons.push(`RSI(14) overbought zone (${rsi.toFixed(1)})`);
  }

  if (macdLine > macdSignal && macdHist >= prevHist) {
    bullScore += 22;
    reasons.push('MACD above signal with rising histogram');
  } else if (macdLine < macdSignal && macdHist <= prevHist) {
    bearScore += 22;
    reasons.push('MACD below signal with falling histogram');
  }

  if (pattern.bias === 'BULLISH') {
    bullScore += 16;
    reasons.push(`Candlestick pattern: ${pattern.name}`);
  } else if (pattern.bias === 'BEARISH') {
    bearScore += 16;
    reasons.push(`Candlestick pattern: ${pattern.name}`);
  }

  if (atrFilter === 'OPTIMAL') {
    bullScore += 10;
    bearScore += 10;
    reasons.push(`ATR volatility optimal (${atr.toFixed(2)})`);
  } else if (atrFilter === 'LOW_VOLATILITY') {
    reasons.push(`ATR volatility low (${atr.toFixed(2)}) — wider chop risk`);
  } else {
    reasons.push(`ATR volatility elevated (${atr.toFixed(2)}) — wider stops applied`);
  }

  const spreadDiff = Math.abs(bullScore - bearScore);
  let direction: SignalDirection = 'NEUTRAL';
  let confidenceScore = Math.max(bullScore, bearScore);

  if (bullScore >= 52 && bullScore - bearScore >= 12) {
    direction = 'BUY';
  } else if (bearScore >= 52 && bearScore - bullScore >= 12) {
    direction = 'SELL';
  } else {
    direction = 'NEUTRAL';
    confidenceScore = Math.min(55, Math.max(30, 45 + Math.round(spreadDiff / 2)));
  }

  confidenceScore = Math.min(92, Math.max(25, Math.round(confidenceScore)));

  const slDistance = Math.max(atr * 1.5, symbol === 'XAUUSD' ? 1.5 : 80);
  const tpDistance = slDistance * 2.0;

  const isSellBias = direction === 'SELL' || (direction === 'NEUTRAL' && bearScore > bullScore);
  const stopLoss = isSellBias
    ? Number((livePrice + slDistance).toFixed(2))
    : Number((livePrice - slDistance).toFixed(2));
  const takeProfit = isSellBias
    ? Number((livePrice - tpDistance).toFixed(2))
    : Number((livePrice + tpDistance).toFixed(2));

  return {
    symbol,
    timeframe,
    direction,
    trend,
    supportLevels: support,
    resistanceLevels: resistance,
    candlestickPattern: pattern.name,
    rsi: Number(rsi.toFixed(2)),
    macd: {
      line: Number(macdLine.toFixed(3)),
      signal: Number(macdSignal.toFixed(3)),
      histogram: Number(macdHist.toFixed(3)),
    },
    ema9: Number(e9.toFixed(2)),
    ema21: Number(e21.toFixed(2)),
    ema50: Number(e50.toFixed(2)),
    atr: Number(atr.toFixed(2)),
    atrFilter,
    entryPrice: Number(livePrice.toFixed(2)),
    stopLoss,
    takeProfit,
    riskRewardRatio: 2.0,
    confidenceScore,
    reasons: reasons.slice(0, 5),
    disclaimer:
      'Technical indicator confluence score only. Market outcomes are uncertain and no profit or accuracy is guaranteed.',
    generatedAt: new Date().toISOString(),
  };
}
