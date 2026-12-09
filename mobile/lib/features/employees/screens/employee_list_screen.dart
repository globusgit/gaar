library mobile.features.employees.screens.employee_list_screen;

import 'dart:convert';
import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
import 'package:mobile/core/widgets/full_screen_form_page.dart';
import 'package:mobile/core/widgets/searchable_dropdown_form_field.dart';
import 'package:provider/provider.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/app_error.dart';
import 'package:mobile/core/widgets/app_loading.dart';
import 'package:mobile/core/widgets/empty_state.dart';
import 'package:mobile/features/employees/providers/employee_provider.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/widgets/record_actions.dart';
import 'package:mobile/features/auth/providers/auth_provider.dart';

const _employeeModules = <String, String>{
  'dashboard': 'Dashboard',
  'employees': 'Employees',
  'clients': 'Clients',
  'work-orders': 'Work Orders',
  'tasks': 'Tasks',
  'task-dashboard': 'Task Dashboard (Director only)',
  'tenders': 'Tenders',
  'reports': 'Reports',
  'fund-request': 'Fund Request',
  'payments': 'Payments',
  'receivables': 'Receivables',
  'organizations': 'Organizations',
  'users': 'Users',
  'settings': 'Settings',
  'master-lists': 'Master Lists',
  'system-settings': 'System Settings',
  'audit-logs': 'Audit Logs',
};

/// One selectable Reporting Manager (an employee or a user).
class _ManagerOption {
  const _ManagerOption({required this.name, this.subtitle = '', this.photo});

  final String name;
  final String subtitle;
  final String? photo;
}

/// Loads the people offered in the "Reporting manager" picker, using the same
/// data the web app uses:
///  * managersOnly (web Create and Edit pages): active employees marked as
///    managers -> GET /api/employee?isManager=true&activeOnly=true
///  * otherwise (no longer used by Create/Edit): active employees + users,
///    merged and de-duplicated by name -> GET /api/employee/search and
///    /api/user/search
/// Returns null when nothing could be loaded.
Future<List<_ManagerOption>?> _loadManagerOptions(
  ApiClient api,
  String? orgId, {
  required bool managersOnly,
}) async {
  Future<List<dynamic>?> fetch(String path, Map<String, String> query) async {
    try {
      final res = await api.get(
        path,
        query: {
          ...query,
          if (orgId != null && orgId.isNotEmpty) 'orgId': orgId,
        },
      );
      final decoded = jsonDecode(res.body);
      final data = decoded is Map ? decoded['data'] : decoded;
      return data is List ? data : <dynamic>[];
    } catch (_) {
      return null;
    }
  }

  String text(dynamic v) => v == null ? '' : v.toString().trim();
  String? photoOf(dynamic v) {
    final p = text(v);
    return p.isEmpty ? null : p;
  }

  final options = <_ManagerOption>[];
  final seen = <String>{};
  void add(_ManagerOption option) {
    if (option.name.isEmpty || !seen.add(option.name)) return;
    options.add(option);
  }

  if (managersOnly) {
    final employees = await fetch('/api/employee', {
      'limit': '200',
      'isManager': 'true',
      'activeOnly': 'true',
    });
    if (employees == null) return null;
    for (final e in employees.whereType<Map>()) {
      add(
        _ManagerOption(
          name: text(e['name']),
          subtitle: [
            text(e['empId']),
            text(e['designation']),
          ].where((v) => v.isNotEmpty).join(' • '),
          photo: photoOf(e['photo']),
        ),
      );
    }
    return options;
  }

  final results = await Future.wait([
    fetch('/api/employee/search', {'limit': '200', 'activeOnly': 'true'}),
    fetch('/api/user/search', {'limit': '200', 'activeOnly': 'true'}),
  ]);
  final employees = results[0];
  final users = results[1];
  if (employees == null && users == null) return null;
  for (final e in (employees ?? const <dynamic>[]).whereType<Map>()) {
    final username = [
      text(e['phone']),
      text(e['empId']),
      text(e['email']),
    ].firstWhere((v) => v.isNotEmpty, orElse: () => '');
    final role = text(e['designation']).isEmpty
        ? 'EMPLOYEE'
        : text(e['designation']);
    add(
      _ManagerOption(
        name: text(e['name']).isNotEmpty
            ? text(e['name'])
            : text(e['employeeName']),
        subtitle: '$username • $role',
        photo: photoOf(e['photo']),
      ),
    );
  }
  for (final u in (users ?? const <dynamic>[]).whereType<Map>()) {
    final username = [
      text(u['username']),
      text(u['phone']),
      text(u['email']),
    ].firstWhere((v) => v.isNotEmpty, orElse: () => '');
    final role = text(u['role']).isEmpty ? 'USER' : text(u['role']);
    add(
      _ManagerOption(
        name: text(u['employeeName']).isNotEmpty
            ? text(u['employeeName'])
            : text(u['name']),
        subtitle: '$username • $role',
        photo: photoOf(u['photo']),
      ),
    );
  }
  return options;
}

