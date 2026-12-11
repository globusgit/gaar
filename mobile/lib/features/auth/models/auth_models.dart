library mobile.features.auth.models.auth_models;

class LoginRequest {
  final String username;
  final String password;

  LoginRequest({required this.username, required this.password});

  Map<String, dynamic> toJson() => {'username': username, 'password': password};
}

class LoginResponse {
  final String token;
  final Map<String, dynamic> user;
  final String orgId;

  LoginResponse({required this.token, required this.user, required this.orgId});

  factory LoginResponse.fromJson(Map<String, dynamic> json) {
    return LoginResponse(
      token: json['token'] ?? json['accessToken'] ?? '',
      user: json['user'] ?? {},
      orgId: json['orgId'] ?? '',
    );
  }
}

class AuthUser {
  final String id;
  final String username;
  final String? employeeName;
  final String role;
  final String? orgId;
  final String? orgName;
  final String? email;
  final String? phone;
  final String? photo;
  final List<String> modules;

  /// Employee designation (e.g. "Director"). `null` means it has not been
  /// loaded yet; the login response does not carry it, so it is filled in from
  /// the employee profile after sign-in.
  final String? designation;

  AuthUser({
    required this.id,
    required this.username,
    this.employeeName,
    required this.role,
    this.orgId,
    this.orgName,
    this.email,
    this.phone,
    this.photo,
    this.modules = const [],
    this.designation,
  });

  /// Same rule as the web app: a Director is someone whose designation is
  /// "Director" (or whose role is DIRECTOR).
  bool get isDirector =>
      role == 'DIRECTOR' ||
      (designation ?? '').trim().toLowerCase() == 'director';

  factory AuthUser.fromJson(Map<String, dynamic> json) {
    return AuthUser(
      id: json['_id'] ?? json['id'] ?? '',
      username: json['username'] ?? '',
      employeeName: json['employeeName'] ?? json['name'] ?? json['displayName'],
      role: json['role'] ?? 'USER',
      orgId: json['orgId'],
      orgName:
          json['orgName'] ?? json['companyName'] ?? json['organizationName'],
      email: json['email'],
      phone: json['phone'],
      photo: json['photo']?.toString(),
      modules:
          (json['modules'] as List?)?.whereType<String>().toList() ?? const [],
      designation: json['designation']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'username': username,
    'employeeName': employeeName,
    'role': role,
    'orgId': orgId,
    'orgName': orgName,
    'email': email,
    'phone': phone,
    'photo': photo,
    'modules': modules,
    'designation': designation,
  };
}