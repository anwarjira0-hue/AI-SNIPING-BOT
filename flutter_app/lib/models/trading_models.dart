class UserProfile {
  final String id;
  final String name;
  final String email;
  final String preferredLanguage;
  final bool soundNotifications;
  final bool darkTheme;

  UserProfile({
    required this.id,
    required this.name,
    required this.email,
    required this.preferredLanguage,
    required this.soundNotifications,
    required this.darkTheme,
  });

  factory UserProfile.fromJson(Map<String, dynamic> json) {
    return UserProfile(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      email: json['email']?.toString() ?? '',
      preferredLanguage: json['preferredLanguage']?.toString() ?? 'en',
      soundNotifications: json['soundNotifications'] != false,
      darkTheme: json['darkTheme'] != false,
    );
  }
}

class MarketTicker {
  final String symbol;
  final double bid;
  final double ask;
  final double last;
  final double spread;
  final double? change24hPct;
  final String source;
  final String marketStatus;
  final String connectionStatus;

  MarketTicker({
    required this.symbol,
    required this.bid,
    required this.ask,
    required this.last,
    required this.spread,
    required this.change24hPct,
    required this.source,
    required this.marketStatus,
    required this.connectionStatus,
  });

  bool get isConnected => connectionStatus == 'CONNECTED';

  factory MarketTicker.fromJson(Map<String, dynamic> json) {
    return MarketTicker(
      symbol: json['symbol']?.toString() ?? 'XAUUSD',
      bid: (json['bid'] as num?)?.toDouble() ?? 0,
      ask: (json['ask'] as num?)?.toDouble() ?? 0,
      last: (json['last'] as num?)?.toDouble() ?? 0,
      spread: (json['spread'] as num?)?.toDouble() ?? 0,
      change24hPct: (json['change24hPct'] as num?)?.toDouble(),
      source: json['source']?.toString() ?? '',
      marketStatus: json['marketStatus']?.toString() ?? 'UNAVAILABLE',
      connectionStatus: json['connectionStatus']?.toString() ?? 'DISCONNECTED',
    );
  }
}

class Candle {
  final int time;
  final double open;
  final double high;
  final double low;
  final double close;
  final double volume;

  Candle({
    required this.time,
    required this.open,
    required this.high,
    required this.low,
    required this.close,
    required this.volume,
  });

  factory Candle.fromJson(Map<String, dynamic> json) {
    return Candle(
      time: (json['time'] as num?)?.toInt() ?? 0,
      open: (json['open'] as num?)?.toDouble() ?? 0,
      high: (json['high'] as num?)?.toDouble() ?? 0,
      low: (json['low'] as num?)?.toDouble() ?? 0,
      close: (json['close'] as num?)?.toDouble() ?? 0,
      volume: (json['volume'] as num?)?.toDouble() ?? 0,
    );
  }
}

class IndicatorSeries {
  final List<double?> ema9;
  final List<double?> ema21;
  final List<double?> ema50;
  final List<double?> rsi14;
  final List<double?> macdLine;
  final List<double?> macdSignal;
  final List<double?> macdHist;

  IndicatorSeries({
    required this.ema9,
    required this.ema21,
    required this.ema50,
    required this.rsi14,
    required this.macdLine,
    required this.macdSignal,
    required this.macdHist,
  });

  static List<double?> _parseList(dynamic raw) {
    if (raw is! List) return [];
    return raw.map((e) => e == null ? null : (e as num).toDouble()).toList();
  }

  factory IndicatorSeries.fromJson(Map<String, dynamic> json) {
    return IndicatorSeries(
      ema9: _parseList(json['ema9']),
      ema21: _parseList(json['ema21']),
      ema50: _parseList(json['ema50']),
      rsi14: _parseList(json['rsi14']),
      macdLine: _parseList(json['macdLine']),
      macdSignal: _parseList(json['macdSignal']),
      macdHist: _parseList(json['macdHist']),
    );
  }
}