/// Searchable "Reporting manager" dropdown (search by name, ID, designation...).
/// The chosen manager's name is what gets saved, exactly like the old text field.
Widget _managerField({
  required Future<List<_ManagerOption>?> future,
  required String current,
  required bool saving,
  required ValueChanged<String?> onChanged,
  bool outlined = false,
}) {
  return FutureBuilder<List<_ManagerOption>?>(
    future: future,
    builder: (context, snapshot) {
      final loading = snapshot.connectionState != ConnectionState.done;
      final loaded = snapshot.data;
      final selected = current.trim();
      // Keep the current manager selectable even if the list does not
      // contain (or has not yet loaded) that person.
      final options = <_ManagerOption>[
        ...?loaded,
        if (selected.isNotEmpty &&
            !(loaded ?? const <_ManagerOption>[]).any(
              (o) => o.name == selected,
            ))
          _ManagerOption(name: selected),
      ];
      return SearchableDropdownFormField<String>(
        options: [
          for (final o in options)
            SearchableDropdownOption<String>(
              value: o.name,
              // Search matches the name and the ID / designation line.
              label: '${o.name} ${o.subtitle}',
              child: Row(
                children: [
                  EmployeeAvatar(name: o.name, photo: o.photo, radius: 14),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          o.name,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                        if (o.subtitle.isNotEmpty)
                          Text(
                            o.subtitle,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 11,
                              color: AppTheme.textSecondary,
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
        ],
        initialValue: selected.isEmpty ? null : selected,
        enabled: !loading && !saving,
        searchHint: 'Search manager...',
        decoration: InputDecoration(
          labelText: 'Reporting manager',
          border: outlined ? const OutlineInputBorder() : null,
          helperText: loading
              ? 'Loading managers...'
              : (loaded == null ? 'Could not load managers' : null),
        ),
        onChanged: onChanged,
      );
    },
  );
}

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
      for (final key in ['name', 'employeeId', 'phone', 'email', 'managerName'])
        key: TextEditingController(),
    };
    final selected = <String>{};
    // Same module list (and labels) as the web "Create Employee" page.
    final formKey = GlobalKey<FormState>();
    var isManager = false;
    var saving = false;
    String? error;

    // Designation dropdown (same master list the web app uses).
    String? designation;
    var designations = <String>[];
    var loadingDesignations = true;
    String? designationError;
    var dialogOpen = true;
    void Function(void Function())? dialogRefresh;

    // Employee photo (same field name the web app posts: "photo").
    Uint8List? photoBytes;
    String? photoName;
    String? photoContentType;
    String? photoError;

    const photoTypes = {
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'webp': 'image/webp',
      'gif': 'image/gif',
    };

    Future<void> loadDesignations() async {
      try {
        final orgId = context.read<AuthProvider>().orgId;
        final res = await context.read<ApiClient>().get(
          '/api/system-list',
          query: {
            'listName': 'Designation',
            if (orgId != null && orgId.isNotEmpty) 'orgId': orgId,
          },
        );
        final decoded = jsonDecode(res.body);
        var raw = decoded is Map ? decoded['data'] : null;
        if (raw is List && raw.isNotEmpty && raw.first is List) {
          raw = raw.first;
        }
        final items = <String>[];
        if (raw is List) {
          for (final item in raw) {
            final value = (item is Map ? item['listItem'] : item)?.toString();
            if (value != null && value.isNotEmpty && !items.contains(value)) {
              items.add(value);
            }
          }
        }
        designations = items;
        designationError = null;
      } catch (_) {
        designations = [];
        designationError = 'Could not load designations';
      }
      loadingDesignations = false;
      if (dialogOpen) dialogRefresh?.call(() {});
    }

    Future<void> pickPhoto() async {
      try {
        final file = await FilePicker.pickFile(type: FileType.image);
        if (file == null) return;
        final ext = file.name.contains('.')
            ? file.name.split('.').last.toLowerCase()
            : '';
        final type = photoTypes[ext];
        if (type == null) {
          dialogRefresh?.call(
            () => photoError = 'Photo must be a JPEG, PNG, WebP, or GIF image',
          );
          return;
        }
        final bytes = await file.readAsBytes();
        if (bytes.length > 5 * 1024 * 1024) {
          dialogRefresh?.call(
            () => photoError = 'Photo must be 5 MB or smaller',
          );
          return;
        }
        dialogRefresh?.call(() {
          photoBytes = bytes;
          photoName = file.name;
          photoContentType = type;
          photoError = null;
        });
      } catch (e) {
        dialogRefresh?.call(() => photoError = 'Could not select photo: $e');
      }
    }

    loadDesignations();

    // Reporting manager options (same list the web "Create Employee" page uses).
    final managersFuture = _loadManagerOptions(
      context.read<ApiClient>(),
      context.read<AuthProvider>().orgId,
      managersOnly: true,
    );

    await pushFullScreenForm<void>(
      context,
      (dialogContext) => StatefulBuilder(
        builder: (context, refresh) {
          dialogRefresh = refresh;
          return FullScreenFormPage(
            title: 'New Employee',
            busy: saving,
            content: SizedBox(
              width: double.infinity,
              child: SingleChildScrollView(
                child: Form(
                  key: formKey,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Row(
                        children: [
                          CircleAvatar(
                            radius: 36,
                            backgroundColor: AppTheme.divider,
                            backgroundImage: photoBytes != null
                                ? MemoryImage(photoBytes!)
                                : null,
                            child: photoBytes == null
                                ? const Icon(
                                    Icons.person_outline_rounded,
                                    size: 36,
                                    color: AppTheme.textTertiary,
                                  )
                                : null,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Employee Photo',
                                  style: TextStyle(fontWeight: FontWeight.w600),
                                ),
                                if (photoName != null)
                                  Text(
                                    photoName!,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: AppTheme.textSecondary,
                                    ),
                                  ),
                                Wrap(
                                  spacing: 4,
                                  children: [
                                    TextButton.icon(
                                      onPressed: saving ? null : pickPhoto,
                                      icon: const Icon(
                                        Icons.upload_rounded,
                                        size: 18,
                                      ),
                                      label: Text(
                                        photoBytes == null
                                            ? 'Choose'
                                            : 'Change',
                                      ),
                                    ),
                                    if (photoBytes != null)
                                      TextButton(
                                        onPressed: saving
                                            ? null
                                            : () => refresh(() {
                                                photoBytes = null;
                                                photoName = null;
                                                photoContentType = null;
                                                photoError = null;
                                              }),
                                        child: const Text('Remove'),
                                      ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      if (photoError != null)
                        Align(
                          alignment: Alignment.centerLeft,
                          child: Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: Text(
                              photoError!,
                              style: const TextStyle(
                                color: AppTheme.danger,
                                fontSize: 12,
                              ),
                            ),
                          ),
                        ),
                      const SizedBox(height: 8),
                      for (final entry in {
                        'name': 'Full name',
                        'employeeId': 'Employee ID',
                        'phone': 'Phone',
                        'email': 'Email',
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
                                    ].contains(entry.key) &&
                                    (v == null || v.trim().isEmpty)
                                ? 'Required'
                                : null,
                          ),
                        ),
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: DropdownButtonFormField<String>(
                          initialValue: designation,
                          isExpanded: true,
                          dropdownColor: AppTheme.surface,
                          style: const TextStyle(
                            color: AppTheme.textPrimary,
                            fontSize: 14,
                          ),
                          decoration: InputDecoration(
                            labelText: 'Designation',
                            helperText: loadingDesignations
                                ? 'Loading designations...'
                                : (designations.isEmpty
                                      ? (designationError ??
                                            'No designations available')
                                      : null),
                          ),
                          items: designations
                              .map(
                                (d) => DropdownMenuItem<String>(
                                  value: d,
                                  child: Text(
                                    d,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              )
                              .toList(),
                          onChanged: (loadingDesignations || saving)
                              ? null
                              : (v) => refresh(() {
                                  designation = v;
                                  // Task Dashboard is Director-only; drop it
                                  // when another designation is chosen.
                                  if (v != 'Director') {
                                    selected.remove('task-dashboard');
                                  }
                                }),
                          validator: (v) => (v == null || v.trim().isEmpty)
                              ? 'Required'
                              : null,
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: _managerField(
                          future: managersFuture,
                          current: controllers['managerName']!.text,
                          saving: saving,
                          onChanged: (v) => refresh(
                            () => controllers['managerName']!.text = v ?? '',
                          ),
                        ),
                      ),
                      CheckboxListTile(
                        contentPadding: EdgeInsets.zero,
                        title: const Text('Is manager'),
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
                        runSpacing: 4,
                        children: _employeeModules.keys
                            // Task Dashboard is only for the Director designation.
                            .where(
                              (module) =>
                                  module != 'task-dashboard' ||
                                  designation == 'Director',
                            )
                            .map(
                              (module) => FilterChip(
                                label: Text(
                                  _employeeModules[module] ?? module,
                                  style: TextStyle(
                                    color: selected.contains(module)
                                        ? Colors.white
                                        : AppTheme.textPrimary,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                selected: selected.contains(module),
                                selectedColor: AppTheme.primary,
                                backgroundColor: Colors.white,
                                checkmarkColor: Colors.white,
                                side: BorderSide(
                                  color: selected.contains(module)
                                      ? AppTheme.primary
                                      : AppTheme.divider,
                                ),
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
                              'designation': designation ?? '',
                              'isManager': isManager.toString(),
                            },
                            repeatedFields: {'modules': selected.toList()},
                            files: {
                              if (photoBytes != null)
                                'photo': [
                                  MultipartUploadFile(
                                    fileName: photoName ?? 'photo.jpg',
                                    bytes: photoBytes!,
                                    contentType: photoContentType,
                                  ),
                                ],
                            },
                          );
                          if (dialogContext.mounted)
                            Navigator.pop(dialogContext);
                          if (mounted)
                            await context
                                .read<EmployeeProvider>()
                                .loadEmployees(refresh: true);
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
          );
        },
      ),
    );
    dialogOpen = false;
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
        final controllers = {
          for (final field in [
            'name',
            'phone',
            'email',
            'designation',
            'managerName',
          ])
            field: TextEditingController(
              text: employee.toJson()[field]?.toString() ?? '',
            ),
          // Employee ID: same field the web edit page sends as "employeeId".
          'employeeId': TextEditingController(text: employee.empId),
        };
        final rawModules = employee.raw['modules'];
        final selectedModules = rawModules is List
            ? rawModules.whereType<String>().toSet()
            : <String>{};
        final formKey = GlobalKey<FormState>();
        var isManager = employee.isManager;
        var saving = false;
        String? error;

        // Designation dropdown options (same master list the web app uses).
        // Resolves to null if the list could not be loaded.
        final Future<List<String>?> designationsFuture = () async {
          try {
            final orgId = context.read<AuthProvider>().orgId;
            final res = await context.read<ApiClient>().get(
              '/api/system-list',
              query: {
                'listName': 'Designation',
                if (orgId != null && orgId.isNotEmpty) 'orgId': orgId,
              },
            );
            final decoded = jsonDecode(res.body);
            var raw = decoded is Map ? decoded['data'] : null;
            if (raw is List && raw.isNotEmpty && raw.first is List) {
              raw = raw.first;
            }
            final items = <String>[];
            if (raw is List) {
              for (final item in raw) {
                final value = (item is Map ? item['listItem'] : item)
                    ?.toString();
                if (value != null &&
                    value.isNotEmpty &&
                    !items.contains(value)) {
                  items.add(value);
                }
              }
            }
            return items;
          } catch (_) {
            return null;
          }
        }();

        // Reporting manager options: only active employees marked as manager
        // (same list the web "Create" and "Edit Employee" pages use).
        final managersFuture = _loadManagerOptions(
          context.read<ApiClient>(),
          context.read<AuthProvider>().orgId,
          managersOnly: true,
        );

        // Employee photo (same field name the web edit page posts: "photo").
        // Only sent when a new photo is chosen; otherwise the current one is kept.
        Uint8List? photoBytes;
        String? photoName;
        String? photoContentType;
        String? photoError;

        const photoTypes = {
          'jpg': 'image/jpeg',
          'jpeg': 'image/jpeg',
          'png': 'image/png',
          'webp': 'image/webp',
          'gif': 'image/gif',
        };

        Future<void> pickPhoto(void Function(void Function()) refresh) async {
          try {
            final file = await FilePicker.pickFile(type: FileType.image);
            if (file == null) return;
            final ext = file.name.contains('.')
                ? file.name.split('.').last.toLowerCase()
                : '';
            final type = photoTypes[ext];
            if (type == null) {
              refresh(
                () => photoError =
                    'Photo must be a JPEG, PNG, WebP, or GIF image',
              );
              return;
            }
            final bytes = await file.readAsBytes();
            if (bytes.length > 5 * 1024 * 1024) {
              refresh(() => photoError = 'Photo must be 5 MB or smaller');
              return;
            }
            refresh(() {
              photoBytes = bytes;
              photoName = file.name;
              photoContentType = type;
              photoError = null;
            });
          } catch (e) {
            refresh(() => photoError = 'Could not select photo: $e');
          }
        }

        final saved = await pushFullScreenForm<bool>(
          context,
          (dialogContext) => StatefulBuilder(
            builder: (context, refresh) => FullScreenFormPage(
              title: 'Edit Employee',
              busy: saving,
              content: SizedBox(
                width: double.infinity,
                child: SingleChildScrollView(
                  child: Form(
                    key: formKey,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Row(
                          children: [
                            // New photo preview, or the employee's current photo.
                            photoBytes != null
                                ? CircleAvatar(
                                    radius: 36,
                                    backgroundColor: AppTheme.divider,
                                    backgroundImage: MemoryImage(photoBytes!),
                                  )
                                : EmployeeAvatar(
                                    name: employee.name,
                                    photo: employee.photo,
                                    radius: 36,
                                  ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Text(
                                    'Employee Photo',
                                    style: TextStyle(
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  if (photoName != null)
                                    Text(
                                      photoName!,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 12,
                                        color: AppTheme.textSecondary,
                                      ),
                                    ),
                                  Wrap(
                                    spacing: 4,
                                    children: [
                                      TextButton.icon(
                                        onPressed: saving
                                            ? null
                                            : () => pickPhoto(refresh),
                                        icon: const Icon(
                                          Icons.upload_rounded,
                                          size: 18,
                                        ),
                                        label: const Text('Change'),
                                      ),
                                      if (photoBytes != null)
                                        TextButton(
                                          onPressed: saving
                                              ? null
                                              : () => refresh(() {
                                                  photoBytes = null;
                                                  photoName = null;
                                                  photoContentType = null;
                                                  photoError = null;
                                                }),
                                          child: const Text('Undo'),
                                        ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        if (photoError != null)
                          Align(
                            alignment: Alignment.centerLeft,
                            child: Padding(
                              padding: const EdgeInsets.only(bottom: 8),
                              child: Text(
                                photoError!,
                                style: const TextStyle(
                                  color: AppTheme.danger,
                                  fontSize: 12,
                                ),
                              ),
                            ),
                          ),
                        const SizedBox(height: 8),
                        for (final entry in {
                          'name': 'Name',
                          'employeeId': 'Employee ID',
                          'phone': 'Phone',
                          'email': 'Email',
                          'designation': 'Designation',
                        }.entries)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: entry.key == 'designation'
                                ? FutureBuilder<List<String>?>(
                                    future: designationsFuture,
                                    builder: (context, snapshot) {
                                      final loading =
                                          snapshot.connectionState !=
                                          ConnectionState.done;
                                      final loaded = snapshot.data;
                                      final current =
                                          controllers['designation']!.text
                                              .trim();
                                      // Keep the current value selectable even if
                                      // it is not (or not yet) in the master list.
                                      final options = <String>[
                                        ...?loaded,
                                        if (current.isNotEmpty &&
                                            !(loaded ?? const <String>[])
                                                .contains(current))
                                          current,
                                      ];
                                      return DropdownButtonFormField<String>(
                                        initialValue: current.isEmpty
                                            ? null
                                            : current,
                                        isExpanded: true,
                                        dropdownColor: AppTheme.surface,
                                        style: const TextStyle(
                                          color: AppTheme.textPrimary,
                                          fontSize: 14,
                                        ),
                                        decoration: InputDecoration(
                                          labelText: entry.value,
                                          border: const OutlineInputBorder(),
                                          helperText: loading
                                              ? 'Loading designations...'
                                              : (loaded == null
                                                    ? 'Could not load designations'
                                                    : null),
                                        ),
                                        items: options
                                            .map(
                                              (d) => DropdownMenuItem<String>(
                                                value: d,
                                                child: Text(
                                                  d,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                ),
                                              ),
                                            )
                                            .toList(),
                                        onChanged: (loading || saving)
                                            ? null
                                            : (v) => refresh(() {
                                                controllers['designation']!
                                                        .text =
                                                    v ?? '';
                                                // Task Dashboard is Director-only;
                                                // drop it for any other designation.
                                                if (v != 'Director') {
                                                  selectedModules.remove(
                                                    'task-dashboard',
                                                  );
                                                }
                                              }),
                                      );
                                    },
                                  )
                                : TextFormField(
                              controller: controllers[entry.key],
                              decoration: InputDecoration(
                                labelText: entry.value,
                                border: const OutlineInputBorder(),
                              ),
                              validator:
                                  (entry.key == 'name' ||
                                      entry.key == 'employeeId')
                                  ? (value) =>
                                        value == null || value.trim().isEmpty
                                        ? 'Required'
                                        : null
                                  : null,
                              onChanged: entry.key == 'designation'
                                  ? (value) {
                                      refresh(() {
                                        if (value != 'Director') {
                                          selectedModules.remove(
                                            'task-dashboard',
                                          );
                                        }
                                      });
                                    }
                                  : null,
                            ),
                          ),
                        Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: _managerField(
                            future: managersFuture,
                            current: controllers['managerName']!.text,
                            saving: saving,
                            outlined: true,
                            onChanged: (v) => refresh(
                              () => controllers['managerName']!.text = v ?? '',
                            ),
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: TextFormField(
                            initialValue: employee.status,
                            readOnly: true,
                            decoration: const InputDecoration(
                              labelText: 'Status',
                              border: OutlineInputBorder(),
                            ),
                          ),
                        ),
                        CheckboxListTile(
                          contentPadding: EdgeInsets.zero,
                          title: const Text('Is manager'),
                          value: isManager,
                          onChanged: saving
                              ? null
                              : (value) =>
                                    refresh(() => isManager = value ?? false),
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
                          runSpacing: 4,
                          children: _employeeModules.keys
                              .where(
                                (module) =>
                                    module != 'task-dashboard' ||
                                    controllers['designation']!.text.trim() ==
                                        'Director',
                              )
                              .map(
                                (module) => FilterChip(
                                  label: Text(
                                    _employeeModules[module] ?? module,
                                    style: TextStyle(
                                      color: selectedModules.contains(module)
                                          ? Colors.white
                                          : AppTheme.textPrimary,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  selected: selectedModules.contains(module),
                                  selectedColor: AppTheme.primary,
                                  backgroundColor: Colors.white,
                                  checkmarkColor: Colors.white,
                                  side: BorderSide(
                                    color: selectedModules.contains(module)
                                        ? AppTheme.primary
                                        : AppTheme.divider,
                                  ),
                                  onSelected: saving
                                      ? null
                                      : (value) => refresh(() {
                                          value
                                              ? selectedModules.add(module)
                                              : selectedModules.remove(module);
                                        }),
                                ),
                              )
                              .toList(),
                        ),
                        if (error != null)
                          Align(
                            alignment: Alignment.centerLeft,
                            child: Padding(
                              padding: const EdgeInsets.only(top: 8),
                              child: Text(
                                error!,
                                style: const TextStyle(color: AppTheme.danger),
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
              actions: [
                TextButton(
                  onPressed: saving
                      ? null
                      : () => Navigator.pop(dialogContext, false),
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
                            final fields = {
                              for (final entry in controllers.entries)
                                entry.key: entry.value.text.trim(),
                              'isManager': isManager.toString(),
                              if (selectedModules.isEmpty) 'modules': '',
                            };
                            await context.read<ApiClient>().putMultipart(
                              '/api/employee/${employee.id}',
                              fields: fields,
                              repeatedFields: {
                                'modules': selectedModules.toList(),
                              },
                              files: {
                                if (photoBytes != null)
                                  'photo': [
                                    MultipartUploadFile(
                                      fileName: photoName ?? 'photo.jpg',
                                      bytes: photoBytes!,
                                      contentType: photoContentType,
                                    ),
                                  ],
                              },
                            );
                            if (dialogContext.mounted) {
                              Navigator.pop(dialogContext, true);
                            }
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
                      : const Text('Save'),
                ),
              ],
            ),
          ),
        );
        for (final controller in controllers.values) {
          controller.dispose();
        }
        if (saved == true && mounted)
          await context.read<EmployeeProvider>().loadEmployees(refresh: true);
      },
    );
  }

  final _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<EmployeeProvider>().loadEmployees(
        refresh: true,
        search: _search,
      );
    });
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final maxScroll = _scrollController.position.maxScrollExtent;
    final currentScroll = _scrollController.position.pixels;
    if (currentScroll >= maxScroll - 200) {
      context.read<EmployeeProvider>().loadMore();
    }
  }

  void _onSearchChanged(String value) {
    setState(() => _search = value);
    context.read<EmployeeProvider>().loadEmployees(
      refresh: true,
      search: value,
    );
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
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
            onPressed: () => context.read<EmployeeProvider>().loadEmployees(
              refresh: true,
              search: _search,
            ),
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
                          _onSearchChanged('');
                        },
                      )
                    : null,
              ),
              onChanged: _onSearchChanged,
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
                    onRetry: () =>
                        e.loadEmployees(refresh: true, search: _search),
                  );
                }
                final list = e.employees;
                if (list.isEmpty) {
                  return const EmptyState(
                    icon: Icons.people_outline_rounded,
                    title: 'No employees',
                    subtitle: 'Employees will appear here.',
                  );
                }
                return RefreshIndicator(
                  onRefresh: () =>
                      e.loadEmployees(refresh: true, search: _search),
                  child: ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                    itemCount: list.length,
                    itemBuilder: (_, i) {
                      final emp = list[i];
                      final statusColor = _statusColor(emp.status);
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
                                EmployeeAvatar(
                                  name: emp.name,
                                  photo: emp.photo,
                                  radius: 24,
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