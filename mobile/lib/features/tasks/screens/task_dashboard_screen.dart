library mobile.features.tasks.screens.task_dashboard_screen;

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/utils/date_utils.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
import 'package:path_provider/path_provider.dart';
import 'package:provider/provider.dart';
import 'package:share_plus/share_plus.dart';

class TaskDashboardScreen extends StatefulWidget {
  const TaskDashboardScreen({super.key});

  @override
  State<TaskDashboardScreen> createState() => _TaskDashboardScreenState();
}

class _TaskDashboardScreenState extends State<TaskDashboardScreen> {
  final _search = TextEditingController();
  Timer? _searchDebounce;
  Timer? _refreshTimer;
  Map<String, dynamic> _data = {};
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
    _refreshTimer = Timer.periodic(const Duration(seconds: 30), (_) => _load());
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _refreshTimer?.cancel();
    _search.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    if (!mounted) return;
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
      final decoded = jsonDecode(response.body);
      if (decoded is! Map)
        throw const FormatException('Unexpected dashboard response.');
      if (mounted) setState(() => _data = Map<String, dynamic>.from(decoded));
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _searchChanged(String _) {
    _searchDebounce?.cancel();
    _searchDebounce = Timer(const Duration(milliseconds: 350), _load);
  }

  Future<void> _exportCsv() async {
    final rows = _rows();
    if (rows.isEmpty) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('No data to export')),
        );
      }
      return;
    }

    final buffer = StringBuffer();
    buffer.writeln('Emp ID,Name,Assigned,Pending,Completed,Suspended');
    for (final row in rows) {
      final empId = (row['empId']?.toString() ?? '').replaceAll('"', '""');
      final name = (row['name']?.toString() ?? '').replaceAll('"', '""');
      final assigned = row['assignedCount'] ?? 0;
      final pending = row['pendingCount'] ?? 0;
      final completed = row['completedCount'] ?? 0;
      final suspended = row['suspendedCount'] ?? 0;
      buffer.writeln('"$empId","$name",$assigned,$pending,$completed,$suspended');
    }

    try {
      final directory = await getTemporaryDirectory();
      final file = File('${directory.path}/task-dashboard.csv');
      await file.writeAsString(buffer.toString());
      await Share.shareXFiles([XFile(file.path)], text: 'Task Dashboard');
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to export: $e')),
        );
      }
    }
  }

  Map<String, dynamic> _stats(String key) {
    final stats = _data['stats'];
    final result = stats is Map ? stats[key] : null;
    return result is Map ? Map<String, dynamic>.from(result) : const {};
  }

  List<Map<String, dynamic>> _rows() =>
      (_data['rows'] is List ? _data['rows'] as List : const [])
          .whereType<Map>()
          .map((row) => Map<String, dynamic>.from(row))
          .toList();

  void _showBucket(Map<String, dynamic> row, String field, String title) {
    final raw = row[field];
    final tasks = (raw is List ? raw : const [])
        .whereType<Map>()
        .map((task) => Map<String, dynamic>.from(task))
        .toList();
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: SizedBox(
          height: MediaQuery.sizeOf(context).height * .78,
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                child: Column(
                  children: [
                    Text(
                      '$title — ${row['name'] ?? row['empId']}',
                      style: Theme.of(context).textTheme.titleLarge
                          ?.copyWith(fontWeight: FontWeight.w700),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${tasks.length} ${tasks.length == 1 ? 'task' : 'tasks'}',
                      style: const TextStyle(color: AppTheme.textSecondary),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: tasks.isEmpty
                    ? const Center(child: Text('No tasks in this group.'))
                    : ListView.separated(
                        padding: const EdgeInsets.all(12),
                        itemCount: tasks.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 8),
                        itemBuilder: (_, index) {
                          final task = tasks[index];
                          return Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: AppTheme.surface,
                              border: Border.all(color: AppTheme.divider),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Text(
                                      '${index + 1}. ',
                                      style: const TextStyle(
                                        color: AppTheme.textSecondary,
                                      ),
                                    ),
                                    Expanded(
                                      child: Text(
                                        task['taskId']?.toString() ?? '—',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ),
                                    _StatusBadge(
                                      task['status']?.toString() ?? '—',
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  task['description']?.toString() ?? '—',
                                  style: const TextStyle(
                                    color: AppTheme.textSecondary,
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  'Assigned: ${DateFormatUtils.formatDate(task['assignedAt'])}  ·  End: ${DateFormatUtils.formatDate(task['endDate'])}',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    color: AppTheme.textTertiary,
                                  ),
                                ),
                              ],
                            ),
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
          IconButton(
            onPressed: _exportCsv,
            tooltip: 'Export CSV',
            icon: const Icon(Icons.download),
          ),
          IconButton(
            onPressed: _load,
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: _loading && _data.isEmpty
          ? const Center(child: CircularProgressIndicator())
          : _error != null && _data.isEmpty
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
                padding: const EdgeInsets.fromLTRB(14, 14, 14, 24),
                children: [
                  if (_error != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Text(
                        _error!,
                        style: const TextStyle(color: AppTheme.danger),
                      ),
                    ),
                  _StatsCard(
                    title: 'Overall (All Directors)',
                    stats: _stats('overall'),
                    color: AppTheme.accent,
                  ),
                  const SizedBox(height: 10),
                  _StatsCard(
                    title: 'Tasks Assigned By Me',
                    stats: _stats('my'),
                    color: AppTheme.purple,
                  ),
                  const SizedBox(height: 10),
                  _StatsCard(
                    title: 'Tasks Assigned To Me',
                    stats: _stats('assignedToMe'),
                    color: AppTheme.success,
                  ),
                  const SizedBox(height: 14),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppTheme.surface,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppTheme.divider),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        TextField(
                          controller: _search,
                          onChanged: _searchChanged,
                          style: const TextStyle(color: AppTheme.textPrimary),
                          decoration: InputDecoration(
                            hintText: 'Search employee name or ID...',
                            prefixIcon: const Icon(Icons.search),
                            suffixIcon: _search.text.isEmpty
                                ? null
                                : IconButton(
                                    onPressed: () {
                                      _search.clear();
                                      _load();
                                    },
                                    icon: const Icon(Icons.close),
                                  ),
                            isDense: true,
                          ),
                        ),
                        const SizedBox(height: 10),
                        const Wrap(
                          spacing: 12,
                          runSpacing: 6,
                          children: [
                            _Legend(
                              color: Colors.white,
                              border: AppTheme.divider,
                              label: 'No tasks',
                            ),
                            _Legend(
                              color: Color(0xFFDCFCE7),
                              label: '0 pending',
                            ),
                            _Legend(
                              color: Color(0xFFFEF3C7),
                              label: '1 pending',
                            ),
                            _Legend(
                              color: Color(0xFFFFE4E6),
                              label: '2+ pending',
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  const _EmployeeTableHeader(),
                  if (rows.isEmpty)
                    const Padding(
                      padding: EdgeInsets.all(24),
                      child: Text(
                        'No employees found.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: AppTheme.textSecondary),
                      ),
                    )
                  else
                    for (final row in rows)
                      _EmployeeRow(
                        row: row,
                        color: _rowColor(row),
                        onCountTap: (field, title) =>
                            _showBucket(row, field, title),
                      ),
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: Text(
                      'Total Employees: ${_data['total'] ?? rows.length}',
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppTheme.textSecondary,
                      ),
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
    if (pending >= 2) return const Color(0xFFFFE4E6);
    if (pending == 1) return const Color(0xFFFEF3C7);
    return const Color(0xFFDCFCE7);
  }
}

class _StatsCard extends StatelessWidget {
  const _StatsCard({
    required this.title,
    required this.stats,
    required this.color,
  });
  final String title;
  final Map<String, dynamic> stats;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
    decoration: BoxDecoration(
      color: AppTheme.surface,
      borderRadius: BorderRadius.circular(14),
      border: Border.all(color: AppTheme.divider),
    ),
    child: Row(
      children: [
        Container(
          width: 4,
          height: 104,
          decoration: BoxDecoration(
            color: color,
            borderRadius: const BorderRadius.horizontal(
              left: Radius.circular(14),
            ),
          ),
        ),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        title,
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: AppTheme.textPrimary,
                        ),
                      ),
                    ),
                    Text(
                      '${stats['total'] ?? 0}',
                      style: TextStyle(
                        fontSize: 24,
                        fontWeight: FontWeight.w800,
                        color: color,
                      ),
                    ),
                    const SizedBox(width: 4),
                    const Text(
                      'Total',
                      style: TextStyle(
                        fontSize: 11,
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ],
                ),
                const Divider(height: 12),
                Row(
                  children: [
                    _SummaryMetric(
                      label: 'Pending',
                      value: stats['pending'],
                      color: const Color(0xFFB45309),
                    ),
                    _SummaryMetric(
                      label: 'Completed',
                      value: stats['completed'],
                      color: const Color(0xFF047857),
                    ),
                    _SummaryMetric(
                      label: 'Suspended',
                      value: stats['suspended'],
                      color: const Color(0xFFDC2626),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ],
    ),
  );
}

class _SummaryMetric extends StatelessWidget {
  const _SummaryMetric({
    required this.label,
    required this.value,
    required this.color,
  });
  final String label;
  final dynamic value;
  final Color color;
  @override
  Widget build(BuildContext context) => Expanded(
    child: Row(
      children: [
        Text(
          '${value ?? 0}',
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w700,
            color: color,
          ),
        ),
        const SizedBox(width: 4),
        Flexible(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 10, color: AppTheme.textSecondary),
          ),
        ),
      ],
    ),
  );
}

class _EmployeeTableHeader extends StatelessWidget {
  const _EmployeeTableHeader();
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 9),
    decoration: const BoxDecoration(
      color: Color(0xFFE0F2FE),
      borderRadius: BorderRadius.vertical(top: Radius.circular(12)),
    ),
    child: Row(
      children: [
        const Expanded(
          flex: 3,
          child: Text(
            'Employee',
            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
          ),
        ),
        for (final label in ['Assigned', 'Done', 'Pending', 'Hold'])
          Expanded(
            child: Text(
              label,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 9, fontWeight: FontWeight.w700),
            ),
          ),
      ],
    ),
  );
}

