library mobile.features.auth.providers.auth_provider;

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/api/exceptions.dart';
import 'package:mobile/core/api/endpoints.dart';
import 'package:mobile/core/storage/token_storage.dart';
import 'package:mobile/features/auth/models/auth_models.dart';

class AuthProvider extends ChangeNotifier {
  AuthProvider({ApiClient? client, TokenStorage? storage})
      : _client = client ?? ApiClient(),
        _storage = storage ?? TokenStorage();

  final ApiClient _client;
  final TokenStorage _storage;

  bool _isAuthenticated = false;
  AuthUser? _user;
  String? _orgId;
  String? _error;
  bool _loading = false;

  bool get isAuthenticated => _isAuthenticated;
  AuthUser? get user => _user;
  String? get orgId => _orgId;
  String? get error => _error;
  bool get loading => _loading;

  Future<bool> login(String username, String password) async {
    _setLoading(true);
    _clearError();
    try {
      final response = await _client.post(
        Endpoints.signIn,
        body: LoginRequest(
          username: username,
          password: password,
        ).toJson(),
      );

      final data = jsonDecode(response.body) as Map<String, dynamic>;
      final loginResp = LoginResponse.fromJson(data);

      await _storage.saveToken(loginResp.token);
      await _storage.saveUser(loginResp.user);
      await _storage.saveOrgId(loginResp.orgId);

      _user = AuthUser.fromJson(loginResp.user);
      _orgId = loginResp.orgId;
      _isAuthenticated = true;
      notifyListeners();
      return true;
    } on ApiException catch (e) {
      _error = e.message;
      notifyListeners();
      return false;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    } finally {
      _setLoading(false);
    }
  }

  Future<bool> autoLogin() async {
    try {
      final token = await _storage.getToken();
      if (token == null || token.isEmpty) {
        _isAuthenticated = false;
        notifyListeners();
        return false;
      }
      final user = await _storage.getUser();
      final orgId = await _storage.getOrgId();
      if (user == null) {
        _isAuthenticated = false;
        notifyListeners();
        return false;
      }
      _user = AuthUser.fromJson(user);
      _orgId = orgId;
      _isAuthenticated = true;
      notifyListeners();
      return true;
    } catch (_) {
      _isAuthenticated = false;
      notifyListeners();
      return false;
    }
  }

  Future<void> logout() async {
    try {
      await _client.post(Endpoints.signOut);
    } catch (_) {}
    await _storage.clearAll();
    _user = null;
    _orgId = null;
    _isAuthenticated = false;
    _clearError();
    notifyListeners();
  }

  void _setLoading(bool value) {
    _loading = value;
    notifyListeners();
  }

  void _clearError() {
    _error = null;
  }

  void clearError() {
    _clearError();
    notifyListeners();
  }
}
