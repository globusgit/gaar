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

  List<WorkOrder> get workOrders => _workOrders;
  String? get error => _error;
  bool get loading => _loading;

  Future<List<WorkOrder>> loadWorkOrders({bool refresh = false}) async {
    if (refresh) _workOrders = [];
    _setLoading(true);
    _clearError();
    try {
      final orgId = await _storage.getOrgId();
      final response = await _client.get(
        Endpoints.workOrders,
        query: {
          'orgId': orgId ?? '',
          'page': '1',
          'limit': '50',
        },
      );
      final list = ApiResponse.decodeList(response.body);
      _workOrders = list
          .map((e) => WorkOrder.fromJson(e as Map<String, dynamic>))
          .toList();
      return _workOrders;
    } on ApiException catch (e) {
      _error = e.message;
      return _workOrders;
    } catch (e) {
      _error = e.toString();
      return _workOrders;
    } finally {
      _setLoading(false);
    }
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
