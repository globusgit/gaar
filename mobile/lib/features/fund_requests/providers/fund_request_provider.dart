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
  bool _loadingMore = false;
  bool _hasMore = true;
  int _page = 1;
  static const int _limit = 20;
  String _search = '';
  String _status = '';
  String _scope = 'all';

  List<FundRequest> get fundRequests => _fundRequests;
  String? get error => _error;
  bool get loading => _loading;
  bool get loadingMore => _loadingMore;
  bool get hasMore => _hasMore;
  String get search => _search;
  String get status => _status;
  String get scope => _scope;

  set search(String value) {
    _search = value;
  }

  set status(String value) {
    _status = value;
  }

  set scope(String value) {
    _scope = value;
  }

  Future<List<FundRequest>> loadFundRequests({bool refresh = false}) async {
    if (refresh) {
      _page = 1;
      _hasMore = true;
      _fundRequests = [];
    }
    if (_loading || _loadingMore || !_hasMore) {
      return _fundRequests;
    }
    if (_page == 1 && _fundRequests.isEmpty) {
      _setLoading(true);
    } else {
      _loadingMore = true;
      notifyListeners();
    }
    _clearError();
    try {
      final orgId = await _storage.getOrgId();
      final response = await _client.get(
        Endpoints.fundRequests,
        query: {
          'orgId': orgId ?? '',
          'page': '$_page',
          'limit': '$_limit',
          if (_search.trim().isNotEmpty) 'search': _search.trim(),
          if (_status.trim().isNotEmpty) 'status': _status.trim(),
          'scope': _scope,
        },
      );
      final list = ApiResponse.decodeList(response.body);
      final items = list
          .map((e) => FundRequest.fromJson(e))
          .toList();
      if (refresh || _page == 1) {
        _fundRequests = items;
      } else {
        _fundRequests.addAll(items);
      }
      if (items.length < _limit) {
        _hasMore = false;
      } else {
        _page++;
      }
      return _fundRequests;
    } on ApiException catch (e) {
      _error = e.message;
      return _fundRequests;
    } catch (e) {
      _error = e.toString();
      return _fundRequests;
    } finally {
      _loadingMore = false;
      _setLoading(false);
    }
  }

  Future<void> loadMore() async {
    if (_loadingMore || _loading || !_hasMore) return;
    await loadFundRequests(refresh: false);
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
