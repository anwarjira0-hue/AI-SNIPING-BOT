import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class ApiException implements Exception {
  final String message;
  ApiException(this.message);
  @override
  String toString() => message;
}

class ApiClient {
  static const String _defaultBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://ais-pre-ytm4wu3rb6ntgmjhaq5rry-90540889652.europe-west3.run.app',
  );
  static const String _tokenKey = 'ai_scalping_auth_token';
  static const String _baseUrlPrefKey = 'ai_scalping_backend_url';

  final FlutterSecureStorage _secureStorage = const FlutterSecureStorage();
  String? _cachedToken;
  String _baseUrl = _defaultBaseUrl;

  String get baseUrl => _baseUrl;

  Future<void> init() async {
    _cachedToken = await _secureStorage.read(key: _tokenKey);
    final prefs = await SharedPreferences.getInstance();
    final savedUrl = prefs.getString(_baseUrlPrefKey);
    if (savedUrl != null && savedUrl.startsWith('https://')) {
      _baseUrl = savedUrl;
    }
  }

  Future<void> setBaseUrl(String nextUrl) async {
    final trimmed = nextUrl.trim().replaceAll(RegExp(r'/+$'), '');
    if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://10.0.2.2')) {
      throw ApiException('Backend URL must use HTTPS (or http://10.0.2.2 for local emulator).');
    }
    _baseUrl = trimmed;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_baseUrlPrefKey, trimmed);
  }

  Future<void> setToken(String? token) async {
    _cachedToken = token;
    if (token == null) {
      await _secureStorage.delete(key: _tokenKey);
    } else {
      await _secureStorage.write(key: _tokenKey, value: token);
    }
  }

  String? get token => _cachedToken;

  Future<Map<String, dynamic>> request(
    String method,
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final uri = Uri.parse('$_baseUrl$path');
    final headers = <String, String>{
      'Content-Type': 'application/json',
      if (_cachedToken != null) 'Authorization': 'Bearer $_cachedToken',
    };

    late http.Response res;
    if (method == 'GET') {
      res = await http.get(uri, headers: headers).timeout(const Duration(seconds: 12));
    } else if (method == 'POST') {
      res = await http
          .post(uri, headers: headers, body: jsonEncode(body ?? {}))
          .timeout(const Duration(seconds: 12));
    } else if (method == 'PUT') {
      res = await http
          .put(uri, headers: headers, body: jsonEncode(body ?? {}))
          .timeout(const Duration(seconds: 12));
    } else if (method == 'PATCH') {
      res = await http
          .patch(uri, headers: headers, body: jsonEncode(body ?? {}))
          .timeout(const Duration(seconds: 12));
    } else {
      throw ApiException('Unsupported HTTP method');
    }

    final decoded = jsonDecode(res.body.isEmpty ? '{}' : res.body) as Map<String, dynamic>;
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw ApiException(decoded['error']?.toString() ?? 'Request failed (${res.statusCode})');
    }
    return decoded;
  }
}
