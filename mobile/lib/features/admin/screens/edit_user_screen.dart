import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/api/exceptions.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
import 'package:mobile/core/widgets/full_screen_form_page.dart';
import 'package:mobile/features/auth/providers/auth_provider.dart';
import 'package:provider/provider.dart';

// Same options / order as the web "Update User" page.
const _roleOptions = ['ADMIN', 'ORG_USER', 'USER', 'MANAGER', 'ACCOUNTANT'];
const _statusOptions = ['Active', 'Inactive', 'Suspended'];

const _userModules = <String, String>{
  'dashboard': 'Dashboard',
  'employees': 'Employees',
  'clients': 'Clients',
  'work-orders': 'Work Orders',
  'tasks': 'Tasks',
  'task-dashboard': 'Task Dashboard (Director only)',
  'tenders': 'Tenders',
  'reports': 'Reports',
  'fund-request': 'Fund Request',
  'payments': 'Payments',
  'receivables': 'Receivables',
  'organizations': 'Organizations',
  'users': 'Users',
  'ai': 'AI Assistant',
  'settings': 'Settings',
  'master-lists': 'Master Lists',
  'system-settings': 'System Settings',
  'audit-logs': 'Audit Logs',
};

String _errorText(Object e) => e is ApiException ? e.message : e.toString();

/// Full-screen "Update User" page - mobile version of the web
/// `/users/[id]` page: read-only user info, Role and Status dropdowns,
/// Modules, Director Dashboard Access, Change Password and Save.
///
/// Pops with `true` when the user was saved.
class EditUserScreen extends StatefulWidget {
  const EditUserScreen({
    super.key,
    required this.userId,
    this.name,
    this.photo,
  });

  final String userId;
  final String? name;
  final String? photo;

  @override
  State<EditUserScreen> createState() => _EditUserScreenState();
}

class _EditUserScreenState extends State<EditUserScreen> {
  bool _loading = true;
  String? _loadError;
  bool _saving = false;
  String? _error;

  String _username = '';
  String _employeeName = '';
  String _role = '';
  String _savedRole = '';
  String _status = '';
  String _designation = '';
  String? _photo;
  bool _isFirstLogin = false;
  final Set<String> _modules = <String>{};

  // Change password
  bool _showPassword = false;
  final _currentPassword = TextEditingController();
  final _newPassword = TextEditingController();
  final _confirmPassword = TextEditingController();
  String _passwordError = '';
  String _passwordSuccess = '';
  bool _changingPassword = false;

  // Director dashboard access (SYS_ADMIN only, DIRECTOR role only)
  bool _directorLoaded = false;
  bool _directorEnabled = false;
  List<({String orgId, String orgName})> _companies = [];
  final Set<String> _directorOrgIds = <String>{};
  bool _directorBusy = false;
  String _directorMessage = '';

  @override
  void initState() {
    super.initState();
    _photo = widget.photo;
    _load();
  }

