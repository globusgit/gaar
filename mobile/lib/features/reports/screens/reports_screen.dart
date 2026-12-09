import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
import 'package:mobile/core/widgets/searchable_dropdown_form_field.dart';
import 'package:mobile/features/reports/widgets/breakdown_pie_card.dart';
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

  static const _statuses = <String, List<String>>{
    'tenders': [
      'Draft',
      'Won',
      'Lost',
      'Disqualified',
      'Cancelled',
      'Waiting for Bid to Open',
    ],
    'work-orders': ['Active', 'Completed', 'On Hold', 'Cancelled'],
    'payments': ['Pending', 'Paid', 'Partial', 'Cancelled'],
    'receivables': ['Pending', 'Received', 'Partial', 'Overdue'],
    'fund-requests': ['Pending', 'Approved', 'Authorized', 'Rejected'],
    'tasks': [
      'New',
      'Assigned',
      'In Progress',
      'Done',
      'Suspended',
      'Rejected',
    ],
    'employees': ['Active', 'Inactive'],
  };

  static const _summaryFields = <String, List<(String, String)>>{
    'tenders': [
      ('Total Tenders', 'total'),
      ('Total Value', 'totalValue'),
      ('Won', 'won'),
      ('Lost', 'lost'),
      ('Disqualified', 'disqualified'),
      ('Cancelled', 'cancelled'),
      ('Draft', 'draft'),
      ('Total EMD', 'totalEMD'),
      ('Total BG', 'totalBG'),
    ],
    'work-orders': [
      ('Total Work Orders', 'total'),
      ('Total Value', 'totalValue'),
      ('Active', 'active'),
      ('Completed', 'completed'),
      ('On Hold', 'onHold'),
      ('Total BG', 'totalBG'),
    ],
    'payments': [
      ('Total Records', 'total'),
      ('Total Requested', 'totalRequested'),
      ('Total Paid', 'totalPaid'),
      ('Balance', 'totalBalance'),
      ('Pending', 'pending'),
      ('Paid', 'paid'),
      ('Approved', 'approved'),
      ('Authorized', 'authorized'),
    ],
    'receivables': [
      ('Total Records', 'total'),
      ('Total Receivable', 'totalReceivable'),
      ('Total Received', 'totalReceived'),
      ('Balance', 'totalBalance'),
      ('Pending', 'pending'),
      ('Received', 'received'),
      ('Partial', 'partial'),
    ],
    'fund-requests': [
      ('Total Requests', 'total'),
      ('Total Amount', 'totalAmount'),
      ('Pending', 'pending'),
      ('Approved', 'approved'),
      ('Authorized', 'authorized'),
    ],
    'tasks': [
      ('Total Tasks', 'total'),
      ('New', 'newTasks'),
      ('Assigned', 'assigned'),
      ('In Progress', 'inProgress'),
      ('Done', 'done'),
      ('Suspended', 'suspended'),
      ('Rejected', 'rejected'),
    ],
    'employees': [
      ('Total Employees', 'total'),
      ('Active', 'active'),
      ('Inactive', 'inactive'),
      ('Managers', 'managers'),
    ],
  };

  // These are the same report columns used by the web DataTable, in display order.
  static const _columns = <String, List<(String, String)>>{
    'tenders': [
      ('Tender No', 'tenderNo'),
      ('Description', 'description'),
      ('Vertical', 'vertical'),
      ('Sub-Vertical', 'subVertical'),
      ('Client', 'client'),
      ('Status', 'status'),
      ('Position', 'position'),
      ('Tender Value', 'tenderValue'),
      ('EMD', 'emdAmount'),
      ('BG', 'bgAmount'),
      ('Tender Date', 'tenderDate'),
      ('Submission Date', 'tenderSubmissionLastDate'),
    ],
    'work-orders': [
      ('WO No', 'woNo'),
      ('Title', 'woTitle'),
      ('Vertical', 'vertical'),
      ('Sub-Vertical', 'subVertical'),
      ('Client', 'client'),
      ('Status', 'status'),
      ('WO Value', 'woValue'),
      ('BG Amount', 'bgAmount'),
      ('WO Date', 'woDate'),
      ('Completion Date', 'projectCompletionDate'),
      ('Tender No', 'tenderNo'),
    ],
    'payments': [
      ('Request No', 'requestNo'),
      ('Description', 'description'),
      ('Vertical', 'vertical'),
      ('Sub-Vertical', 'subVertical'),
      ('Payment To', 'paymentTo'),
      ('Requested', 'requestAmount'),
      ('Paid', 'paidAmount'),
      ('Balance', 'balanceAmount'),
      ('Status', 'status'),
      ('Due Date', 'dueDate'),
      ('WO No', 'woNo'),
      ('Tender No', 'tenderNo'),
    ],
    'receivables': [
      ('Description', 'description'),
      ('Vertical', 'vertical'),
      ('Sub-Vertical', 'subVertical'),
      ('Payment From', 'paymentFrom'),
      ('Receivable', 'receivableAmount'),
      ('Received', 'receivedAmount'),
      ('Balance', 'balanceReceivableAmount'),
      ('Status', 'status'),
      ('Due Date', 'dueDate'),
      ('WO No', 'woNo'),
      ('Tender No', 'tenderNo'),
    ],
    'fund-requests': [
      ('FR No', 'frNo'),
      ('Description', 'description'),
      ('Vertical', 'vertical'),
      ('Sub-Vertical', 'subVertical'),
      ('Payment To', 'paymentTo'),
      ('Amount', 'amount'),
      ('Status', 'status'),
      ('Requested By', 'requestedBy'),
      ('Due Date', 'dueDate'),
      ('WO No', 'woNo'),
      ('Tender No', 'tenderNo'),
    ],
    'tasks': [
      ('Task ID', 'taskId'),
      ('Description', 'description'),
      ('Status', 'status'),
      ('Source', 'taskSource'),
      ('Vertical', 'taskVertical'),
      ('Task Type', 'taskType'),
      ('Created', 'createdAt'),
      ('End Date', 'endDate'),
    ],
    'employees': [
      ('Emp ID', 'empId'),
      ('Name', 'name'),
      ('Designation', 'designation'),
      ('Status', 'status'),
      ('Phone', 'phone'),
      ('Email', 'email'),
      ('Is Manager', 'isManager'),
      ('Joined', 'createdAt'),
    ],
  };

  static const _moneyFields = {
    'totalValue',
    'totalEMD',
    'totalBG',
    'totalRequested',
    'totalPaid',
    'totalBalance',
    'totalReceivable',
    'totalReceived',
    'totalAmount',
    'tenderValue',
    'emdAmount',
    'bgAmount',
    'woValue',
    'requestAmount',
    'paidAmount',
    'balanceAmount',
    'receivableAmount',
    'receivedAmount',
    'balanceReceivableAmount',
    'amount',
  };

  final _quickSearch = TextEditingController();
  String _module = '';
  String _period = 'weekly';
  String _statusFilter = '';
  String _vertical = '';
  String _subVertical = '';
  String _woNo = '';
  String _tenderNo = '';
  String? _startDate;
  String? _endDate;
  List<String> _verticals = [];
  List<String> _subVerticals = [];
  int _page = 1;
  int _limit = 50;
  List<Map<String, dynamic>> _data = [];
  Map<String, dynamic> _summary = {};
  // Pie chart data (same `breakdown` / `breakdownMeta` the web page uses).
  List<Map<String, dynamic>> _breakdown = [];
  Map<String, dynamic>? _breakdownMeta;
  String _pieMetric = '';
  int _total = 0;
  int _totalPages = 1;
  bool _loading = false;
  bool _hasRun = false;
  String? _error;
  int _requestId = 0;

  bool get _hasWorkOrderFilter =>
      const {'payments', 'receivables', 'fund-requests'}.contains(_module);
  bool get _hasTenderFilter => const {
    'work-orders',
    'payments',
    'receivables',
    'fund-requests',
  }.contains(_module);
  bool get _hasVerticalFilter => _module.isNotEmpty;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadVerticals());
  }

  @override
  void dispose() {
    _quickSearch.dispose();
    super.dispose();
  }

  Future<void> _loadVerticals() async {
    try {
      final response = await context.read<ApiClient>().get(
        '/api/system-list',
        query: {'listName': 'VERTICAL'},
      );
      final decoded = jsonDecode(response.body);
      final raw = decoded is Map ? decoded['data'] : null;
      final items = raw is List
          ? raw
                .map((item) => item is Map ? item['listItem'] : item)
                .whereType<Object>()
                .map((item) => item.toString())
                .toList()
          : <String>[];
      if (mounted) setState(() => _verticals = items);
    } catch (_) {
      // Keep the filter usable with the verticals already represented in reports.
    }
  }

  Future<void> _loadSubVerticals(String vertical) async {
    if (vertical.isEmpty) {
      setState(() {
        _subVertical = '';
        _subVerticals = [];
      });
      return;
    }
    try {
      final response = await context.read<ApiClient>().get(
        '/api/system-list',
        query: {'listName': vertical},
      );
      final decoded = jsonDecode(response.body);
      final raw = decoded is Map ? decoded['data'] : null;
      final items = raw is List
          ? raw
                .map((item) => item is Map ? item['listItem'] : item)
                .whereType<Object>()
                .map((item) => item.toString())
                .toList()
          : <String>[];
      if (mounted) setState(() => _subVerticals = items);
    } catch (_) {
      if (mounted) setState(() => _subVerticals = []);
    }
  }

  Future<void> _load() async {
    if (_module.isEmpty) return;
    if (_period == 'custom' && (_startDate == null || _endDate == null)) {
      setState(() => _error = 'Select both start and end dates.');
      return;
    }
    if (_period == 'custom' && _startDate!.compareTo(_endDate!) > 0) {
      setState(() => _error = 'The start date must be before the end date.');
      return;
    }
    final requestId = ++_requestId;
    setState(() {
      _loading = true;
      _hasRun = true;
      _error = null;
    });
    try {
      final response = await context.read<ApiClient>().get(
        '/api/reports',
        query: {
          'module': _module,
          'period': _period,
          'page': '$_page',
          'limit': '$_limit',
          if (_period == 'custom') 'startDate': _startDate!,
          if (_period == 'custom') 'endDate': _endDate!,
          if (_statusFilter.isNotEmpty) 'status': _statusFilter,
          if (_vertical.isNotEmpty) 'vertical': _vertical,
          if (_subVertical.isNotEmpty) 'subVertical': _subVertical,
          if (_hasWorkOrderFilter && _woNo.trim().isNotEmpty)
            'woNo': _woNo.trim(),
          if (_hasTenderFilter && _tenderNo.trim().isNotEmpty)
            'tenderNo': _tenderNo.trim(),
        },
      );
      final decoded = jsonDecode(response.body);
      if (decoded is! Map) {
        throw const FormatException('Unexpected report response.');
      }
      final data = decoded['data'];
      final rows = data is List
          ? data
                .whereType<Map>()
                .map((row) => Map<String, dynamic>.from(row))
                .toList()
          : <Map<String, dynamic>>[];
      final rawSummary = decoded['summary'];
      final rawBreakdown = decoded['breakdown'];
      final rawBreakdownMeta = decoded['breakdownMeta'];
      if (!mounted || requestId != _requestId) return;
      setState(() {
        _breakdown = rawBreakdown is List
            ? rawBreakdown
                  .whereType<Map>()
                  .map((row) => Map<String, dynamic>.from(row))
                  .toList()
            : <Map<String, dynamic>>[];
        _breakdownMeta = rawBreakdownMeta is Map
            ? Map<String, dynamic>.from(rawBreakdownMeta)
            : null;
        _data = rows;
        _summary = rawSummary is Map
            ? Map<String, dynamic>.from(rawSummary)
            : {};
        _total = (decoded['total'] as num?)?.toInt() ?? 0;
        _totalPages = (decoded['totalPages'] as num?)?.toInt() ?? 1;
      });
    } catch (error) {
      if (mounted && requestId == _requestId) {
        setState(() {
          _data = [];
          _summary = {};
          _breakdown = [];
          _breakdownMeta = null;
          _total = 0;
          _error = error.toString();
        });
      }
    } finally {
      if (mounted && requestId == _requestId) setState(() => _loading = false);
    }
  }

  void _selectModule(String? module) {
    if (module == null) return;
    setState(() {
      _module = module;
      _period = 'weekly';
      _statusFilter = '';
      _vertical = '';
      _subVertical = '';
      _subVerticals = [];
      _woNo = '';
      _tenderNo = '';
      _startDate = null;
      _endDate = null;
      _page = 1;
      _data = [];
      _summary = {};
      _breakdown = [];
      _breakdownMeta = null;
      _pieMetric = '';
      _total = 0;
      _hasRun = false;
      _error = null;
      _quickSearch.clear();
    });
  }

  Future<void> _pickDate(bool start) async {
    final initial =
        DateTime.tryParse(start ? _startDate ?? '' : _endDate ?? '') ??
        DateTime.now();
    final selected = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (selected == null) return;
    final value = DateFormat('yyyy-MM-dd').format(selected);
    setState(() {
      if (start) {
        _startDate = value;
      } else {
        _endDate = value;
      }
    });
  }

  String _value(dynamic value, {String? key}) {
    if (value == null || value == '') return '—';
    if (key != null && _moneyFields.contains(key) && value is num) {
      return '₹${NumberFormat('#,##0.##', 'en_IN').format(value)}';
    }
    if (key != null &&
        (key.toLowerCase().endsWith('date') || key.endsWith('At'))) {
      final date = value is DateTime
          ? value
          : DateTime.tryParse(value.toString());
      if (date != null) return DateFormat('dd/MM/yyyy').format(date.toLocal());
    }
    if (value is Map) {
      return value['number']?.toString() ??
          value['name']?.toString() ??
          value['title']?.toString() ??
          '—';
    }
    if (value is List) {
      return value
          .map(
            (item) => item is Map
                ? (item['name'] ?? item['empId'] ?? item['number'] ?? item)
                      .toString()
                : item.toString(),
          )
          .join(', ');
    }
    if (value is bool) return value ? 'Yes' : 'No';
    return value.toString();
  }

  String _csvCell(dynamic value, {required String key}) {
    final text = _value(value, key: key).replaceAll('"', '""');
    return '"$text"';
  }

  Future<void> _copyCsv(List<Map<String, dynamic>> rows) async {
    final columns = _columns[_module] ?? const <(String, String)>[];
    final lines = <String>[
      columns.map((column) => _csvCell(column.$1, key: column.$2)).join(','),
      ...rows.map(
        (row) => columns
            .map((column) => _csvCell(row[column.$2], key: column.$2))
            .join(','),
      ),
    ];
    await Clipboard.setData(ClipboardData(text: lines.join('\n')));
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Current report page copied as CSV.')),
      );
    }
  }

  List<Map<String, dynamic>> _visibleRows() {
    final query = _quickSearch.text.trim().toLowerCase();
    if (query.isEmpty) return _data;
    return _data
        .where(
          (row) => row.values.any(
            (value) => _value(value).toLowerCase().contains(query),
          ),
        )
        .toList();
  }

  @override
  Widget build(BuildContext context) {
    final columns = _columns[_module] ?? const <(String, String)>[];
    final visibleRows = _visibleRows();
    final statuses = _statuses[_module] ?? const <String>[];
    final summaryFields = _summaryFields[_module] ?? const <(String, String)>[];
    final highlights = <String>{
      'total',
      'totalValue',
      'totalRequested',
      'totalPaid',
      'totalReceivable',
      'totalReceived',
      'totalAmount',
      'totalTasks',
      'totalTenders',
      'totalWorkOrders',
      'totalRecords',
      'totalRequests',
      'totalEmployees',
    };

    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Reports'),
        backgroundColor: AppTheme.primary,
        actions: [
          IconButton(
            onPressed: _loading || !_hasRun ? null : _load,
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _sectionCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Report filters',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: _module.isEmpty ? null : _module,
                  decoration: const InputDecoration(labelText: 'Select module'),
                  items: _modules.entries
                      .map(
                        (entry) => DropdownMenuItem(
                          value: entry.key,
                          child: Text(entry.value),
                        ),
                      )
                      .toList(),
                  onChanged: _selectModule,
                ),
                if (_module.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    // Re-created per module so the shown value matches the
                    // weekly default that selecting a module resets to.
                    key: ValueKey('period-$_module'),
                    initialValue: _period,
                    decoration: const InputDecoration(
                      labelText: 'Reporting period',
                    ),
                    items: const [
                      DropdownMenuItem(value: 'weekly', child: Text('Weekly')),
                      DropdownMenuItem(
                        value: 'monthly',
                        child: Text('Monthly'),
                      ),
                      DropdownMenuItem(value: 'yearly', child: Text('Yearly')),
                      DropdownMenuItem(
                        value: 'custom',
                        child: Text('Custom dates'),
                      ),
                      DropdownMenuItem(value: 'all', child: Text('All time')),
                    ],
                    onChanged: (value) => setState(() {
                      _period = value ?? 'weekly';
                      _page = 1;
                    }),
                  ),
                  if (_period == 'custom') ...[
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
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
                  ],
                  if (_hasVerticalFilter) ...[
                    const SizedBox(height: 10),
                    SearchableDropdownFormField<String>(
                      initialValue: _vertical.isEmpty ? '' : _vertical,
                      decoration: const InputDecoration(labelText: 'Vertical'),
                      options: [
                        const SearchableDropdownOption(
                          value: '',
                          label: 'All verticals',
                        ),
                        ..._verticals.map(
                          (value) => SearchableDropdownOption(
                            value: value,
                            label: value,
                          ),
                        ),
                      ],
                      onChanged: (value) {
                        final selected = value ?? '';
                        setState(() {
                          _vertical = selected;
                          _subVertical = '';
                          _subVerticals = [];
                        });
                        if (selected.isNotEmpty) _loadSubVerticals(selected);
                      },
                    ),
                    const SizedBox(height: 10),
                    SearchableDropdownFormField<String>(
                      key: ValueKey('report-sub-vertical:$_subVertical'),
                      initialValue: _subVertical.isEmpty ? '' : _subVertical,
                      decoration: const InputDecoration(
                        labelText: 'Sub-vertical',
                      ),
                      options: [
                        SearchableDropdownOption(
                          value: '',
                          label: _vertical.isEmpty
                              ? 'Select vertical first'
                              : 'All sub-verticals',
                        ),
                        ..._subVerticals.map(
                          (value) => SearchableDropdownOption(
                            value: value,
                            label: value,
                          ),
                        ),
                      ],
                      enabled: _vertical.isNotEmpty,
                      onChanged: (value) =>
                          setState(() => _subVertical = value ?? ''),
                    ),
                  ],
                  if (statuses.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    DropdownButtonFormField<String>(
                      initialValue: _statusFilter,
                      decoration: const InputDecoration(labelText: 'Status'),
                      items: [
                        const DropdownMenuItem(
                          value: '',
                          child: Text('All statuses'),
                        ),
                        ...statuses.map(
                          (value) => DropdownMenuItem(
                            value: value,
                            child: Text(value),
                          ),
                        ),
                      ],
                      onChanged: (value) =>
                          setState(() => _statusFilter = value ?? ''),
                    ),
                  ],
                  if (_hasWorkOrderFilter || _hasTenderFilter) ...[
                    const SizedBox(height: 10),
                    if (_hasWorkOrderFilter)
                      TextFormField(
                        key: ValueKey('wo-$_module'),
                        initialValue: _woNo,
                        decoration: const InputDecoration(
                          labelText: 'Work order number',
                        ),
                        onChanged: (value) => _woNo = value,
                      ),
                    if (_hasTenderFilter) ...[
                      if (_hasWorkOrderFilter) const SizedBox(height: 10),
                      TextFormField(
                        key: ValueKey('tender-$_module'),
                        initialValue: _tenderNo,
                        decoration: const InputDecoration(
                          labelText: 'Tender number',
                        ),
                        onChanged: (value) => _tenderNo = value,
                      ),
                    ],
                  ],
                  const SizedBox(height: 14),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      onPressed: _loading
                          ? null
                          : () {
                              _page = 1;
                              _load();
                            },
                      icon: const Icon(Icons.bar_chart),
                      label: Text(_loading ? 'Loading report…' : 'Run report'),
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (!_hasRun && _module.isEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 24),
              child: _emptyPanel(
                Icons.insert_chart_outlined,
                'Generate a report',
                'Select a module, choose filters, then run the report.',
              ),
            ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: _sectionCard(
                child: Row(
                  children: [
                    const Icon(Icons.error_outline, color: AppTheme.danger),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _error!,
                        style: const TextStyle(color: AppTheme.danger),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()),
            ),
          if (_hasRun && !_loading && _error == null) ...[
            if (summaryFields.isNotEmpty) ...[
              const Padding(
                padding: EdgeInsets.only(top: 18, bottom: 8),
                child: Text(
                  'Summary',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                ),
              ),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  childAspectRatio: 1.62,
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                ),
                itemCount: summaryFields.length,
                itemBuilder: (context, index) {
                  final (label, key) = summaryFields[index];
                  final highlighted = highlights.contains(key);
                  return Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: highlighted
                          ? const Color(0xFFE6F9FC)
                          : AppTheme.surface,
                      border: Border.all(
                        color: highlighted
                            ? const Color(0xFFB6EAF2)
                            : AppTheme.divider,
                      ),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          label,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 11,
                            color: AppTheme.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          _value(_summary[key], key: key),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: highlighted
                                ? const Color(0xFF0E7490)
                                : AppTheme.textPrimary,
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ],
            if (_breakdownMeta != null) ...[
              const SizedBox(height: 14),
              BreakdownPieCard(
                data: _breakdown,
                meta: _breakdownMeta!,
                metricKey: _pieMetric,
                onMetricChange: (key) => setState(() => _pieMetric = key),
              ),
            ],
            const SizedBox(height: 18),
            _sectionCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          '${_modules[_module]} details',
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      IconButton(
                        onPressed: _data.isEmpty ? null : () => _copyCsv(_data),
                        tooltip: 'Copy current page as CSV',
                        icon: const Icon(Icons.file_download_outlined),
                      ),
                    ],
                  ),
                  Text(
                    '$_total records · Page $_page of $_totalPages',
                    style: const TextStyle(
                      fontSize: 12,
                      color: AppTheme.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _quickSearch,
                    onChanged: (_) => setState(() {}),
                    decoration: InputDecoration(
                      labelText: 'Search this page',
                      prefixIcon: const Icon(Icons.search),
                      suffixIcon: _quickSearch.text.isEmpty
                          ? null
                          : IconButton(
                              onPressed: () {
                                _quickSearch.clear();
                                setState(() {});
                              },
                              icon: const Icon(Icons.clear),
                            ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  DropdownButtonFormField<int>(
                    initialValue: _limit,
                    decoration: const InputDecoration(
                      labelText: 'Rows per page',
                    ),
                    items: const [25, 50, 100]
                        .map(
                          (value) => DropdownMenuItem(
                            value: value,
                            child: Text('$value rows'),
                          ),
                        )
                        .toList(),
                    onChanged: (value) {
                      if (value != null) {
                        setState(() {
                          _limit = value;
                          _page = 1;
                        });
                        _load();
                      }
                    },
                  ),
                  const SizedBox(height: 8),
                  if (_data.isEmpty)
                    _emptyPanel(
                      Icons.search_off,
                      'No records found',
                      'No ${_modules[_module]?.toLowerCase()} match the selected filters.',
                    )
                  else if (visibleRows.isEmpty)
                    _emptyPanel(
                      Icons.search_off,
                      'No matches on this page',
                      'Try a different search phrase or move to another page.',
                    )
                  else
                    for (final row in visibleRows) _recordCard(row, columns),
                  if (_total > 0) ...[
                    const Divider(height: 24),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'Page $_page of $_totalPages',
                          style: const TextStyle(color: AppTheme.textSecondary),
                        ),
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
                  ],
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _sectionCard({required Widget child}) => Container(
    padding: const EdgeInsets.all(14),
    decoration: BoxDecoration(
      color: AppTheme.surface,
      border: Border.all(color: AppTheme.divider),
      borderRadius: BorderRadius.circular(16),
    ),
    child: child,
  );

  Widget _emptyPanel(IconData icon, String title, String message) => Container(
    width: double.infinity,
    padding: const EdgeInsets.symmetric(vertical: 26, horizontal: 18),
    decoration: BoxDecoration(
      color: AppTheme.surfaceVariant,
      borderRadius: BorderRadius.circular(14),
    ),
    child: Column(
      children: [
        Icon(icon, color: AppTheme.primaryLight, size: 34),
        const SizedBox(height: 8),
        Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
        const SizedBox(height: 4),
        Text(
          message,
          textAlign: TextAlign.center,
          style: const TextStyle(color: AppTheme.textSecondary),
        ),
      ],
    ),
  );

  Widget _recordCard(Map<String, dynamic> row, List<(String, String)> columns) {
    final headline = columns.isNotEmpty
        ? _value(row[columns.first.$2], key: columns.first.$2)
        : 'Record';
    final status = row['status']?.toString();
    return Container(
      margin: const EdgeInsets.only(top: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppTheme.surface,
        border: Border.all(color: AppTheme.divider),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              if (_module == 'employees' &&
                  columns.isNotEmpty &&
                  columns.first.$2 == 'name') ...[
                EmployeeAvatar(
                  name: row['name']?.toString() ?? '',
                  photo: row['photo']?.toString(),
                  radius: 16,
                ),
                const SizedBox(width: 8),
              ],
              Expanded(
                child: Text(
                  headline,
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              if (status != null && status.isNotEmpty) _statusBadge(status),
            ],
          ),
          const Divider(height: 18),
          for (final (label, key) in columns.skip(1))
            Padding(
              padding: const EdgeInsets.only(bottom: 7),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    width: 112,
                    child: Text(
                      label,
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ),
                  Expanded(
                    child: _module == 'employees' && key == 'name'
                        ? Row(
                            children: [
                              EmployeeAvatar(
                                name: row['name']?.toString() ?? '',
                                photo: row['photo']?.toString(),
                                radius: 12,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  _value(row[key], key: key),
                                  style: const TextStyle(
                                    fontSize: 13,
                                    color: AppTheme.textPrimary,
                                  ),
                                ),
                              ),
                            ],
                          )
                        : Text(
                            _value(row[key], key: key),
                            style: const TextStyle(
                              fontSize: 13,
                              color: AppTheme.textPrimary,
                            ),
                          ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _statusBadge(String status) {
    final color = switch (status.toLowerCase()) {
      'won' ||
      'active' ||
      'completed' ||
      'paid' ||
      'received' ||
      'done' ||
      'approved' ||
      'authorized' => AppTheme.success,
      'lost' ||
      'rejected' ||
      'cancelled' ||
      'disqualified' ||
      'suspended' => AppTheme.danger,
      _ => AppTheme.warning,
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: .12),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        status,
        style: TextStyle(
          color: color,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}