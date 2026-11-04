library mobile.features.employees.providers.employee_provider;

import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/api/api_response.dart';
import 'package:mobile/core/api/exceptions.dart';
import 'package:mobile/core/api/endpoints.dart';
import 'package:mobile/core/storage/token_storage.dart';
import 'package:mobile/features/employees/models/employee_model.dart';

class EmployeeProvider extends ChangeNotifier {
  EmployeeProvider({ApiClient? client, TokenStorage? storage})
      : _client = client ?? ApiClient(),
        _storage = storage ?? TokenStorage();

  final ApiClient _client;
  final TokenStorage _storage;

  List<Employee> _employees = [];
  String? _error;
  bool _loading = false;
  bool _loadingMore = false;
  bool _hasMore = true;
  int _page = 1;
  static const int _limit = 20;
  int _total = 0;

  List<Employee> get employees => _employees;
  String? get error => _error;
  bool get loading => _loading;
  bool get loadingMore => _loadingMore;
  bool get hasMore => _hasMore;
  int get total => _total;

  Future<List<Employee>> loadEmployees({
    bool refresh = false,
    String search = '',
  }) async {
    if (refresh) {
      _page = 1;
      _hasMore = true;
      _employees = [];
    }
    if (_loading || _loadingMore || !_hasMore) {
      return _employees;
    }
    if (_page == 1 && _employees.isEmpty) {
      _setLoading(true);
    } else {
      _loadingMore = true;
      notifyListeners();
    }
    _clearError();
    try {
      final orgId = await _storage.getOrgId();
      final queryParams = <String, String>{
        'orgId': orgId ?? '',
        'page': _page.toString(),
        'limit': _limit.toString(),
        if (search.trim().isNotEmpty) 'search': search.trim(),
      };
      final response = await _client.get(
        Endpoints.employees,
        query: queryParams,
      );
      final data = ApiResponse.decodeMap(response.body);
      final list = data['data'] is List ? data['data'] as List : <dynamic>[];
      _total = (data['total'] as num?)?.toInt() ?? list.length;
      final items = list
          .map((e) => Employee.fromJson(e as Map<String, dynamic>))
          .toList();
      if (refresh || _page == 1) {
        _employees = items;
      } else {
        _employees.addAll(items);
      }
      _hasMore = _employees.length < _total || items.length >= _limit;
      if (items.isNotEmpty) {
        _page++;
      } else {
        _hasMore = false;
      }
      return _employees;
    } on ApiException catch (e) {
      _error = e.message;
      return _employees;
    } catch (e) {
      _error = e.toString();
      return _employees;
    } finally {
      if (_page == 1 && _employees.isEmpty && _loading) {
        _setLoading(false);
      } else {
        _loadingMore = false;
        _loading = false;
        notifyListeners();
      }
    }
  }

  Future<void> loadMore() async {
    if (_loadingMore || _loading || !_hasMore) return;
    await loadEmployees(refresh: false);
  }

  void clearError() {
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

}
