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

  Widget _initials() => CircleAvatar(
    radius: widget.radius,
    backgroundColor: AppTheme.employeeColor.withOpacity(.15),
    child: Text(
      widget.name.trim().isEmpty ? '?' : widget.name.trim()[0].toUpperCase(),
      style: TextStyle(
        color: AppTheme.employeeColor,
        fontSize: widget.radius * .72,
        fontWeight: FontWeight.w700,
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final storedPhoto = widget.photo?.trim();
    final filename = storedPhoto == null ||
            storedPhoto.isEmpty ||
            storedPhoto == 'default-avatar.jpg'
        ? 'default-avatar.jpg'
        : storedPhoto;
    return FutureBuilder<String?>(
      future: _token,
      builder: (context, snapshot) {
        final token = snapshot.data;
        if (token == null || token.isEmpty) return _initials();
        final url = '${AppConfig.apiBaseUrl}/api/files/employees/${Uri.encodeComponent(filename)}';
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
              loadingBuilder: (context, child, progress) => progress == null
                  ? child
                  : _initials(),
            ),
          ),
        );
      },
    );
  }
}
