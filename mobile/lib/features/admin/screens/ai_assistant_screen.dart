import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:provider/provider.dart';

class AiAssistantScreen extends StatefulWidget {
  const AiAssistantScreen({super.key});
  @override
  State<AiAssistantScreen> createState() => _AiAssistantScreenState();
}

class _AiAssistantScreenState extends State<AiAssistantScreen> {
  final _query = TextEditingController();
  String _module = 'all',
      _period = 'month',
      _tab = 'search',
      _language = 'english';
  bool _loading = false;
  String? _error;
  Map<String, dynamic>? _result;
  Future<void> _run() async {
    if (_tab == 'search' && _query.text.trim().isEmpty) return;
    setState(() {
      _loading = true;
      _error = null;
      _result = null;
    });
    try {
      final endpoint = _tab == 'search' ? '/api/ai/search' : '/api/ai/report';
      final params = _tab == 'search'
          ? {
              'q': _query.text.trim(),
              'module': _module,
              'language': _language,
              'limit': '20',
            }
          : {
              'module': _module == 'all' ? 'dashboard' : _module,
              'period': _period,
              'language': _language,
            };
      final r = await context.read<ApiClient>().get(endpoint, query: params);
      final d = jsonDecode(r.body);
      if (d is Map) {
        setState(() => _result = Map<String, dynamic>.from(d));
      } else {
        setState(() => _result = {'data': d});
      }
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void dispose() {
    _query.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AppTheme.background,
    appBar: AppBar(
      leading: const DashboardBackButton(color: Colors.white),
      title: const Text('AI Assistant'),
      backgroundColor: AppTheme.primary,
    ),
    body: ListView(
      padding: const EdgeInsets.fromLTRB(18, 20, 18, 28),
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            gradient: AppTheme.headerGradient,
            borderRadius: BorderRadius.circular(24),
            boxShadow: [
              BoxShadow(
                color: AppTheme.primary.withValues(alpha: .18),
                blurRadius: 24,
                offset: const Offset(0, 10),
              ),
            ],
          ),
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                Icons.auto_awesome_rounded,
                color: Color(0xFF99F6E4),
                size: 28,
              ),
              SizedBox(height: 14),
              Text(
                'Your workspace, at a glance',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 20,
                  fontWeight: FontWeight.w700,
                  letterSpacing: -.3,
                ),
              ),
              SizedBox(height: 5),
              Text(
                'Search records or create a focused summary with a simple prompt.',
                style: TextStyle(color: Colors.white70, height: 1.4),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        SegmentedButton<String>(
          segments: const [
            ButtonSegment(value: 'search', label: Text('Search')),
            ButtonSegment(value: 'report', label: Text('Report')),
          ],
          selected: {_tab},
          onSelectionChanged: (v) => setState(() => _tab = v.first),
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          initialValue: _module,
          decoration: const InputDecoration(labelText: 'Module'),
          items: const [
            'all',
            'tenders',
            'work-orders',
            'payments',
            'receivables',
            'fund-requests',
            'employees',
            'clients',
            'users',
            'dashboard',
            'organizations',
          ].map((v) => DropdownMenuItem(value: v, child: Text(v))).toList(),
          onChanged: (v) => setState(() => _module = v ?? 'all'),
        ),
        if (_tab == 'report')
          DropdownButtonFormField<String>(
            initialValue: _period,
            decoration: const InputDecoration(labelText: 'Period'),
            items: const [
              'week',
              'month',
              'quarter',
              'year',
              'all',
            ].map((v) => DropdownMenuItem(value: v, child: Text(v))).toList(),
            onChanged: (v) => setState(() => _period = v ?? 'month'),
          ),
        DropdownButtonFormField<String>(
          initialValue: _language,
          decoration: const InputDecoration(labelText: 'Response language'),
          items:
              const [
                    'english',
                    'hindi',
                    'telugu',
                    'tamil',
                    'spanish',
                    'french',
                    'german',
                    'arabic',
                    'chinese',
                    'japanese',
                  ]
                  .map(
                    (value) => DropdownMenuItem(
                      value: value,
                      child: Text(value[0].toUpperCase() + value.substring(1)),
                    ),
                  )
                  .toList(),
          onChanged: (value) => setState(() => _language = value ?? 'english'),
        ),
        if (_tab == 'search') ...[
          const SizedBox(height: 12),
          TextField(
            controller: _query,
            onChanged: (_) => setState(() {}),
            minLines: 2,
            maxLines: 4,
            maxLength: 500,
            decoration: const InputDecoration(
              labelText: 'Search query',
              hintText: 'For example: show active tenders above ₹50,000',
              border: OutlineInputBorder(),
            ),
          ),
        ],
        const SizedBox(height: 12),
        FilledButton.icon(
          onPressed:
              _loading || (_tab == 'search' && _query.text.trim().isEmpty)
              ? null
              : _run,
          icon: _loading
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white,
                  ),
                )
              : Icon(_tab == 'search' ? Icons.search : Icons.auto_awesome),
          label: Text(
            _loading
                ? 'Working…'
                : _tab == 'search'
                ? 'Search records'
                : 'Generate report',
          ),
        ),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Text(
              _error!,
              style: const TextStyle(color: AppTheme.danger),
            ),
          ),
        if (_result != null) ..._resultWidgets(),
      ],
    ),
  );

  List<Widget> _resultWidgets() {
    final result = _result!;
    if (_tab == 'report') {
      return [
        Card(
          margin: const EdgeInsets.only(top: 16),
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: SelectableText(
              result['report']?.toString() ??
                  result['explanation']?.toString() ??
                  'No report returned.',
              style: const TextStyle(fontSize: 14, height: 1.55),
            ),
          ),
        ),
        if (result['provider'] != null)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              'Provider: ${result['provider']} · Model: ${result['model'] ?? ''}',
              style: const TextStyle(
                color: AppTheme.textTertiary,
                fontSize: 11,
              ),
            ),
          ),
      ];
    }
    final rows = result['data'] is List
        ? (result['data'] as List).whereType<Map>().toList()
        : <Map>[];
    final explanation = result['explanation']?.toString() ?? '';
    return [
      Card(
        margin: const EdgeInsets.only(top: 16),
        child: ListTile(
          leading: const Icon(Icons.info_outline, color: AppTheme.primary),
          title: Text(explanation.isEmpty ? 'Search complete' : explanation),
          subtitle: Text(
            '${result['total'] ?? rows.length} results${result['provider'] == null ? '' : ' · ${result['provider']} / ${result['model'] ?? ''}'}',
          ),
        ),
      ),
      if (rows.isEmpty)
        const Card(
          child: Padding(
            padding: EdgeInsets.all(18),
            child: Text('No records found.'),
          ),
        )
      else
        for (final row in rows)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      if (row.containsKey('empId') ||
                          row.containsKey('employeeName'))
                        Padding(
                          padding: const EdgeInsets.only(right: 10),
                          child: EmployeeAvatar(
                            name:
                                (row['name'] ??
                                        row['employeeName'] ??
                                        row['title'] ??
                                        '')
                                    .toString(),
                            photo: row['photo']?.toString(),
                            radius: 18,
                          ),
                        ),
                      Expanded(
                        child: Text(
                          (row['title'] ??
                                  row['name'] ??
                                  row['tenderNo'] ??
                                  row['woNo'] ??
                                  row['frNo'] ??
                                  row['username'] ??
                                  row['clientName'] ??
                                  'Record')
                              .toString(),
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 15,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  for (final entry
                      in row.entries
                          .where(
                            (entry) => ![
                              '_id',
                              '__v',
                              'orgId',
                              'password',
                            ].contains(entry.key),
                          )
                          .take(6))
                    Padding(
                      padding: const EdgeInsets.only(bottom: 4),
                      child: Text(
                        '${entry.key}: ${entry.value ?? '—'}',
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppTheme.textSecondary,
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
    ];
  }
}
