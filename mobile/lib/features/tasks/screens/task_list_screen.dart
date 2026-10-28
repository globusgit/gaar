library mobile.features.tasks.screens.task_list_screen;

import 'dart:convert';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/features/auth/providers/auth_provider.dart';
import 'package:mobile/core/widgets/record_actions.dart';
import 'package:provider/provider.dart';

class TaskListScreen extends StatefulWidget {
  const TaskListScreen({super.key});

  @override
  State<TaskListScreen> createState() => _TaskListScreenState();
}

class _TaskListScreenState extends State<TaskListScreen> {
  final _search = TextEditingController();
  Timer? _searchDebounce;
  List<Map<String, dynamic>> _tasks = [];
  List<String> _verticalOptions = [];
  List<String> _subVerticalOptions = [];
  bool _loading = true;
  String? _error;
  String _taskType = '';
  String _vertical = '';
  String _subVertical = '';
  bool _canManage = false;
  final _projectNoSearch = TextEditingController();
  final _workOrderNoSearch = TextEditingController();
  final _tenderNoSearch = TextEditingController();
  Timer? _projectNoDebounce;
  Timer? _workOrderNoDebounce;
  Timer? _tenderNoDebounce;

  @override
  void initState() {
    super.initState();
    _loadMasterList('VERTICAL').then((items) {
      if (mounted) setState(() => _verticalOptions = items);
    });
    _load();
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _projectNoDebounce?.cancel();
    _workOrderNoDebounce?.cancel();
    _tenderNoDebounce?.cancel();
    _search.dispose();
    _projectNoSearch.dispose();
    _workOrderNoSearch.dispose();
    _tenderNoSearch.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final response = await context.read<ApiClient>().get(
        '/api/tasks',
        query: {
          'page': '1',
          'limit': '100',
          if (_taskType.isNotEmpty) 'taskType': _taskType,
          if (_vertical.isNotEmpty) 'taskVertical': _vertical,
          if (_subVertical.isNotEmpty) 'subTaskType': _subVertical,
          if (_search.text.trim().isNotEmpty) 'search': _search.text.trim(),
          if (_projectNoSearch.text.trim().isNotEmpty)
            'projectNo': _projectNoSearch.text.trim(),
          if (_workOrderNoSearch.text.trim().isNotEmpty)
            'workOrderNo': _workOrderNoSearch.text.trim(),
          if (_tenderNoSearch.text.trim().isNotEmpty)
            'tenderNo': _tenderNoSearch.text.trim(),
        },
      );
      final body = jsonDecode(response.body) as Map<String, dynamic>;
      final raw = body['tasks'];
      if (!mounted) return;
      setState(() {
        _tasks = raw is List
            ? raw
                  .whereType<Map>()
                  .map((e) => Map<String, dynamic>.from(e))
                  .toList()
            : [];
        _canManage = body['canManage'] == true;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<List<String>> _loadMasterList(String listName) async {
    try {
      final response = await context.read<ApiClient>().get(
        '/api/system-list',
        query: {'listName': listName},
      );
      final payload = jsonDecode(response.body);
      final data = payload is Map && payload['data'] is List
          ? payload['data'] as List
          : const [];
      return data
          .whereType<Map>()
          .where((item) => item['status'] != 'Inactive')
          .map((item) => item['listItem']?.toString() ?? '')
          .where((item) => item.isNotEmpty)
          .toList();
    } catch (_) {
      return [];
    }
  }

  void _onSearchChanged(String _) {
    _searchDebounce?.cancel();
    _searchDebounce = Timer(const Duration(milliseconds: 350), _load);
  }

  void _onProjectNoChanged(String _) {
    _projectNoDebounce?.cancel();
    _projectNoDebounce = Timer(const Duration(milliseconds: 350), _load);
  }

  void _onWorkOrderNoChanged(String _) {
    _workOrderNoDebounce?.cancel();
    _workOrderNoDebounce = Timer(const Duration(milliseconds: 350), _load);
  }

  void _onTenderNoChanged(String _) {
    _tenderNoDebounce?.cancel();
    _tenderNoDebounce = Timer(const Duration(milliseconds: 350), _load);
  }

  Future<void> _setVertical(String? value) async {
    final next = value ?? '';
    setState(() {
      _vertical = next;
      _subVertical = '';
      _subVerticalOptions = [];
    });
    if (next.isNotEmpty) {
      final options = await _loadMasterList(next);
      if (mounted && _vertical == next) {
        setState(() => _subVerticalOptions = options);
      }
    }
    if (mounted) _load();
  }

  Widget _filterDropdown({
    required String label,
    required String value,
    required List<String> options,
    required String allLabel,
    required ValueChanged<String?> onChanged,
    bool enabled = true,
  }) => SizedBox(
    width: (MediaQuery.sizeOf(context).width - 48) / 2,
    child: DropdownButtonFormField<String>(
      initialValue: value,
      isExpanded: true,
      dropdownColor: AppTheme.surface,
      style: const TextStyle(color: AppTheme.textPrimary, fontSize: 14),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(color: AppTheme.textSecondary),
        filled: true,
        fillColor: AppTheme.surface,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 12,
          vertical: 12,
        ),
      ),
      items: [
        DropdownMenuItem(
          value: '',
          child: Text(
            allLabel,
            style: const TextStyle(color: AppTheme.textSecondary),
          ),
        ),
        ...options.map(
          (option) => DropdownMenuItem(
            value: option,
            child: Text(
              option,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: AppTheme.textPrimary),
            ),
          ),
        ),
      ],
      onChanged: enabled ? onChanged : null,
    ),
  );

