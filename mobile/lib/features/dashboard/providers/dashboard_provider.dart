library mobile.features.dashboard.providers.dashboard_provider;

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/api/api_response.dart';
import 'package:mobile/core/api/exceptions.dart';
import 'package:mobile/core/storage/token_storage.dart';
import 'package:mobile/features/dashboard/models/dashboard_models.dart';

class DashboardProvider extends ChangeNotifier {
  DashboardProvider({ApiClient? client, TokenStorage? storage})
      : _client = client ?? ApiClient(),
        _storage = storage ?? TokenStorage();

  final ApiClient _client;
  final TokenStorage _storage;

  DashboardStats? _stats;
  List<RecentActivity> _activities = [];
  String? _error;
  bool _loading = false;

  DashboardStats? get stats => _stats;
  List<RecentActivity> get activities => _activities;
  String? get error => _error;
  bool get loading => _loading;

  /// Loads dashboard stats from /api/mobile/stats — works for all roles.
  Future<void> loadStats() async {
    _setLoading(true);
    _clearError();
    try {
      final response = await _client.get('/api/mobile/stats');
      final data = ApiResponse.decodeMap(response.body);

      // Scoped count check for fund requests (non-admins see only their own FRs)
      try {
        final frRes = await _client.get('/api/fund-request', query: {'limit': '1'});
        final frDecoded = ApiResponse.decodeMap(frRes.body);
        if (frDecoded['total'] is num) {
          data['totalFundRequests'] = (frDecoded['total'] as num).toInt();
        }
      } catch (_) {}

      _stats = DashboardStats.fromJson(data);
    } on ApiException catch (e) {
      _error = e.message;
    } catch (e) {
      _error = e.toString();
    } finally {
      _setLoading(false);
    }
  }

  /// Loads recent activity from /api/activity-log.
  /// Returns empty list silently for non-admin users (API returns 403).
  Future<void> loadActivities() async {
    try {
      final orgId = await _storage.getOrgId();
      final response = await _client.get(
        '/api/activity-log',
        query: {
          'orgId': orgId ?? '',
          'page': '1',
          'limit': '10',
        },
      );
      _activities = ApiResponse.decodeList(response.body)
          .map(RecentActivity.fromJson)
          .toList();
    } on ApiException catch (e) {
      // 403 = user doesn't have activity-log access — not an error to show
      if (e.statusCode == 403 || e.statusCode == 401) {
        _activities = [];
      } else {
        _error = e.message;
      }
    } catch (_) {
      // Silently ignore activity fetch errors — dashboard still works
      _activities = [];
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
