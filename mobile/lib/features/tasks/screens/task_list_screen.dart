library mobile.features.tasks.screens.task_list_screen;

import 'dart:convert';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
import 'package:mobile/core/widgets/full_screen_form_page.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/utils/date_utils.dart';
import 'package:mobile/core/widgets/date_time_picker_text_form_field.dart';
import 'package:mobile/core/widgets/searchable_dropdown_form_field.dart';
import 'package:mobile/features/auth/providers/auth_provider.dart';
import 'package:mobile/core/widgets/record_actions.dart';
import 'package:provider/provider.dart';

class TaskListScreen extends StatefulWidget {
  const TaskListScreen({super.key, this.onMenuPressed});

  /// When set, the screen is acting as the app's home page: the app bar shows a
  /// menu button (which opens the modules drawer) instead of a back arrow.
  final VoidCallback? onMenuPressed;

  @override
  State<TaskListScreen> createState() => _TaskListScreenState();
}

class _TaskListScreenState extends State<TaskListScreen> {
  final _scrollController = ScrollController();
  final _search = TextEditingController();
  final _projectNo = TextEditingController();
  final _workOrderNo = TextEditingController();
  final _tenderNo = TextEditingController();

  Timer? _searchDebounce;
  Timer? _referenceDebounce;

  int _page = 1;
  static const int _limit = 20;
  bool _loading = false;
  bool _loadingMore = false;
  bool _hasMore = true;
  bool _canManage = false;

  String? _error;
  List<Map<String, dynamic>> _tasks = [];

  bool _showFilters = false;
  String _status = '';
  String _taskSource = '';
  String _taskType = '';
  String _vertical = '';
  String _subVertical = '';

  List<String> _verticalOptions = [];
  List<String> _subVerticalOptions = [];

  int get _activeFilterCount {
    var count = 0;
    if (_status.isNotEmpty) count++;
    if (_taskSource.isNotEmpty) count++;
    if (_taskType.isNotEmpty) count++;
    if (_vertical.isNotEmpty) count++;
    if (_subVertical.isNotEmpty) count++;
    if (_projectNo.text.trim().isNotEmpty) count++;
    if (_workOrderNo.text.trim().isNotEmpty) count++;
    if (_tenderNo.text.trim().isNotEmpty) count++;
    return count;
  }

  Color _statusColor(String? status) {
    switch (status?.toLowerCase()) {
      case 'done':
      case 'completed':
        return AppTheme.success;
      case 'in progress':
        return AppTheme.info;
      case 'assigned':
      case 'new':
        return AppTheme.warning;
      case 'suspended':
        return AppTheme.purple;
      case 'rejected':
      case 'cancelled':
        return AppTheme.danger;
      default:
        return AppTheme.secondary;
    }
  }

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    _loadMasterList('VERTICAL').then((items) {
      if (mounted) setState(() => _verticalOptions = items);
    });
    _load(refresh: true);
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final maxScroll = _scrollController.position.maxScrollExtent;
    final currentScroll = _scrollController.position.pixels;
    if (currentScroll >= maxScroll - 200) {
      _loadMore();
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    _searchDebounce?.cancel();
    _referenceDebounce?.cancel();
    _search.dispose();
    _projectNo.dispose();
    _workOrderNo.dispose();
    _tenderNo.dispose();
    super.dispose();
  }