  @override
  void dispose() {
    _currentPassword.dispose();
    _newPassword.dispose();
    _confirmPassword.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final api = context.read<ApiClient>();
    setState(() {
      _loading = true;
      _loadError = null;
    });
    try {
      final res = await api.get('/api/user/${widget.userId}');
      final data = jsonDecode(res.body);
      if (data is! Map) throw ApiException('Unexpected response from server');
      final rawModules = data['modules'];
      if (!mounted) return;
      setState(() {
        _username = data['username']?.toString() ?? '';
        _employeeName = data['employeeName']?.toString() ?? '';
        _role = data['role']?.toString() ?? '';
        _savedRole = _role;
        _status = data['status']?.toString() ?? '';
        _designation = data['designation']?.toString() ?? '';
        _isFirstLogin = data['isFirstLogin'] == true;
        final photo = data['photo']?.toString();
        if (photo != null && photo.isNotEmpty) _photo ??= photo;
        _modules
          ..clear()
          ..addAll(
            rawModules is List
                ? rawModules.map((m) => m.toString()).where(_userModules.containsKey)
                : const <String>[],
          );
      });
      if (_savedRole == 'DIRECTOR') await _loadDirectorAccess(api);
    } catch (e) {
      if (mounted) setState(() => _loadError = _errorText(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadDirectorAccess(ApiClient api) async {
    try {
      final res = await api.get(
        '/api/director-access',
        query: {'userId': widget.userId},
      );
      final data = jsonDecode(res.body);
      if (data is! Map || !mounted) return;
      final companies = <({String orgId, String orgName})>[
        if (data['companies'] is List)
          for (final c in (data['companies'] as List).whereType<Map>())
            (
              orgId: c['orgId']?.toString() ?? '',
              orgName: c['orgName']?.toString() ?? '',
            ),
      ];
      setState(() {
        _companies = companies;
        _directorEnabled = data['enabled'] == true;
        _directorOrgIds
          ..clear()
          ..addAll(
            data['orgIds'] is List
                ? (data['orgIds'] as List).map((e) => e.toString())
                : const <String>[],
          );
        _directorLoaded = true;
      });
    } catch (_) {
      // Only SYS_ADMIN may see this section (same as the web page).
    }
  }

  Future<void> _saveDirectorAccess() async {
    final api = context.read<ApiClient>();
    setState(() {
      _directorBusy = true;
      _directorMessage = '';
    });
    try {
      final res = await api.put(
        '/api/director-access',
        body: {
          'userId': widget.userId,
          'enabled': _directorEnabled,
          'orgIds': _directorOrgIds.toList(),
        },
      );
      final data = jsonDecode(res.body);
      if (mounted) {
        setState(() => _directorMessage =
            data is Map ? (data['message']?.toString() ?? '') : '');
      }
    } catch (e) {
      if (mounted) setState(() => _directorMessage = _errorText(e));
    } finally {
      if (mounted) setState(() => _directorBusy = false);
    }
  }

  Future<void> _save() async {
    if (_role.isEmpty || _status.isEmpty) {
      setState(() => _error = 'Please select a role and a status');
      return;
    }
    final api = context.read<ApiClient>();
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await api.put(
        '/api/user/${widget.userId}',
        body: {
          'role': _role,
          'status': _status,
          'modules': _modules.toList(),
        },
      );
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) {
        setState(() {
          _saving = false;
          _error = _errorText(e);
        });
      }
    }
  }

  Future<void> _changePassword() async {
    final current = _currentPassword.text;
    final next = _newPassword.text;
    setState(() {
      _passwordError = '';
      _passwordSuccess = '';
    });
    if (current.isEmpty) {
      setState(() => _passwordError = 'Current password is required');
      return;
    }
    if (next.length < 8) {
      setState(() => _passwordError = 'New password must be at least 8 characters');
      return;
    }
    if (!RegExp(r'^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*?&]{8,}$').hasMatch(next)) {
      setState(
        () => _passwordError =
            'Password must contain at least one letter and one number',
      );
      return;
    }
    if (next != _confirmPassword.text) {
      setState(() => _passwordError = 'Passwords do not match');
      return;
    }
    final api = context.read<ApiClient>();
    setState(() => _changingPassword = true);
    try {
      await api.put(
        '/api/user/${widget.userId}/change-password',
        body: {'currentPassword': current, 'newPassword': next},
      );
      if (!mounted) return;
      setState(() {
        _passwordSuccess = 'Password changed successfully!';
        _currentPassword.clear();
        _newPassword.clear();
        _confirmPassword.clear();
        _showPassword = false;
      });
    } catch (e) {
      if (mounted) setState(() => _passwordError = _errorText(e));
    } finally {
      if (mounted) setState(() => _changingPassword = false);
    }
  }

  // ---------------------------------------------------------------- UI --

  Widget _readOnly(String label, Widget child) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: InputDecorator(
      decoration: InputDecoration(
        labelText: label,
        border: const OutlineInputBorder(),
        filled: true,
        fillColor: AppTheme.surfaceVariant,
      ),
      child: child,
    ),
  );

  Widget _readOnlyText(String label, String value) => _readOnly(
    label,
    Text(
      value.isEmpty ? '-' : value,
      style: const TextStyle(
        color: AppTheme.textSecondary,
        fontWeight: FontWeight.w600,
      ),
    ),
  );

  Widget _sectionTitle(String text) => Padding(
    padding: const EdgeInsets.only(top: 4, bottom: 10),
    child: Text(
      text,
      style: const TextStyle(
        fontSize: 15,
        fontWeight: FontWeight.w700,
        color: AppTheme.textPrimary,
      ),
    ),
  );

  Widget _banner(String text, {required bool error}) => Container(
    width: double.infinity,
    margin: const EdgeInsets.only(bottom: 10),
    padding: const EdgeInsets.all(10),
    decoration: BoxDecoration(
      color: error ? const Color(0xFFFEF2F2) : const Color(0xFFF0FDF4),
      border: Border.all(
        color: error ? const Color(0xFFFECACA) : const Color(0xFFBBF7D0),
      ),
      borderRadius: BorderRadius.circular(8),
    ),
    child: Text(
      text,
      style: TextStyle(
        fontSize: 13,
        color: error ? const Color(0xFFDC2626) : const Color(0xFF16A34A),
      ),
    ),
  );

  Widget _dropdown({
    required String label,
    required String hint,
    required String value,
    required List<String> options,
    required ValueChanged<String> onChanged,
  }) {
    // Keep the saved value selectable even if it is not in the standard list
    // (e.g. SYS_ADMIN), so the dropdown never ends up with an invalid value.
    final items = [
      ...options,
      if (value.isNotEmpty && !options.contains(value)) value,
    ];
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: DropdownButtonFormField<String>(
        initialValue: value.isEmpty ? null : value,
        isExpanded: true,
        dropdownColor: AppTheme.surface,
        hint: Text(hint),
        decoration: InputDecoration(
          labelText: label,
          border: const OutlineInputBorder(),
        ),
        items: [
          for (final item in items)
            DropdownMenuItem(value: item, child: Text(item)),
        ],
        onChanged: _saving ? null : (v) => onChanged(v ?? ''),
      ),
    );
  }

