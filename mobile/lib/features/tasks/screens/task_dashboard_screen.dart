library mobile.features.tasks.screens.task_dashboard_screen;

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:provider/provider.dart';

class TaskDashboardScreen extends StatefulWidget {
  const TaskDashboardScreen({super.key});

  @override
  State<TaskDashboardScreen> createState() => _TaskDashboardScreenState();
}

class _TaskDashboardScreenState extends State<TaskDashboardScreen> {
  final _search = TextEditingController();
  Map<String, dynamic> _data = {};
  bool _loading = true;
  String? _error;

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
        '/api/tasks/dashboard',
        query: {
          if (_search.text.trim().isNotEmpty) 'search': _search.text.trim(),
        },
      );
      final data = jsonDecode(response.body) as Map<String, dynamic>;
      if (mounted) setState(() => _data = data);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Map<String, dynamic> _stats(String key) => Map<String, dynamic>.from(
    (_data['stats'] as Map?)?[key] as Map? ?? const {},
  );
  List<Map<String, dynamic>> _rows() => (_data['rows'] is List ? _data['rows'] as List : const [])
      .whereType<Map>()
      .map((e) => Map<String, dynamic>.from(e))
      .toList();

  void _showBucket(Map<String, dynamic> row, String field, String title) {
    final tasks = (row[field] is List ? row[field] as List : const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (context) => SafeArea(
        child: SizedBox(
          height: MediaQuery.sizeOf(context).height * .72,
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.all(16),
                child: Text(
                  '$title — ${row['name'] ?? row['empId']}',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              Expanded(
                child: tasks.isEmpty
                    ? const Center(child: Text('No tasks'))
                    : ListView.builder(
                        itemCount: tasks.length,
                        itemBuilder: (_, i) {
                          final task = tasks[i];
                          return ListTile(
                            title: Text(task['taskId']?.toString() ?? ''),
                            subtitle: Text(
                              task['description']?.toString() ?? '',
                            ),
                            trailing: Text(task['status']?.toString() ?? ''),
                          );
                        },
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final rows = _rows();
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Task Dashboard'),
        backgroundColor: AppTheme.primary,
        actions: [
          IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
        ],
      ),
      body: _loading && _data.isEmpty
          ? const Center(child: CircularProgressIndicator())
          : _error != null
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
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
                  _StatsCard(
                    title: 'Overall (All Directors)',
                    stats: _stats('overall'),
                    color: AppTheme.accent,
                  ),
                  _StatsCard(
                    title: 'Tasks Assigned By Me',
                    stats: _stats('my'),
                    color: AppTheme.purple,
                  ),
                  _StatsCard(
                    title: 'Tasks Assigned To Me',
                    stats: _stats('assignedToMe'),
                    color: AppTheme.success,
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _search,
                    onSubmitted: (_) => _load(),
                    decoration: InputDecoration(
                      labelText: 'Search employee name or ID',
                      prefixIcon: const Icon(Icons.search),
                      suffixIcon: IconButton(
                        onPressed: _load,
                        icon: const Icon(Icons.search),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  if (rows.isEmpty)
                    const Padding(
                      padding: EdgeInsets.all(24),
                      child: Text(
                        'No employees found',
                        textAlign: TextAlign.center,
                      ),
                    ),
                  for (final row in rows)
                    Card(
                      color: _rowColor(row),
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${row['name'] ?? ''} · ${row['empId'] ?? ''}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              children: [
                                _CountButton(
                                  label: 'Assigned',
                                  count: row['assignedCount'],
                                  onTap: () => _showBucket(
                                    row,
                                    'assignedTasks',
                                    'Assigned Tasks',
                                  ),
                                ),
                                _CountButton(
                                  label: 'Completed',
                                  count: row['completedCount'],
                                  onTap: () => _showBucket(
                                    row,
                                    'completedTasks',
                                    'Completed Tasks',
                                  ),
                                ),
                                _CountButton(
                                  label: 'Pending',
                                  count: row['pendingCount'],
                                  onTap: () => _showBucket(
                                    row,
                                    'pendingTasks',
                                    'Pending Tasks',
                                  ),
                                ),
                                _CountButton(
                                  label: 'Suspended',
                                  count: row['suspendedCount'],
                                  onTap: () => _showBucket(
                                    row,
                                    'suspendedTasks',
                                    'Suspended Tasks',
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: Text(
                      'Total Employees: ${_data['total'] ?? rows.length}',
                      style: const TextStyle(color: AppTheme.textSecondary),
                    ),
                  ),
                ],
              ),
            ),
    );
  }

  Color _rowColor(Map<String, dynamic> row) {
    final assigned = (row['assignedCount'] as num?)?.toInt() ?? 0;
    final pending = (row['pendingCount'] as num?)?.toInt() ?? 0;
    if (assigned == 0) return Colors.white;
    if (pending >= 2) return Colors.red.shade100;
    if (pending == 1) return Colors.amber.shade100;
    return Colors.green.shade100;
  }
}

class _StatsCard extends StatelessWidget {
  final String title;
  final Map<String, dynamic> stats;
  final Color color;
  const _StatsCard({
    required this.title,
    required this.stats,
    required this.color,
  });
  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          Text(
            '${stats['total'] ?? 0} Total',
            style: TextStyle(
              fontSize: 26,
              fontWeight: FontWeight.bold,
              color: color,
            ),
          ),
          const Divider(),
          Wrap(
            spacing: 16,
            runSpacing: 8,
            children: [
              'Pending',
              'Completed',
              'Suspended',
            ].map((k) => Text('$k: ${stats[k.toLowerCase()] ?? 0}')).toList(),
          ),
        ],
      ),
    ),
  );
}

class _CountButton extends StatelessWidget {
  final String label;
  final dynamic count;
  final VoidCallback onTap;
  const _CountButton({
    required this.label,
    required this.count,
    required this.onTap,
  });
  @override
  Widget build(BuildContext context) =>
      OutlinedButton(onPressed: onTap, child: Text('$label ${count ?? 0}'));
}