  Future<void> _load({bool refresh = false}) async {
    if (refresh) {
      _page = 1;
      _hasMore = true;
      _tasks = [];
    }
    if (_loadingMore || _loading && _tasks.isNotEmpty || !_hasMore) {
      if (refresh) {
        setState(() {
          _loading = true;
          _error = null;
        });
      } else {
        return;
      }
    }
    if (_page == 1 && _tasks.isEmpty) {
      setState(() {
        _loading = true;
        _error = null;
      });
    } else if (!refresh) {
      setState(() => _loadingMore = true);
    }
    try {
      final response = await context.read<ApiClient>().get(
        '/api/tasks',
        query: {
          'page': '$_page',
          'limit': '$_limit',
          if (_status.isNotEmpty) 'status': _status,
          if (_taskSource.isNotEmpty) 'taskSource': _taskSource,
          if (_taskType.isNotEmpty) 'taskType': _taskType,
          if (_vertical.isNotEmpty) 'taskVertical': _vertical,
          if (_subVertical.isNotEmpty) 'subTaskType': _subVertical,
          if (_projectNo.text.trim().isNotEmpty)
            'projectNo': _projectNo.text.trim(),
          if (_workOrderNo.text.trim().isNotEmpty)
            'workOrderNo': _workOrderNo.text.trim(),
          if (_tenderNo.text.trim().isNotEmpty)
            'tenderNo': _tenderNo.text.trim(),
          if (_search.text.trim().isNotEmpty) 'search': _search.text.trim(),
        },
      );
      final body = jsonDecode(response.body) as Map<String, dynamic>;
      final raw = body['tasks'];
      final total = body['total'];
      if (!mounted) return;
      final items = raw is List
          ? raw
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList()
          : <Map<String, dynamic>>[];
      setState(() {
        if (refresh || _page == 1) {
          _tasks = items;
        } else {
          _tasks.addAll(items);
        }
        _canManage = body['canManage'] == true;
        if (total is int) {
          _hasMore = _tasks.length < total;
        } else {
          _hasMore = items.length >= _limit;
        }
        if (items.isNotEmpty) {
          _page++;
        } else {
          _hasMore = false;
        }
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) {
        setState(() {
          _loading = false;
          _loadingMore = false;
        });
      }
    }
  }

  Future<void> _loadMore() async {
    if (_loadingMore || _loading || !_hasMore) return;
    await _load(refresh: false);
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
    _searchDebounce = Timer(
      const Duration(milliseconds: 350),
      () => _load(refresh: true),
    );
  }

  void _onReferenceChanged(String _) {
    _referenceDebounce?.cancel();
    _referenceDebounce = Timer(
      const Duration(milliseconds: 350),
      () => _load(refresh: true),
    );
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
    if (mounted) _load(refresh: true);
  }

  Widget _filterDropdown({
    required String label,
    required String value,
    required List<String> options,
    required String allLabel,
    required ValueChanged<String?> onChanged,
    bool enabled = true,
    bool searchable = false,
  }) {
    final width = (MediaQuery.sizeOf(context).width - 48) / 2;
    final decoration = InputDecoration(
      labelText: label,
      labelStyle: const TextStyle(color: AppTheme.textSecondary),
      filled: true,
      fillColor: AppTheme.surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
    );
    if (searchable) {
      return SizedBox(
        width: width,
        child: SearchableDropdownFormField<String>(
          key: ValueKey('$label:$value'),
          initialValue: value,
          enabled: enabled,
          decoration: decoration,
          options: [
            SearchableDropdownOption(
              value: '',
              label: allLabel,
              child: Text(
                allLabel,
                style: const TextStyle(color: AppTheme.textSecondary),
              ),
            ),
            ...options.map(
              (option) => SearchableDropdownOption(
                value: option,
                label: option,
                child: Text(
                  option,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: AppTheme.textPrimary),
                ),
              ),
            ),
          ],
          onChanged: onChanged,
        ),
      );
    }

    return SizedBox(
      width: width,
      child: DropdownButtonFormField<String>(
        initialValue: value,
        isExpanded: true,
        dropdownColor: AppTheme.surface,
        style: const TextStyle(color: AppTheme.textPrimary, fontSize: 14),
        decoration: decoration,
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
  }

  Future<void> _createTask() async {
    final description = TextEditingController();
    final endDate = TextEditingController();
    final endTime = TextEditingController();
    final workOrderDescription = TextEditingController();
    final tenderDescription = TextEditingController();

    var taskType = 'Internal';
    var selectedVertical = '';
    var selectedSubVertical = '';
    var selectedWorkOrder = '';
    var selectedTender = '';
    final selectedEmployees = <String>{};

    List<String> dynamicSubVerticals = [];
    List<String> workOrderOptions = [];
    List<String> tenderOptions = [];
    List<Map<String, dynamic>> workOrders = [];
    List<Map<String, dynamic>> tenders = [];
    List<Map<String, dynamic>> employees = [];

    final user = context.read<AuthProvider>().user;
    final selfEmpId = user?.username ?? '';

    final client = context.read<ApiClient>();

    // Load initial dropdown data in parallel
    try {
      final results = await Future.wait([
        if (_canManage)
          client.get(
            '/api/employee/search',
            query: {'page': '1', 'limit': '100'},
          ),
        client.get('/api/work-order', query: {'limit': '100'}),
        client.get('/api/tender', query: {'limit': '100'}),
      ]);

      var resultIndex = 0;
      if (_canManage) {
        final empRes = results[resultIndex++];
        final payload = jsonDecode(empRes.body) as Map<String, dynamic>;
        employees =
            (payload['data'] is List ? payload['data'] as List : const [])
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .where((e) => e['empId'] != null)
                .toList();
      }

      final woRes = results[resultIndex++];
      final woDecoded = jsonDecode(woRes.body);
      final woRaw = woDecoded is List
          ? woDecoded
          : (woDecoded is Map ? woDecoded['data'] : null);
      if (woRaw is List) {
        workOrders = woRaw
            .whereType<Map>()
            .map((item) => Map<String, dynamic>.from(item))
            .toList();
        workOrderOptions = woRaw
            .map(
              (item) =>
                  item is Map ? item['woNo']?.toString() : item?.toString(),
            )
            .whereType<String>()
            .where((e) => e.isNotEmpty)
            .toSet()
            .toList();
      }

      final tenderRes = results[resultIndex++];
      final tenderDecoded = jsonDecode(tenderRes.body);
      final tenderRaw = tenderDecoded is List
          ? tenderDecoded
          : (tenderDecoded is Map ? tenderDecoded['data'] : null);
      if (tenderRaw is List) {
        tenders = tenderRaw
            .whereType<Map>()
            .map((item) => Map<String, dynamic>.from(item))
            .toList();
        tenderOptions = tenderRaw
            .map(
              (item) =>
                  item is Map ? item['tenderNo']?.toString() : item?.toString(),
            )
            .whereType<String>()
            .where((e) => e.isNotEmpty)
            .toSet()
            .toList();
      }
    } catch (_) {}

    if (!mounted) return;

    String employeeNameFor(String id) {
      final employee = employees.firstWhere(
        (item) => item['empId']?.toString() == id,
        orElse: () => {'empId': id},
      );
      return employee['name']?.toString() ?? id;
    }

    Future<void> selectEmployees(
      BuildContext pickerContext,
      void Function(void Function()) refresh,
    ) async {
      final searchController = TextEditingController();
      final pendingSelection = Set<String>.from(selectedEmployees);
      try {
        final selection = await showModalBottomSheet<Set<String>>(
          context: pickerContext,
          isScrollControlled: true,
          builder: (sheetContext) => StatefulBuilder(
            builder: (context, refreshSheet) {
              final query = searchController.text.trim().toLowerCase();
              final matchingEmployees = employees.where((employee) {
                final name = employee['name']?.toString() ?? '';
                final empId = employee['empId']?.toString() ?? '';
                return name.toLowerCase().contains(query) ||
                    empId.toLowerCase().contains(query);
              }).toList();

              return SafeArea(
                child: Padding(
                  padding: EdgeInsets.only(
                    bottom: MediaQuery.viewInsetsOf(context).bottom,
                  ),
                  child: SizedBox(
                    height: MediaQuery.sizeOf(context).height * .75,
                    child: Column(
                      children: [
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                          child: TextField(
                            controller: searchController,
                            autofocus: true,
                            decoration: InputDecoration(
                              labelText: 'Search employees',
                              prefixIcon: const Icon(Icons.search),
                              suffixIcon: searchController.text.isEmpty
                                  ? null
                                  : IconButton(
                                      onPressed: () {
                                        searchController.clear();
                                        refreshSheet(() {});
                                      },
                                      icon: const Icon(Icons.clear),
                                    ),
                            ),
                            onChanged: (_) => refreshSheet(() {}),
                          ),
                        ),
                        Expanded(
                          child: matchingEmployees.isEmpty
                              ? const Center(child: Text('No employees found'))
                              : ListView.builder(
                                  itemCount: matchingEmployees.length,
                                  itemBuilder: (context, index) {
                                    final employee = matchingEmployees[index];
                                    final empId = employee['empId'].toString();
                                    final name =
                                        employee['name']?.toString() ?? empId;
                                    return CheckboxListTile(
                                      value: pendingSelection.contains(empId),
                                      secondary: EmployeeAvatar(
                                        name: name,
                                        photo: employee['photo']?.toString(),
                                        radius: 18,
                                      ),
                                      title: Text(name),
                                      subtitle: Text(empId),
                                      onChanged: (checked) {
                                        refreshSheet(() {
                                          if (checked == true) {
                                            pendingSelection.add(empId);
                                          } else {
                                            pendingSelection.remove(empId);
                                          }
                                        });
                                      },
                                    );
                                  },
                                ),
                        ),
                        Padding(
                          padding: const EdgeInsets.all(16),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              TextButton(
                                onPressed: () => Navigator.pop(sheetContext),
                                child: const Text('Cancel'),
                              ),
                              const SizedBox(width: 8),
                              FilledButton(
                                onPressed: () => Navigator.pop(
                                  sheetContext,
                                  Set<String>.from(pendingSelection),
                                ),
                                child: const Text('Done'),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        );
        if (selection != null) {
          refresh(() {
            selectedEmployees
              ..clear()
              ..addAll(selection);
          });
        }
      } finally {
        searchController.dispose();
      }
    }

    final result = await pushFullScreenForm<bool>(
      context,
      (dialogContext) => StatefulBuilder(
        builder: (context, refresh) => FullScreenFormPage(
          title: 'Create Task',
          content: SizedBox(
            width: double.infinity,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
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
                    initialValue: taskType,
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
                    onChanged: (value) => refresh(() {
                      taskType = value ?? 'Internal';
                      if (taskType != 'Project') {
                        selectedWorkOrder = '';
                        selectedTender = '';
                        workOrderDescription.clear();
                        tenderDescription.clear();
                      }
                    }),
                  ),
                  const SizedBox(height: 12),
                  SearchableDropdownFormField<String>(
                    key: ValueKey('create-task-vertical:$selectedVertical'),
                    initialValue: selectedVertical.isEmpty
                        ? ''
                        : selectedVertical,
                    decoration: const InputDecoration(labelText: 'Vertical'),
                    options: [
                      const SearchableDropdownOption(
                        value: '',
                        label: 'Select vertical...',
                      ),
                      ..._verticalOptions.map(
                        (v) => SearchableDropdownOption(value: v, label: v),
                      ),
                    ],
                    onChanged: (value) {
                      refresh(() {
                        selectedVertical = value ?? '';
                        selectedSubVertical = '';
                        dynamicSubVerticals = [];
                      });
                      if (selectedVertical.isNotEmpty) {
                        _loadMasterList(selectedVertical).then((subList) {
                          refresh(() {
                            dynamicSubVerticals = subList;
                          });
                        });
                      }
                    },
                  ),
                  const SizedBox(height: 12),
                  SearchableDropdownFormField<String>(
                    key: ValueKey(
                      'create-task-sub-vertical:$selectedSubVertical',
                    ),
                    initialValue: selectedSubVertical.isEmpty
                        ? ''
                        : selectedSubVertical,
                    decoration: const InputDecoration(
                      labelText: 'Sub-vertical',
                    ),
                    options: [
                      const SearchableDropdownOption(
                        value: '',
                        label: 'Select sub-vertical...',
                      ),
                      ...dynamicSubVerticals.map(
                        (sv) => SearchableDropdownOption(value: sv, label: sv),
                      ),
                    ],
                    onChanged: (value) =>
                        refresh(() => selectedSubVertical = value ?? ''),
                  ),
                  const SizedBox(height: 12),
                  DateTimePickerTextFormField(
                    controller: endDate,
                    style: const TextStyle(color: AppTheme.textPrimary),
                    cursorColor: AppTheme.primary,
                    labelText: 'End date (YYYY-MM-DD)',
                    type: PickerFieldType.date,
                    decoration: const InputDecoration(),
                  ),
                  const SizedBox(height: 12),
                  DateTimePickerTextFormField(
                    controller: endTime,
                    style: const TextStyle(color: AppTheme.textPrimary),
                    cursorColor: AppTheme.primary,
                    labelText: 'End time (e.g. 17:00)',
                    type: PickerFieldType.time,
                    decoration: const InputDecoration(),
                  ),
                  if (_canManage) ...[
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        const Text(
                          'Assign to',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: AppTheme.textSecondary,
                          ),
                        ),
                        const Spacer(),
                        if (selfEmpId.isNotEmpty)
                          TextButton.icon(
                            onPressed: () => refresh(() {
                              if (selectedEmployees.contains(selfEmpId)) {
                                selectedEmployees.remove(selfEmpId);
                              } else {
                                selectedEmployees.add(selfEmpId);
                              }
                            }),
                            icon: Icon(
                              selectedEmployees.contains(selfEmpId)
                                  ? Icons.check_circle_rounded
                                  : Icons.person_rounded,
                              size: 16,
                            ),
                            label: const Text('Self Task'),
                          ),
                      ],
                    ),
                    if (employees.isNotEmpty)
                      InkWell(
                        onTap: () => selectEmployees(context, refresh),
                        child: InputDecorator(
                          decoration: InputDecoration(
                            labelText: 'Assign employees',
                            labelStyle: const TextStyle(
                              color: AppTheme.textSecondary,
                            ),
                            filled: true,
                            fillColor: Colors.white,
                            enabledBorder: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                              borderSide: const BorderSide(
                                color: AppTheme.divider,
                              ),
                            ),
                            suffixIcon: const Icon(
                              Icons.arrow_drop_down,
                              color: AppTheme.textSecondary,
                            ),
                          ),
                          child: Text(
                            selectedEmployees.isEmpty
                                ? 'Select employees...'
                                : selectedEmployees.length == 1
                                ? employeeNameFor(selectedEmployees.first)
                                : '${selectedEmployees.length} employees selected',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: selectedEmployees.isEmpty
                                  ? AppTheme.textSecondary
                                  : AppTheme.primaryDark,
                              fontWeight: selectedEmployees.isEmpty
                                  ? FontWeight.normal
                                  : FontWeight.w600,
                            ),
                          ),
                        ),
                      ),
                    if (selectedEmployees.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: selectedEmployees
                              .map(
                                (id) => InputChip(
                                  label: Text(employeeNameFor(id)),
                                  labelStyle: const TextStyle(
                                    color: AppTheme.primaryDark,
                                    fontWeight: FontWeight.w600,
                                  ),
                                  backgroundColor: AppTheme.surfaceVariant,
                                  side: const BorderSide(
                                    color: AppTheme.divider,
                                  ),
                                  deleteIconColor: AppTheme.textSecondary,
                                  onDeleted: () => refresh(
                                    () => selectedEmployees.remove(id),
                                  ),
                                ),
                              )
                              .toList(),
                        ),
                      ),
                  ],
                  if (taskType == 'Project') ...[
                    const SizedBox(height: 12),
                    SearchableDropdownFormField<String>(
                      key: ValueKey(
                        'create-task-work-order:$selectedWorkOrder',
                      ),
                      initialValue: selectedWorkOrder.isEmpty
                          ? ''
                          : selectedWorkOrder,
                      decoration: const InputDecoration(
                        labelText: 'Work order number (optional)',
                      ),
                      options: [
                        const SearchableDropdownOption(
                          value: '',
                          label: 'None / Select work order...',
                        ),
                        ...workOrderOptions.map(
                          (wo) =>
                              SearchableDropdownOption(value: wo, label: wo),
                        ),
                      ],
                      onChanged: (value) {
                        final selected = value ?? '';
                        final order = workOrders.firstWhere(
                          (item) => item['woNo']?.toString() == selected,
                          orElse: () => <String, dynamic>{},
                        );
                        refresh(() {
                          selectedWorkOrder = selected;
                          workOrderDescription.text =
                              (order['woTitle'] ?? order['description'] ?? '')
                                  .toString();
                        });
                      },
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: workOrderDescription,
                      maxLines: 2,
                      style: const TextStyle(color: AppTheme.textPrimary),
                      decoration: const InputDecoration(
                        labelText: 'Work order description',
                      ),
                    ),
                    const SizedBox(height: 12),
                    SearchableDropdownFormField<String>(
                      key: ValueKey('create-task-tender:$selectedTender'),
                      initialValue: selectedTender.isEmpty
                          ? ''
                          : selectedTender,
                      decoration: const InputDecoration(
                        labelText: 'Tender number (optional)',
                      ),
                      options: [
                        const SearchableDropdownOption(
                          value: '',
                          label: 'None / Select tender...',
                        ),
                        ...tenderOptions.map(
                          (t) => SearchableDropdownOption(value: t, label: t),
                        ),
                      ],
                      onChanged: (value) {
                        final selected = value ?? '';
                        final tender = tenders.firstWhere(
                          (item) => item['tenderNo']?.toString() == selected,
                          orElse: () => <String, dynamic>{},
                        );
                        refresh(() {
                          selectedTender = selected;
                          tenderDescription.text = (tender['description'] ?? '')
                              .toString();
                        });
                      },
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: tenderDescription,
                      maxLines: 2,
                      style: const TextStyle(color: AppTheme.textPrimary),
                      decoration: const InputDecoration(
                        labelText: 'Tender description',
                      ),
                    ),
                  ],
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
          if (selectedVertical.isNotEmpty) 'taskVertical': selectedVertical,
          if (selectedSubVertical.isNotEmpty)
            'subTaskType': selectedSubVertical,
          if (endDate.text.trim().isNotEmpty) 'endDate': endDate.text.trim(),
          if (endTime.text.trim().isNotEmpty) 'endTime': endTime.text.trim(),
          if (selectedWorkOrder.isNotEmpty)
            'workOrderNo': {
              'number': selectedWorkOrder,
              'description': workOrderDescription.text.trim(),
            },
          if (selectedTender.isNotEmpty)
            'tenderNo': {
              'number': selectedTender,
              'description': tenderDescription.text.trim(),
            },
          if (_canManage) 'assignedToEmpIds': selectedEmployees.toList(),
        },
      );
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('Task created')));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      description.dispose();
      endDate.dispose();
      endTime.dispose();
      workOrderDescription.dispose();
      tenderDescription.dispose();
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
            content: SearchableDropdownFormField<String>(
              key: ValueKey('assign-task:$selected'),
              initialValue: selected,
              decoration: const InputDecoration(labelText: 'Employee'),
              options: employees
                  .map(
                    (e) => SearchableDropdownOption<String>(
                      value: e['empId'].toString(),
                      label: '${e['name'] ?? e['empId']} (${e['empId']})',
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          EmployeeAvatar(
                            name:
                                e['name']?.toString() ?? e['empId'].toString(),
                            photo: e['photo']?.toString(),
                            radius: 12,
                          ),
                          const SizedBox(width: 8),
                          Text(
                            '${e['name'] ?? e['empId']} (${e['empId']})',
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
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

  Future<void> _addNote(String taskId, String text) async {
    try {
      await context.read<ApiClient>().post(
        '/api/tasks/$taskId/notes',
        body: {'text': text},
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Note added successfully')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Failed to add note: $e')));
      }
    }
  }

  void _showDetails(Map<String, dynamic> task) {
    final auth = context.read<AuthProvider>();
    final noteController = TextEditingController();
    final notesList = (task['notes'] is List ? task['notes'] as List : const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final assignees =
        (task['assignedToNames'] is List
                ? task['assignedToNames'] as List
                : const [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .map((e) => e['name']?.toString() ?? e['empId']?.toString() ?? '')
            .where((e) => e.isNotEmpty)
            .join(', ');
    final assignedPeople =
        (task['assignedToNames'] is List
                ? task['assignedToNames'] as List
                : const [])
            .whereType<Map>()
            .map((person) => Map<String, dynamic>.from(person))
            .toList();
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
          padding: EdgeInsets.only(
            left: 20,
            right: 20,
            top: 20,
            bottom: MediaQuery.of(sheetContext).viewInsets.bottom + 20,
          ),
          child: SingleChildScrollView(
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
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: _statusColor(task['status']?.toString() ?? 'New')
                            .withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: _statusColor(
                            task['status']?.toString() ?? 'New',
                          ),
                          width: 1.2,
                        ),
                      ),
                      child: Text(
                        task['status']?.toString() ?? 'New',
                        style: TextStyle(
                          color: _statusColor(
                            task['status']?.toString() ?? 'New',
                          ),
                          fontWeight: FontWeight.w800,
                          fontSize: 12,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(task['description']?.toString() ?? ''),
                const SizedBox(height: 16),
                _detail(
                  'Type',
                  task['taskType']?.toString() ??
                      task['taskSource']?.toString(),
                ),
                if (task['taskSource'] != null &&
                    task['taskSource'] != task['taskType'])
                  _detail('Task source', task['taskSource']?.toString()),
                _detail('Vertical', task['taskVertical']?.toString()),
                _detail('Sub-type', task['subTaskType']?.toString()),
                Row(
                  children: [
                    EmployeeAvatar(
                      name:
                          task['createdByName']?.toString() ??
                          task['createdByEmpId']?.toString() ??
                          'User',
                      photo: task['createdByPhoto']?.toString(),
                      radius: 14,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Created by: ${task['createdByName'] ?? task['createdByEmpId'] ?? 'User'}',
                      ),
                    ),
                  ],
                ),
                _detail(
                  'Created on',
                  DateFormatUtils.formatDateTime(task['createdAt']),
                ),
                if ((task['assignedByName']?.toString().trim().isNotEmpty ??
                    false))
                  Row(
                    children: [
                      EmployeeAvatar(
                        name: task['assignedByName'].toString(),
                        photo: task['assignedByPhoto']?.toString(),
                        radius: 14,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text('Assigned by: ${task['assignedByName']}'),
                      ),
                    ],
                  ),
                if (assignedPeople.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  const Text(
                    'Assigned to',
                    style: TextStyle(
                      color: AppTheme.textSecondary,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: assignedPeople.map((person) {
                      final name =
                          person['name']?.toString() ??
                          person['empId']?.toString() ??
                          '';
                      return Chip(
                        avatar: EmployeeAvatar(
                          name: name,
                          photo: person['photo']?.toString(),
                          radius: 13,
                        ),
                        label: Text(name),
                        backgroundColor: AppTheme.surfaceVariant,
                        side: BorderSide.none,
                      );
                    }).toList(),
                  ),
                ] else if (assignees.isNotEmpty)
                  _detail('Assigned to', assignees)
                else
                  _detail(
                    'Assigned to',
                    (task['assignedToEmpIds'] is List
                            ? task['assignedToEmpIds'] as List
                            : const [])
                        .join(', '),
                  ),
                _detail(
                  'End date',
                  DateFormatUtils.formatDate(task['endDate']),
                ),
                _detail('End time', task['endTime']?.toString()),
                if (task['status'] == 'Done')
                  _detail(
                    'Completed on',
                    DateFormatUtils.formatDateTime(task['completedDate']),
                  ),
                _detail('Project no', _referenceLabel(task['projectNo'])),
                _detail('Work-order no', _referenceLabel(task['workOrderNo'])),
                _detail('Tender no', _referenceLabel(task['tenderNo'])),
                if (context.read<AuthProvider>().user?.role != null &&
                    [
                      'ADMIN',
                      'DIRECTOR',
                      'MANAGER',
                      'HR',
                      'SYS_ADMIN',
                    ].contains(context.read<AuthProvider>().user!.role) &&
                    task['status'] != 'Done' &&
                    task['status'] != 'Closed')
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
                            _setTaskAction(
                              task,
                              'update_status',
                              status: status,
                            );
                          },
                          child: Text(status),
                        ),
                    ],
                  ),
                const Divider(height: 24),
                Text(
                  'Notes (${notesList.length})',
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 8),
                if (notesList.isEmpty)
                  const Text(
                    'No notes added yet.',
                    style: TextStyle(
                      color: AppTheme.textSecondary,
                      fontSize: 12,
                    ),
                  )
                else
                  for (final note in notesList)
                    Container(
                      width: double.infinity,
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: AppTheme.surfaceVariant,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          EmployeeAvatar(
                            name:
                                note['authorName']?.toString() ??
                                note['authorEmpId']?.toString() ??
                                'User',
                            photo: note['authorPhoto']?.toString(),
                            radius: 14,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${note['authorName'] ?? note['authorEmpId'] ?? 'User'} · ${DateFormatUtils.formatDateTime(note['createdAt'])}',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w600,
                                    color: AppTheme.textSecondary,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  note['text']?.toString() ?? '',
                                  style: const TextStyle(
                                    fontSize: 13,
                                    color: AppTheme.textPrimary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: noteController,
                        style: const TextStyle(
                          color: AppTheme.textPrimary,
                          fontSize: 13,
                        ),
                        decoration: const InputDecoration(
                          hintText: 'Add a note...',
                          isDense: true,
                          contentPadding: EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 10,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    IconButton(
                      onPressed: () async {
                        final text = noteController.text.trim();
                        if (text.isEmpty) return;
                        await _addNote(task['_id']?.toString() ?? '', text);
                        if (mounted) {
                          Navigator.pop(sheetContext);
                          _load();
                        }
                      },
                      icon: const Icon(
                        Icons.send_rounded,
                        color: AppTheme.primary,
                      ),
                    ),
                  ],
                ),
              ],
            ),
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

  String? _referenceLabel(dynamic value) => value is Map
      ? [
          value['number']?.toString(),
          value['status']?.toString(),
          value['description']?.toString(),
        ].where((part) => part != null && part.isNotEmpty).join(' · ')
      : value?.toString();

  Widget _buildTaskCard(Map<String, dynamic> task) {
    final status = task['status']?.toString() ?? 'New';
    final statusColor = _statusColor(status);
    final taskId = task['taskId']?.toString() ?? 'Task';
    final description = task['description']?.toString() ?? '';
    final vertical =
        task['taskVertical']?.toString() ?? task['taskType']?.toString() ?? '';
    final endDate = task['endDate']?.toString();

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: AppTheme.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.divider, width: 1),
        boxShadow: const [
          BoxShadow(
            color: Color(0x0A0F172A),
            blurRadius: 8,
            offset: Offset(0, 2),
          ),
        ],
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () => _showDetails(task),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  EmployeeAvatar(
                    name:
                        task['createdByName']?.toString() ??
                        task['createdByEmpId']?.toString() ??
                        taskId,
                    photo: task['createdByPhoto']?.toString(),
                    radius: 20,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          taskId,
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 15,
                            color: AppTheme.textPrimary,
                          ),
                        ),
                        if (vertical.isNotEmpty)
                          Text(
                            vertical,
                            style: const TextStyle(
                              fontSize: 12,
                              color: AppTheme.textSecondary,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: statusColor.withOpacity(0.12),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      status,
                      style: TextStyle(
                        color: statusColor,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
              if (description.isNotEmpty) ...[
                const SizedBox(height: 10),
                Text(
                  description,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 13,
                    color: AppTheme.textSecondary,
                    height: 1.3,
                  ),
                ),
              ],
              const SizedBox(height: 12),
              Row(
                children: [
                  if (endDate != null && endDate.isNotEmpty) ...[
                    const Icon(
                      Icons.calendar_today_rounded,
                      size: 13,
                      color: AppTheme.textTertiary,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      endDate.split('T').first,
                      style: const TextStyle(
                        fontSize: 11,
                        color: AppTheme.textTertiary,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                  const Spacer(),
                  if (_canManage && status == 'New')
                    TextButton.icon(
                      onPressed: () => _assignTask(task),
                      icon: const Icon(
                        Icons.person_add_alt_1_rounded,
                        size: 16,
                      ),
                      label: const Text('Assign'),
                      style: TextButton.styleFrom(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 6,
                        ),
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                    )
                  else
                    const Icon(
                      Icons.chevron_right_rounded,
                      color: AppTheme.textTertiary,
                      size: 20,
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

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
        leading: widget.onMenuPressed != null
            ? IconButton(
                tooltip: 'Modules',
                icon: const Icon(Icons.menu_rounded, color: Colors.white),
                onPressed: widget.onMenuPressed,
              )
            : const DashboardBackButton(color: Colors.white),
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
            child: Row(
              children: [
                OutlinedButton.icon(
                  onPressed: () => setState(() => _showFilters = !_showFilters),
                  icon: Icon(
                    _showFilters ? Icons.filter_list_off : Icons.filter_list,
                  ),
                  label: Text(
                    _activeFilterCount > 0
                        ? 'Filters ($_activeFilterCount)'
                        : 'Filters',
                  ),
                ),
                if (_activeFilterCount > 0) ...[
                  const SizedBox(width: 8),
                  TextButton(
                    onPressed: () {
                      setState(() {
                        _status = '';
                        _taskSource = '';
                        _taskType = '';
                        _vertical = '';
                        _subVertical = '';
                        _subVerticalOptions = [];
                        _projectNo.clear();
                        _workOrderNo.clear();
                        _tenderNo.clear();
                      });
                      _load(refresh: true);
                    },
                    child: const Text('Clear all'),
                  ),
                ],
              ],
            ),
          ),
          if (_showFilters)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
              child: Wrap(
                spacing: 12,
                runSpacing: 10,
                children: [
                  _filterDropdown(
                    label: 'Status',
                    value: _status,
                    options: const [
                      'New',
                      'Assigned',
                      'In Progress',
                      'Done',
                      'Suspended',
                      'Rejected',
                    ],
                    allLabel: 'All Statuses',
                    onChanged: (value) {
                      setState(() => _status = value ?? '');
                      _load(refresh: true);
                    },
                  ),
                  _filterDropdown(
                    label: 'Task Source',
                    value: _taskSource,
                    options: const [
                      'Accounting',
                      'Sales',
                      'IT',
                      'Project',
                      'Internal',
                      'Personal',
                    ],
                    allLabel: 'All Sources',
                    onChanged: (value) {
                      setState(() => _taskSource = value ?? '');
                      _load(refresh: true);
                    },
                  ),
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
                    searchable: true,
                  ),
                  _filterDropdown(
                    label: 'Sub-vertical',
                    value: _subVertical,
                    options: _subVerticalOptions,
                    allLabel: _vertical.isEmpty
                        ? 'Select a vertical first'
                        : 'All Sub-verticals',
                    enabled: _vertical.isNotEmpty,
                    searchable: true,
                    onChanged: (value) {
                      setState(() => _subVertical = value ?? '');
                      _load();
                    },
                  ),
                  _referenceFilter('Project No', _projectNo),
                  _referenceFilter('Work-Order No', _workOrderNo),
                  _referenceFilter('Tender No', _tenderNo),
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
                            onPressed: () => _load(refresh: true),
                            child: const Text('Retry'),
                          ),
                        ],
                      ),
                    ),
                  )
                : items.isEmpty
                ? const Center(child: Text('No tasks found'))
                : RefreshIndicator(
                    onRefresh: () => _load(refresh: true),
                    child: ListView.builder(
                      controller: _scrollController,
                      padding: const EdgeInsets.all(12),
                      itemCount: items.length + (_loadingMore ? 1 : 0),
                      itemBuilder: (context, index) {
                        if (index >= items.length) {
                          return const Padding(
                            padding: EdgeInsets.symmetric(vertical: 16),
                            child: Center(
                              child: CircularProgressIndicator(strokeWidth: 2),
                            ),
                          );
                        }
                        final task = items[index];
                        return _buildTaskCard(task);
                      },
                    ),
                  ),
          ),
        ],
      ),
    );
  }

  Widget _referenceFilter(String label, TextEditingController controller) =>
      SizedBox(
        width: (MediaQuery.sizeOf(context).width - 48) / 2,
        child: TextField(
          controller: controller,
          onChanged: _onReferenceChanged,
          style: const TextStyle(color: AppTheme.textPrimary, fontSize: 14),
          decoration: InputDecoration(
            labelText: label,
            isDense: true,
            filled: true,
            fillColor: AppTheme.surface,
            contentPadding: const EdgeInsets.symmetric(
              horizontal: 12,
              vertical: 14,
            ),
          ),
        ),
      );
}