import 'package:flutter/material.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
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
                        maxLines: field.multiline ? 3 : 1,
                        keyboardType: field.numeric
                            ? const TextInputType.numberWithOptions(
                                decimal: true,
                              )
                            : TextInputType.text,
                        decoration: InputDecoration(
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
            entry.value != null &&
            entry.value.toString().trim().isNotEmpty &&
            entry.key != '_id' &&
            entry.key != 'id' &&
            entry.key != 'orgId' &&
            entry.key != '__v',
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
                  if (onDelete != null)
                    IconButton(
                      tooltip: 'Delete',
                      onPressed: () {
                        Navigator.pop(context);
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
              child: ListView.separated(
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
                  final value = entry.value is Map || entry.value is List
                      ? entry.value.toString()
                      : entry.value.toString();
                  return Padding(
                    padding: const EdgeInsets.symmetric(vertical: 9),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        SizedBox(
                          width: 120,
                          child: Text(
                            label,
                            style: const TextStyle(
                              color: AppTheme.textSecondary,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ),
                        Expanded(
                          child: Text(
                            value,
                            style: const TextStyle(color: AppTheme.textPrimary),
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
