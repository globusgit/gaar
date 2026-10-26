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
    final prefs = await _prefs;
    return prefs.getString(_tokenKey);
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
    final prefs = await _prefs;
    final raw = prefs.getString(_userKey);
    if (raw == null || raw.isEmpty) return null;
    return jsonDecode(raw) as Map<String, dynamic>;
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
    final prefs = await _prefs;
    return prefs.getString(_orgIdKey);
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
