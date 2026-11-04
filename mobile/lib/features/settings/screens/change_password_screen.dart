library mobile.features.settings.screens.change_password_screen;

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/features/auth/providers/auth_provider.dart';
import 'package:provider/provider.dart';

class ChangePasswordScreen extends StatefulWidget {
  const ChangePasswordScreen({super.key});
  @override
  State<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends State<ChangePasswordScreen> {
  final _form = GlobalKey<FormState>();
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _confirm = TextEditingController();
  bool _loading = false;
  bool _hideCurrent = true, _hideNext = true, _hideConfirm = true;
  @override
  void dispose() { _current.dispose(); _next.dispose(); _confirm.dispose(); super.dispose(); }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _loading = true);
    try {
      final id = context.read<AuthProvider>().user?.id ?? '';
      await context.read<ApiClient>().put('/api/user/$id/change-password', body: {'currentPassword': _current.text, 'newPassword': _next.text});
      if (!mounted) return;
      _current.clear(); _next.clear(); _confirm.clear();
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Password changed successfully')));
    } catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString()))); }
    finally { if (mounted) setState(() => _loading = false); }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: AppTheme.background,
        appBar: AppBar(
          leading: const DashboardBackButton(color: Colors.white),
          title: const Text('Change Password'),
          backgroundColor: AppTheme.primary,
        ), body: Form(key: _form, child: ListView(padding: const EdgeInsets.all(20), children: [
    const Text('Choose a strong password with at least 8 characters, including a letter and a number.', style: TextStyle(color: AppTheme.textSecondary)),
    const SizedBox(height: 20),
    TextFormField(controller: _current, obscureText: _hideCurrent, decoration: InputDecoration(labelText: 'Current password', suffixIcon: IconButton(icon: Icon(_hideCurrent ? Icons.visibility : Icons.visibility_off), onPressed: () => setState(() => _hideCurrent = !_hideCurrent))), validator: (v) => (v == null || v.isEmpty) ? 'Enter your current password' : null),
    const SizedBox(height: 14),
    TextFormField(controller: _next, obscureText: _hideNext, decoration: InputDecoration(labelText: 'New password', suffixIcon: IconButton(icon: Icon(_hideNext ? Icons.visibility : Icons.visibility_off), onPressed: () => setState(() => _hideNext = !_hideNext))), validator: (v) { if (v == null || v.length < 8) return 'Use at least 8 characters'; if (!RegExp(r'^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*?&]{8,}$').hasMatch(v)) return 'Include a letter and a number; allowed symbols: @\$!%*?&'; if (v == _current.text) return 'New password must differ from current password'; return null; }),
    const SizedBox(height: 14),
    TextFormField(controller: _confirm, obscureText: _hideConfirm, decoration: InputDecoration(labelText: 'Confirm new password', suffixIcon: IconButton(icon: Icon(_hideConfirm ? Icons.visibility : Icons.visibility_off), onPressed: () => setState(() => _hideConfirm = !_hideConfirm))), validator: (v) => v != _next.text ? 'Passwords do not match' : null),
    const SizedBox(height: 24),
    FilledButton(onPressed: _loading ? null : _submit, child: _loading ? const CircularProgressIndicator() : const Text('Update password')),
  ])));
}