class AiSignal {
  final String symbol;
  final String timeframe;
  final String direction;
  final String trend;
  final List<double> supportLevels;
  final List<double> resistanceLevels;
  final String candlestickPattern;
  final double rsi;
  final double macdLine;
  final double macdSignal;
  final double macdHist;
  final double ema9;
  final double ema21;
  final double ema50;
  final double atr;
  final String atrFilter;
  final double entryPrice;
  final double stopLoss;
  final double takeProfit;
  final double riskRewardRatio;
  final int confidenceScore;
  final List<String> reasons;
  final String disclaimer;

  AiSignal({
    required this.symbol,
    required this.timeframe,
    required this.direction,
    required this.trend,
    required this.supportLevels,
    required this.resistanceLevels,
    required this.candlestickPattern,
    required this.rsi,
    required this.macdLine,
    required this.macdSignal,
    required this.macdHist,
    required this.ema9,
    required this.ema21,
    required this.ema50,
    required this.atr,
    required this.atrFilter,
    required this.entryPrice,
    required this.stopLoss,
    required this.takeProfit,
    required this.riskRewardRatio,
    required this.confidenceScore,
    required this.reasons,
    required this.disclaimer,
  });

  factory AiSignal.fromJson(Map<String, dynamic> json) {
    final macd = (json['macd'] as Map<String, dynamic>?) ?? {};
    return AiSignal(
      symbol: json['symbol']?.toString() ?? 'XAUUSD',
      timeframe: json['timeframe']?.toString() ?? 'M5',
      direction: json['direction']?.toString() ?? 'NEUTRAL',
      trend: json['trend']?.toString() ?? 'RANGING',
      supportLevels: ((json['supportLevels'] as List?) ?? [])
          .map((e) => (e as num).toDouble())
          .toList(),
      resistanceLevels: ((json['resistanceLevels'] as List?) ?? [])
          .map((e) => (e as num).toDouble())
          .toList(),
      candlestickPattern: json['candlestickPattern']?.toString() ?? '',
      rsi: (json['rsi'] as num?)?.toDouble() ?? 50,
      macdLine: (macd['line'] as num?)?.toDouble() ?? 0,
      macdSignal: (macd['signal'] as num?)?.toDouble() ?? 0,
      macdHist: (macd['histogram'] as num?)?.toDouble() ?? 0,
      ema9: (json['ema9'] as num?)?.toDouble() ?? 0,
      ema21: (json['ema21'] as num?)?.toDouble() ?? 0,
      ema50: (json['ema50'] as num?)?.toDouble() ?? 0,
      atr: (json['atr'] as num?)?.toDouble() ?? 0,
      atrFilter: json['atrFilter']?.toString() ?? 'OPTIMAL',
      entryPrice: (json['entryPrice'] as num?)?.toDouble() ?? 0,
      stopLoss: (json['stopLoss'] as num?)?.toDouble() ?? 0,
      takeProfit: (json['takeProfit'] as num?)?.toDouble() ?? 0,
      riskRewardRatio: (json['riskRewardRatio'] as num?)?.toDouble() ?? 2.0,
      confidenceScore: (json['confidenceScore'] as num?)?.toInt() ?? 0,
      reasons: ((json['reasons'] as List?) ?? []).map((e) => e.toString()).toList(),
      disclaimer: json['disclaimer']?.toString() ?? '',
    );
  }
}

class TradeRecord {
  final String id;
  final String symbol;
  final String side;
  final double lotSize;
  final double entryPrice;
  final double? exitPrice;
  final double stopLoss;
  final double takeProfit;
  final String status;
  final String? closeReason;
  final double pnlUsd;
  final String openedAt;
  final String? closedAt;

  TradeRecord({
    required this.id,
    required this.symbol,
    required this.side,
    required this.lotSize,
    required this.entryPrice,
    this.exitPrice,
    required this.stopLoss,
    required this.takeProfit,
    required this.status,
    this.closeReason,
    required this.pnlUsd,
    required this.openedAt,
    this.closedAt,
  });

