import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../models/trading_models.dart';
import '../theme/app_theme.dart';

class CandlestickChartWidget extends StatelessWidget {
  final String symbol;
  final List<Candle> candles;
  final IndicatorSeries? indicators;
  final AiSignal? signal;
  final List<TradeRecord> openTrades;

  const CandlestickChartWidget({
    super.key,
    required this.symbol,
    required this.candles,
    required this.indicators,
    required this.signal,
    required this.openTrades,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 290,
      decoration: BoxDecoration(
        color: const Color(0xFF090A0E),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.gold.withOpacity(0.22)),
      ),
      clipBehavior: Clip.antiAlias,
      child: candles.length < 2
          ? const Center(
              child: Text(
                'Waiting for live market candles...',
                style: TextStyle(color: AppTheme.muted, fontSize: 13),
              ),
            )
          : CustomPaint(
              painter: _CandlestickPainter(
                symbol: symbol,
                candles: candles,
                indicators: indicators,
                signal: signal,
                openTrades: openTrades,
              ),
              child: const SizedBox.expand(),
            ),
    );
  }
}

class _CandlestickPainter extends CustomPainter {
  final String symbol;
  final List<Candle> candles;
  final IndicatorSeries? indicators;
  final AiSignal? signal;
  final List<TradeRecord> openTrades;