  Future<void> _createTask() async {
    final description = TextEditingController();
    String vertical = '';
    String subType = '';
    final projectNo = TextEditingController();
    final workOrderNo = TextEditingController();
    final tenderNo = TextEditingController();
    final endDate = TextEditingController();
    final endTime = TextEditingController();
    var taskType = 'Internal';
    var selectedEmployee = '';
    final selectedEmployees = <String>{};
    List<Map<String, dynamic>> employees = [];
    List<String> createVerticalOptions = [];
    List<String> createSubVerticalOptions = [];

    try {
      createVerticalOptions = await _loadMasterList('VERTICAL');
    } catch (_) {}
    if (_canManage) {
      try {
        final response = await context.read<ApiClient>().get(
          '/api/employee/search',
          query: {'page': '1', 'limit': '100'},
        );
        final payload = jsonDecode(response.body) as Map<String, dynamic>;
        employees =
            (payload['data'] is List ? payload['data'] as List : const [])
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .where((e) => e['empId'] != null)
                .toList();
      } catch (_) {}
    }
    final result = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, refresh) => AlertDialog(
          backgroundColor: AppTheme.surface,
          title: const Text('Create Task'),
          content: SizedBox(
            width: 480,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextField(
                    controller: description,
                    style: const TextStyle(color: AppTheme.textPrimary),
                    cursorColor: AppTheme.primary,
                    maxLines: 4,
                    decoration: const InputDecoration(
                      labelText: 'Description *',
                    ),
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    value: taskType,
                    decoration: const InputDecoration(labelText: 'Task type'),
                    items: const [
                      DropdownMenuItem(
                        value: 'Internal',
                        child: Text('Internal'),
                      ),
                      DropdownMenuItem(
                        value: 'Project',
                        child: Text('Project'),
                      ),
                    ],
                    onChanged: (value) =>
                        refresh(() => taskType = value ?? 'Internal'),
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    value: vertical.isEmpty ? null : vertical,
                    decoration: const InputDecoration(labelText: 'Vertical'),
                    isExpanded: true,
                    items: createVerticalOptions
                        .map((v) => DropdownMenuItem(value: v, child: Text(v)))
                        .toList(),
                    onChanged: (value) async {
                      refresh(() {
                        vertical = value ?? '';
                        subType = '';
                        createSubVerticalOptions = [];
                      });
                      if (vertical.isNotEmpty) {
                        final options = await _loadMasterList(vertical);
                        refresh(() {
                          createSubVerticalOptions = options;
                        });
                      }
                    },
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    value: subType.isEmpty ? null : subType,
                    decoration: const InputDecoration(labelText: 'Sub-vertical'),
                    isExpanded: true,
                    items: createSubVerticalOptions
                        .map((v) => DropdownMenuItem(value: v, child: Text(v)))
                        .toList(),
                    onChanged: (value) => refresh(() => subType = value ?? ''),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: endDate,
                    style: const TextStyle(color: AppTheme.textPrimary),
                    decoration: const InputDecoration(
                      labelText: 'End date (YYYY-MM-DD)',
                    ),
                  ),
                  TextField(
                    controller: endTime,
                    style: const TextStyle(color: AppTheme.textPrimary),
                    decoration: const InputDecoration(labelText: 'End time'),
                  ),
                  if (_canManage && employees.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      value: selectedEmployee.isEmpty ? null : selectedEmployee,
                      decoration: const InputDecoration(labelText: 'Assign to'),
                      items: employees
                          .map(
                            (e) => DropdownMenuItem(
                              value: e['empId'].toString(),
                              child: Text(
                                '${e['name'] ?? e['empId']} (${e['empId']})',
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          )
                          .toList(),
                      onChanged: (value) => refresh(() {
                        selectedEmployee = value ?? '';
                        if (selectedEmployee.isNotEmpty)
                          selectedEmployees.add(selectedEmployee);
                      }),
                    ),
                    if (selectedEmployees.isNotEmpty)
                      Wrap(
                        spacing: 4,
                        children: selectedEmployees
                            .map(
                              (id) => InputChip(
                                label: Text(id),
                                onDeleted: () =>
                                    refresh(() => selectedEmployees.remove(id)),
                              ),
                            )
                            .toList(),
                      ),
                  ],
              const SizedBox(height: 12),
              TextField(
                controller: projectNo,
                style: const TextStyle(color: AppTheme.textPrimary),
                decoration: const InputDecoration(
                  labelText: 'Project number (optional)',
                ),
              ),
              TextField(
                controller: workOrderNo,
                style: const TextStyle(color: AppTheme.textPrimary),
                decoration: const InputDecoration(
                  labelText: 'Work order number (optional)',
                ),
              ),
              TextField(
                controller: tenderNo,
                style: const TextStyle(color: AppTheme.textPrimary),
                decoration: const InputDecoration(
                  labelText: 'Tender number (optional)',
                ),
              ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialogContext, true),
              child: const Text('Create'),
            ),
          ],
        ),
      ),
    );
    if (result != true || description.text.trim().isEmpty || !mounted) return;
    try {
      await context.read<ApiClient>().post(
        '/api/tasks',
        body: {
          'description': description.text.trim(),
          'taskType': taskType,
          'taskVertical': vertical.trim(),
          'subTaskType': subType.trim(),
          'projectNo': projectNo.text.trim(),
          'workOrderNo': workOrderNo.text.trim(),
          'tenderNo': tenderNo.text.trim(),
          if (endDate.text.trim().isNotEmpty) 'endDate': endDate.text.trim(),
          if (endTime.text.trim().isNotEmpty) 'endTime': endTime.text.trim(),
          if (_canManage) 'assignedToEmpIds': selectedEmployees.toList(),
        },
      );
      await _load();
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('Task created')));
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      description.dispose();
      projectNo.dispose();
      workOrderNo.dispose();
      tenderNo.dispose();
      endDate.dispose();
      endTime.dispose();
    }
  }

  Future<void> _setTaskAction(
    Map<String, dynamic> task,
    String action, {
    String? status,
  }) async {
    try {
      await context.read<ApiClient>().put(
        '/api/tasks/${task['_id']}',
        body: {'action': action, if (status != null) 'status': status},
      );
      await _load();
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _assignTask(Map<String, dynamic> task) async {
    try {
      final response = await context.read<ApiClient>().get(
        '/api/employee/search',
        query: {'page': '1', 'limit': '100'},
      );
      final payload = jsonDecode(response.body) as Map<String, dynamic>;
      final employees =
          (payload['data'] is List ? payload['data'] as List : const [])
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .where((e) => e['empId'] != null)
              .toList();
      if (employees.isEmpty) {
        if (mounted)
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('No employees available to assign.')),
          );
        return;
      }
      var selected = employees.first['empId'].toString();
      final chosen = await showDialog<String>(
        context: context,
        builder: (dialogContext) => StatefulBuilder(
          builder: (context, refresh) => AlertDialog(
            title: Text('Assign ${task['taskId'] ?? 'task'}'),
            content: DropdownButtonFormField<String>(
              initialValue: selected,
              items: employees
                  .map(
                    (e) => DropdownMenuItem(
                      value: e['empId'].toString(),
                      child: Text(
                        '${e['name'] ?? e['empId']} (${e['empId']})',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  )
                  .toList(),
              onChanged: (value) => refresh(() => selected = value ?? selected),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialogContext),
                child: const Text('Cancel'),
              ),
              FilledButton(
                onPressed: () => Navigator.pop(dialogContext, selected),
                child: const Text('Assign'),
              ),
            ],
          ),
        ),
      );
      if (chosen == null || !mounted) return;
      await context.read<ApiClient>().put(
        '/api/tasks/${task['_id']}',
        body: {'action': 'assign', 'assignedToEmpId': chosen},
      );
      await _load();
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('Task assigned')));
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _editTask(Map<String, dynamic> task) async {
    final saved = await showRecordForm(
      context,
      title: 'Edit ${task['taskId'] ?? 'Task'}',
      endpoint: '/api/tasks',
      recordId: task['_id']?.toString(),
      initialValues: {
        'description': task['description'],
        'taskType': task['taskType'] ?? task['taskSource'],
        'taskVertical': task['taskVertical'],
        'subTaskType': task['subTaskType'],
        'projectNo': task['projectNo'] is Map
            ? task['projectNo']['number']
            : task['projectNo'],
        'workOrderNo': task['workOrderNo'] is Map
            ? task['workOrderNo']['number']
            : task['workOrderNo'],
        'tenderNo': task['tenderNo'] is Map
            ? task['tenderNo']['number']
            : task['tenderNo'],
        'endDate': task['endDate']?.toString().split('T').first,
        'assignedToEmpIds':
            (task['assignedToEmpIds'] is List
                    ? task['assignedToEmpIds'] as List
                    : const [])
                .join(', '),
      },
      fields: const [
        RecordField(
          'description',
          'Description',
          required: true,
          multiline: true,
        ),
        RecordField('taskType', 'Type'),
        RecordField('taskVertical', 'Vertical'),
        RecordField('subTaskType', 'Sub-vertical'),
        RecordField('projectNo', 'Project number'),
        RecordField('workOrderNo', 'Work order number'),
        RecordField('tenderNo', 'Tender number'),
        RecordField('endDate', 'End date (YYYY-MM-DD)'),
        RecordField('endTime', 'End time'),
        RecordField(
          'assignedToEmpIds',
          'Assigned employee IDs, comma separated',
          commaSeparated: true,
        ),
      ],
    );
    if (saved && mounted) await _load();
  }

  void _showDetails(Map<String, dynamic> task) {
    final auth = context.read<AuthProvider>();
    final assignees =
        (task['assignedToNames'] is List
                ? task['assignedToNames'] as List
                : const [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .map((e) => e['name']?.toString() ?? e['empId']?.toString() ?? '')
            .where((e) => e.isNotEmpty)
            .join(', ');
    final assignedToMe =
        (task['assignedToEmpIds'] is List
                ? task['assignedToEmpIds'] as List
                : const [])
            .contains(auth.user?.username);
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (sheetContext) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      task['taskId']?.toString() ?? 'Task',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                  ),
                  Chip(label: Text(task['status']?.toString() ?? 'New')),
                ],
              ),
              const SizedBox(height: 12),
              Text(task['description']?.toString() ?? ''),
              const SizedBox(height: 16),
              _detail(
                'Type',
                task['taskType']?.toString() ?? task['taskSource']?.toString(),
              ),
              _detail('Vertical', task['taskVertical']?.toString()),
              _detail('Sub-type', task['subTaskType']?.toString()),
              _detail(
                'Assigned to',
                assignees.isEmpty
                    ? (task['assignedToEmpIds'] is List
                              ? task['assignedToEmpIds'] as List
                              : const [])
                          .join(', ')
                    : assignees,
              ),
              _detail('End date', task['endDate']?.toString()),
              if (context.read<AuthProvider>().user?.role != null &&
                  [
                    'ADMIN',
                    'DIRECTOR',
                    'MANAGER',
                    'HR',
                    'SYS_ADMIN',
                  ].contains(context.read<AuthProvider>().user!.role))
                Align(
                  alignment: Alignment.centerLeft,
                  child: OutlinedButton.icon(
                    onPressed: () {
                      Navigator.pop(sheetContext);
                      _editTask(task);
                    },
                    icon: const Icon(Icons.edit),
                    label: const Text('Edit task'),
                  ),
                ),
              if (assignedToMe && task['status'] == 'Assigned')
                FilledButton.icon(
                  onPressed: () {
                    Navigator.pop(sheetContext);
                    _setTaskAction(task, 'start_working');
                  },
                  icon: const Icon(Icons.play_arrow),
                  label: const Text('Start work'),
                ),
              if (assignedToMe &&
                  ['In Progress', 'Suspended'].contains(task['status']))
                Wrap(
                  spacing: 8,
                  children: [
                    for (final status in [
                      'In Progress',
                      'Done',
                      'Suspended',
                      'Rejected',
                    ])
                      OutlinedButton(
                        onPressed: () {
                          Navigator.pop(sheetContext);
                          _setTaskAction(task, 'update_status', status: status);
                        },
                        child: Text(status),
                      ),
                  ],
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _detail(String label, String? value) => Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 95,
          child: Text(
            label,
            style: const TextStyle(color: AppTheme.textSecondary),
          ),
        ),
        Expanded(child: Text((value == null || value.isEmpty) ? '—' : value)),
      ],
    ),
  );

  @override
  Widget build(BuildContext context) {
    final items = _tasks.where((task) {
      final q = _search.text.trim().toLowerCase();
      return q.isEmpty ||
          (task['taskId']?.toString().toLowerCase().contains(q) ?? false) ||
          (task['description']?.toString().toLowerCase().contains(q) ?? false);
    }).toList();
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Tasks'),
        backgroundColor: AppTheme.primary,
        actions: [
          IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
        ],
      ),
      floatingActionButton:
          _canManage || context.read<AuthProvider>().user?.role == 'USER'
          ? FloatingActionButton(
              onPressed: _createTask,
              child: const Icon(Icons.add),
            )
          : null,
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: TextField(
              controller: _search,
              onChanged: _onSearchChanged,
              style: const TextStyle(color: AppTheme.textPrimary),
              cursorColor: AppTheme.primary,
              decoration: InputDecoration(
                prefixIcon: const Icon(Icons.search),
                hintText:
                    'Search by Task ID, description, project/WO/tender no...',
                suffixIcon: IconButton(
                  onPressed: _load,
                  icon: const Icon(Icons.search),
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
            child: Wrap(
              spacing: 12,
              runSpacing: 10,
              children: [
                _filterDropdown(
                  label: 'Task Type',
                  value: _taskType,
                  options: const ['Internal', 'Project'],
                  allLabel: 'All Task Types',
                  onChanged: (value) {
                    setState(() => _taskType = value ?? '');
                    _load();
                  },
                ),
                _filterDropdown(
                  label: 'Vertical',
                  value: _vertical,
                  options: _verticalOptions,
                  allLabel: 'All Verticals',
                  onChanged: _setVertical,
                ),
                _filterDropdown(
                  label: 'Sub-vertical',
                  value: _subVertical,
                  options: _subVerticalOptions,
                  allLabel: _vertical.isEmpty
                      ? 'Select a vertical first'
                      : 'All Sub-verticals',
                  enabled: _vertical.isNotEmpty,
                  onChanged: (value) {
                    setState(() => _subVertical = value ?? '');
                    _load();
                  },
                ),
                SizedBox(
                  width: (MediaQuery.sizeOf(context).width - 48) / 2,
                  child: TextField(
                    controller: _projectNoSearch,
                    onChanged: _onProjectNoChanged,
                    style: const TextStyle(color: AppTheme.textPrimary),
                    decoration: const InputDecoration(
                      labelText: 'Project No',
                      isDense: true,
                    ),
                  ),
                ),
                SizedBox(
                  width: (MediaQuery.sizeOf(context).width - 48) / 2,
                  child: TextField(
                    controller: _workOrderNoSearch,
                    onChanged: _onWorkOrderNoChanged,
                    style: const TextStyle(color: AppTheme.textPrimary),
                    decoration: const InputDecoration(
                      labelText: 'Work-Order No',
                      isDense: true,
                    ),
                  ),
                ),
                SizedBox(
                  width: (MediaQuery.sizeOf(context).width - 48) / 2,
                  child: TextField(
                    controller: _tenderNoSearch,
                    onChanged: _onTenderNoChanged,
                    style: const TextStyle(color: AppTheme.textPrimary),
                    decoration: const InputDecoration(
                      labelText: 'Tender No',
                      isDense: true,
                    ),
                  ),
                ),
                if (_taskType.isNotEmpty ||
                    _vertical.isNotEmpty ||
                    _subVertical.isNotEmpty ||
                    _projectNoSearch.text.isNotEmpty ||
                    _workOrderNoSearch.text.isNotEmpty ||
                    _tenderNoSearch.text.isNotEmpty)
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton.icon(
                      onPressed: () {
                        setState(() {
                          _taskType = '';
                          _vertical = '';
                          _subVertical = '';
                          _subVerticalOptions = [];
                          _projectNoSearch.clear();
                          _workOrderNoSearch.clear();
                          _tenderNoSearch.clear();
                        });
                        _load();
                      },
                      icon: const Icon(Icons.filter_alt_off_outlined),
                      label: const Text('Clear filters'),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: _loading && _tasks.isEmpty
                ? const Center(child: CircularProgressIndicator())
                : _error != null && _tasks.isEmpty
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
                : items.isEmpty
                ? const Center(child: Text('No tasks found'))
                : RefreshIndicator(
                    onRefresh: _load,
                    child: ListView.builder(
                      padding: const EdgeInsets.all(12),
                      itemCount: items.length,
                      itemBuilder: (context, index) {
                        final task = items[index];
                        return Card(
                          margin: const EdgeInsets.only(bottom: 10),
                          child: ListTile(
                            onTap: () => _showDetails(task),
                            title: Text(task['taskId']?.toString() ?? 'Task'),
                            subtitle: Text(
                              task['description']?.toString() ?? '',
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                            ),
                            trailing: _canManage && task['status'] == 'New'
                                ? TextButton(
                                    onPressed: () => _assignTask(task),
                                    child: const Text('Assign'),
                                  )
                                : Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      Text(
                                        task['status']?.toString() ?? 'New',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                      const Icon(Icons.chevron_right),
                                    ],
                                  ),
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