  factory TradeRecord.fromJson(Map<String, dynamic> json) {
    return TradeRecord(
      id: json['id']?.toString() ?? '',
      symbol: json['symbol']?.toString() ?? 'XAUUSD',
      side: json['side']?.toString() ?? 'BUY',
      lotSize: (json['lotSize'] as num?)?.toDouble() ?? 0.01,
      entryPrice: (json['entryPrice'] as num?)?.toDouble() ?? 0,
      exitPrice: (json['exitPrice'] as num?)?.toDouble(),
      stopLoss: (json['stopLoss'] as num?)?.toDouble() ?? 0,
      takeProfit: (json['takeProfit'] as num?)?.toDouble() ?? 0,
      status: json['status']?.toString() ?? 'OPEN',
      closeReason: json['closeReason']?.toString(),
      pnlUsd: (json['pnlUsd'] as num?)?.toDouble() ?? 0,
      openedAt: json['openedAt']?.toString() ?? '',
      closedAt: json['closedAt']?.toString(),
    );
  }
}

class RiskSettings {
  final double maxDailyLossUsd;
  final double maxDrawdownPct;
  final double riskPerTradePct;
  final int maxOpenTrades;
  final double dailyProfitTargetUsd;
  final String sessionFilter;
  final bool emergencyStopActive;
  final bool autoTradeEnabled;
  final int minAutoConfidence;
  final double defaultLotSize;

  RiskSettings({
    required this.maxDailyLossUsd,
    required this.maxDrawdownPct,
    required this.riskPerTradePct,
    required this.maxOpenTrades,
    required this.dailyProfitTargetUsd,
    required this.sessionFilter,
    required this.emergencyStopActive,
    required this.autoTradeEnabled,
    required this.minAutoConfidence,
    required this.defaultLotSize,
  });

  factory RiskSettings.fromJson(Map<String, dynamic> json) {
    return RiskSettings(
      maxDailyLossUsd: (json['maxDailyLossUsd'] as num?)?.toDouble() ?? 500,
      maxDrawdownPct: (json['maxDrawdownPct'] as num?)?.toDouble() ?? 10,
      riskPerTradePct: (json['riskPerTradePct'] as num?)?.toDouble() ?? 1.0,
      maxOpenTrades: (json['maxOpenTrades'] as num?)?.toInt() ?? 3,
      dailyProfitTargetUsd: (json['dailyProfitTargetUsd'] as num?)?.toDouble() ?? 1000,
      sessionFilter: json['sessionFilter']?.toString() ?? 'ALL',
      emergencyStopActive: json['emergencyStopActive'] == true,
      autoTradeEnabled: json['autoTradeEnabled'] == true,
      minAutoConfidence: (json['minAutoConfidence'] as num?)?.toInt() ?? 65,
      defaultLotSize: (json['defaultLotSize'] as num?)?.toDouble() ?? 0.05,
    );
  }
}

class AccountSummary {
  final double demoBalance;
  final double equity;
  final double dailyPnl;
  final double totalProfit;
  final int openTradesCount;
  final int closedTradesCount;
  final int winCount;
  final int lossCount;
  final double winRate;
  final double currentDrawdownPct;
  final String activeSession;

  AccountSummary({
    required this.demoBalance,
    required this.equity,
    required this.dailyPnl,
    required this.totalProfit,
    required this.openTradesCount,
    required this.closedTradesCount,
    required this.winCount,
    required this.lossCount,
    required this.winRate,
    required this.currentDrawdownPct,
    required this.activeSession,
  });

  factory AccountSummary.fromJson(Map<String, dynamic> json) {
    return AccountSummary(
      demoBalance: (json['demoBalance'] as num?)?.toDouble() ?? 0,
      equity: (json['equity'] as num?)?.toDouble() ?? 0,
      dailyPnl: (json['dailyPnl'] as num?)?.toDouble() ?? 0,
      totalProfit: (json['totalProfit'] as num?)?.toDouble() ?? 0,
      openTradesCount: (json['openTradesCount'] as num?)?.toInt() ?? 0,
      closedTradesCount: (json['closedTradesCount'] as num?)?.toInt() ?? 0,
      winCount: (json['winCount'] as num?)?.toInt() ?? 0,
      lossCount: (json['lossCount'] as num?)?.toInt() ?? 0,
      winRate: (json['winRate'] as num?)?.toDouble() ?? 0,
      currentDrawdownPct: (json['currentDrawdownPct'] as num?)?.toDouble() ?? 0,
      activeSession: json['activeSession']?.toString() ?? 'ALL',
    );
  }
}
