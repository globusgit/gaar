import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/record_actions.dart';
import 'package:provider/provider.dart';

class AdminDataScreen extends StatefulWidget {
  final String title;
  final String endpoint;
  const AdminDataScreen({
    super.key,
    required this.title,
    required this.endpoint,
  });
  @override
  State<AdminDataScreen> createState() => _AdminDataScreenState();
}

class _AdminDataScreenState extends State<AdminDataScreen> {
  List<Map<String, dynamic>> _rows = [];
  bool _loading = true;
  String? _error;
  final _search = TextEditingController();

  bool get _isUsers => widget.endpoint == '/api/user';
  bool get _isOrganizations => widget.endpoint == '/api/organization';
  bool get _isMasterLists => widget.endpoint == '/api/system-list';

  Future<void> _createRecord() async {
    final fields = _isUsers
        ? const [
            RecordField('username', 'Username or phone', required: true),
            RecordField('employeeName', 'Display name'),
            RecordField('role', 'Role', required: true),
            RecordField(
              'modules',
              'Modules separated by commas',
              commaSeparated: true,
            ),
          ]
        : const [
            RecordField('orgName', 'Organization name', required: true),
            RecordField('contactName', 'Contact person'),
            RecordField('contactDesignation', 'Contact designation'),
            RecordField('phone', 'Phone (10 digits)', required: true),
            RecordField('email', 'Email', required: true),
            RecordField('address', 'Address', required: true, multiline: true),
            RecordField('city', 'City', required: true),
            RecordField('state', 'State', required: true),
            RecordField('country', 'Country', required: true),
            RecordField('website', 'Website'),
            RecordField('gstNo', 'GST number'),
          ];
    final created = await showRecordForm(
      context,
      title: _isUsers ? 'New User' : 'New Organization',
      endpoint: widget.endpoint,
      fields: fields,
    );
    if (created && mounted) await _load();
  }

  Future<void> _openRecord(Map<String, dynamic> row) async {
    final id = row['_id']?.toString();
    final isUser = _isUsers;
    final editable = (_isUsers || _isOrganizations) && id != null;
    await showRecordDetails(
      context,
      _title(row),
      row,
      onEdit: editable
          ? () async {
              final fields = isUser
                  ? const [
                      RecordField('role', 'Role'),
                      RecordField('status', 'Status'),
                      RecordField(
                        'modules',
                        'Modules separated by commas',
                        commaSeparated: true,
                      ),
                    ]
                  : const [
                      RecordField('orgName', 'Organization name'),
                      RecordField('contactName', 'Contact person'),
                      RecordField('contactDesignation', 'Contact designation'),
                      RecordField('phone', 'Phone'),
                      RecordField('email', 'Email'),
                      RecordField('address', 'Address', multiline: true),
                      RecordField('city', 'City'),
                      RecordField('state', 'State'),
                      RecordField('country', 'Country'),
                      RecordField('website', 'Website'),
                      RecordField('gstNo', 'GST number'),
                      RecordField('status', 'Status'),
                    ];
              final initial = Map<String, dynamic>.from(row);
              if (initial['modules'] is List)
                initial['modules'] = (initial['modules'] as List).join(', ');
              final saved = await showRecordForm(
                context,
                title: isUser ? 'Edit User' : 'Edit Organization',
                endpoint: widget.endpoint,
                recordId: id,
                initialValues: initial,
                fields: fields,
              );
              if (saved && mounted) await _load();
            }
          : null,
    );
  }

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final response = await context.read<ApiClient>().get(
        widget.endpoint,
        query: _isMasterLists
            ? {'listName': 'VERTICAL'}
            : {'page': '1', 'limit': '100'},
      );
      final decoded = jsonDecode(response.body);
      final raw = decoded is List
          ? decoded
          : decoded is Map
          ? (decoded['data'] ??
                decoded['users'] ??
                decoded['organizations'] ??
                decoded['logs'] ??
                const [])
          : const [];
      final rows = raw is List
          ? raw
                .whereType<Map>()
                .map((row) => Map<String, dynamic>.from(row))
                .toList()
          : raw is Map
          ? raw.entries
                .map(
                  (entry) => {
                    'key': entry.key.toString(),
                    'value': entry.value,
                  },
                )
                .toList()
          : <Map<String, dynamic>>[];
      if (!mounted) return;
      setState(() => _rows = rows);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _title(Map<String, dynamic> row) =>
      (row['name'] ??
              row['username'] ??
              row['orgName'] ??
              row['organizationName'] ??
              row['activity'] ??
              row['title'] ??
              row['email'] ??
              'Record')
          .toString();

  @override
  Widget build(BuildContext context) {
    final rows = _rows
        .where(
          (row) =>
              _search.text.isEmpty ||
              row.values.any(
                (value) => value.toString().toLowerCase().contains(
                  _search.text.toLowerCase(),
                ),
              ),
        )
        .toList();
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: Text(widget.title),
        backgroundColor: AppTheme.primary,
        actions: [
          IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
        ],
      ),
      floatingActionButton: (_isUsers || _isOrganizations || _isMasterLists)
          ? FloatingActionButton(
              onPressed: _createRecord,
              child: const Icon(Icons.add),
            )
          : null,
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: TextField(
              controller: _search,
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                prefixIcon: const Icon(Icons.search),
                hintText: 'Search ${widget.title.toLowerCase()}',
              ),
            ),
          ),
          Expanded(
            child: _loading && _rows.isEmpty
                ? const Center(child: CircularProgressIndicator())
                : _error != null && _rows.isEmpty
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(_error!, textAlign: TextAlign.center),
                          const SizedBox(height: 12),
                          FilledButton(
                            onPressed: _load,
                            child: const Text('Retry'),
                          ),
                        ],
                      ),
                    ),
                  )
                : rows.isEmpty
                ? Center(
                    child: Text(
                      _rows.isEmpty
                          ? 'No ${widget.title.toLowerCase()} found'
                          : 'No matching results',
                    ),
                  )
                : RefreshIndicator(
                    onRefresh: _load,
                    child: ListView.separated(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                      itemCount: rows.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 8),
                      itemBuilder: (context, index) {
                        final row = rows[index];
                        final secondary =
                            [
                                  row['empId'],
                                  row['role'],
                                  row['status'],
                                  row['orgId'],
                                ]
                                .where(
                                  (value) =>
                                      value != null &&
                                      value.toString().isNotEmpty,
                                )
                                .join(' · ');
                        return Card(
                          child: ListTile(
                            leading: _isUsers
                                ? EmployeeAvatar(
                                    name: _title(row),
                                    photo:
                                        row['photo']?.toString() ??
                                        row['photoUrl']?.toString() ??
                                        row['avatar']?.toString() ??
                                        row['image']?.toString(),
                                    radius: 20,
                                  )
                                : null,
                            title: Text(
                              _title(row),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            subtitle: secondary.isEmpty
                                ? null
                                : Text(
                                    secondary,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => _openRecord(row),
                          ),
                        );
                      },
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}
