library mobile.features.fund_requests.screens.fund_request_list_screen;

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:file_picker/file_picker.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdfrx/pdfrx.dart';
import 'package:share_plus/share_plus.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/widgets/employee_avatar.dart';
import 'package:mobile/features/auth/providers/auth_provider.dart';
import 'package:provider/provider.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/app_error.dart';
import 'package:mobile/core/widgets/app_loading.dart';
import 'package:mobile/core/widgets/empty_state.dart';
import 'package:mobile/features/fund_requests/providers/fund_request_provider.dart';
import 'package:mobile/core/widgets/record_actions.dart';

class FundRequestListScreen extends StatefulWidget {
  const FundRequestListScreen({super.key});

  @override
  State<FundRequestListScreen> createState() => _FundRequestListScreenState();
}

class _FundRequestListScreenState extends State<FundRequestListScreen> {
  final _scrollController = ScrollController();
  final _search = TextEditingController();
  Timer? _debounce;
  String _scope = 'all';
  String _status = '';
  PlatformFile? _selectedAttachment;
  bool _uploadingAttachment = false;
  final _invoiceNumberController = TextEditingController();

  Future<void> _createFundRequest() async {
    final user = context.read<AuthProvider>().user;
    final defaultRequester = user?.employeeName ?? user?.username ?? '';
    final saved = await showRecordForm(
      context,
      title: 'New Fund Request',
      endpoint: '/api/fund-request',
      initialValues: {'requestedBy': defaultRequester},
      fields: const [
        RecordField(
          'frType',
          'Request type',
          required: true,
          systemListName: 'fr type',
        ),
        RecordField(
          'paymentType',
          'Payment type',
          required: true,
          systemListName: 'payment type',
        ),
        RecordField(
          'requestedBy',
          'Requested By',
          required: true,
          entityEndpoint: '/api/employee',
          optionLabelKey: 'name',
        ),
        RecordField('amount', 'Gross Amount', required: true, numeric: true),
        RecordField('baseAmount', 'Base Amount', numeric: true),
        RecordField('gstAmount', 'GST Amount', numeric: true),
        RecordField('gstDeduction', 'GST Deduction', numeric: true),
        RecordField('tdsDeduction', 'TDS Deduction', numeric: true),
        RecordField('penaltyDeduction', 'Penalty Deduction', numeric: true),
        RecordField('otherDeduction', 'Other Deduction', numeric: true),
        RecordField(
          'paymentTo',
          'Pay to',
          required: true,
          entityEndpoint: '/api/employee',
          optionLabelKey: 'name',
        ),
        RecordField(
          'paymentToType',
          'Payee type',
          staticOptions: ['Employee', 'Client', 'Vendor'],
        ),
        RecordField(
          'paymentPriority',
          'Priority',
          staticOptions: ['Low', 'Medium', 'High'],
        ),
        RecordField(
          'description',
          'Description',
          required: true,
          multiline: true,
        ),
        RecordField(
          'woNo',
          'Work order number',
          entityEndpoint: '/api/work-order',
          optionLabelKey: 'woNo',
        ),
        RecordField('woTitle', 'Work order title'),
        RecordField('woDepartment', 'Department'),
        RecordField(
          'tenderNo',
          'Tender number',
          entityEndpoint: '/api/tender',
          optionLabelKey: 'tenderNo',
        ),
        RecordField('tenderDesc', 'Tender description'),
        RecordField('vertical', 'Vertical', systemListName: 'VERTICAL'),
        RecordField('subVertical', 'Sub-vertical'),
        RecordField('dueDate', 'Due date (YYYY-MM-DD)'),
        RecordField('invoiceNo', 'Invoice number'),
        RecordField('invoiceDate', 'Invoice date (YYYY-MM-DD)'),
        RecordField(
          'state',
          'State',
          entityEndpoint: '/api/country-info/states?country=India',
          optionLabelKey: 'state',
        ),
        RecordField('bgMaturityDate', 'BG Maturity Date (YYYY-MM-DD)'),
      ],
    );
    if (saved && mounted) {
      await context.read<FundRequestProvider>().loadFundRequests(refresh: true);
    }
  }

