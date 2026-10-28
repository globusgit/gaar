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
            entry.key != 'updatedById',
      )
      .toList();
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (context) => SafeArea(
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * .72,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      title,
                      style: Theme.of(context).textTheme.titleLarge
                          ?.copyWith(fontWeight: FontWeight.w700),
                    ),
                  ),
                  if (onEdit != null)
                    IconButton(
                      tooltip: 'Edit',
                      onPressed: () {
                        Navigator.pop(context);
                        onEdit();
                      },
                      icon: const Icon(Icons.edit_outlined),
                    ),
                ],
              ),
            ),
            const Divider(height: 1),
            Expanded(
              child: visible.isEmpty
                  ? const Center(child: Text('No details available.'))
                  : ListView.separated(
                      padding: const EdgeInsets.all(16),
                      itemCount: visible.length,
                      separatorBuilder: (_, __) => const Divider(height: 1),
                      itemBuilder: (_, index) {
                        final entry = visible[index];
                        final label = entry.key
                            .replaceAllMapped(
                              RegExp(r'([A-Z])'),
                              (match) => ' ${match[1]}',
                            )
                            .replaceAll('_', ' ');
                        final value = _formatRecordValue(
                          entry.key,
                          entry.value,
                        );
                        return Padding(
                          padding: const EdgeInsets.symmetric(vertical: 9),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              SizedBox(
                                width: 112,
                                child: Text(
                                  label,
                                  style: const TextStyle(
                                    color: AppTheme.textSecondary,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                              ),
                              Expanded(
                                child: SelectableText(
                                  value,
                                  style: const TextStyle(
                                    color: AppTheme.textPrimary,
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
  if ((key.toLowerCase().contains('date') ||
          key.toLowerCase().endsWith('at')) &&
      value is String) {
    final parsed = DateTime.tryParse(value);
    if (parsed != null) return DateFormatUtils.formatDateTime(parsed);
  }
  return value.toString();
}

String _formatRecordLabel(String key) => key
    .replaceAllMapped(RegExp(r'([A-Z])'), (match) => ' ${match[1]}')
    .replaceAll('_', ' ')
    .replaceFirstMapped(RegExp(r'^.'), (match) => match[0]!.toUpperCase());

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
