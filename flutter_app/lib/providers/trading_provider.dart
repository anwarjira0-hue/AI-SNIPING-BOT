import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import '../models/trading_models.dart';
import '../services/api_client.dart';

class TradingProvider extends ChangeNotifier {
  final ApiClient api = ApiClient();

  UserProfile? user;
  String language = 'en';
  String symbol = 'XAUUSD';
  String timeframe = 'M5';

  MarketTicker? activeTicker;
  Map<String, MarketTicker> tickers = {};
  List<Candle> candles = [];
  IndicatorSeries? indicators;
  AiSignal? signal;
  String candleSource = '';

  AccountSummary? account;
  List<TradeRecord> openTrades = [];
  List<TradeRecord> closedTrades = [];
  RiskSettings? riskSettings;
  Map<String, dynamic>? brokerStatus;

  bool loading = false;
  bool busy = false;
  String? errorMessage;
  String? statusMessage;
  Timer? _pollTimer;

  Future<void> initialize() async {
    await api.init();
    if (api.token != null) {
      try {
        final me = await api.request('GET', '/api/auth/me');
        user = UserProfile.fromJson(me['user'] as Map<String, dynamic>);
        language = user!.preferredLanguage;
        await refreshAll();
        _startPolling();
      } catch (_) {
        await api.setToken(null);
      }
    }
    notifyListeners();
  }