  Widget _passwordField(String label, TextEditingController controller) =>
      Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: TextField(
          controller: controller,
          obscureText: true,
          decoration: InputDecoration(
            labelText: label,
            border: const OutlineInputBorder(),
          ),
        ),
      );

  Widget _modulesSection() {
    final showTaskDashboard =
        _designation == 'Director' || _role == 'DIRECTOR';
    final keys = _userModules.keys.where(
      (m) => m != 'task-dashboard' || showTaskDashboard,
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('Modules', style: TextStyle(fontWeight: FontWeight.w600)),
        const SizedBox(height: 6),
        Wrap(
          spacing: 4,
          runSpacing: 4,
          children: [
            for (final module in keys)
              FilterChip(
                label: Text(
                  _userModules[module] ?? module,
                  style: TextStyle(
                    color: _modules.contains(module)
                        ? Colors.white
                        : AppTheme.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                selected: _modules.contains(module),
                selectedColor: AppTheme.primary,
                backgroundColor: Colors.white,
                checkmarkColor: Colors.white,
                side: BorderSide(
                  color: _modules.contains(module)
                      ? AppTheme.primary
                      : AppTheme.divider,
                ),
                onSelected: _saving
                    ? null
                    : (value) => setState(() {
                        value ? _modules.add(module) : _modules.remove(module);
                      }),
              ),
          ],
        ),
      ],
    );
  }

  Widget _directorSection() {
    return Container(
      margin: const EdgeInsets.only(top: 16),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFFECFEFF),
        border: Border.all(color: const Color(0xFFA5F3FC)),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Director Dashboard Access',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 4),
          const Text(
            'System administrators can assign visibility across selected companies.',
            style: TextStyle(fontSize: 12, color: AppTheme.textSecondary),
          ),
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            controlAffinity: ListTileControlAffinity.leading,
            title: const Text('Enable director dashboard'),
            value: _directorEnabled,
            onChanged: _directorBusy
                ? null
                : (v) => setState(() => _directorEnabled = v ?? false),
          ),
          if (_directorEnabled) ...[
            const Text(
              'Allowed Companies',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
            for (final company in _companies)
              CheckboxListTile(
                dense: true,
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                title: Text(company.orgName),
                value: _directorOrgIds.contains(company.orgId),
                onChanged: _directorBusy
                    ? null
                    : (v) => setState(() {
                        v == true
                            ? _directorOrgIds.add(company.orgId)
                            : _directorOrgIds.remove(company.orgId);
                      }),
              ),
          ],
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            child: FilledButton(
              onPressed: _directorBusy ? null : _saveDirectorAccess,
              child: Text(_directorBusy ? 'Saving...' : 'Save Director Access'),
            ),
          ),
          if (_directorMessage.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(_directorMessage, style: const TextStyle(fontSize: 13)),
            ),
        ],
      ),
    );
  }

  Widget _passwordSection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Password',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
            ),
            OutlinedButton(
              onPressed: () => setState(() {
                _showPassword = !_showPassword;
                _passwordError = '';
              }),
              child: Text(_showPassword ? 'Cancel' : 'Change Password'),
            ),
          ],
        ),
        if (_passwordSuccess.isNotEmpty && !_showPassword)
          Padding(
            padding: const EdgeInsets.only(top: 10),
            child: _banner(_passwordSuccess, error: false),
          ),
        if (_showPassword)
          Container(
            margin: const EdgeInsets.only(top: 12),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppTheme.surfaceVariant,
              border: Border.all(color: AppTheme.divider),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (_passwordError.isNotEmpty)
                  _banner(_passwordError, error: true),
                _passwordField('Current Password', _currentPassword),
                _passwordField('New Password', _newPassword),
                _passwordField('Confirm New Password', _confirmPassword),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: _changingPassword ? null : _changePassword,
                    child: Text(
                      _changingPassword
                          ? 'Changing Password...'
                          : 'Update Password',
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _body() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_loadError != null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(_loadError!, textAlign: TextAlign.center),
            const SizedBox(height: 12),
            FilledButton(onPressed: _load, child: const Text('Retry')),
          ],
        ),
      );
    }

    final authRole = context.read<AuthProvider>().user?.role;
    final roles = [
      ..._roleOptions,
      if (authRole == 'SYS_ADMIN' || _role == 'DIRECTOR') 'DIRECTOR',
    ];
    final displayName = _employeeName.isNotEmpty
        ? _employeeName
        : (widget.name ?? _username);

    return SingleChildScrollView(
      padding: const EdgeInsets.only(bottom: 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              EmployeeAvatar(name: displayName, photo: _photo, radius: 30),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      displayName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Text(
                      _username,
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          _sectionTitle('User Information'),
          _readOnlyText('UserName', _username),
          _readOnlyText('EmpName', _employeeName),
          _readOnly(
            'First Login',
            Align(
              alignment: Alignment.centerLeft,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                decoration: BoxDecoration(
                  color: _isFirstLogin
                      ? const Color(0xFFFEF3C7)
                      : const Color(0xFFF3F4F6),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  _isFirstLogin ? 'Pending' : 'Completed',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: _isFirstLogin
                        ? const Color(0xFF92400E)
                        : const Color(0xFF4B5563),
                  ),
                ),
              ),
            ),
          ),
          const Divider(height: 28),
          _dropdown(
            label: 'Role',
            hint: 'Select Role',
            value: _role,
            options: roles,
            onChanged: (v) => setState(() => _role = v),
          ),
          _dropdown(
            label: 'Status',
            hint: 'Select Status',
            value: _status,
            options: _statusOptions,
            onChanged: (v) => setState(() => _status = v),
          ),
          _modulesSection(),
          if (_savedRole == 'DIRECTOR' && _directorLoaded) _directorSection(),
          const Divider(height: 32),
          _passwordSection(),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 16),
              child: Text(
                _error!,
                style: const TextStyle(color: AppTheme.danger),
              ),
            ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final canSave = !_loading && _loadError == null && !_saving;
    return FullScreenFormPage(
      title: 'Update User',
      busy: _saving,
      content: _body(),
      actions: [
        TextButton(
          onPressed: _saving ? null : () => Navigator.of(context).pop(false),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: canSave ? _save : null,
          child: Text(_saving ? 'Saving...' : 'Save User'),
        ),
      ],
    );
  }
}