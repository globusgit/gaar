import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdfrx/pdfrx.dart';
import 'package:provider/provider.dart';
import 'package:share_plus/share_plus.dart';

class WorkOrderDocumentsSection extends StatefulWidget {
  const WorkOrderDocumentsSection({
    super.key,
    required this.workOrderId,
    required this.readOnly,
  });

  final String workOrderId;
  final bool readOnly;

  @override
  State<WorkOrderDocumentsSection> createState() =>
      _WorkOrderDocumentsSectionState();
}

class _WorkOrderDocumentsSectionState extends State<WorkOrderDocumentsSection> {
  List<Map<String, dynamic>> _documents = [];
  PlatformFile? _selectedFile;
  bool _loading = true;
  bool _uploading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final response = await context.read<ApiClient>().get(
        '/api/work-order/documents',
        query: {'workOrderId': widget.workOrderId},
      );
      final decoded = jsonDecode(response.body);
      final raw = decoded is Map ? decoded['data'] : null;
      if (!mounted) return;
      setState(() {
        _documents = raw is List
            ? raw.whereType<Map>().map(Map<String, dynamic>.from).toList()
            : [];
      });
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _pickFile() async {
    try {
      final file = await FilePicker.pickFile(type: FileType.any);
      if (file == null) return;
      if ((await file.length() ?? 0) > 20 * 1024 * 1024) {
        _message('Choose a file smaller than 20 MB.');
      } else {
        setState(() => _selectedFile = file);
      }
    } catch (error) {
      _message('Could not select file: $error');
    }
  }