  void _startPolling() {
    _pollTimer?.cancel();
    _pollTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      if (user != null) {
        refreshAll();
      }
    });
  }

  void clearMessages() {
    errorMessage = null;
    statusMessage = null;
    notifyListeners();
  }

  Future<bool> login(String email, String password) async {
    loading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final res = await api.request('POST', '/api/auth/login', body: {
        'email': email.trim(),
        'password': password,
      });
      await api.setToken(res['token']?.toString());
      user = UserProfile.fromJson(res['user'] as Map<String, dynamic>);
      language = user!.preferredLanguage;
      await refreshAll();
      _startPolling();
      return true;
    } catch (e) {
      errorMessage = e.toString();
      return false;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<bool> register(String name, String email, String password, double startingBalance) async {
    loading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final res = await api.request('POST', '/api/auth/register', body: {
        'name': name.trim(),
        'email': email.trim(),
        'password': password,
        'startingBalance': startingBalance,
        'language': language,
      });
      await api.setToken(res['token']?.toString());
      user = UserProfile.fromJson(res['user'] as Map<String, dynamic>);
      await refreshAll();
      _startPolling();
      return true;
    } catch (e) {
      errorMessage = e.toString();
      return false;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<String?> requestForgotPassword(String email) async {
    loading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final res = await api.request('POST', '/api/auth/forgot-password', body: {'email': email.trim()});
      statusMessage = res['message']?.toString();
      return res['previewRecoveryCode']?.toString();
    } catch (e) {
      errorMessage = e.toString();
      return null;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<bool> confirmResetPassword(String email, String code, String newPassword) async {
    loading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final res = await api.request('POST', '/api/auth/reset-password', body: {
        'email': email.trim(),
        'code': code.trim(),
        'newPassword': newPassword,
      });
      statusMessage = res['message']?.toString();
      return true;
    } catch (e) {
      errorMessage = e.toString();
      return false;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> refreshAll() async {
    if (user == null) return;
    try {
      final results = await Future.wait([
        api.request('GET', '/api/market/snapshot?symbol=$symbol&timeframe=$timeframe'),
        api.request('GET', '/api/trading/state'),
      ]);

      final snap = results[0];
      activeTicker = MarketTicker.fromJson(snap['ticker'] as Map<String, dynamic>);
      final rawTickers = (snap['tickers'] as Map<String, dynamic>?) ?? {};
      tickers = {
        for (final entry in rawTickers.entries)
          entry.key: MarketTicker.fromJson(entry.value as Map<String, dynamic>)
      };
      candles = ((snap['candles'] as List?) ?? [])
          .map((e) => Candle.fromJson(e as Map<String, dynamic>))
          .toList();
      indicators = snap['indicators'] != null
          ? IndicatorSeries.fromJson(snap['indicators'] as Map<String, dynamic>)
          : null;
      signal = snap['signal'] != null
          ? AiSignal.fromJson(snap['signal'] as Map<String, dynamic>)
          : null;
      candleSource = snap['candleSource']?.toString() ?? '';

      final state = results[1];
      account = AccountSummary.fromJson(state['account'] as Map<String, dynamic>);
      openTrades = ((state['openTrades'] as List?) ?? [])
          .map((e) => TradeRecord.fromJson(e as Map<String, dynamic>))
          .toList();
      closedTrades = ((state['closedTrades'] as List?) ?? [])
          .map((e) => TradeRecord.fromJson(e as Map<String, dynamic>))
          .toList();
      riskSettings = RiskSettings.fromJson(state['riskSettings'] as Map<String, dynamic>);
      brokerStatus = state['brokerStatus'] as Map<String, dynamic>?;
      notifyListeners();
    } catch (_) {
      // Keep previous snapshot if transient network glitch
    }
  }

  Future<void> setMarket(String nextSymbol) async {
    symbol = nextSymbol;
    notifyListeners();
    try {
      await api.request('PUT', '/api/risk', body: {'activeSymbol': nextSymbol});
    } catch (_) {}
    await refreshAll();
  }

  Future<void> setTimeframe(String nextTf) async {
    timeframe = nextTf;
    notifyListeners();
    try {
      await api.request('PUT', '/api/risk', body: {'activeTimeframe': nextTf});
    } catch (_) {}
    await refreshAll();
  }

  Future<void> executeOrder({
    required String side,
    required double lotSize,
    required double stopLoss,
    required double takeProfit,
  }) async {
    busy = true;
    errorMessage = null;
    notifyListeners();
    try {
      await api.request('POST', '/api/trading/order', body: {
        'symbol': symbol,
        'side': side,
        'lotSize': lotSize,
        'stopLoss': stopLoss,
        'takeProfit': takeProfit,
        'timeframe': timeframe,
        'signalConfidence': signal?.confidenceScore,
        'accountMode': 'DEMO',
      });
      if (user?.soundNotifications == true) {
        await SystemSound.play(SystemSoundType.click);
        await HapticFeedback.mediumImpact();
      }
      statusMessage = 'Demo $side $symbol ($lotSize lot) opened';
      await refreshAll();
    } catch (e) {
      errorMessage = e.toString();
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> toggleAutoTrade(bool enabled) async {
    busy = true;
    errorMessage = null;
    notifyListeners();
    try {
      await api.request('PUT', '/api/risk', body: {
        'autoTradeEnabled': enabled,
        'activeSymbol': symbol,
        'activeTimeframe': timeframe,
      });
      statusMessage = enabled ? 'Auto Trading ON (Demo)' : 'Auto Trading OFF';
      await refreshAll();
    } catch (e) {
      errorMessage = e.toString();
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> closeTrade(String id) async {
    busy = true;
    notifyListeners();
    try {
      await api.request('POST', '/api/trading/close/$id');
      await refreshAll();
    } catch (e) {
      errorMessage = e.toString();
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> closeAllTrades() async {
    busy = true;
    notifyListeners();
    try {
      await api.request('POST', '/api/trading/close-all');
      statusMessage = 'All open demo trades closed.';
      await refreshAll();
    } catch (e) {
      errorMessage = e.toString();
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> emergencyStop() async {
    busy = true;
    notifyListeners();
    try {
      await api.request('POST', '/api/trading/emergency-stop');
      if (user?.soundNotifications == true) {
        await HapticFeedback.heavyImpact();
      }
      statusMessage = 'Emergency STOP activated.';
      await refreshAll();
    } catch (e) {
      errorMessage = e.toString();
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> updateRisk(Map<String, dynamic> patch) async {
    busy = true;
    errorMessage = null;
    notifyListeners();
    try {
      await api.request('PUT', '/api/risk', body: patch);
      statusMessage = 'Risk rules saved.';
      await refreshAll();
    } catch (e) {
      errorMessage = e.toString();
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> resetDemo(double amount, bool clearHistory) async {
    busy = true;
    notifyListeners();
    try {
      await api.request('POST', '/api/trading/demo-reset', body: {
        'startingBalance': amount,
        'clearHistory': clearHistory,
      });
      statusMessage = 'Demo wallet reset to \$${amount.toStringAsFixed(2)}';
      await refreshAll();
    } catch (e) {
      errorMessage = e.toString();
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> authorizeBroker(bool authorize) async {
    busy = true;
    notifyListeners();
    try {
      await api.request('POST', '/api/broker/authorize', body: {'authorize': authorize});
      await refreshAll();
    } catch (e) {
      errorMessage = e.toString();
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> updateProfile({
    String? name,
    String? preferredLanguage,
    bool? soundNotifications,
    bool? darkTheme,
  }) async {
    busy = true;
    notifyListeners();
    try {
      final res = await api.request('PATCH', '/api/auth/profile', body: {
        if (name != null) 'name': name,
        if (preferredLanguage != null) 'preferredLanguage': preferredLanguage,
        if (soundNotifications != null) 'soundNotifications': soundNotifications,
        if (darkTheme != null) 'darkTheme': darkTheme,
      });
      user = UserProfile.fromJson(res['user'] as Map<String, dynamic>);
      language = user!.preferredLanguage;
      statusMessage = 'Profile updated.';
    } catch (e) {
      errorMessage = e.toString();
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  void setLocalLanguage(String lang) {
    language = lang;
    notifyListeners();
  }

  Future<void> logout() async {
    _pollTimer?.cancel();
    try {
      await api.request('POST', '/api/auth/logout');
    } catch (_) {}
    await api.setToken(null);
    user = null;
    account = null;
    openTrades = [];
    closedTrades = [];
    notifyListeners();
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }
}
