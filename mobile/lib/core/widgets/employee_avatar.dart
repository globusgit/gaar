import 'package:flutter/material.dart';
import 'package:mobile/core/config/app_config.dart';
import 'package:mobile/core/storage/token_storage.dart';
import 'package:mobile/core/theme/app_theme.dart';

/// Loads stored employee photos from the same protected file route used by web.
class EmployeeAvatar extends StatefulWidget {
  const EmployeeAvatar({
    super.key,
    required this.name,
    this.photo,
    this.radius = 22,
  });

  final String name;
  final String? photo;
  final double radius;

  @override
  State<EmployeeAvatar> createState() => _EmployeeAvatarState();
}

class _EmployeeAvatarState extends State<EmployeeAvatar> {
  late Future<String?> _token;

  @override
  void initState() {
    super.initState();
    _token = TokenStorage().getToken();
  }

  @override
  void didUpdateWidget(covariant EmployeeAvatar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.photo != widget.photo) _token = TokenStorage().getToken();
  }

  Widget _initials() {
    final trimmedName = widget.name.trim();
    final letter = trimmedName.isEmpty ? '?' : trimmedName[0].toUpperCase();
    return CircleAvatar(
      radius: widget.radius,
      backgroundColor: AppTheme.employeeColor.withOpacity(.15),
      child: Text(
        letter,
        style: TextStyle(
          color: AppTheme.employeeColor,
          fontSize: widget.radius * .72,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  String _cleanFilename(String? raw) {
    if (raw == null || raw.trim().isEmpty) return '';
    var str = raw.trim();
    if (str.startsWith('http://') || str.startsWith('https://')) {
      final uri = Uri.tryParse(str);
      if (uri != null && uri.pathSegments.isNotEmpty) {
        str = uri.pathSegments.last;
      }
    }
    if (str.contains('/')) {
      str = str.split('/').last;
    }
    return str;
  }

  @override
  Widget build(BuildContext context) {
    final filename = _cleanFilename(widget.photo);
    if (filename.isEmpty || filename == 'default-avatar.jpg') {
      return _initials();
    }

    return FutureBuilder<String?>(
      future: _token,
      builder: (context, snapshot) {
        final token = snapshot.data;
        if (token == null || token.isEmpty) return _initials();
        final url =
            '${AppConfig.apiBaseUrl}/api/files/employees/${Uri.encodeComponent(filename)}';
        return CircleAvatar(
          radius: widget.radius,
          backgroundColor: AppTheme.surfaceVariant,
          child: ClipOval(
            child: Image.network(
              url,
              width: widget.radius * 2,
              height: widget.radius * 2,
              fit: BoxFit.cover,
              headers: {'Authorization': 'Bearer $token'},
              errorBuilder: (_, __, ___) => _initials(),
              loadingBuilder: (context, child, progress) =>
                  progress == null ? child : _initials(),
            ),
          ),
        );
      },
    );
  }
}
