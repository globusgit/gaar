import 'package:flutter/material.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/utils/date_utils.dart';
import 'package:provider/provider.dart';

class RecordField {
  final String key;
  final String label;
  final bool required;
  final bool multiline;
  final bool numeric;
  final bool commaSeparated;
  const RecordField(
    this.key,
    this.label, {
    this.required = false,
    this.multiline = false,
    this.numeric = false,
    this.commaSeparated = false,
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
  final formKey = GlobalKey<FormState>();
  var saving = false;
  String? error;
  final submitted = await showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (dialogContext) => StatefulBuilder(
      builder: (context, refresh) => AlertDialog(
        title: Text(title),
        content: SizedBox(
          width: 480,
          child: SingleChildScrollView(
            child: Form(
              key: formKey,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  for (final field in fields)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: TextFormField(
                        controller: controllers[field.key],
                        style: const TextStyle(color: AppTheme.textPrimary),
                        cursorColor: AppTheme.primary,
                        maxLines: field.multiline ? 3 : 1,
                        keyboardType: field.numeric
                            ? const TextInputType.numberWithOptions(
                                decimal: true,
                              )
                            : TextInputType.text,
                        decoration: InputDecoration(
                          filled: true,
                          fillColor: AppTheme.surface,
                          labelText: field.required
                              ? '${field.label} *'
                              : field.label,
                          border: const OutlineInputBorder(),
                        ),
                        validator: (value) {
                          final text = value?.trim() ?? '';
                          if (field.required && text.isEmpty) return 'Required';
                          if (field.numeric &&
                              text.isNotEmpty &&
                              double.tryParse(text) == null)
                            return 'Enter a valid number';
                          return null;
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
                        await context.read<ApiClient>().put(
                          '$endpoint/$recordId',
                          body: body,
                        );
                      }
                      if (dialogContext.mounted)
                        Navigator.pop(dialogContext, true);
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
  return submitted == true;
}

Future<void> showRecordDetails(
  BuildContext context,
  String title,
  Map<String, dynamic> values, {
  VoidCallback? onEdit,
  VoidCallback? onDelete,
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
            entry.key != 'authorizedById',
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
                      icon: const Icon(Icons.edit_outlined, color: AppTheme.primary),
                    ),
                  if (onDelete != null)
                    IconButton(
                      tooltip: 'Delete',
                      onPressed: () {
                        Navigator.pop(sheetContext);
                        onDelete();
                      },
                      icon: const Icon(Icons.delete_outline, color: AppTheme.danger),
                    ),
                ],
              ),
            ),
            const Divider(height: 1),
            Expanded(
              child: visible.isEmpty
                  ? const Center(child: Text('No details available.'))
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                      itemCount: visible.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 8),
                      itemBuilder: (_, index) {
                        final entry = visible[index];
                        final label = _formatRecordLabel(entry.key);
                        final value = _formatRecordValue(entry.key, entry.value);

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
          .replaceFirstMapped(RegExp(r'^.'), (match) => match[0]!.toUpperCase());
  }
}

Future<bool> deleteRecord(
  BuildContext context,
  String title,
  String endpoint,
  String id, {
  bool collectionId = false,
}) async {
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (dialogContext) => AlertDialog(
      title: Text('Delete $title?'),
      content: const Text('This action cannot be undone.'),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(dialogContext, false),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(dialogContext, true),
          style: FilledButton.styleFrom(backgroundColor: AppTheme.danger),
          child: const Text('Delete'),
        ),
      ],
    ),
  );
  if (confirmed != true || !context.mounted) return false;
  try {
    await context.read<ApiClient>().delete(
      collectionId ? endpoint : '$endpoint/$id',
      query: collectionId ? {'id': id} : null,
    );
    return true;
  } catch (error) {
    if (context.mounted)
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(error.toString())));
    return false;
  }
}
