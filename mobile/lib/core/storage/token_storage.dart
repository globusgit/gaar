library mobile.core.storage.token_storage;

import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class TokenStorage {
  TokenStorage();

  static const String _tokenKey = 'gaar_auth_token';
  static const String _userKey = 'gaar_user';
  static const String _orgIdKey = 'gaar_org_id';

  Future<SharedPreferences> get _prefs => SharedPreferences.getInstance();

  Future<bool> saveToken(String token) async {
    final prefs = await _prefs;
    return await prefs.setString(_tokenKey, token);
  }

  Future<String?> getToken() async {
    try {
      final prefs = await _prefs;
      return prefs.getString(_tokenKey);
    } catch (_) {
      return null;
    }
  }

  Future<bool> removeToken() async {
    final prefs = await _prefs;
    return await prefs.remove(_tokenKey);
  }

  Future<bool> saveUser(Map<String, dynamic> user) async {
    final prefs = await _prefs;
    return await prefs.setString(_userKey, jsonEncode(user));
  }

  Future<Map<String, dynamic>?> getUser() async {
    try {
      final prefs = await _prefs;
      final raw = prefs.getString(_userKey);
      if (raw == null || raw.isEmpty) return null;
      final decoded = jsonDecode(raw);
      if (decoded is Map<String, dynamic>) return decoded;
      return null;
    } catch (_) {
      return null;
    }
  }

  Future<bool> removeUser() async {
    final prefs = await _prefs;
    return await prefs.remove(_userKey);
  }

  Future<bool> saveOrgId(String orgId) async {
    final prefs = await _prefs;
    return await prefs.setString(_orgIdKey, orgId);
  }

  Future<String?> getOrgId() async {
    try {
      final prefs = await _prefs;
      return prefs.getString(_orgIdKey);
    } catch (_) {
      return null;
    }
  }

  Future<bool> removeOrgId() async {
    final prefs = await _prefs;
    return await prefs.remove(_orgIdKey);
  }

  Future<bool> clearAll() async {
    final prefs = await _prefs;
    await prefs.remove(_tokenKey);
    await prefs.remove(_userKey);
    await prefs.remove(_orgIdKey);
    return true;
  }
}
