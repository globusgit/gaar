import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/features/auth/providers/auth_provider.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/widgets/full_screen_form_page.dart';
import 'package:mobile/core/widgets/searchable_dropdown_form_field.dart';
import 'package:provider/provider.dart';

class MasterListsScreen extends StatefulWidget {
  const MasterListsScreen({super.key});
  @override
  State<MasterListsScreen> createState() => _MasterListsScreenState();
}

class _MasterListsScreenState extends State<MasterListsScreen> {
  static const lists = [
    'State',
    'Designation',
    'Vertical',
    'Sub Vertical',
    'Priority',
    'Payment Type',
    'FR Type',
    'Tender Status',
    'Position',
    'Work Order Status',
    'Payment Status',
    'Industry Type',
    'Org Type',
    'WO TYPE',
    'BG Status',
    'Receivable Status',
    'Receivable Type',
    'Transaction Type',
    'Registration Mode',
    'Country',
    'Action',
  ];
  String _selected = 'State', _parentVertical = '';
  List<Map<String, dynamic>> _items = [], _verticals = [];
  bool _loading = false;
  final _newItem = TextEditingController();
  String get _listName =>
      _selected == 'Sub Vertical' ? _parentVertical : _selected;
  Future<List<Map<String, dynamic>>> _fetch(String name) async {
    final path = name.toLowerCase() == 'country'
        ? '/api/country-info'
        : '/api/system-list';
    final query = name.toLowerCase() == 'country'
        ? {'masterList': 'true'}
        : {'listName': name};
    final r = await context.read<ApiClient>().get(path, query: query);
    final d = jsonDecode(r.body);
    final raw = d is Map ? d['data'] : null;
    return raw is List
        ? raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
        : [];
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      if (_selected == 'Vertical') _verticals = await _fetch('VERTICAL');
      if (_selected == 'Sub Vertical' && _parentVertical.isEmpty) {
        _items = [];
      } else {
        _items = await _fetch(_listName);
      }
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _add() async {
    final value = _newItem.text.trim();
    if (value.isEmpty) return;
    try {
      if (_selected == 'Country') {
        await context.read<ApiClient>().post(
          '/api/country-info',
          body: {'country': value},
        );
      } else {
        await context.read<ApiClient>().post(
          '/api/system-list',
          body: {'listName': _listName, 'listItem': value},
        );
      }
      _newItem.clear();
      await _load();
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _edit(Map<String, dynamic> item) async {
    final c = TextEditingController(text: item['listItem']?.toString() ?? '');
    final value = await pushFullScreenForm<String>(
      context,
      (ctx) => FullScreenFormPage(
        title: 'Edit item',
        content: SingleChildScrollView(
          child: TextField(
            controller: c,
            autofocus: true,
            decoration: const InputDecoration(labelText: 'Item name'),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, c.text.trim()),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    if (value == null || value.isEmpty) return;
    try {
      if (_selected == 'Country') {
        await context.read<ApiClient>().put(
          '/api/country-info',
          body: {'id': item['_id'], 'country': value},
        );
      } else {
        await context.read<ApiClient>().put(
          '/api/system-list',
          body: {'id': item['_id'], 'listItem': value},
        );
      }
      await _load();
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _delete(Map<String, dynamic> item) async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete item?'),
        content: Text('Delete ${item['listItem']}?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (yes != true) return;
    try {
      await context.read<ApiClient>().delete(
        _selected == 'Country' ? '/api/country-info' : '/api/system-list',
        query: {'id': item['_id'].toString()},
      );
      await _load();
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _newItem.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AppTheme.background,
    appBar: AppBar(
      leading: const DashboardBackButton(color: Colors.white),
      title: const Text('Master Lists'),
      backgroundColor: AppTheme.primary,
      actions: [IconButton(onPressed: _load, icon: const Icon(Icons.refresh))],
    ),
    body: ListView(
      padding: const EdgeInsets.fromLTRB(18, 20, 18, 28),
      children: [
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            gradient: AppTheme.headerGradient,
            borderRadius: BorderRadius.circular(22),
            boxShadow: [
              BoxShadow(
                color: AppTheme.primary.withValues(alpha: .16),
                blurRadius: 24,
                offset: const Offset(0, 10),
              ),
            ],
          ),
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.tune_rounded, color: Colors.white, size: 26),
              SizedBox(height: 12),
              Text(
                'Manage reference data',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                ),
              ),
              SizedBox(height: 4),
              Text(
                'Keep dropdowns and shared options consistent across your workspace.',
                style: TextStyle(color: Colors.white70, height: 1.35),
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),
        DropdownButtonFormField<String>(
          initialValue: _selected,
          decoration: const InputDecoration(labelText: 'List'),
          items: lists
              .map((x) => DropdownMenuItem(value: x, child: Text(x)))
              .toList(),
          onChanged: (v) {
            setState(() => _selected = v ?? 'State');
            _load();
          },
        ),
        if (_selected == 'Sub Vertical')
          SearchableDropdownFormField<String>(
            initialValue: _parentVertical.isEmpty ? null : _parentVertical,
            decoration: const InputDecoration(labelText: 'Parent vertical'),
            options: _verticals
                .map(
                  (e) => SearchableDropdownOption(
                    value: e['listItem']?.toString() ?? '',
                    label: e['listItem']?.toString() ?? '',
                  ),
                )
                .toList(),
            onChanged: (v) {
              setState(() => _parentVertical = v ?? '');
              _load();
            },
          ),
        const SizedBox(height: 12),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: TextField(
                controller: _newItem,
                decoration: const InputDecoration(labelText: 'Add a list item'),
              ),
            ),
            const SizedBox(width: 10),
            SizedBox(
              height: 56,
              child: FilledButton.icon(
                onPressed: _add,
                icon: const Icon(Icons.add),
                label: const Text('Add'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Text(
          '${_items.length} ${_items.length == 1 ? 'item' : 'items'}',
          style: const TextStyle(
            color: AppTheme.textSecondary,
            fontWeight: FontWeight.w600,
          ),
        ),
        if (_loading) const LinearProgressIndicator(),
        ..._items.map(
          (item) => Card(
            child: ListTile(
              title: Text(item['listItem']?.toString() ?? ''),
              trailing: Wrap(
                spacing: 4,
                children: [
                  IconButton(
                    onPressed: () => _edit(item),
                    icon: const Icon(Icons.edit_outlined),
                  ),
                  IconButton(
                    onPressed: () => _delete(item),
                    icon: const Icon(
                      Icons.delete_outline,
                      color: AppTheme.danger,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    ),
  );
}

class OrganizationSettingsScreen extends StatefulWidget {
  const OrganizationSettingsScreen({super.key});
  @override
  State<OrganizationSettingsScreen> createState() =>
      _OrganizationSettingsScreenState();
}

class _OrganizationSettingsScreenState
    extends State<OrganizationSettingsScreen> {
  static const keys = [
    'orgName',
    'contactName',
    'contactDesignation',
    'phone',
    'email',
    'website',
    'address',
    'city',
    'state',
    'country',
    'pincode',
    'pan',
    'gstNo',
    'industryType',
    'orgType',
  ];
  final _controllers = <String, TextEditingController>{};
  bool _loading = true, _saving = false;
  String? _orgDbId;
  @override
  void initState() {
    super.initState();
    for (final k in keys) {
      _controllers[k] = TextEditingController();
    }
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    try {
      final r = await context.read<ApiClient>().get(
        '/api/organization',
        query: {
          'orgId': context.read<AuthProvider>().user?.orgId ?? '',
          'page': '1',
          'limit': '1',
        },
      );
      final d = jsonDecode(r.body);
      final rows = d is Map && d['data'] is List ? d['data'] as List : [];
      if (rows.isNotEmpty && rows.first is Map) {
        final row = Map<String, dynamic>.from(rows.first);
        _orgDbId = row['_id']?.toString();
        for (final k in keys) {
          _controllers[k]!.text = row[k]?.toString() ?? '';
        }
      }
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    if (_orgDbId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Organization settings cannot be updated from this account.',
          ),
        ),
      );
      return;
    }
    setState(() => _saving = true);
    try {
      await context.read<ApiClient>().put(
        '/api/organization/$_orgDbId',
        body: {for (final k in keys) k: _controllers[k]!.text.trim()},
      );
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Organization settings saved')),
        );
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  void dispose() {
    for (final c in _controllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AppTheme.background,
    appBar: AppBar(
      leading: const DashboardBackButton(color: Colors.white),
      title: const Text('Organization Settings'),
      backgroundColor: AppTheme.primary,
    ),
    body: _loading
        ? const Center(child: CircularProgressIndicator())
        : ListView(
            padding: const EdgeInsets.fromLTRB(18, 20, 18, 28),
            children: [
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  gradient: AppTheme.headerGradient,
                  borderRadius: BorderRadius.circular(22),
                ),
                child: const Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      Icons.apartment_rounded,
                      color: Colors.white,
                      size: 26,
                    ),
                    SizedBox(height: 12),
                    Text(
                      'Organization profile',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    SizedBox(height: 4),
                    Text(
                      'Update the contact and registration details associated with your organization.',
                      style: TextStyle(color: Colors.white70, height: 1.35),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              const Text(
                'ORGANIZATION DETAILS',
                style: TextStyle(
                  color: AppTheme.textTertiary,
                  fontSize: 11,
                  letterSpacing: 1,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 10),
              for (final k in keys)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: TextField(
                    controller: _controllers[k],
                    maxLines: k == 'address' ? 3 : 1,
                    decoration: InputDecoration(
                      labelText: k
                          .replaceAll(RegExp(r'([A-Z])'), r' $1')
                          .trim(),
                    ),
                  ),
                ),
              const SizedBox(height: 8),
              FilledButton(
                onPressed: _saving ? null : _save,
                child: Text(_saving ? 'Saving…' : 'Save changes'),
              ),
            ],
          ),
  );
}

class SystemSettingsScreen extends StatefulWidget {
  const SystemSettingsScreen({super.key});
  @override
  State<SystemSettingsScreen> createState() => _SystemSettingsScreenState();
}

class _SystemSettingsScreenState extends State<SystemSettingsScreen> {
  static const fields = [
    'appName',
    'timezone',
    'currency',
    'dateFormat',
    'supportEmail',
    'maxLoginAttempts',
    'sessionTimeout',
    'autoLogout',
    'emailEnabled',
    'smtpHost',
    'smtpPort',
    'smtpUser',
    'smtpPassword',
    'smtpSecure',
    'emailFrom',
  ];
  final _c = <String, TextEditingController>{};
  final _testRecipient = TextEditingController();
  bool _loading = true, _saving = false;
  final _toggles = {
    'autoLogout': true,
    'emailEnabled': false,
    'smtpSecure': false,
  };
  @override
  void initState() {
    super.initState();
    for (final k in fields) {
      _c[k] = TextEditingController();
    }
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    try {
      final orgId = context.read<AuthProvider>().user?.orgId ?? '';
      final r = await context.read<ApiClient>().get(
        '/api/system-settings',
        query: {'orgId': orgId},
      );
      final d = jsonDecode(r.body);
      final data = d is Map && d['data'] is Map
          ? Map<String, dynamic>.from(d['data'])
          : {};
      for (final k in fields) {
        final v = data[k];
        if (_toggles.containsKey(k)) {
          _toggles[k] = v == true || v?.toString() == 'true';
        } else {
          _c[k]!.text = v?.toString() ?? '';
        }
      }
      _testRecipient.text = data['supportEmail']?.toString() ?? '';
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      await context.read<ApiClient>().post(
        '/api/system-settings',
        body: {
          'settings': {
            for (final k in fields)
              k: _toggles.containsKey(k)
                  ? _toggles[k].toString()
                  : _c[k]!.text.trim(),
          },
        },
      );
      if (mounted)
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('System settings saved')));
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _sendTestEmail() async {
    final recipient = _testRecipient.text.trim();
    if (recipient.isEmpty) return;
    try {
      final orgId = context.read<AuthProvider>().user?.orgId ?? '';
      final response = await context.read<ApiClient>().post(
        '/api/system-settings/test-email',
        body: {'recipient': recipient, 'orgId': orgId},
      );
      final decoded = jsonDecode(response.body);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              decoded is Map
                  ? decoded['message']?.toString() ?? 'Test email sent.'
                  : 'Test email sent.',
            ),
          ),
        );
      }
    } catch (error) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  @override
  void dispose() {
    for (final c in _c.values) {
      c.dispose();
    }
    _testRecipient.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AppTheme.background,
    appBar: AppBar(
      leading: const DashboardBackButton(color: Colors.white),
      title: const Text('System Settings'),
      backgroundColor: AppTheme.primary,
    ),
    body: _loading
        ? const Center(child: CircularProgressIndicator())
        : ListView(
            padding: const EdgeInsets.fromLTRB(18, 20, 18, 28),
            children: [
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  gradient: AppTheme.headerGradient,
                  borderRadius: BorderRadius.circular(22),
                ),
                child: const Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      Icons.admin_panel_settings_rounded,
                      color: Colors.white,
                      size: 26,
                    ),
                    SizedBox(height: 12),
                    Text(
                      'System preferences',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    SizedBox(height: 4),
                    Text(
                      'Configure sign-in, session, and email delivery preferences.',
                      style: TextStyle(color: Colors.white70, height: 1.35),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              const Text(
                'APPLICATION',
                style: TextStyle(
                  color: AppTheme.textTertiary,
                  fontSize: 11,
                  letterSpacing: 1,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 10),
              for (final k in fields)
                if (_toggles.containsKey(k))
                  SwitchListTile(
                    title: Text(k),
                    value: _toggles[k]!,
                    onChanged: (v) => setState(() => _toggles[k] = v),
                  )
                else
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: TextField(
                      controller: _c[k],
                      obscureText: k == 'smtpPassword',
                      decoration: InputDecoration(labelText: k),
                    ),
                  ),
              FilledButton(
                onPressed: _saving ? null : _save,
                child: Text(_saving ? 'Saving…' : 'Save settings'),
              ),
              const SizedBox(height: 20),
              const Text(
                'TEST EMAIL DELIVERY',
                style: TextStyle(
                  color: AppTheme.textTertiary,
                  fontSize: 11,
                  letterSpacing: 1,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _testRecipient,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(
                  labelText: 'Test recipient email',
                ),
              ),
              const SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: _testRecipient.text.trim().isEmpty
                    ? null
                    : _sendTestEmail,
                icon: const Icon(Icons.send_outlined),
                label: const Text('Send test email'),
              ),
            ],
          ),
  );
}