  _CandlestickPainter({
    required this.symbol,
    required this.candles,
    required this.indicators,
    required this.signal,
    required this.openTrades,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final visibleCount = math.min(52, candles.length);
    final startIdx = candles.length - visibleCount;
    final visible = candles.sublist(startIdx);

    const padLeft = 8.0;
    const padRight = 56.0;
    const padTop = 12.0;
    final mainBottom = size.height * 0.76;
    final rsiTop = mainBottom + 10;
    final rsiBottom = size.height - 8;

    final plotWidth = math.max(80.0, size.width - padLeft - padRight);
    final plotHeight = mainBottom - padTop;

    double minP = double.infinity;
    double maxP = double.negativeInfinity;
    for (final c in visible) {
      minP = math.min(minP, c.low);
      maxP = math.max(maxP, c.high);
    }
    if (signal != null && signal!.symbol == symbol) {
      minP = math.min(minP, math.min(signal!.stopLoss, signal!.takeProfit));
      maxP = math.max(maxP, math.max(signal!.stopLoss, signal!.takeProfit));
    }
    for (final tr in openTrades.where((t) => t.symbol == symbol)) {
      minP = math.min(minP, math.min(tr.stopLoss, tr.takeProfit));
      maxP = math.max(maxP, math.max(tr.stopLoss, tr.takeProfit));
    }

    final padRange = math.max(maxP - minP, 0.01) * 0.08;
    minP -= padRange;
    maxP += padRange;
    final span = maxP - minP;

    double priceToY(double p) => padTop + ((maxP - p) / span) * plotHeight;
    final stepX = plotWidth / visible.length;
    final bodyW = math.max(2.5, math.min(8.5, stepX * 0.62));

    // Grid & labels
    final gridPaint = Paint()
      ..color = AppTheme.gold.withOpacity(0.08)
      ..strokeWidth = 1;
    for (int g = 0; g <= 3; g++) {
      final price = minP + (span * g) / 3;
      final y = priceToY(price);
      canvas.drawLine(Offset(padLeft, y), Offset(size.width - padRight, y), gridPaint);
      final tp = TextPainter(
        text: TextSpan(
          text: price.toStringAsFixed(symbol == 'XAUUSD' ? 1 : 0),
          style: const TextStyle(color: AppTheme.muted, fontSize: 9.5, fontFamily: 'monospace'),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, Offset(size.width - padRight + 5, y - 5));
    }

    // Candles
    for (int i = 0; i < visible.length; i++) {
      final c = visible[i];
      final x = padLeft + i * stepX + stepX / 2;
      final bull = c.close >= c.open;
      final color = bull ? AppTheme.emerald : AppTheme.crimson;
      final paint = Paint()
        ..color = color
        ..strokeWidth = 1.2;

      canvas.drawLine(Offset(x, priceToY(c.high)), Offset(x, priceToY(c.low)), paint);
      final yOpen = priceToY(c.open);
      final yClose = priceToY(c.close);
      final rect = Rect.fromLTWH(
        x - bodyW / 2,
        math.min(yOpen, yClose),
        bodyW,
        math.max(1.5, (yClose - yOpen).abs()),
      );
      canvas.drawRect(rect, paint..style = PaintingStyle.fill);
    }

    // EMA 9, 21, 50
    if (indicators != null) {
      void drawEma(List<double?> series, Color color) {
        final path = Path();
        bool started = false;
        for (int i = 0; i < visible.length; i++) {
          final idx = startIdx + i;
          if (idx >= series.length) break;
          final v = series[idx];
          if (v == null) continue;
          final x = padLeft + i * stepX + stepX / 2;
          final y = priceToY(v);
          if (!started) {
            path.moveTo(x, y);
            started = true;
          } else {
            path.lineTo(x, y);
          }
        }
        canvas.drawPath(
          path,
          Paint()
            ..color = color
            ..style = PaintingStyle.stroke
            ..strokeWidth = 1.3,
        );
      }

      drawEma(indicators!.ema9, AppTheme.lightGold);
      drawEma(indicators!.ema21, AppTheme.gold);
      drawEma(indicators!.ema50, Colors.blueGrey.shade300);
    }

    // Entry, SL, TP lines
    void drawLevel(double price, String tag, Color color) {
      final y = priceToY(price);
      if (y < padTop || y > mainBottom) return;
      canvas.drawLine(
        Offset(padLeft, y),
        Offset(size.width - padRight, y),
        Paint()
          ..color = color
          ..strokeWidth = 1.2,
      );
      final tp = TextPainter(
        text: TextSpan(
          text: '$tag ${price.toStringAsFixed(symbol == 'XAUUSD' ? 1 : 0)}',
          style: TextStyle(color: color, fontSize: 9, fontWeight: FontWeight.bold),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, Offset(padLeft + 4, y - 11));
    }

    final activeTrades = openTrades.where((t) => t.symbol == symbol).toList();
    if (activeTrades.isNotEmpty) {
      drawLevel(activeTrades.first.entryPrice, 'ENT', AppTheme.lightGold);
      drawLevel(activeTrades.first.stopLoss, 'SL', AppTheme.crimson);
      drawLevel(activeTrades.first.takeProfit, 'TP', AppTheme.emerald);
    } else if (signal != null && signal!.symbol == symbol) {
      drawLevel(signal!.entryPrice, 'SIG', AppTheme.lightGold);
      drawLevel(signal!.stopLoss, 'SL', AppTheme.crimson);
      drawLevel(signal!.takeProfit, 'TP', AppTheme.emerald);
    }

    // RSI sub-pane
    canvas.drawLine(
      Offset(0, mainBottom + 4),
      Offset(size.width, mainBottom + 4),
      Paint()..color = AppTheme.gold.withOpacity(0.18),
    );
    if (indicators != null) {
      final path = Path();
      bool started = false;
      final rsiH = rsiBottom - rsiTop;
      for (int i = 0; i < visible.length; i++) {
        final idx = startIdx + i;
        if (idx >= indicators!.rsi14.length) break;
        final r = indicators!.rsi14[idx];
        if (r == null) continue;
        final x = padLeft + i * stepX + stepX / 2;
        final y = rsiTop + ((100 - r) / 100) * rsiH;
        if (!started) {
          path.moveTo(x, y);
          started = true;
        } else {
          path.lineTo(x, y);
        }
      }
      canvas.drawPath(
        path,
        Paint()
          ..color = AppTheme.lightGold
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.2,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _CandlestickPainter oldDelegate) => true;
}
