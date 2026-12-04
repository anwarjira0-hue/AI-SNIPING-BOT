import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AiSignal,
  Candle,
  IndicatorSeries,
  Timeframe,
  TradeRecord,
  TradingSymbol,
} from '../shared/types.ts';

interface CandlestickChartProps {
  symbol: TradingSymbol;
  timeframe: Timeframe;
  candles: Candle[];
  indicators: IndicatorSeries | null;
  signal: AiSignal | null;
  openTrades: TradeRecord[];
  connectionStatus: 'CONNECTED' | 'DISCONNECTED';
  sourceLabel: string;
}

export const CandlestickChart: React.FC<CandlestickChartProps> = ({
  symbol,
  timeframe,
  candles,
  indicators,
  signal,
  openTrades,
  connectionStatus,
  sourceLabel,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [showEma, setShowEma] = useState(true);
  const [showSr, setShowSr] = useState(true);
  const [showRsi, setShowRsi] = useState(true);
  const [showMacd, setShowMacd] = useState(true);
  const [visibleCount, setVisibleCount] = useState(64);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const sliceStart = Math.max(0, candles.length - visibleCount);
  const visibleCandles = useMemo(() => candles.slice(sliceStart), [candles, sliceStart]);

  const activeHoverCandle =
    hoverIndex !== null && visibleCandles[hoverIndex]
      ? visibleCandles[hoverIndex]
      : visibleCandles[visibleCandles.length - 1] ?? null;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const draw = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(280, Math.floor(rect.width));
      const baseHeight = width < 480 ? 290 : 350;
      const rsiHeight = showRsi ? 62 : 0;
      const macdHeight = showMacd ? 62 : 0;
      const totalHeight = baseHeight + rsiHeight + macdHeight;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = totalHeight * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${totalHeight}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Background
      ctx.fillStyle = '#090A0E';
      ctx.fillRect(0, 0, width, totalHeight);

      if (visibleCandles.length < 2) {
        ctx.fillStyle = '#9CA3AF';
        ctx.font = '13px DM Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          connectionStatus === 'DISCONNECTED'
            ? `Live market feed disconnected (${symbol}).`
            : 'Loading live market candles...',
          width / 2,
          totalHeight / 2
        );
        return;
      }

      const padLeft = 10;
      const padRight = 66;
      const padTop = 14;
      const mainChartBottom = baseHeight - 16;
      const plotWidth = Math.max(120, width - padLeft - padRight);
      const plotHeight = mainChartBottom - padTop;

      // Compute price bounds including EMAs & active signal SL/TP
      let minPrice = Infinity;
      let maxPrice = -Infinity;
      for (let i = 0; i < visibleCandles.length; i++) {
        const c = visibleCandles[i];
        if (c.low < minPrice) minPrice = c.low;
        if (c.high > maxPrice) maxPrice = c.high;
        if (showEma && indicators) {
          const idx = sliceStart + i;
          for (const arr of [indicators.ema9, indicators.ema21, indicators.ema50]) {
            const v = arr[idx];
            if (v !== null && v !== undefined) {
              if (v < minPrice) minPrice = v;
              if (v > maxPrice) maxPrice = v;
            }
          }
        }
      }

      if (signal && signal.symbol === symbol) {
        minPrice = Math.min(minPrice, signal.stopLoss, signal.takeProfit);
        maxPrice = Math.max(maxPrice, signal.stopLoss, signal.takeProfit);
      }

      const symbolOpenTrades = openTrades.filter((t) => t.symbol === symbol);
      for (const tr of symbolOpenTrades) {
        minPrice = Math.min(minPrice, tr.stopLoss, tr.takeProfit, tr.entryPrice);
        maxPrice = Math.max(maxPrice, tr.stopLoss, tr.takeProfit, tr.entryPrice);
      }

      const range = Math.max(maxPrice - minPrice, 0.01);
      minPrice -= range * 0.06;
      maxPrice += range * 0.06;
      const span = maxPrice - minPrice;

      const priceToY = (p: number) => padTop + ((maxPrice - p) / span) * plotHeight;
      const stepX = plotWidth / visibleCandles.length;
      const candleWidth = Math.max(2.5, Math.min(11, stepX * 0.64));

      // Horizontal price grid + right-axis labels
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.08)';
      ctx.lineWidth = 1;
      ctx.fillStyle = '#8C887D';
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.textAlign = 'left';

      for (let g = 0; g <= 4; g++) {
        const price = minPrice + (span * g) / 4;
        const y = Math.round(priceToY(price)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(width - padRight, y);
        ctx.stroke();
        ctx.fillText(price.toFixed(2), width - padRight + 6, y + 3);
      }

      // Support & Resistance levels
      if (showSr && signal && signal.symbol === symbol) {
        ctx.save();
        ctx.setLineDash([3, 4]);
        for (const sup of signal.supportLevels) {
          const y = priceToY(sup);
          if (y >= padTop && y <= mainChartBottom) {
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
            ctx.beginPath();
            ctx.moveTo(padLeft, y);
            ctx.lineTo(width - padRight, y);
            ctx.stroke();
          }
        }
        for (const res of signal.resistanceLevels) {
          const y = priceToY(res);
          if (y >= padTop && y <= mainChartBottom) {
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
            ctx.beginPath();
            ctx.moveTo(padLeft, y);
            ctx.lineTo(width - padRight, y);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Draw Candlesticks
      for (let i = 0; i < visibleCandles.length; i++) {
        const c = visibleCandles[i];
        const xCenter = padLeft + i * stepX + stepX / 2;
        const isBull = c.close >= c.open;
        const color = isBull ? '#10B981' : '#EF4444';

        const yHigh = priceToY(c.high);
        const yLow = priceToY(c.low);
        const yOpen = priceToY(c.open);
        const yClose = priceToY(c.close);

        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(xCenter, yHigh);
        ctx.lineTo(xCenter, yLow);
        ctx.stroke();

        const bodyTop = Math.min(yOpen, yClose);
        const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
        ctx.fillStyle = color;
        ctx.fillRect(xCenter - candleWidth / 2, bodyTop, candleWidth, bodyH);
      }

      // Draw EMA 9 / 21 / 50 overlays + Buy/Sell crossover markers
      if (showEma && indicators) {
        const drawLine = (series: Array<number | null>, color: string) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          let started = false;
          for (let i = 0; i < visibleCandles.length; i++) {
            const val = series[sliceStart + i];
            if (val === null || val === undefined) continue;
            const x = padLeft + i * stepX + stepX / 2;
            const y = priceToY(val);
            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();
        };

        drawLine(indicators.ema9, '#F3D882');
        drawLine(indicators.ema21, '#D4AF37');
        drawLine(indicators.ema50, '#94A3B8');

        // Historical EMA 9/21 crossover BUY/SELL markers on chart
        for (let i = 1; i < visibleCandles.length; i++) {
          const idx = sliceStart + i;
          const prev9 = indicators.ema9[idx - 1];
          const prev21 = indicators.ema21[idx - 1];
          const curr9 = indicators.ema9[idx];
          const curr21 = indicators.ema21[idx];
          if (prev9 == null || prev21 == null || curr9 == null || curr21 == null) continue;

          const x = padLeft + i * stepX + stepX / 2;
          if (prev9 <= prev21 && curr9 > curr21) {
            const y = priceToY(visibleCandles[i].low) + 10;
            ctx.fillStyle = '#10B981';
            ctx.beginPath();
            ctx.moveTo(x, y - 7);
            ctx.lineTo(x - 4.5, y);
            ctx.lineTo(x + 4.5, y);
            ctx.closePath();
            ctx.fill();
          } else if (prev9 >= prev21 && curr9 < curr21) {
            const y = priceToY(visibleCandles[i].high) - 10;
            ctx.fillStyle = '#EF4444';
            ctx.beginPath();
            ctx.moveTo(x, y + 7);
            ctx.lineTo(x - 4.5, y);
            ctx.lineTo(x + 4.5, y);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      // Draw Entry, Stop Loss, and Take Profit horizontal lines (Open Trade takes precedence, else AI Signal)
      const drawPriceTag = (price: number, label: string, color: string, dashed: boolean) => {
        const y = priceToY(price);
        if (y < padTop - 4 || y > mainChartBottom + 4) return;
        ctx.save();
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(width - padRight, y);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = color;
        ctx.fillRect(width - padRight + 2, y - 8, padRight - 4, 16);
        ctx.fillStyle = '#070709';
        ctx.font = 'bold 9px JetBrains Mono, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${label} ${price.toFixed(symbol === 'XAUUSD' ? 1 : 0)}`, width - padRight + 5, y + 3);
      };

      if (symbolOpenTrades.length > 0) {
        const activeTrade = symbolOpenTrades[0];
        drawPriceTag(activeTrade.entryPrice, 'ENT', '#E5C158', false);
        drawPriceTag(activeTrade.stopLoss, 'SL', '#EF4444', true);
        drawPriceTag(activeTrade.takeProfit, 'TP', '#10B981', true);
      } else if (signal && signal.symbol === symbol) {
        drawPriceTag(signal.entryPrice, 'SIG', '#E5C158', false);
        drawPriceTag(signal.stopLoss, 'SL', '#EF4444', true);
        drawPriceTag(signal.takeProfit, 'TP', '#10B981', true);
      }

      // Hover Crosshair
      if (hoverIndex !== null && hoverIndex >= 0 && hoverIndex < visibleCandles.length) {
        const cx = padLeft + hoverIndex * stepX + stepX / 2;
        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = 'rgba(243, 216, 130, 0.45)';
        ctx.beginPath();
        ctx.moveTo(cx, padTop);
        ctx.lineTo(cx, totalHeight - 8);
        ctx.stroke();
        ctx.restore();
      }

      // RSI Sub-pane
      let cursorY = baseHeight;
      if (showRsi && indicators) {
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.16)';
        ctx.beginPath();
        ctx.moveTo(0, cursorY);
        ctx.lineTo(width, cursorY);
        ctx.stroke();

        const pTop = cursorY + 12;
        const pH = rsiHeight - 18;
        const rsiY = (val: number) => pTop + ((100 - val) / 100) * pH;

        ctx.fillStyle = '#9CA3AF';
        ctx.font = '10px JetBrains Mono, monospace';
        const latestRsi = indicators.rsi14[candles.length - 1];
        ctx.fillText(`RSI(14) ${latestRsi !== null && latestRsi !== undefined ? latestRsi.toFixed(1) : '--'}`, padLeft, cursorY + 11);

        // 70 / 30 lines
        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = 'rgba(156, 163, 175, 0.25)';
        for (const lvl of [70, 30]) {
          ctx.beginPath();
          ctx.moveTo(padLeft, rsiY(lvl));
          ctx.lineTo(width - padRight, rsiY(lvl));
          ctx.stroke();
        }
        ctx.restore();

        ctx.strokeStyle = '#E5C158';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < visibleCandles.length; i++) {
          const r = indicators.rsi14[sliceStart + i];
          if (r === null || r === undefined) continue;
          const x = padLeft + i * stepX + stepX / 2;
          const y = rsiY(r);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
        cursorY += rsiHeight;
      }

      // MACD Sub-pane
      if (showMacd && indicators) {
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.16)';
        ctx.beginPath();
        ctx.moveTo(0, cursorY);
        ctx.lineTo(width, cursorY);
        ctx.stroke();

        const pTop = cursorY + 14;
        const pH = macdHeight - 20;
        let maxAbs = 0.001;
        for (let i = 0; i < visibleCandles.length; i++) {
          const idx = sliceStart + i;
          const m = indicators.macdLine[idx];
          const s = indicators.macdSignal[idx];
          const h = indicators.macdHist[idx];
          if (m != null) maxAbs = Math.max(maxAbs, Math.abs(m));
          if (s != null) maxAbs = Math.max(maxAbs, Math.abs(s));
          if (h != null) maxAbs = Math.max(maxAbs, Math.abs(h));
        }

        const midY = pTop + pH / 2;
        const mapMacd = (v: number) => midY - (v / maxAbs) * (pH / 2);

        const latestMacd = indicators.macdLine[candles.length - 1];
        ctx.fillStyle = '#9CA3AF';
        ctx.font = '10px JetBrains Mono, monospace';
        ctx.fillText(`MACD(12,26,9) ${latestMacd != null ? latestMacd.toFixed(2) : '--'}`, padLeft, cursorY + 11);

        for (let i = 0; i < visibleCandles.length; i++) {
          const h = indicators.macdHist[sliceStart + i];
          if (h == null) continue;
          const x = padLeft + i * stepX + stepX / 2;
          const y = mapMacd(h);
          ctx.fillStyle = h >= 0 ? 'rgba(16, 185, 129, 0.55)' : 'rgba(239, 68, 68, 0.55)';
          ctx.fillRect(x - candleWidth / 2, Math.min(midY, y), candleWidth, Math.max(1, Math.abs(y - midY)));
        }

        const drawMacdCurve = (arr: Array<number | null>, color: string) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          let started = false;
          for (let i = 0; i < visibleCandles.length; i++) {
            const v = arr[sliceStart + i];
            if (v == null) continue;
            const x = padLeft + i * stepX + stepX / 2;
            const y = mapMacd(v);
            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();
        };
        drawMacdCurve(indicators.macdLine, '#38BDF8');
        drawMacdCurve(indicators.macdSignal, '#F3D882');
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(container);
    return () => observer.disconnect();
  }, [
    candles,
    connectionStatus,
    hoverIndex,
    indicators,
    openTrades,
    showEma,
    showMacd,
    showRsi,
    showSr,
    signal,
    sliceStart,
    symbol,
    visibleCandles,
  ]);

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!canvasRef.current || visibleCandles.length === 0) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const plotWidth = Math.max(120, rect.width - 76);
    const ratio = (x - 10) / plotWidth;
    const idx = Math.floor(ratio * visibleCandles.length);
    if (idx >= 0 && idx < visibleCandles.length) {
      setHoverIndex(idx);
    } else {
      setHoverIndex(null);
    }
  }

  return (
    <div className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl overflow-hidden">
      <div className="px-4 py-3 border-b border-[#D4AF37]/15 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="font-display font-semibold text-sm text-[#F5F2EA]">
            {symbol} · {timeframe}
          </span>
          <span className="text-[#9CA3AF] truncate max-w-[200px]">{sourceLabel}</span>
          {activeHoverCandle && (
            <span className="font-mono text-[#D4AF37] tabular-nums">
              O {activeHoverCandle.open.toFixed(2)} · H {activeHoverCandle.high.toFixed(2)} · L {activeHoverCandle.low.toFixed(2)} · C {activeHoverCandle.close.toFixed(2)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowEma((v) => !v)}
            className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${
              showEma ? 'border-[#D4AF37] text-[#F3D882] bg-[#D4AF37]/10' : 'border-white/10 text-[#9CA3AF]'
            }`}
          >
            EMA 9/21/50
          </button>
          <button
            type="button"
            onClick={() => setShowSr((v) => !v)}
            className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${
              showSr ? 'border-[#D4AF37] text-[#F3D882] bg-[#D4AF37]/10' : 'border-white/10 text-[#9CA3AF]'
            }`}
          >
            S/R
          </button>
          <button
            type="button"
            onClick={() => setShowRsi((v) => !v)}
            className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${
              showRsi ? 'border-[#D4AF37] text-[#F3D882] bg-[#D4AF37]/10' : 'border-white/10 text-[#9CA3AF]'
            }`}
          >
            RSI
          </button>
          <button
            type="button"
            onClick={() => setShowMacd((v) => !v)}
            className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${
              showMacd ? 'border-[#D4AF37] text-[#F3D882] bg-[#D4AF37]/10' : 'border-white/10 text-[#9CA3AF]'
            }`}
          >
            MACD
          </button>
          <button
            type="button"
            onClick={() => setVisibleCount((n) => Math.max(24, n - 16))}
            aria-label="Zoom in chart"
            className="px-2 py-1 text-xs rounded-lg border border-white/10 text-[#F5F2EA] hover:border-[#D4AF37]/40"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setVisibleCount((n) => Math.min(140, n + 16))}
            aria-label="Zoom out chart"
            className="px-2 py-1 text-xs rounded-lg border border-white/10 text-[#F5F2EA] hover:border-[#D4AF37]/40"
          >
            −
          </button>
        </div>
      </div>

      <div ref={containerRef} className="w-full relative">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIndex(null)}
          className="block w-full touch-pan-y cursor-crosshair"
        />
      </div>
    </div>
  );
};
