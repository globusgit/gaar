import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:provider/provider.dart';

class DirectorDashboardScreen extends StatefulWidget {
  const DirectorDashboardScreen({super.key});

  @override
  State<DirectorDashboardScreen> createState() =>
      _DirectorDashboardScreenState();
}

class _DirectorDashboardScreenState extends State<DirectorDashboardScreen> {
  Map<String, dynamic> _data = {};
  String _company = '';
  bool _loading = true;
  String? _error;

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final response = await context.read<ApiClient>().get(
        '/api/director-dashboard',
        query: {if (_company.isNotEmpty) 'orgId': _company},
      );
      final decoded = jsonDecode(response.body);
      if (decoded is! Map) {
        throw const FormatException('Unexpected dashboard response');
      }
      if (mounted) {
        setState(() => _data = Map<String, dynamic>.from(decoded));
      }
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  String _money(dynamic value) =>
      '₹${(double.tryParse(value?.toString() ?? '') ?? 0).toStringAsFixed(2)}';

  @override
  Widget build(BuildContext context) {
    final companies = (_data['companies'] as List? ?? [])
        .whereType<Map>()
        .toList();
    final summary = (_data['summary'] as List? ?? []).whereType<Map>().toList();
    final overdue = (_data['overdue'] as List? ?? []).whereType<Map>().toList();
    double total(String key) => summary.fold<double>(
      0,
      (sum, row) => sum + (double.tryParse(row[key]?.toString() ?? '') ?? 0),
    );

    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Director Dashboard'),
        backgroundColor: AppTheme.primary,
        actions: [
          IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(_error!, textAlign: TextAlign.center),
                    const SizedBox(height: 12),
                    FilledButton(onPressed: _load, child: const Text('Retry')),
                  ],
                ),
              ),
            )
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  DropdownButtonFormField<String>(
                    initialValue: _company,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Company'),
                    items: [
                      const DropdownMenuItem(
                        value: '',
                        child: Text('All Assigned Companies'),
                      ),
                      ...companies.map(
                        (company) => DropdownMenuItem(
                          value: company['orgId']?.toString() ?? '',
                          child: Text(
                            company['orgName']?.toString() ?? 'Company',
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ),
                    ],
                    onChanged: (value) {
                      setState(() => _company = value ?? '');
                      _load();
                    },
                  ),
                  const SizedBox(height: 12),
                  for (final item in [
                    ('Companies', summary.length.toString()),
                    ('Receivable', _money(total('receivable'))),
                    ('Received', _money(total('received'))),
                    ('Outstanding', _money(total('outstanding'))),
                    ('Overdue', _money(total('overdue'))),
                  ])
                    Card(
                      child: ListTile(
                        title: Text(item.$1),
                        trailing: Text(
                          item.$2,
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                      ),
                    ),
                  const SizedBox(height: 12),
                  const Text(
                    'Company comparison',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                  ),
                  for (final row in summary)
                    Card(
                      child: ListTile(
                        title: Text(row['name']?.toString() ?? ''),
                        subtitle: Text(
                          'Receivable ${_money(row['receivable'])} · Received ${_money(row['received'])}\n'
                          'Outstanding ${_money(row['outstanding'])} · Overdue ${_money(row['overdue'])}',
                        ),
                      ),
                    ),
                  const SizedBox(height: 12),
                  const Text(
                    'Overdue collections',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                  ),
                  if (overdue.isEmpty)
                    const ListTile(title: Text('No overdue collections'))
                  else
                    for (final row in overdue)
                      Card(
                        child: ListTile(
                          title: Text(
                            row['paymentFrom']?.toString() ?? 'Customer',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          subtitle: Text(
                            '${row['invoiceNo'] ?? 'Invoice'} · ${row['dueDate'] ?? ''}',
                          ),
                          trailing: Text(
                            _money(row['balanceReceivableAmount']),
                          ),
                        ),
                      ),
                ],
              ),
            ),
    );
  }
}
