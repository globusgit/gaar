library mobile.features.dashboard.providers.dashboard_provider;

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/api/exceptions.dart';
import 'package:mobile/features/dashboard/models/dashboard_models.dart';

class DashboardProvider extends ChangeNotifier {
  DashboardProvider({ApiClient? client}) : _client = client ?? ApiClient();

  final ApiClient _client;

  DashboardStats? _stats;
  List<RecentActivity> _activities = [];
  String? _error;
  bool _loading = false;

  DashboardStats? get stats => _stats;
  List<RecentActivity> get activities => _activities;
  String? get error => _error;
  bool get loading => _loading;

  Future<void> loadStats() async {
    _setLoading(true);
    _clearError();
    try {
      final response = await _client.get('/api/dashboard/stats');
      final data = _decodeMap(response.body);
      _stats = DashboardStats.fromJson(data);
    } on ApiException catch (e) {
      _error = e.message;
    } catch (e) {
      _error = e.toString();
    } finally {
      _setLoading(false);
    }
  }

  Future<void> loadActivities() async {
    _setLoading(true);
    _clearError();
    try {
      final response = await _client.get('/api/activity-log');
      final data = _decodeMap(response.body);
      final list = (data['data'] ?? data) as List;
      _activities = list
          .map((e) => RecentActivity.fromJson(e as Map<String, dynamic>))
          .toList();
    } on ApiException catch (e) {
      _error = e.message;
    } catch (e) {
      _error = e.toString();
    } finally {
      _setLoading(false);
    }
  }

  Map<String, dynamic> _decodeMap(String body) {
    try {
      return jsonDecode(body) as Map<String, dynamic>;
    } catch (_) {
      return <String, dynamic>{};
    }
  }

  void _setLoading(bool value) {
    _loading = value;
    notifyListeners();
  }

  void _clearError() {
    _error = null;
  }
}