  Future<void> _upload() async {
    final file = _selectedFile;
    if (file == null) return;
    setState(() => _uploading = true);
    try {
      await context.read<ApiClient>().postMultipart(
        '/api/work-order/upload',
        fields: {'workOrderId': widget.workOrderId},
        files: {
          'file': [
            MultipartUploadFile(
              fileName: file.name,
              bytes: await file.readAsBytes(),
            ),
          ],
        },
      );
      setState(() => _selectedFile = null);
      await _load();
      _message('Document uploaded successfully.');
    } catch (error) {
      _message('Upload failed: $error');
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<File> _localFile(Map<String, dynamic> document) async {
    final rawPath = document['filePath']?.toString() ?? '';
    final path = rawPath.startsWith('/') ? rawPath : '/$rawPath';
    final response = await context.read<ApiClient>().get(path);
    final directory = await getTemporaryDirectory();
    final name = document['fileName']?.toString() ?? 'document';
    final file = File('${directory.path}/$name');
    await file.writeAsBytes(response.bodyBytes);
    return file;
  }

  Future<void> _open(Map<String, dynamic> document) async {
    try {
      final file = await _localFile(document);
      if (!mounted) return;
      final isImage = (document['fileType']?.toString() ?? '').startsWith(
        'image/',
      );
      final isPdf = document['fileType']?.toString() == 'application/pdf';
      if (isImage) {
        await showDialog<void>(
          context: context,
          builder: (dialogContext) => Dialog.fullscreen(
            child: Scaffold(
              appBar: AppBar(
                title: Text(document['fileName']?.toString() ?? 'Document'),
                leading: IconButton(
                  onPressed: () => Navigator.pop(dialogContext),
                  tooltip: 'Back',
                  icon: const Icon(Icons.arrow_back),
                ),
                actions: [
                  IconButton(
                    tooltip: 'Download',
                    onPressed: () => _save(document),
                    icon: const Icon(Icons.download_outlined),
                  ),
                ],
              ),
              body: Center(
                child: InteractiveViewer(
                  minScale: .5,
                  maxScale: 5,
                  child: Image.file(file, fit: BoxFit.contain),
                ),
              ),
            ),
          ),
        );
      } else if (isPdf) {
        await showDialog<void>(
          context: context,
          builder: (dialogContext) => Dialog.fullscreen(
            child: Scaffold(
              appBar: AppBar(
                title: Text(document['fileName']?.toString() ?? 'PDF Preview'),
                leading: IconButton(
                  onPressed: () => Navigator.pop(dialogContext),
                  tooltip: 'Back',
                  icon: const Icon(Icons.arrow_back),
                ),
                actions: [
                  IconButton(
                    tooltip: 'Download or share',
                    onPressed: () => Share.shareXFiles([XFile(file.path)]),
                    icon: const Icon(Icons.download_outlined),
                  ),
                ],
              ),
              body: PdfViewer.file(file.path),
            ),
          ),
        );
      } else {
        await Share.shareXFiles(
          [XFile(file.path)],
          text:
              'Open ${document['fileName'] ?? 'document'} in a compatible app.',
        );
      }
    } catch (error) {
      _message('Could not open document: $error');
    }
  }

  Future<void> _save(Map<String, dynamic> document) async {
    try {
      final file = await _localFile(document);
      final saved = await FilePicker.saveFile(
        fileName: document['fileName']?.toString() ?? 'document',
        bytes: await file.readAsBytes(),
        mimeType:
            document['fileType']?.toString() ?? 'application/octet-stream',
      );
      if (saved != null && mounted) _message('Document saved successfully.');
    } catch (error) {
      _message('Could not save document: $error');
    }
  }

  Future<void> _delete(Map<String, dynamic> document) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Delete document?'),
        content: Text('Delete ${document['fileName'] ?? 'this document'}?'),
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
        '/api/work-order/documents/${document['_id']}',
      );
      await _load();
    } catch (error) {
      _message('Could not delete document: $error');
    }
  }

  void _message(String message) {
    if (mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Row(
        children: [
          const Expanded(
            child: Text(
              'Documents',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
          ),
          IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
        ],
      ),
      if (!widget.readOnly) ...[
        OutlinedButton.icon(
          onPressed: _uploading ? null : _pickFile,
          icon: const Icon(Icons.attach_file),
          label: Text(_selectedFile?.name ?? 'Choose a document'),
        ),
        if (_selectedFile != null)
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: _uploading ? null : _upload,
              icon: _uploading
                  ? const SizedBox.square(
                      dimension: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Icon(Icons.cloud_upload_outlined),
              label: Text(_uploading ? 'Uploading…' : 'Upload'),
            ),
          ),
      ],
      const SizedBox(height: 8),
      if (_loading) const LinearProgressIndicator(),
      if (_error != null)
        TextButton.icon(
          onPressed: _load,
          icon: const Icon(Icons.refresh),
          label: Text('Could not load documents. Retry. $_error'),
        )
      else if (!_loading && _documents.isEmpty)
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 12),
          child: Text('No documents uploaded.'),
        )
      else
        for (final document in _documents)
          Card(
            child: ListTile(
              leading: _icon(document),
              title: Text(
                document['fileName']?.toString() ?? 'Document',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              subtitle: Text(document['fileType']?.toString() ?? 'File'),
              onTap: () => _open(document),
              trailing: Wrap(
                spacing: 0,
                children: [
                  IconButton(
                    tooltip: 'Download',
                    onPressed: () => _save(document),
                    icon: const Icon(Icons.download_outlined),
                  ),
                  if (!widget.readOnly)
                    IconButton(
                      tooltip: 'Delete',
                      onPressed: () => _delete(document),
                      icon: const Icon(
                        Icons.delete_outline,
                        color: AppTheme.danger,
                      ),
                    ),
                ],
              ),
            ),
          ),
    ],
  );

  Widget _icon(Map<String, dynamic> document) {
    final type = document['fileType']?.toString() ?? '';
    return Icon(
      type.startsWith('image/')
          ? Icons.image_outlined
          : type == 'application/pdf'
          ? Icons.picture_as_pdf_outlined
          : Icons.insert_drive_file_outlined,
      color: type == 'application/pdf' ? AppTheme.danger : AppTheme.primary,
    );
  }
}