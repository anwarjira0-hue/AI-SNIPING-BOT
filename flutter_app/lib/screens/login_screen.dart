import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../l10n/app_strings.dart';
import '../providers/trading_provider.dart';
import '../theme/app_theme.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  String _mode = 'login'; // login | register | forgot
  bool _forgotConfirmStep = false;
  bool _obscure = true;
  String? _previewCode;

  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  final _balanceCtrl = TextEditingController(text: '10000');
  final _codeCtrl = TextEditingController();
  final _newPassCtrl = TextEditingController();
  final _serverCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _serverCtrl.text = context.read<TradingProvider>().api.baseUrl;
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _passCtrl.dispose();
    _balanceCtrl.dispose();
    _codeCtrl.dispose();
    _newPassCtrl.dispose();
    _serverCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final provider = context.read<TradingProvider>();
    if (_serverCtrl.text.trim().isNotEmpty && _serverCtrl.text.trim() != provider.api.baseUrl) {
      try {
        await provider.api.setBaseUrl(_serverCtrl.text.trim());
      } catch (e) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
        return;
      }
    }

    if (_mode == 'login') {
      await provider.login(_emailCtrl.text, _passCtrl.text);
    } else if (_mode == 'register') {
      final bal = double.tryParse(_balanceCtrl.text) ?? 10000;
      await provider.register(_nameCtrl.text, _emailCtrl.text, _passCtrl.text, bal);
    } else {
      if (!_forgotConfirmStep) {
        final code = await provider.requestForgotPassword(_emailCtrl.text);
        if (mounted && provider.errorMessage == null) {
          setState(() {
            _forgotConfirmStep = true;
            _previewCode = code;
          });
        }
      } else {
        final ok = await provider.confirmResetPassword(
          _emailCtrl.text,
          _codeCtrl.text,
          _newPassCtrl.text,
        );
        if (ok && mounted) {
          setState(() {
            _mode = 'login';
            _forgotConfirmStep = false;
            _previewCode = null;
          });
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.watch<TradingProvider>();
    final lang = p.language;

    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'AI SCALPING BOT',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                      color: AppTheme.lightGold,
                      letterSpacing: 0.4,
                    ),
                  ),
                  SegmentedButton<String>(
                    segments: const [
                      ButtonSegment(value: 'en', label: Text('EN')),
                      ButtonSegment(value: 'om', label: Text('OM')),
                    ],
                    selected: {lang},
                    onSelectionChanged: (s) => p.setLocalLanguage(s.first),
                  ),
                ],
              ),
              const SizedBox(height: 24),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        _mode == 'login'
                            ? AppStrings.get(lang, 'signIn')
                            : _mode == 'register'
                                ? AppStrings.get(lang, 'createAccount')
                                : AppStrings.get(lang, 'resetPassword'),
                        style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(height: 16),
                      Row(
                        children: [
                          Expanded(
                            child: ChoiceChip(
                              label: Text(AppStrings.get(lang, 'signIn')),
                              selected: _mode == 'login',
                              onSelected: (_) => setState(() {
                                _mode = 'login';
                                p.clearMessages();
                              }),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: ChoiceChip(
                              label: Text(AppStrings.get(lang, 'createAccount')),
                              selected: _mode == 'register',
                              onSelected: (_) => setState(() {
                                _mode = 'register';
                                p.clearMessages();
                              }),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      if (p.errorMessage != null)
                        Container(
                          margin: const EdgeInsets.only(bottom: 12),
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: Colors.red.shade900.withOpacity(0.35),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(p.errorMessage!, style: const TextStyle(color: Colors.redAccent)),
                        ),
                      if (p.statusMessage != null)
                        Container(
                          margin: const EdgeInsets.only(bottom: 12),
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: AppTheme.gold.withOpacity(0.15),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            _previewCode != null
                                ? '${p.statusMessage}\nCode: $_previewCode'
                                : p.statusMessage!,
                            style: const TextStyle(color: AppTheme.lightGold),
                          ),
                        ),
                      if (_mode == 'register') ...[
                        TextField(
                          controller: _nameCtrl,
                          decoration: InputDecoration(labelText: AppStrings.get(lang, 'fullName')),
                        ),
                        const SizedBox(height: 12),
                      ],
                      TextField(
                        controller: _emailCtrl,
                        keyboardType: TextInputType.emailAddress,
                        decoration: InputDecoration(labelText: AppStrings.get(lang, 'email')),
                      ),
                      const SizedBox(height: 12),
                      if (_mode != 'forgot')
                        TextField(
                          controller: _passCtrl,
                          obscureText: _obscure,
                          decoration: InputDecoration(
                            labelText: AppStrings.get(lang, 'password'),
                            suffixIcon: IconButton(
                              onPressed: () => setState(() => _obscure = !_obscure),
                              icon: Icon(_obscure ? Icons.visibility : Icons.visibility_off),
                            ),
                          ),
                        ),
                      if (_mode == 'register') ...[
                        const SizedBox(height: 12),
                        TextField(
                          controller: _balanceCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Demo Balance (USD)'),
                        ),
                      ],
                      if (_mode == 'forgot' && _forgotConfirmStep) ...[
                        TextField(
                          controller: _codeCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: '6-Digit Recovery Code'),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: _newPassCtrl,
                          obscureText: true,
                          decoration: const InputDecoration(labelText: 'New Password'),
                        ),
                      ],
                      const SizedBox(height: 14),
                      TextField(
                        controller: _serverCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Backend API Server (HTTPS)',
                          helperText: 'No broker secrets stored in APK',
                        ),
                      ),
                      const SizedBox(height: 18),
                      SizedBox(
                        height: 48,
                        child: ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppTheme.gold,
                            foregroundColor: AppTheme.obsidian,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                          ),
                          onPressed: p.loading ? null : _submit,
                          child: Text(
                            p.loading
                                ? 'Please wait...'
                                : _mode == 'login'
                                    ? AppStrings.get(lang, 'signIn')
                                    : _mode == 'register'
                                        ? AppStrings.get(lang, 'createAccount')
                                        : AppStrings.get(lang, 'resetPassword'),
                            style: const TextStyle(fontWeight: FontWeight.bold),
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                      TextButton(
                        onPressed: () => setState(() {
                          _mode = _mode == 'forgot' ? 'login' : 'forgot';
                          _forgotConfirmStep = false;
                          p.clearMessages();
                        }),
                        child: Text(
                          _mode == 'forgot'
                              ? AppStrings.get(lang, 'signIn')
                              : AppStrings.get(lang, 'forgotPassword'),
                          style: const TextStyle(color: AppTheme.gold),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
