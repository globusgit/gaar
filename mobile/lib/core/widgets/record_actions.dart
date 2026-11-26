import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/utils/date_utils.dart';
import 'package:mobile/core/widgets/date_time_picker_text_form_field.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
import 'package:mobile/core/widgets/searchable_dropdown_form_field.dart';
import 'package:provider/provider.dart';

class RecordField {
  final String key;
  final String label;
  final bool required;
  final bool multiline;
  final bool numeric;
  final bool commaSeparated;
  final List<String>? staticOptions;
  final String? systemListName;
  final String? entityEndpoint;
  final String? optionLabelKey;

  bool get isDateField =>
      key.toLowerCase().contains('date') ||
      label.toLowerCase().contains('date');
  bool get isTimeField =>
      key.toLowerCase().contains('time') ||
      label.toLowerCase().contains('time');

  const RecordField(
    this.key,
    this.label, {
    this.required = false,
    this.multiline = false,
    this.numeric = false,
    this.commaSeparated = false,
    this.staticOptions,
    this.systemListName,
    this.entityEndpoint,
    this.optionLabelKey,
  });
}

Future<bool> showRecordForm(
  BuildContext context, {
  required String title,
  required String endpoint,
  required List<RecordField> fields,
  String? recordId,
  Map<String, dynamic> initialValues = const {},
}) async {
  final controllers = {
    for (final field in fields)
      field.key: TextEditingController(
        text: initialValues[field.key]?.toString() ?? '',
      ),
  };
  final optionsMap = <String, List<String>>{};
  final employeePhotosMap = <String, Map<String, String?>>{};
  final formKey = GlobalKey<FormState>();
  var saving = false;
  var loadingOptions = true;
  String? error;

  Future<void> loadOptionsForField(
    ApiClient client,
    RecordField field,
    void Function(void Function()) refresh,
  ) async {
    try {
      if (field.staticOptions != null && field.staticOptions!.isNotEmpty) {
        optionsMap[field.key] = field.staticOptions!;
        return;
      }
      if (field.systemListName != null && field.systemListName!.isNotEmpty) {
        final res = await client.get(
          '/api/system-list',
          query: {'listName': field.systemListName!},
        );
        final decoded = jsonDecode(res.body);
        final raw = decoded is Map ? decoded['data'] : null;
        if (raw is List) {
          final items = raw
              .map((item) => item is Map ? item['listItem'] : item)
              .whereType<Object>()
              .map((item) => item.toString())
              .where((item) => item.isNotEmpty)
              .toList();
          optionsMap[field.key] = items;
        }
        return;
      }
      if (field.entityEndpoint != null && field.entityEndpoint!.isNotEmpty) {
        final res = await client.get(
          field.entityEndpoint!,
          query: {'limit': '100'},
        );
        final decoded = jsonDecode(res.body);
        final raw = decoded is List
            ? decoded
            : (decoded is Map ? decoded['data'] : null);
        if (raw is List) {
          final labelKey = field.optionLabelKey;
          if (field.entityEndpoint!.startsWith('/api/employee')) {
            final photos = <String, String?>{};
            for (final item in raw.whereType<Map>()) {
              final name = item[labelKey ?? 'name']?.toString();
              if (name != null && name.isNotEmpty) {
                photos[name] = item['photo']?.toString();
              }
            }
            employeePhotosMap[field.key] = photos;
          }
          final items = raw
              .map((item) {
                if (item is Map) {
                  if (labelKey != null && item[labelKey] != null) {
                    return item[labelKey].toString();
                  }
                  return (item['client'] ??
                          item['name'] ??
                          item['country'] ??
                          item['state'] ??
                          item['woNo'] ??
                          item['tenderNo'] ??
                          item['empId'] ??
                          item['username'])
                      ?.toString();
                }
                return item?.toString();
              })
              .whereType<String>()
              .where((item) => item.isNotEmpty)
              .toSet()
              .toList();
          optionsMap[field.key] = items;
        }
      }
    } catch (_) {}
  }

  final submitted = await showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (dialogContext) => StatefulBuilder(
      builder: (context, refresh) {
        if (loadingOptions) {
          loadingOptions = false;
          final client = context.read<ApiClient>();
          Future.wait(
            fields.map((f) => loadOptionsForField(client, f, refresh)),
          ).then((_) {
            final vertVal =
                (controllers['vertical']?.text.trim().isNotEmpty == true)
                ? controllers['vertical']!.text.trim()
                : controllers['taskVertical']?.text.trim();
            if (vertVal != null && vertVal.isNotEmpty) {
              client.get('/api/system-list', query: {'listName': vertVal}).then(
                (res) {
                  try {
                    final decoded = jsonDecode(res.body);
                    final raw = decoded is Map ? decoded['data'] : null;
                    if (raw is List) {
                      final subItems = raw
                          .map((item) => item is Map ? item['listItem'] : item)
                          .whereType<Object>()
                          .map((item) => item.toString())
                          .where((item) => item.isNotEmpty)
                          .toList();
                      refresh(() {
                        optionsMap['subVertical'] = subItems;
                        optionsMap['subTaskType'] = subItems;
                      });
                    }
                  } catch (_) {}
                },
              );
            }

            final countryVal = controllers['country']?.text.trim();
            if (countryVal != null && countryVal.isNotEmpty) {
              client
                  .get(
                    '/api/country-info/states',
                    query: {'country': countryVal},
                  )
                  .then((res) {
                    try {
                      final decoded = jsonDecode(res.body);
                      if (decoded is List) {
                        final stateItems = decoded
                            .map(
                              (item) => item is Map
                                  ? (item['state'] ?? item['name'])
                                  : item,
                            )
                            .whereType<Object>()
                            .map((item) => item.toString())
                            .where((item) => item.isNotEmpty)
                            .toList();
                        refresh(() {
                          optionsMap['state'] = stateItems;
                        });
                      }
                    } catch (_) {}
                  });
            }
            if (dialogContext.mounted) refresh(() {});
          });
        }

        final screenSize = MediaQuery.sizeOf(context);
        return AlertDialog(
          insetPadding: EdgeInsets.symmetric(
            horizontal: screenSize.width < 600 ? 12 : 40,
            vertical: screenSize.height < 700 ? 12 : 24,
          ),
          constraints: BoxConstraints(
            maxWidth: 560,
            maxHeight: screenSize.height * .94,
          ),
          title: Text(title),
          content: SizedBox(
            width: screenSize.width < 600 ? screenSize.width : 480,
            child: SingleChildScrollView(
              padding: const EdgeInsets.only(top: 8),
              child: Form(
                key: formKey,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    for (final field in fields)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: Builder(
                          builder: (context) {
                            final fieldOptions =
                                optionsMap[field.key] ?? field.staticOptions;
                            final hasDropdown =
                                fieldOptions != null && fieldOptions.isNotEmpty;

                            if (hasDropdown) {
                              final currentValue = controllers[field.key]!.text
                                  .trim();
                              final dropdownItems = <String>{
                                if (currentValue.isNotEmpty) currentValue,
                                ...fieldOptions,
                              }.toList();

                              return SearchableDropdownFormField<String>(
                                key: ValueKey('${field.key}:$currentValue'),
                                initialValue: currentValue.isEmpty
                                    ? ''
                                    : currentValue,
                                decoration: InputDecoration(
                                  filled: true,
                                  fillColor: AppTheme.surface,
                                  labelText: field.required
                                      ? '${field.label} *'
                                      : field.label,
                                  hintText: 'Select ${field.label}...',
                                  border: const OutlineInputBorder(),
                                ),
                                options: [
                                  SearchableDropdownOption<String>(
                                    value: '',
                                    label: 'Select ${field.label}...',
                                  ),
                                  ...dropdownItems.map((opt) {
                                    final isEmployeeField =
                                        field.entityEndpoint?.startsWith(
                                          '/api/employee',
                                        ) ==
                                        true;
                                    return SearchableDropdownOption<String>(
                                      value: opt,
                                      label: opt,
                                      child: isEmployeeField
                                          ? Row(
                                              mainAxisSize: MainAxisSize.min,
                                              children: [
                                                EmployeeAvatar(
                                                  name: opt,
                                                  photo:
                                                      employeePhotosMap[field
                                                          .key]?[opt],
                                                  radius: 12,
                                                ),
                                                const SizedBox(width: 8),
                                                Text(
                                                  opt,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                ),
                                              ],
                                            )
                                          : Text(
                                              opt,
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                    );
                                  }),
                                ],
                                onChanged: (val) {
                                  controllers[field.key]!.text = val ?? '';
                                  final client = context.read<ApiClient>();

                                  // Dynamic cascading for Vertical -> Sub-Vertical
                                  if (field.key == 'vertical' ||
                                      field.key == 'taskVertical') {
                                    final selectedVertical = val ?? '';
                                    if (controllers['subVertical'] != null) {
                                      controllers['subVertical']!.text = '';
                                    }
                                    if (controllers['subTaskType'] != null) {
                                      controllers['subTaskType']!.text = '';
                                    }
                                    optionsMap['subVertical'] = [];
                                    optionsMap['subTaskType'] = [];
                                    refresh(() {});

                                    if (selectedVertical.isNotEmpty) {
                                      client
                                          .get(
                                            '/api/system-list',
                                            query: {
                                              'listName': selectedVertical,
                                            },
                                          )
                                          .then((res) {
                                            try {
                                              final decoded = jsonDecode(
                                                res.body,
                                              );
                                              final raw = decoded is Map
                                                  ? decoded['data']
                                                  : null;
                                              if (raw is List) {
                                                final subItems = raw
                                                    .map(
                                                      (item) => item is Map
                                                          ? item['listItem']
                                                          : item,
                                                    )
                                                    .whereType<Object>()
                                                    .map(
                                                      (item) => item.toString(),
                                                    )
                                                    .where(
                                                      (item) => item.isNotEmpty,
                                                    )
                                                    .toList();
                                                refresh(() {
                                                  optionsMap['subVertical'] =
                                                      subItems;
                                                  optionsMap['subTaskType'] =
                                                      subItems;
                                                });
                                              }
                                            } catch (_) {}
                                          });
                                    }
                                  }

                                  // Dynamic cascading for Country -> State
                                  if (field.key == 'country') {
                                    final selectedCountry = val ?? '';
                                    if (controllers['state'] != null) {
                                      controllers['state']!.text = '';
                                    }
                                    optionsMap['state'] = [];
                                    refresh(() {});

                                    if (selectedCountry.isNotEmpty) {
                                      client
                                          .get(
                                            '/api/country-info/states',
                                            query: {'country': selectedCountry},
                                          )
                                          .then((res) {
                                            try {
                                              final decoded = jsonDecode(
                                                res.body,
                                              );
                                              if (decoded is List) {
                                                final stateItems = decoded
                                                    .map(
                                                      (item) => item is Map
                                                          ? (item['state'] ??
                                                                item['name'])
                                                          : item,
                                                    )
                                                    .whereType<Object>()
                                                    .map(
                                                      (item) => item.toString(),
                                                    )
                                                    .where(
                                                      (item) => item.isNotEmpty,
                                                    )
                                                    .toList();
                                                refresh(() {
                                                  optionsMap['state'] =
                                                      stateItems;
                                                });
                                              }
                                            } catch (_) {}
                                          });
                                    }
                                  }
                                },
                                validator: (value) {
                                  final text =
                                      value?.trim() ??
                                      controllers[field.key]!.text.trim();
                                  if (field.required && text.isEmpty)
                                    return 'Required';
                                  return null;
                                },
                              );
                            }

                            String? validateField(String? value) {
                              final text = value?.trim() ?? '';
                              if (field.required && text.isEmpty) {
                                return 'Required';
                              }
                              if (field.numeric &&
                                  text.isNotEmpty &&
                                  double.tryParse(text) == null) {
                                return 'Enter a valid number';
                              }
                              return null;
                            }

                            final label = field.required
                                ? '${field.label} *'
                                : field.label;
                            final decoration = InputDecoration(
                              filled: true,
                              fillColor: AppTheme.surface,
                              labelText: label,
                              border: const OutlineInputBorder(),
                            );

                            if (field.isDateField || field.isTimeField) {
                              return DateTimePickerTextFormField(
                                controller: controllers[field.key]!,
                                labelText: label,
                                type: field.isDateField
                                    ? PickerFieldType.date
                                    : PickerFieldType.time,
                                decoration: decoration,
                                style: const TextStyle(
                                  color: AppTheme.textPrimary,
                                ),
                                cursorColor: AppTheme.primary,
                                validator: validateField,
                              );
                            }

                            return TextFormField(
                              controller: controllers[field.key],
                              style: const TextStyle(
                                color: AppTheme.textPrimary,
                              ),
                              cursorColor: AppTheme.primary,
                              maxLines: field.multiline ? 3 : 1,
                              keyboardType: field.numeric
                                  ? const TextInputType.numberWithOptions(
                                      decimal: true,
                                    )
                                  : TextInputType.text,
                              decoration: decoration,
                              validator: validateField,
                            );
                          },
                        ),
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
          actionsOverflowDirection: VerticalDirection.down,
          actionsAlignment: MainAxisAlignment.end,
          actionsPadding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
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
                        final body = <String, dynamic>{};
                        for (final field in fields) {
                          final value = controllers[field.key]!.text.trim();
                          if (value.isEmpty) continue;
                          body[field.key] = field.commaSeparated
                              ? value
                                    .split(',')
                                    .map((item) => item.trim())
                                    .where((item) => item.isNotEmpty)
                                    .toList()
                              : field.numeric
                              ? double.parse(value)
                              : value;
                        }
                        if (recordId == null) {
                          await context.read<ApiClient>().post(
                            endpoint,
                            body: body,
                          );
                        } else {
                          body['id'] = recordId;
                          body['_id'] = recordId;
                          if (endpoint == '/api/client' ||
                              endpoint == '/api/work-order') {
                            try {
                              await context.read<ApiClient>().patch(
                                endpoint,
                                body: body,
                              );
                            } catch (_) {
                              await context.read<ApiClient>().put(
                                '$endpoint/$recordId',
                                body: body,
                              );
                            }
                          } else {
                            try {
                              await context.read<ApiClient>().put(
                                '$endpoint/$recordId',
                                body: body,
                              );
                            } catch (_) {
                              await context.read<ApiClient>().put(
                                endpoint,
                                body: body,
                              );
                            }
                          }
                        }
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
        );
      },
    ),
  );
  for (final controller in controllers.values) {
    controller.dispose();
  }
  return submitted == true;
}

Future<void> showRecordDetails(
  BuildContext context,
  String title,
  Map<String, dynamic> values, {
  VoidCallback? onEdit,
  VoidCallback? onDelete,
  Widget? extraContent,
}) async {
  final visible = values.entries
      .where(
        (entry) =>
            entry.key != '_id' &&
            entry.key != 'id' &&
            entry.key != 'orgId' &&
            entry.key != '__v' &&
            entry.key != 'createdById' &&
            entry.key != 'updatedById' &&
            entry.key != 'requestedById' &&
            entry.key != 'approvedById' &&
            entry.key != 'authorizedById' &&
            !entry.key.endsWith('Photo') &&
            !entry.key.endsWith('IsPerson'),
      )
      .toList();

  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (sheetContext) => SafeArea(
      child: SizedBox(
        height: MediaQuery.sizeOf(sheetContext).height * .78,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 12),
              child: Row(
                children: [
                  if (values.containsKey('empId') ||
                      values.containsKey('username') ||
                      values.containsKey('employeeName')) ...[
                    EmployeeAvatar(
                      name: title,
                      photo:
                          values['photo']?.toString() ??
                          values['photoUrl']?.toString() ??
                          values['avatar']?.toString() ??
                          values['image']?.toString(),
                      radius: 20,
                    ),
                    const SizedBox(width: 12),
                  ],
                  Expanded(
                    child: Text(
                      title,
                      style: Theme.of(sheetContext).textTheme.titleLarge
                          ?.copyWith(fontWeight: FontWeight.w700),
                    ),
                  ),
                  if (onEdit != null)
                    IconButton(
                      tooltip: 'Edit',
                      onPressed: () {
                        Navigator.pop(sheetContext);
                        onEdit();
                      },
                      icon: const Icon(
                        Icons.edit_outlined,
                        color: AppTheme.primary,
                      ),
                    ),
                  if (onDelete != null)
                    IconButton(
                      tooltip: 'Delete',
                      onPressed: () {
                        Navigator.pop(sheetContext);
                        onDelete();
                      },
                      icon: const Icon(
                        Icons.delete_outline,
                        color: AppTheme.danger,
                      ),
                    ),
                ],
              ),
            ),
            const Divider(height: 1),
            Expanded(
              child: visible.isEmpty && extraContent == null
                  ? const Center(child: Text('No details available.'))
                  : ListView(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                      children: [
                        ...visible.map((entry) {
                          final label = _formatRecordLabel(entry.key);
                          final value = _formatRecordValue(
                            entry.key,
                            entry.value,
                          );

                          return Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 10,
                            ),
                            decoration: BoxDecoration(
                              color: AppTheme.surfaceVariant,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                SizedBox(
                                  width: 130,
                                  child: Text(
                                    label,
                                    style: const TextStyle(
                                      color: AppTheme.textSecondary,
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                                Expanded(
                                  child: Row(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      if (_hasPersonAvatar(
                                        entry.key,
                                        entry.value,
                                        values,
                                      )) ...[
                                        EmployeeAvatar(
                                          name: entry.value.toString(),
                                          photo: values['${entry.key}Photo']
                                              ?.toString(),
                                          radius: 14,
                                        ),
                                        const SizedBox(width: 8),
                                      ],
                                      Expanded(
                                        child: SelectableText(
                                          value,
                                          style: const TextStyle(
                                            color: AppTheme.textPrimary,
                                            fontSize: 13,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          );
                        }),
                        if (extraContent != null) ...[
                          const SizedBox(height: 16),
                          extraContent,
                        ],
                      ],
                    ),
            ),
          ],
        ),
      ),
    ),
  );
}

bool _hasPersonAvatar(String key, dynamic value, Map<String, dynamic> values) {
  const personKeys = {
    'requestedBy',
    'paymentTo',
    'owner',
    'createdBy',
    'createdByName',
    'assignedBy',
    'assignedByName',
    'approvedBy',
    'authorizedBy',
    'rejectedBy',
    'managerName',
    'projectManager',
    'tenderManager',
    'tenderOwner',
    'scm',
  };
  if (!personKeys.contains(key) ||
      value == null ||
      value.toString().trim().isEmpty) {
    return false;
  }
  final personFlag = values['${key}IsPerson'];
  if (personFlag is bool && !personFlag) return false;
  if (key == 'paymentTo' && values['paymentToIsPerson'] != true) return false;
  return true;
}

String _formatRecordValue(String key, dynamic value) {
  if (value == null || value.toString().trim().isEmpty) return '—';
  if (value is bool) return value ? 'Yes' : 'No';
  final lowerKey = key.toLowerCase();

  // Format currency amounts with rupees symbol and comma formatting
  if (lowerKey.contains('amount') || lowerKey.contains('deduction')) {
    final numVal = value is num ? value : double.tryParse(value.toString());
    if (numVal != null) {
      final formatted = numVal.toStringAsFixed(
        numVal.truncateToDouble() == numVal ? 0 : 2,
      );
      return '₹$formatted';
    }
  }

  // Format dates
  if ((lowerKey.contains('date') || lowerKey.endsWith('at')) &&
      value is String) {
    final parsed = DateTime.tryParse(value);
    if (parsed != null) return DateFormatUtils.formatDateTime(parsed);
  }

  if (value is Map) {
    final fields = value.entries
        .where((entry) => !['_id', 'id', '__v'].contains(entry.key))
        .map(
          (entry) =>
              '${_formatRecordLabel(entry.key)}: ${_formatRecordValue(entry.key, entry.value)}',
        )
        .toList();
    return fields.isEmpty ? '—' : fields.join('\n');
  }

  if (value is List) {
    if (value.isEmpty) return '—';
    return value
        .map(
          (item) => item is Map
              ? item.entries
                    .where((entry) => !['_id', 'id', '__v'].contains(entry.key))
                    .map(
                      (entry) =>
                          '${_formatRecordLabel(entry.key)}: ${_formatRecordValue(entry.key, entry.value)}',
                    )
                    .join(' · ')
              : _formatRecordValue(key, item),
        )
        .join('\n');
  }

  return value.toString();
}

String _formatRecordLabel(String key) {
  switch (key) {
    case 'frNo':
      return 'FR Number';
    case 'frType':
      return 'FR Type';
    case 'woNo':
      return 'WO Number';
    case 'woTitle':
      return 'WO Title';
    case 'woDepartment':
      return 'WO Department';
    case 'tenderNo':
      return 'Tender Number';
    case 'tenderDesc':
      return 'Tender Description';
    case 'requestAmount':
      return 'Request Amount';
    case 'paidAmount':
      return 'Paid Amount';
    case 'balanceAmount':
      return 'Balance Amount';
    case 'baseAmount':
      return 'Base Amount';
    case 'gstAmount':
      return 'GST Amount';
    case 'gstDeduction':
      return 'GST Deduction';
    case 'tdsDeduction':
      return 'TDS Deduction';
    case 'penaltyDeduction':
      return 'Penalty Deduction';
    case 'otherDeduction':
      return 'Other Deduction';
    case 'paymentTo':
      return 'Payment To';
    case 'paymentToType':
      return 'Payee Type';
    case 'paymentPriority':
      return 'Priority';
    case 'requestedBy':
      return 'Requested By';
    case 'approvedBy':
      return 'Approved By';
    case 'authorizedBy':
      return 'Authorized By';
    case 'isApproved':
      return 'Approved';
    case 'isAuthorized':
      return 'Authorized';
    case 'paymentType':
      return 'Payment Type';
    default:
      return key
          .replaceAllMapped(RegExp(r'([A-Z])'), (match) => ' ${match[1]}')
          .replaceAll('_', ' ')
          .replaceFirstMapped(
            RegExp(r'^.'),
            (match) => match[0]!.toUpperCase(),
          );
  }
}
