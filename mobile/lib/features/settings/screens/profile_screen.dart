library mobile.features.settings.screens.profile_screen;

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
import 'package:mobile/features/auth/providers/auth_provider.dart';
import 'package:provider/provider.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});
  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _email = TextEditingController();
  final _designation = TextEditingController();
  final _manager = TextEditingController();
  Map<String, dynamic> _profile = {};
  bool _loading = true;
  bool _saving = false;
  String? _error;

  @override
  void initState() { super.initState(); _load(); }
  @override
  void dispose() { _name.dispose(); _phone.dispose(); _email.dispose(); _designation.dispose(); _manager.dispose(); super.dispose(); }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final username = context.read<AuthProvider>().user?.username ?? '';
      final response = await context.read<ApiClient>().get('/api/employee/profile', query: {'empId': username});
      final decoded = jsonDecode(response.body) as Map<String, dynamic>;
      final profile = Map<String, dynamic>.from(decoded['data'] as Map? ?? const {});
      if (!mounted) return;
      setState(() {
        _profile = profile;
        _name.text = profile['name']?.toString() ?? profile['employeeName']?.toString() ?? '';
        _phone.text = profile['phone']?.toString() ?? '';
        _email.text = profile['email']?.toString() ?? '';
        _designation.text = profile['designation']?.toString() ?? '';
        _manager.text = profile['managerName']?.toString() ?? '';
      });
    } catch (e) { if (mounted) setState(() => _error = e.toString()); }
    finally { if (mounted) setState(() => _loading = false); }
  }

  Future<void> _save() async {
    final auth = context.read<AuthProvider>();
    final role = auth.user?.role;
    if (role != 'ADMIN' && role != 'SYS_ADMIN') return;
    setState(() => _saving = true);
    try {
      final response = await context.read<ApiClient>().put('/api/employee/profile', query: {'empId': auth.user?.username ?? ''}, body: {
        'name': _name.text.trim(), 'phone': _phone.text.trim(), 'email': _email.text.trim(),
        'designation': _designation.text.trim(), 'managerName': _manager.text.trim(),
      });
      final decoded = jsonDecode(response.body) as Map<String, dynamic>;
      if (!mounted) return;
      setState(() => _profile = Map<String, dynamic>.from(decoded['data'] as Map? ?? _profile));
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Profile updated')));
    } catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString()))); }
    finally { if (mounted) setState(() => _saving = false); }
  }

  Widget _field(String label, TextEditingController controller, {bool editable = false, TextInputType? keyboardType}) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: TextField(controller: controller, readOnly: !editable, keyboardType: keyboardType,
      decoration: InputDecoration(labelText: label, filled: true, fillColor: editable ? Colors.white : const Color(0xFFF1F5F9))),
  );

  @override
  Widget build(BuildContext context) {
    final role = context.watch<AuthProvider>().user?.role;
    final editable = role == 'ADMIN' || role == 'SYS_ADMIN';
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Profile'),
        backgroundColor: AppTheme.primary,
        actions: [IconButton(onPressed: _load, icon: const Icon(Icons.refresh))],
      ),
      body: _loading ? const Center(child: CircularProgressIndicator()) : _error != null ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Column(mainAxisSize: MainAxisSize.min, children: [Text(_error!, textAlign: TextAlign.center), const SizedBox(height: 12), FilledButton(onPressed: _load, child: const Text('Retry'))]))) : ListView(padding: const EdgeInsets.all(20), children: [
        Center(
          child: EmployeeAvatar(
            name: _profile['name']?.toString() ?? _profile['employeeName']?.toString() ?? '',
            photo: _profile['photo']?.toString(),
            radius: 44,
          ),
        ),
        const SizedBox(height: 20),
        _field('Employee ID', TextEditingController(text: _profile['empId']?.toString() ?? context.read<AuthProvider>().user?.username ?? '')),
        _field('Name', _name, editable: editable),
        _field('Phone', _phone, editable: editable, keyboardType: TextInputType.phone),
        _field('Email', _email, editable: editable, keyboardType: TextInputType.emailAddress),
        _field('Designation', _designation, editable: editable),
        _field('Manager', _manager, editable: editable),
        _field('Organization', TextEditingController(text: _profile['orgName']?.toString() ?? _profile['orgId']?.toString() ?? '')),
        if (editable) FilledButton(onPressed: _saving ? null : _save, child: _saving ? const CircularProgressIndicator() : const Text('Save profile')),
        if (!editable) const Text('Contact an administrator to update profile details.', style: TextStyle(color: AppTheme.textSecondary)),
      ]));
  }
}