class _EmployeeRow extends StatelessWidget {
  const _EmployeeRow({
    required this.row,
    required this.color,
    required this.onCountTap,
  });
  final Map<String, dynamic> row;
  final Color color;
  final void Function(String field, String title) onCountTap;

  @override
  Widget build(BuildContext context) {
    const buckets = [
      ('assignedCount', 'assignedTasks', 'Assigned Tasks'),
      ('completedCount', 'completedTasks', 'Completed Tasks'),
      ('pendingCount', 'pendingTasks', 'Pending Tasks'),
      ('suspendedCount', 'suspendedTasks', 'Suspended Tasks'),
    ];
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 9),
      decoration: BoxDecoration(
        color: color,
        border: const Border(bottom: BorderSide(color: AppTheme.divider)),
      ),
      child: Row(
        children: [
        Expanded(
          flex: 3,
          child: Row(
            children: [
              EmployeeAvatar(
                name: row['name']?.toString() ?? '',
                photo: row['photo']?.toString(),
                radius: 16,
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      row['empId']?.toString() ?? '—',
                      style: const TextStyle(
                        fontSize: 9,
                        color: AppTheme.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      row['name']?.toString() ?? '—',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
          for (final bucket in buckets)
            Expanded(
              child: Center(
                child: _CountCell(
                  value: row[bucket.$1],
                  onTap: () => onCountTap(bucket.$2, bucket.$3),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _CountCell extends StatelessWidget {
  const _CountCell({required this.value, required this.onTap});
  final dynamic value;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final count = (value as num?)?.toInt() ?? 0;
    return InkWell(
      onTap: count > 0 ? onTap : null,
      borderRadius: BorderRadius.circular(18),
      child: Container(
        width: 32,
        height: 28,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: count > 0 ? Colors.white.withOpacity(.76) : Colors.transparent,
          borderRadius: BorderRadius.circular(18),
        ),
        child: Text(
          '$count',
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: AppTheme.textPrimary,
          ),
        ),
      ),
    );
  }
}

class _Legend extends StatelessWidget {
  const _Legend({
    required this.color,
    required this.label,
    this.border = Colors.transparent,
  });
  final Color color;
  final Color border;
  final String label;
  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: 9,
        height: 9,
        decoration: BoxDecoration(
          color: color,
          shape: BoxShape.circle,
          border: Border.all(color: border),
        ),
      ),
      const SizedBox(width: 4),
      Text(
        label,
        style: const TextStyle(fontSize: 10, color: AppTheme.textSecondary),
      ),
    ],
  );
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge(this.status);
  final String status;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
    decoration: BoxDecoration(
      color: AppTheme.surfaceVariant,
      borderRadius: BorderRadius.circular(20),
    ),
    child: Text(
      status,
      style: const TextStyle(
        fontSize: 11,
        fontWeight: FontWeight.w600,
        color: AppTheme.textSecondary,
      ),
    ),
  );
}
