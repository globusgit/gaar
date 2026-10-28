library mobile.features.employees.screens.employee_list_screen;

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:provider/provider.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/app_error.dart';
import 'package:mobile/core/widgets/app_loading.dart';
import 'package:mobile/core/widgets/empty_state.dart';
import 'package:mobile/features/employees/providers/employee_provider.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/widgets/record_actions.dart';

class EmployeeListScreen extends StatefulWidget {
  const EmployeeListScreen({super.key});

  @override
  State<EmployeeListScreen> createState() => _EmployeeListScreenState();
}

class _EmployeeListScreenState extends State<EmployeeListScreen> {
  final _searchCtrl = TextEditingController();
  String _search = '';

  Future<void> _createEmployee() async {
    final controllers = {
      for (final key in [
        'name',
        'employeeId',
        'phone',
        'email',
        'designation',
        'managerName',
      ])
        key: TextEditingController(),
    };
    final selected = <String>{};
    const modules = [
      'tenders',
      'work-orders',
      'payments',
      'receivables',
      'fund-request',
      'employees',
      'clients',
      'tasks',
      'reports',
    ];
    final formKey = GlobalKey<FormState>();
    var isManager = false;
    var saving = false;
    String? error;
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, refresh) => AlertDialog(
          title: const Text('New Employee'),
          content: SizedBox(
            width: 480,
            child: SingleChildScrollView(
              child: Form(
                key: formKey,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    for (final entry in {
                      'name': 'Full name',
                      'employeeId': 'Employee ID',
                      'phone': 'Phone',
                      'email': 'Email',
                      'designation': 'Designation',
                      'managerName': 'Manager name',
                    }.entries)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: TextFormField(
                          controller: controllers[entry.key],
                          decoration: InputDecoration(labelText: entry.value),
                          validator: (v) =>
                              [
                                    'name',
                                    'employeeId',
                                    'phone',
                                    'designation',
                                  ].contains(entry.key) &&
                                  (v == null || v.trim().isEmpty)
                              ? 'Required'
                              : null,
                        ),
                      ),
                    CheckboxListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text('This employee is a manager'),
                      value: isManager,
                      onChanged: (v) => refresh(() => isManager = v ?? false),
                    ),
                    const Align(
                      alignment: Alignment.centerLeft,
                      child: Text(
                        'Modules',
                        style: TextStyle(fontWeight: FontWeight.w600),
                      ),
                    ),
                    Wrap(
                      spacing: 4,
                      children: modules
                          .map(
                            (module) => FilterChip(
                              label: Text(module),
                              selected: selected.contains(module),
                              onSelected: (value) => refresh(() {
                                value
                                    ? selected.add(module)
                                    : selected.remove(module);
                              }),
                            ),
                          )
                          .toList(),
                    ),
                    if (error != null)
                      Align(
                        alignment: Alignment.centerLeft,
                        child: Text(
                          error!,
                          style: const TextStyle(color: AppTheme.danger),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: saving ? null : () => Navigator.pop(dialogContext),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: saving
                  ? null
                  : () async {
                      if (!formKey.currentState!.validate()) return;
                      refresh(() {
                        saving = true;
                        error = null;
                      });
                      try {
                        await context.read<ApiClient>().postMultipart(
                          '/api/employee',
                          fields: {
                            for (final entry in controllers.entries)
                              entry.key: entry.value.text.trim(),
                            'isManager': isManager.toString(),
                          },
                          repeatedFields: {'modules': selected.toList()},
                        );
                        if (dialogContext.mounted) Navigator.pop(dialogContext);
                        if (mounted)
                          await context.read<EmployeeProvider>().loadEmployees(
                            refresh: true,
                          );
                      } catch (e) {
                        refresh(() {
                          saving = false;
                          error = e.toString();
                        });
                      }
                    },
              child: saving
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Text('Create'),
            ),
          ],
        ),
      ),
    );
    for (final controller in controllers.values) {
      controller.dispose();
    }
  }

  Future<void> _openEmployee(dynamic employee) async {
    await showRecordDetails(
      context,
      employee.name,
      employee.toJson(),
      onEdit: () async {
        final saved = await showRecordForm(
          context,
          title: 'Edit Employee',
          endpoint: '/api/employee',
          recordId: employee.id,
          initialValues: employee.toJson(),
          fields: const [
            RecordField('name', 'Name', required: true),
            RecordField('phone', 'Phone'),
            RecordField('email', 'Email'),
            RecordField('designation', 'Designation'),
            RecordField('managerName', 'Manager name'),
            RecordField('status', 'Status'),
          ],
        );
        if (saved && mounted)
          await context.read<EmployeeProvider>().loadEmployees(refresh: true);
      },
      onDelete: () async {
        if (await deleteRecord(
              context,
              'employee',
              '/api/employee',
              employee.id,
            ) &&
            mounted)
          await context.read<EmployeeProvider>().loadEmployees(refresh: true);
      },
    );
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<EmployeeProvider>().loadEmployees(refresh: true);
    });
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Employees'),
        backgroundColor: AppTheme.employeeColor,
        elevation: 0,
        actions: [
          IconButton(
            onPressed: () =>
                context.read<EmployeeProvider>().loadEmployees(refresh: true),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _createEmployee,
        child: const Icon(Icons.add),
      ),
      body: Column(
        children: [
          Container(
            color: AppTheme.employeeColor,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: TextField(
              controller: _searchCtrl,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                hintText: 'Search employees...',
                hintStyle: TextStyle(color: Colors.white.withOpacity(0.6)),
                prefixIcon: Icon(
                  Icons.search,
                  color: Colors.white.withOpacity(0.7),
                ),
                filled: true,
                fillColor: Colors.white.withOpacity(0.15),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
                contentPadding: const EdgeInsets.symmetric(vertical: 12),
                suffixIcon: _search.isNotEmpty
                    ? IconButton(
                        icon: Icon(
                          Icons.clear,
                          color: Colors.white.withOpacity(0.7),
                        ),
                        onPressed: () {
                          _searchCtrl.clear();
                          setState(() => _search = '');
                        },
                      )
                    : null,
              ),
              onChanged: (v) => setState(() => _search = v),
            ),
          ),
          Expanded(
            child: Consumer<EmployeeProvider>(
              builder: (_, e, __) {
                if (e.loading && e.employees.isEmpty)
                  return const PageLoading();
                if (e.error != null && e.employees.isEmpty) {
                  return AppError(
                    message: e.error!,
                    onRetry: () => e.loadEmployees(refresh: true),
                  );
                }
                final filtered = e.employees
                    .where(
                      (emp) =>
                          _search.isEmpty ||
                          emp.name.toLowerCase().contains(
                            _search.toLowerCase(),
                          ) ||
                          emp.empId.toLowerCase().contains(
                            _search.toLowerCase(),
                          ) ||
                          emp.designation.toLowerCase().contains(
                            _search.toLowerCase(),
                          ),
                    )
                    .toList();
                if (filtered.isEmpty) {
                  return const EmptyState(
                    icon: Icons.people_outline_rounded,
                    title: 'No employees',
                    subtitle: 'Employees will appear here.',
                  );
                }
                return RefreshIndicator(
                  onRefresh: () => e.loadEmployees(refresh: true),
                  child: ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                    itemCount: filtered.length,
                    itemBuilder: (_, i) {
                      final emp = filtered[i];
                      final statusColor = _statusColor(emp.status);
                      final initials = emp.name.isNotEmpty
                          ? emp.name[0].toUpperCase()
                          : '?';
                      return Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        decoration: BoxDecoration(
                          color: AppTheme.surface,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: AppTheme.divider, width: 1),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withOpacity(0.03),
                              blurRadius: 8,
                              offset: const Offset(0, 2),
                            ),
                          ],
                        ),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(16),
                          onTap: () => _openEmployee(emp),
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Row(
                              children: [
                                CircleAvatar(
                                  radius: 24,
                                  backgroundColor: AppTheme.employeeColor
                                      .withOpacity(0.15),
                                  child: Text(
                                    initials,
                                    style: const TextStyle(
                                      color: AppTheme.employeeColor,
                                      fontSize: 18,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 14),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        emp.name,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                          fontSize: 14,
                                          color: AppTheme.textPrimary,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        emp.designation,
                                        style: const TextStyle(
                                          fontSize: 12,
                                          color: AppTheme.textSecondary,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        '${emp.empId} • ${emp.phone}',
                                        style: const TextStyle(
                                          fontSize: 11,
                                          color: AppTheme.textTertiary,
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
                                    emp.status,
                                    style: TextStyle(
                                      color: statusColor,
                                      fontSize: 10,
                                      fontWeight: FontWeight.w700,
                                    ),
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
              },
            ),
          ),
        ],
      ),
    );
  }

  Color _statusColor(String status) {
    switch (status.toLowerCase()) {
      case 'active':
        return AppTheme.success;
      case 'inactive':
        return AppTheme.danger;
      case 'on leave':
        return AppTheme.warning;
      default:
        return AppTheme.info;
    }
  }
}
