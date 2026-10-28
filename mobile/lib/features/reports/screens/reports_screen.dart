library mobile.features.reports.screens.reports_screen;

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:provider/provider.dart';

class ReportsScreen extends StatefulWidget {
  const ReportsScreen({super.key});
  @override
  State<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends State<ReportsScreen> {
  static const _modules = <String, String>{
    'tenders': 'Tenders',
    'work-orders': 'Work Orders',
    'payments': 'Payments',
    'receivables': 'Receivables',
    'fund-requests': 'Fund Requests',
    'tasks': 'Tasks',
    'employees': 'Employees',
  };
  final _status = TextEditingController();
  final _vertical = TextEditingController();
  final _workOrder = TextEditingController();
  final _tender = TextEditingController();
  String? _startDate;
  String? _endDate;
  String _module = 'tenders';
  String _period = 'monthly';
  int _page = 1;
  List<Map<String, dynamic>> _data = [];
  Map<String, dynamic> _summary = {};
  int _total = 0;
  int _totalPages = 1;
  bool _loading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _status.dispose();
    _vertical.dispose();
    _workOrder.dispose();
    _tender.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    if (_period == 'custom' && (_startDate == null || _endDate == null)) {
      setState(() => _error = 'Select both start and end dates.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final response = await context.read<ApiClient>().get(
        '/api/reports',
        query: {
          'module': _module,
          'period': _period,
          'page': '$_page',
          'limit': '25',
          if (_period == 'custom') 'startDate': _startDate!,
          if (_period == 'custom') 'endDate': _endDate!,
          if (_status.text.trim().isNotEmpty) 'status': _status.text.trim(),
          if (_vertical.text.trim().isNotEmpty)
            'vertical': _vertical.text.trim(),
          if (_workOrder.text.trim().isNotEmpty) 'woNo': _workOrder.text.trim(),
          if (_tender.text.trim().isNotEmpty) 'tenderNo': _tender.text.trim(),
        },
      );
      final json = jsonDecode(response.body) as Map<String, dynamic>;
      if (!mounted) return;
      setState(() {
        _data = (json['data'] is List ? json['data'] as List : const [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        _summary = Map<String, dynamic>.from(
          json['summary'] as Map? ?? const {},
        );
        _total = (json['total'] as num?)?.toInt() ?? 0;
        _totalPages = (json['totalPages'] as num?)?.toInt() ?? 1;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _label(String key) => key
      .replaceAllMapped(RegExp(r'([A-Z])'), (m) => ' ${m[1]}')
      .replaceAll('_', ' ')
      .replaceFirstMapped(RegExp(r'^.'), (m) => m[0]!.toUpperCase());
  Future<void> _pickDate(bool start) async {
    final selected = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (selected == null) return;
    final value =
        '${selected.year.toString().padLeft(4, '0')}-${selected.month.toString().padLeft(2, '0')}-${selected.day.toString().padLeft(2, '0')}';
    setState(() {
      if (start) {
        _startDate = value;
      } else {
        _endDate = value;
      }
    });
  }

  String _value(dynamic value) {
    if (value == null || value == '') return '—';
    if (value is Map)
      return value['number']?.toString() ??
          value['name']?.toString() ??
          value.toString();
    if (value is List)
      return value
          .map(
            (e) => e is Map
                ? (e['name'] ?? e['empId'] ?? e).toString()
                : e.toString(),
          )
          .join(', ');
    if (value is bool) return value ? 'Yes' : 'No';
    if (value is num && value >= 10000) return '₹${value.toStringAsFixed(0)}';
    return value.toString();
  }

  @override
  Widget build(BuildContext context) {
    final fields = _data.isEmpty
        ? <String>[]
        : _data.first.keys
              .where(
                (k) => ![
                  '_id',
                  '__v',
                  'orgId',
                  'updatedAt',
                  'readBy',
                  'clearedBy',
                ].contains(k),
              )
              .take(5)
              .toList();
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Reports'),
        backgroundColor: AppTheme.primary,
        actions: [
          IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          DropdownButtonFormField<String>(
            value: _module,
            decoration: const InputDecoration(labelText: 'Module'),
            items: _modules.entries
                .map(
                  (e) => DropdownMenuItem(value: e.key, child: Text(e.value)),
                )
                .toList(),
            onChanged: (v) {
              if (v != null)
                setState(() {
                  _module = v;
                  _page = 1;
                });
            },
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            value: _period,
            decoration: const InputDecoration(labelText: 'Period'),
            items: const [
              DropdownMenuItem(value: 'weekly', child: Text('Last 7 days')),
              DropdownMenuItem(value: 'monthly', child: Text('This month')),
              DropdownMenuItem(value: 'yearly', child: Text('This year')),
              DropdownMenuItem(value: 'custom', child: Text('Custom dates')),
              DropdownMenuItem(value: 'all', child: Text('All time')),
            ],
            onChanged: (v) {
              if (v != null)
                setState(() {
                  _period = v;
                  _page = 1;
                });
            },
          ),
          const SizedBox(height: 10),
          if (_period == 'custom')
            Wrap(
              spacing: 8,
              children: [
                OutlinedButton.icon(
                  onPressed: () => _pickDate(true),
                  icon: const Icon(Icons.calendar_today),
                  label: Text(_startDate ?? 'From date'),
                ),
                OutlinedButton.icon(
                  onPressed: () => _pickDate(false),
                  icon: const Icon(Icons.calendar_today),
                  label: Text(_endDate ?? 'To date'),
                ),
              ],
            ),
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              SizedBox(
                width: 145,
                child: TextField(
                  controller: _status,
                  decoration: const InputDecoration(labelText: 'Status'),
                ),
              ),
              SizedBox(
                width: 145,
                child: TextField(
                  controller: _vertical,
                  decoration: const InputDecoration(labelText: 'Vertical'),
                ),
              ),
              if ([
                'payments',
                'receivables',
                'fund-requests',
              ].contains(_module))
                SizedBox(
                  width: 145,
                  child: TextField(
                    controller: _workOrder,
                    decoration: const InputDecoration(labelText: 'Work order'),
                  ),
                ),
              if (_module != 'tenders')
                SizedBox(
                  width: 145,
                  child: TextField(
                    controller: _tender,
                    decoration: const InputDecoration(labelText: 'Tender no.'),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            onPressed: _loading
                ? null
                : () {
                    setState(() => _page = 1);
                    _load();
                  },
            icon: const Icon(Icons.bar_chart),
            label: const Text('Run report'),
          ),
          if (_summary.isNotEmpty) ...[
            const SizedBox(height: 16),
            Text('Summary', style: Theme.of(context).textTheme.titleMedium),
            GridView.count(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisCount: 2,
              childAspectRatio: 1.8,
              children: _summary.entries
                  .map(
                    (e) => Card(
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(
                              _label(e.key),
                              style: const TextStyle(
                                color: AppTheme.textSecondary,
                                fontSize: 12,
                              ),
                            ),
                            Text(
                              _value(e.value),
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 18,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  )
                  .toList(),
            ),
          ],
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(20),
              child: Center(child: CircularProgressIndicator()),
            ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.all(12),
              child: Text(
                _error!,
                style: const TextStyle(color: AppTheme.danger),
              ),
            ),
          if (!_loading &&
              _data.isEmpty &&
              _error == null &&
              _summary.isNotEmpty)
            const Padding(
              padding: EdgeInsets.all(20),
              child: Text(
                'No records for this report',
                textAlign: TextAlign.center,
              ),
            ),
          for (final row in _data)
            Card(
              margin: const EdgeInsets.only(top: 8),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: fields
                      .map(
                        (key) => Padding(
                          padding: const EdgeInsets.only(bottom: 5),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              SizedBox(
                                width: 100,
                                child: Text(
                                  _label(key),
                                  style: const TextStyle(
                                    color: AppTheme.textSecondary,
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                              Expanded(
                                child: Text(
                                  _value(row[key]),
                                  maxLines: 3,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ],
                          ),
                        ),
                      )
                      .toList(),
                ),
              ),
            ),
          if (_total > 0)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('$_total records · Page $_page of $_totalPages'),
                  Row(
                    children: [
                      IconButton(
                        onPressed: _page > 1 && !_loading
                            ? () {
                                setState(() => _page--);
                                _load();
                              }
                            : null,
                        icon: const Icon(Icons.chevron_left),
                      ),
                      IconButton(
                        onPressed: _page < _totalPages && !_loading
                            ? () {
                                setState(() => _page++);
                                _load();
                              }
                            : null,
                        icon: const Icon(Icons.chevron_right),
                      ),
                    ],
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
