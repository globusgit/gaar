library mobile.features.fund_requests.providers.fund_request_provider;

import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/api/api_response.dart';
import 'package:mobile/core/api/exceptions.dart';
import 'package:mobile/core/api/endpoints.dart';
import 'package:mobile/core/storage/token_storage.dart';
import 'package:mobile/features/fund_requests/models/fund_request_model.dart';

class FundRequestProvider extends ChangeNotifier {
  FundRequestProvider({ApiClient? client, TokenStorage? storage})
      : _client = client ?? ApiClient(),
        _storage = storage ?? TokenStorage();

  final ApiClient _client;
  final TokenStorage _storage;

  List<FundRequest> _fundRequests = [];
  String? _error;
  bool _loading = false;
  String _search = '';
  String _scope = 'mine';

  List<FundRequest> get fundRequests => _fundRequests;
  String? get error => _error;
  bool get loading => _loading;
  String get search => _search;
  String get scope => _scope;

  set search(String value) {
    _search = value;
  }

  set scope(String value) {
    _scope = value;
  }

  Future<List<FundRequest>> loadFundRequests({bool refresh = false}) async {
    if (refresh) _fundRequests = [];
    _setLoading(true);
    _clearError();
    try {
      final orgId = await _storage.getOrgId();
      final response = await _client.get(
        Endpoints.fundRequests,
        query: {
          'orgId': orgId ?? '',
          'page': '1',
          'limit': '50',
          if (_search.trim().isNotEmpty) 'search': _search.trim(),
          'scope': _scope,
        },
      );
      final list = ApiResponse.decodeList(response.body);
      _fundRequests = list
          .map((e) => FundRequest.fromJson(e as Map<String, dynamic>))
          .toList();
      return _fundRequests;
    } on ApiException catch (e) {
      _error = e.message;
      return _fundRequests;
    } catch (e) {
      _error = e.toString();
      return _fundRequests;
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