  Future<void> _handleDirectorAction(
    String action,
    dynamic request,
    String userEmployeeName,
  ) async {
    final client = context.read<ApiClient>();
    final body = <String, dynamic>{};
    String successMsg = '';

    if (action == 'approve') {
      body['isApproved'] = true;
      body['approvedBy'] = userEmployeeName;
      body['approvalDate'] = DateTime.now().toIso8601String();
      body['status'] = 'Pending Authorization';
      successMsg = 'Fund request approved successfully';
    } else if (action == 'unapprove') {
      body['isApproved'] = false;
      body['approvedBy'] = '';
      body['approvalDate'] = '';
      body['status'] = 'Pending Approval';
      successMsg = 'Fund request unapproved successfully';
    } else if (action == 'authorize') {
      body['isAuthorized'] = true;
      body['authorizedBy'] = userEmployeeName;
      body['authorizationDate'] = DateTime.now().toIso8601String();
      body['status'] = 'Pending Payment';
      successMsg = 'Fund request authorized successfully';
    } else if (action == 'reject') {
      body['status'] = 'Rejected';
      body['rejectedBy'] = userEmployeeName;
      successMsg = 'Fund request rejected';
    }

    try {
      await client.put('/api/fund-request/${request.id}', body: body);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(successMsg)));
      context.read<FundRequestProvider>().loadFundRequests(refresh: true);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Failed: $e')));
    }
  }

  Future<void> _openFundRequest(dynamic request) async {
    final details = request.toJson();
    final user = context.read<AuthProvider>().user;
    final isDirector =
        user?.role == 'ADMIN' ||
        user?.role == 'SYS_ADMIN' ||
        user?.role == 'MANAGER' ||
        user?.role == 'DIRECTOR';
    final isAuthorized = request.isAuthorized == true;
    final isApproved = request.isApproved == true;
    final isRejected = request.status == 'Rejected';

    List<Map<String, dynamic>> docs = [];
    try {
      final docsRes = await context.read<ApiClient>().get(
        '/api/fund-request/documents',
        query: {'requestNo': request.frNo},
      );
      final decodedDocs = jsonDecode(docsRes.body);
      final rawDocs = decodedDocs is Map ? decodedDocs['data'] : decodedDocs;
      if (rawDocs is List) {
        docs = rawDocs
            .whereType<Map>()
            .map((d) => Map<String, dynamic>.from(d))
            .toList();
      }
    } catch (_) {}

    if (!mounted) return;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: SizedBox(
          height: MediaQuery.sizeOf(sheetContext).height * .85,
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 4, 20, 8),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            request.frNo,
                            style: Theme.of(sheetContext).textTheme.titleLarge
                                ?.copyWith(fontWeight: FontWeight.w700),
                          ),
                          Text(
                            request.status,
                            style: TextStyle(
                              fontSize: 12,
                              color: _statusColor(request.status),
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (!isAuthorized && !isRejected)
                      IconButton(
                        tooltip: 'Edit',
                        onPressed: () async {
                          Navigator.pop(sheetContext);
                          final saved = await showRecordForm(
                            context,
                            title: 'Edit Fund Request',
                            endpoint: '/api/fund-request',
                            recordId: request.id,
                            initialValues: details,
                            fields: const [
                              RecordField(
                                'frType',
                                'Request type',
                                systemListName: 'fr type',
                              ),
                              RecordField(
                                'paymentType',
                                'Payment type',
                                systemListName: 'payment type',
                              ),
                              RecordField(
                                'requestedBy',
                                'Requested By',
                                entityEndpoint: '/api/employee',
                                optionLabelKey: 'name',
                              ),
                              RecordField(
                                'amount',
                                'Gross Amount',
                                required: true,
                                numeric: true,
                              ),
                              RecordField(
                                'baseAmount',
                                'Base Amount',
                                numeric: true,
                              ),
                              RecordField(
                                'gstAmount',
                                'GST Amount',
                                numeric: true,
                              ),
                              RecordField(
                                'gstDeduction',
                                'GST Deduction',
                                numeric: true,
                              ),
                              RecordField(
                                'tdsDeduction',
                                'TDS Deduction',
                                numeric: true,
                              ),
                              RecordField(
                                'penaltyDeduction',
                                'Penalty Deduction',
                                numeric: true,
                              ),
                              RecordField(
                                'otherDeduction',
                                'Other Deduction',
                                numeric: true,
                              ),
                              RecordField(
                                'paymentTo',
                                'Pay to',
                                entityEndpoint: '/api/employee',
                                optionLabelKey: 'name',
                              ),
                              RecordField(
                                'paymentToType',
                                'Payee type',
                                staticOptions: ['Employee', 'Client', 'Vendor'],
                              ),
                              RecordField(
                                'paymentPriority',
                                'Priority',
                                staticOptions: ['Low', 'Medium', 'High'],
                              ),
                              RecordField(
                                'description',
                                'Description',
                                multiline: true,
                              ),
                              RecordField(
                                'woNo',
                                'Work order number',
                                entityEndpoint: '/api/work-order',
                                optionLabelKey: 'woNo',
                              ),
                              RecordField('woTitle', 'Work order title'),
                              RecordField('woDepartment', 'Department'),
                              RecordField(
                                'tenderNo',
                                'Tender number',
                                entityEndpoint: '/api/tender',
                                optionLabelKey: 'tenderNo',
                              ),
                              RecordField('tenderDesc', 'Tender description'),
                              RecordField(
                                'vertical',
                                'Vertical',
                                systemListName: 'VERTICAL',
                              ),
                              RecordField('subVertical', 'Sub-vertical'),
                              RecordField('dueDate', 'Due date'),
                              RecordField('invoiceNo', 'Invoice number'),
                              RecordField('invoiceDate', 'Invoice date'),
                              RecordField(
                                'state',
                                'State',
                                entityEndpoint:
                                    '/api/country-info/states?country=India',
                                optionLabelKey: 'state',
                              ),
                              RecordField('bgMaturityDate', 'BG Maturity Date'),
                              RecordField(
                                'status',
                                'Status',
                                staticOptions: [
                                  'Pending Approval',
                                  'Pending Authorization',
                                  'Pending Payment',
                                  'Authorized',
                                  'Rejected',
                                ],
                              ),
                            ],
                          );
                          if (saved && mounted) {
                            await context
                                .read<FundRequestProvider>()
                                .loadFundRequests(refresh: true);
                          }
                        },
                        icon: const Icon(
                          Icons.edit_outlined,
                          color: AppTheme.primary,
                        ),
                      ),
                  ],
                ),
              ),
              if (isDirector && !isAuthorized && !isRejected)
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 8,
                  ),
                  color: AppTheme.surfaceVariant,
                  child: Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    alignment: WrapAlignment.center,
                    children: [
                      if (!isApproved)
                        FilledButton.icon(
                          onPressed: () {
                            Navigator.pop(sheetContext);
                            _handleDirectorAction(
                              'approve',
                              request,
                              user?.employeeName ?? user?.username ?? '',
                            );
                          },
                          style: FilledButton.styleFrom(
                            backgroundColor: AppTheme.success,
                          ),
                          icon: const Icon(
                            Icons.check_circle_outline,
                            size: 16,
                          ),
                          label: const Text('Approve'),
                        ),
                      if (isApproved && !isAuthorized) ...[
                        FilledButton.icon(
                          onPressed: () {
                            Navigator.pop(sheetContext);
                            _handleDirectorAction(
                              'authorize',
                              request,
                              user?.employeeName ?? user?.username ?? '',
                            );
                          },
                          style: FilledButton.styleFrom(
                            backgroundColor: AppTheme.success,
                          ),
                          icon: const Icon(Icons.verified_outlined, size: 16),
                          label: const Text('Authorize'),
                        ),
                        OutlinedButton.icon(
                          onPressed: () {
                            Navigator.pop(sheetContext);
                            _handleDirectorAction(
                              'unapprove',
                              request,
                              user?.employeeName ?? user?.username ?? '',
                            );
                          },
                          icon: const Icon(Icons.undo, size: 16),
                          label: const Text('Unapprove'),
                        ),
                      ],
                      if (!isAuthorized)
                        OutlinedButton.icon(
                          onPressed: () {
                            Navigator.pop(sheetContext);
                            _handleDirectorAction(
                              'reject',
                              request,
                              user?.employeeName ?? user?.username ?? '',
                            );
                          },
                          style: OutlinedButton.styleFrom(
                            foregroundColor: AppTheme.danger,
                          ),
                          icon: const Icon(Icons.cancel_outlined, size: 16),
                          label: const Text('Reject'),
                        ),
                    ],
                  ),
                ),
              const Divider(height: 1),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                  children: [
                    for (final person in [
                      ('Requested by', 'requestedBy', 'requestedByPhoto', true),
                      (
                        'Pay to',
                        'paymentTo',
                        'paymentToPhoto',
                        details['paymentToIsPerson'] == true,
                      ),
                      ('Approved by', 'approvedBy', 'approvedByPhoto', true),
                      (
                        'Authorized by',
                        'authorizedBy',
                        'authorizedByPhoto',
                        true,
                      ),
                      ('Rejected by', 'rejectedBy', 'rejectedByPhoto', true),
                    ])
                      if ((details[person.$2]?.toString().trim().isNotEmpty ??
                              false) &&
                          details[person.$2]?.toString() != 'null')
                        Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 10,
                          ),
                          decoration: BoxDecoration(
                            color: AppTheme.surfaceVariant,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Row(
                            children: [
                              if (person.$4) ...[
                                EmployeeAvatar(
                                  name: details[person.$2].toString(),
                                  photo: details[person.$3]?.toString(),
                                  radius: 20,
                                ),
                                const SizedBox(width: 12),
                              ],
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      person.$1,
                                      style: const TextStyle(
                                        color: AppTheme.textSecondary,
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      details[person.$2].toString(),
                                      style: const TextStyle(
                                        color: AppTheme.textPrimary,
                                        fontSize: 14,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                    for (final entry in details.entries.where(
                      (e) => ![
                        '_id',
                        'id',
                        'orgId',
                        '__v',
                        'requestedById',
                        'approvedById',
                        'authorizedById',
                        'requestedBy',
                        'requestedByPhoto',
                        'requestedByIsPerson',
                        'paymentTo',
                        'paymentToPhoto',
                        'paymentToIsPerson',
                        'approvedBy',
                        'approvedByPhoto',
                        'approvedByIsPerson',
                        'authorizedBy',
                        'authorizedByPhoto',
                        'authorizedByIsPerson',
                        'rejectedBy',
                        'rejectedByPhoto',
                        'rejectedByIsPerson',
                      ].contains(e.key),
                    ))
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Container(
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
                                  entry.key,
                                  style: const TextStyle(
                                    color: AppTheme.textSecondary,
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                              Expanded(
                                child: SelectableText(
                                  entry.value?.toString() ?? '—',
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
                      ),
                    const SizedBox(height: 12),
                    const Text(
                      'Attached Documents',
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 14,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.all(14),
                      margin: const EdgeInsets.only(bottom: 12),
                      decoration: BoxDecoration(
                        color: AppTheme.surface,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: AppTheme.divider),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Upload an attachment',
                            style: TextStyle(fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _invoiceNumberController,
                            decoration: const InputDecoration(
                              labelText: 'Invoice number (optional)',
                              prefixIcon: Icon(Icons.receipt_long_outlined),
                            ),
                          ),
                          const SizedBox(height: 10),
                          OutlinedButton.icon(
                            onPressed: _uploadingAttachment
                                ? null
                                : _pickAttachment,
                            icon: const Icon(Icons.attach_file),
                            label: Text(
                              _selectedAttachment?.name ?? 'Choose file',
                            ),
                          ),
                          if (_selectedAttachment != null)
                            SizedBox(
                              width: double.infinity,
                              child: FilledButton.icon(
                                onPressed: _uploadingAttachment
                                    ? null
                                    : () => _uploadAttachment(
                                        request,
                                        sheetContext,
                                      ),
                                icon: _uploadingAttachment
                                    ? const SizedBox(
                                        width: 16,
                                        height: 16,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: Colors.white,
                                        ),
                                      )
                                    : const Icon(Icons.cloud_upload_outlined),
                                label: Text(
                                  _uploadingAttachment
                                      ? 'Uploading…'
                                      : 'Upload file',
                                ),
                              ),
                            ),
                          const Text(
                            'Files up to 20 MB.',
                            style: TextStyle(
                              fontSize: 11,
                              color: AppTheme.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (docs.isEmpty)
                      const Padding(
                        padding: EdgeInsets.only(bottom: 12),
                        child: Text(
                          'No document attachments uploaded yet.',
                          style: TextStyle(
                            color: AppTheme.textSecondary,
                            fontSize: 12,
                          ),
                        ),
                      )
                    else
                      for (final doc in docs)
                        Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: AppTheme.surfaceVariant,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Row(
                            children: [
                              _attachmentThumbnail(doc),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      doc['fileName']?.toString() ??
                                          'Attachment',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w600,
                                        fontSize: 13,
                                      ),
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                    if (doc['invoiceNo'] != null &&
                                        doc['invoiceNo'].toString().isNotEmpty)
                                      Text(
                                        'Invoice: ${doc['invoiceNo']}',
                                        style: const TextStyle(
                                          fontSize: 11,
                                          color: AppTheme.textSecondary,
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                              Wrap(
                                spacing: 0,
                                children: [
                                  IconButton(
                                    tooltip: 'Preview attachment',
                                    onPressed: () => _previewAttachment(doc),
                                    icon: const Icon(
                                      Icons.visibility_outlined,
                                      color: AppTheme.primary,
                                    ),
                                  ),
                                  IconButton(
                                    tooltip: 'Download',
                                    onPressed: () => _saveAttachment(doc),
                                    icon: const Icon(
                                      Icons.download_outlined,
                                      color: AppTheme.primary,
                                    ),
                                  ),
                                  IconButton(
                                    tooltip: 'Delete attachment',
                                    onPressed: () => _deleteAttachment(
                                      doc,
                                      request,
                                      sheetContext,
                                    ),
                                    icon: const Icon(
                                      Icons.delete_outline,
                                      color: AppTheme.danger,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _saveAttachment(Map<String, dynamic> doc) async {
    try {
      final file = await _downloadAttachment(doc);
      final saved = await FilePicker.saveFile(
        fileName: doc['fileName']?.toString() ?? 'attachment',
        bytes: await file.readAsBytes(),
        mimeType: doc['fileType']?.toString() ?? 'application/octet-stream',
      );
      if (saved != null && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('File saved successfully.')),
        );
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Could not save file: $error')));
      }
    }
  }

  Future<void> _deleteAttachment(
    Map<String, dynamic> doc,
    dynamic request,
    BuildContext sheetContext,
  ) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Delete attachment?'),
        content: Text('Delete ${doc['fileName'] ?? 'this file'}?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await context.read<ApiClient>().delete(
        '/api/fund-request/documents/${doc['_id']}',
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Attachment deleted.')));
      Navigator.of(sheetContext).pop();
      await _openFundRequest(request);
    } catch (error) {
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not delete attachment: $error')),
        );
    }
  }

  Future<void> _pickAttachment() async {
    try {
      final file = await FilePicker.pickFile(type: FileType.any);
      if (file == null) return;
      if ((await file.length() ?? 0) > 20 * 1024 * 1024) {
        if (mounted)
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Choose a file smaller than 20 MB.')),
          );
        return;
      }
      setState(() => _selectedAttachment = file);
    } catch (error) {
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not select file: $error')),
        );
    }
  }

  Future<void> _uploadAttachment(
    dynamic request,
    BuildContext sheetContext,
  ) async {
    final file = _selectedAttachment;
    if (file == null) return;
    setState(() => _uploadingAttachment = true);
    try {
      await context.read<ApiClient>().postMultipart(
        '/api/fund-request/upload',
        fields: {
          'requestNo': request.frNo.toString(),
          'invoiceNo': _invoiceNumberController.text.trim(),
        },
        files: {
          'file': [
            MultipartUploadFile(
              fileName: file.name,
              bytes: await file.readAsBytes(),
            ),
          ],
        },
      );
      if (!mounted) return;
      setState(() {
        _selectedAttachment = null;
        _invoiceNumberController.clear();
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('File uploaded successfully.')),
      );
      Navigator.of(sheetContext).pop();
      await _openFundRequest(request);
    } catch (error) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Upload failed: $error')));
    } finally {
      if (mounted) setState(() => _uploadingAttachment = false);
    }
  }

  Future<File> _downloadAttachment(Map<String, dynamic> doc) async {
    final rawPath = doc['filePath']?.toString() ?? '';
    final fileName = doc['fileName']?.toString() ?? 'attachment';
    final path = rawPath.startsWith('/') ? rawPath : '/$rawPath';
    final response = await context.read<ApiClient>().get(path);
    final tempDir = await getTemporaryDirectory();
    final file = File('${tempDir.path}/$fileName');
    await file.writeAsBytes(response.bodyBytes);
    return file;
  }

  Widget _attachmentThumbnail(Map<String, dynamic> doc) {
    final type = doc['fileType']?.toString().toLowerCase() ?? '';
    if (type.startsWith('image/')) {
      return ClipRRect(
        borderRadius: BorderRadius.circular(8),
        child: SizedBox(
          width: 44,
          height: 44,
          child: FutureBuilder<File>(
            future: _downloadAttachment(doc),
            builder: (context, snapshot) => snapshot.hasData
                ? Image.file(snapshot.data!, fit: BoxFit.cover)
                : Container(
                    color: AppTheme.primary.withValues(alpha: .08),
                    alignment: Alignment.center,
                    child: const Icon(
                      Icons.image_outlined,
                      color: AppTheme.primary,
                    ),
                  ),
          ),
        ),
      );
    }
    final icon = type == 'application/pdf'
        ? Icons.picture_as_pdf_outlined
        : Icons.insert_drive_file_outlined;
    return Container(
      width: 44,
      height: 44,
      decoration: BoxDecoration(
        color: AppTheme.primary.withValues(alpha: .08),
        borderRadius: BorderRadius.circular(8),
      ),
      alignment: Alignment.center,
      child: Icon(icon, color: AppTheme.primary),
    );
  }

  Future<void> _previewAttachment(Map<String, dynamic> doc) async {
    final fileType = doc['fileType']?.toString().toLowerCase() ?? '';
    final fileName = doc['fileName']?.toString() ?? 'Attachment';
    if (fileType.startsWith('image/')) {
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (dialogContext) => Dialog.fullscreen(
          child: Scaffold(
            appBar: AppBar(
              title: Text(
                fileName,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              leading: IconButton(
                onPressed: () => Navigator.pop(dialogContext),
                tooltip: 'Back',
                icon: const Icon(Icons.arrow_back),
              ),
              actions: [
                IconButton(
                  tooltip: 'Download',
                  onPressed: () => _saveAttachment(doc),
                  icon: const Icon(Icons.download_outlined),
                ),
              ],
            ),
            body: Center(
              child: InteractiveViewer(
                minScale: .5,
                maxScale: 5,
                child: FutureBuilder<File>(
                  future: _downloadAttachment(doc),
                  builder: (context, snapshot) {
                    if (snapshot.hasError)
                      return const Text('Could not load image preview.');
                    if (!snapshot.hasData)
                      return const CircularProgressIndicator();
                    return Image.file(snapshot.data!, fit: BoxFit.contain);
                  },
                ),
              ),
            ),
          ),
        ),
      );
      return;
    }
    try {
      final file = await _downloadAttachment(doc);
      if (!mounted) return;
      if (fileType == 'application/pdf') {
        await showDialog<void>(
          context: context,
          builder: (dialogContext) => Dialog.fullscreen(
            child: Scaffold(
              appBar: AppBar(
                title: Text(
                  fileName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                leading: IconButton(
                  onPressed: () => Navigator.pop(dialogContext),
                  tooltip: 'Back',
                  icon: const Icon(Icons.arrow_back),
                ),
                actions: [
                  IconButton(
                    tooltip: 'Download',
                    onPressed: () => _saveAttachment(doc),
                    icon: const Icon(Icons.download_outlined),
                  ),
                ],
              ),
              body: PdfViewer.file(file.path),
            ),
          ),
        );
        return;
      }
      await showDialog<void>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: Text(fileName, maxLines: 2, overflow: TextOverflow.ellipsis),
          content: const Text(
            'Inline preview is unavailable for this file type. Open or share the downloaded file.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: const Text('Close'),
            ),
            FilledButton.icon(
              onPressed: () async {
                Navigator.pop(dialogContext);
                await Share.shareXFiles([XFile(file.path)], text: fileName);
              },
              icon: const Icon(Icons.open_in_new),
              label: const Text('Open file'),
            ),
          ],
        ),
      );
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Could not open file: $e')));
    }
  }

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final provider = context.read<FundRequestProvider>();
      provider.search = _search.text;
      provider.status = _status;
      provider.scope = _scope;
      provider.loadFundRequests(refresh: true);
    });
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final maxScroll = _scrollController.position.maxScrollExtent;
    final currentScroll = _scrollController.position.pixels;
    if (currentScroll >= maxScroll - 200) {
      context.read<FundRequestProvider>().loadMore();
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    _debounce?.cancel();
    _search.dispose();
    _invoiceNumberController.dispose();
    super.dispose();
  }

  void _onSearchChanged(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () {
      final provider = context.read<FundRequestProvider>();
      provider.search = value;
      provider.loadFundRequests(refresh: true);
    });
  }

  Future<void> _copyCsv(List<dynamic> fundRequests) async {
    const keys = [
      ('FR No', 'frNo'),
      ('Type', 'frType'),
      ('Payment Type', 'paymentType'),
      ('Description', 'description'),
      ('Amount', 'amount'),
      ('Status', 'status'),
      ('Payee', 'paymentTo'),
      ('Requested By', 'requestedBy'),
      ('Approved', 'isApproved'),
      ('Authorized', 'isAuthorized'),
      ('Due Date', 'dueDate'),
    ];
    String cell(dynamic value) =>
        '"${(value?.toString() ?? '').replaceAll('"', '""')}"';
    final lines = <String>[
      keys.map((field) => cell(field.$1)).join(','),
      ...fundRequests.map(
        (fr) => keys
            .map((field) {
              final raw = fr.toJson();
              return cell(raw[field.$2]);
            })
            .join(','),
      ),
    ];
    await Clipboard.setData(ClipboardData(text: lines.join('\n')));
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Fund requests copied as CSV.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Fund Requests'),
        backgroundColor: AppTheme.primary,
        elevation: 0,
        actions: [
          IconButton(
            onPressed: () {
              final provider = context.read<FundRequestProvider>();
              provider.search = _search.text;
              provider.status = _status;
              provider.scope = _scope;
              provider.loadFundRequests(refresh: true);
            },
            icon: const Icon(Icons.refresh),
          ),
          IconButton(
            onPressed: () =>
                _copyCsv(context.read<FundRequestProvider>().fundRequests),
            tooltip: 'Copy page as CSV',
            icon: const Icon(Icons.file_download_outlined),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _createFundRequest,
        child: const Icon(Icons.add),
      ),
      body: Column(
        children: [
          Container(
            color: AppTheme.primary,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: Column(
              children: [
                TextField(
                  controller: _search,
                  style: const TextStyle(color: Colors.white),
                  decoration: InputDecoration(
                    hintText: 'Search FR No, description, payee...',
                    hintStyle: TextStyle(color: Colors.white.withOpacity(0.7)),
                    prefixIcon: Icon(
                      Icons.search,
                      color: Colors.white.withOpacity(0.85),
                    ),
                    filled: true,
                    fillColor: Colors.white.withOpacity(0.14),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide.none,
                    ),
                    suffixIcon: _search.text.isEmpty
                        ? null
                        : IconButton(
                            onPressed: () {
                              _search.clear();
                              _onSearchChanged('');
                            },
                            icon: const Icon(Icons.clear, color: Colors.white),
                          ),
                  ),
                  onChanged: _onSearchChanged,
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _scope,
                        dropdownColor: AppTheme.surface,
                        decoration: InputDecoration(
                          labelText: 'Scope',
                          labelStyle: const TextStyle(color: Colors.white70),
                          filled: true,
                          fillColor: Colors.white.withOpacity(0.14),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide.none,
                          ),
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                        ),
                        style: const TextStyle(
                          color: AppTheme.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                        items: const [
                          DropdownMenuItem(
                            value: 'all',
                            child: Text('All Requests'),
                          ),
                          DropdownMenuItem(
                            value: 'mine',
                            child: Text('My Requests'),
                          ),
                        ],
                        onChanged: (value) {
                          if (value == null) return;
                          setState(() => _scope = value);
                          final provider = context.read<FundRequestProvider>();
                          provider.scope = value;
                          provider.loadFundRequests(refresh: true);
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _status,
                        dropdownColor: AppTheme.surface,
                        decoration: InputDecoration(
                          labelText: 'Status',
                          labelStyle: const TextStyle(color: Colors.white70),
                          filled: true,
                          fillColor: Colors.white.withOpacity(0.14),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide.none,
                          ),
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                        ),
                        style: const TextStyle(
                          color: AppTheme.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                        items: const [
                          DropdownMenuItem(
                            value: '',
                            child: Text('All Statuses'),
                          ),
                          DropdownMenuItem(
                            value: 'Pending Approval',
                            child: Text('Pending Approval'),
                          ),
                          DropdownMenuItem(
                            value: 'Pending Authorization',
                            child: Text('Pending Auth'),
                          ),
                          DropdownMenuItem(
                            value: 'Pending Payment',
                            child: Text('Pending Payment'),
                          ),
                          DropdownMenuItem(
                            value: 'Authorized',
                            child: Text('Authorized'),
                          ),
                          DropdownMenuItem(
                            value: 'Rejected',
                            child: Text('Rejected'),
                          ),
                        ],
                        onChanged: (value) {
                          setState(() => _status = value ?? '');
                          final provider = context.read<FundRequestProvider>();
                          provider.status = _status;
                          provider.loadFundRequests(refresh: true);
                        },
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Expanded(
            child: Consumer<FundRequestProvider>(
              builder: (_, fr, __) {
                if (fr.loading && fr.fundRequests.isEmpty) {
                  return const PageLoading();
                }
                if (fr.error != null && fr.fundRequests.isEmpty) {
                  return AppError(
                    message: fr.error!,
                    onRetry: () => fr.loadFundRequests(refresh: true),
                  );
                }
                if (fr.fundRequests.isEmpty) {
                  return const EmptyState(
                    icon: Icons.request_quote_outlined,
                    title: 'No fund requests found',
                    subtitle: 'Try changing your search or filter options.',
                  );
                }
                return RefreshIndicator(
                  onRefresh: () => fr.loadFundRequests(refresh: true),
                  child: ListView.builder(
                    controller: _scrollController,
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                    itemCount:
                        fr.fundRequests.length + (fr.loadingMore ? 1 : 0),
                    itemBuilder: (_, i) {
                      if (i >= fr.fundRequests.length) {
                        return const Padding(
                          padding: EdgeInsets.symmetric(vertical: 16),
                          child: Center(
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        );
                      }
                      final f = fr.fundRequests[i];
                      final statusColor = _statusColor(f.status);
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
                          onTap: () => _openFundRequest(f),
                          child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    if (f.raw['requestedBy'] != null &&
                                        f.raw['requestedBy']
                                            .toString()
                                            .isNotEmpty)
                                      EmployeeAvatar(
                                        name: f.raw['requestedBy'].toString(),
                                        photo: f.raw['requestedByPhoto']
                                            ?.toString(),
                                        radius: 22,
                                      )
                                    else if (f.raw['paymentToIsPerson'] == true)
                                      EmployeeAvatar(
                                        name:
                                            f.raw['paymentTo']?.toString() ??
                                            f.frNo,
                                        photo: f.raw['paymentToPhoto']
                                            ?.toString(),
                                        radius: 22,
                                      )
                                    else
                                      CircleAvatar(
                                        radius: 22,
                                        backgroundColor: AppTheme.fundReqColor
                                            .withValues(alpha: .12),
                                        child: const Icon(
                                          Icons.request_quote_rounded,
                                          color: AppTheme.fundReqColor,
                                        ),
                                      ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            f.frNo,
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w700,
                                              fontSize: 14,
                                              color: AppTheme.textPrimary,
                                            ),
                                          ),
                                          if (f.description.isNotEmpty)
                                            Text(
                                              f.description,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                fontSize: 12,
                                                color: AppTheme.textSecondary,
                                              ),
                                            ),
                                        ],
                                      ),
                                    ),
                                    Text(
                                      '₹${f.amount.toStringAsFixed(0)}',
                                      style: const TextStyle(
                                        fontSize: 15,
                                        fontWeight: FontWeight.w800,
                                        color: AppTheme.textPrimary,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 12),
                                Row(
                                  children: [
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
                                        f.status,
                                        style: TextStyle(
                                          color: statusColor,
                                          fontSize: 11,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ),
                                    const Spacer(),
                                    Icon(
                                      f.isAuthorized
                                          ? Icons.verified_rounded
                                          : Icons.pending_rounded,
                                      size: 16,
                                      color: f.isAuthorized
                                          ? AppTheme.success
                                          : AppTheme.textTertiary,
                                    ),
                                    const SizedBox(width: 4),
                                    Text(
                                      f.isAuthorized
                                          ? 'Authorized'
                                          : 'Pending Auth',
                                      style: TextStyle(
                                        fontSize: 11,
                                        color: f.isAuthorized
                                            ? AppTheme.success
                                            : AppTheme.textTertiary,
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                  ],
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
    final s = status.toLowerCase();
    if (s.contains('approved') || s.contains('authorized')) {
      return AppTheme.success;
    }
    if (s.contains('pending')) {
      return AppTheme.warning;
    }
    if (s.contains('rejected')) {
      return AppTheme.danger;
    }
    return AppTheme.info;
  }
}