library mobile.features.work_orders.providers.work_order_provider;

import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/api/api_response.dart';
import 'package:mobile/core/api/exceptions.dart';
import 'package:mobile/core/api/endpoints.dart';
import 'package:mobile/core/storage/token_storage.dart';
import 'package:mobile/features/work_orders/models/work_order_model.dart';

class WorkOrderProvider extends ChangeNotifier {
  WorkOrderProvider({ApiClient? client, TokenStorage? storage})
      : _client = client ?? ApiClient(),
        _storage = storage ?? TokenStorage();

  final ApiClient _client;
  final TokenStorage _storage;

  List<WorkOrder> _workOrders = [];
  String? _error;
  bool _loading = false;
  bool _loadingMore = false;
  bool _hasMore = true;
  int _page = 1;
  static const int _limit = 20;

  List<WorkOrder> get workOrders => _workOrders;
  String? get error => _error;
  bool get loading => _loading;
  bool get loadingMore => _loadingMore;
  bool get hasMore => _hasMore;

  Future<List<WorkOrder>> loadWorkOrders({
    bool refresh = false,
    String search = '',
  }) async {
    if (refresh) {
      _page = 1;
      _hasMore = true;
      _workOrders = [];
    }
    if (_loading || _loadingMore || !_hasMore) {
      return _workOrders;
    }
    if (_page == 1 && _workOrders.isEmpty) {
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
        Endpoints.workOrders,
        query: queryParams,
      );
      final data = ApiResponse.decodeMap(response.body);
      final items = data['data'] is List
          ? (data['data'] as List)
              .whereType<Map>()
              .map((e) => WorkOrder.fromJson(Map<String, dynamic>.from(e)))
              .toList()
          : <WorkOrder>[];
      final total = data['total'] is int ? data['total'] as int : items.length + _workOrders.length;
      if (refresh || _page == 1) {
        _workOrders = items;
      } else {
        _workOrders.addAll(items);
      }
      _hasMore = _workOrders.length < total;
      if (items.isNotEmpty) {
        _page++;
      } else {
        _hasMore = false;
      }
      return _workOrders;
    } on ApiException catch (e) {
      _error = e.message;
      return _workOrders;
    } catch (e) {
      _error = e.toString();
      return _workOrders;
    } finally {
      if (_page == 1 && _workOrders.isEmpty && _loading) {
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
    await loadWorkOrders(refresh: false);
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
