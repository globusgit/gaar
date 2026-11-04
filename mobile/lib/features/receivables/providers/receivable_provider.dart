library mobile.features.receivables.providers.receivable_provider;

import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/api/api_response.dart';
import 'package:mobile/core/api/exceptions.dart';
import 'package:mobile/core/api/endpoints.dart';
import 'package:mobile/core/storage/token_storage.dart';
import 'package:mobile/features/receivables/models/receivable_model.dart';

class ReceivableProvider extends ChangeNotifier {
  ReceivableProvider({ApiClient? client, TokenStorage? storage})
      : _client = client ?? ApiClient(),
        _storage = storage ?? TokenStorage();

  final ApiClient _client;
  final TokenStorage _storage;

  List<Receivable> _receivables = [];
  String? _error;
  bool _loading = false;
  bool _loadingMore = false;
  bool _hasMore = true;
  int _page = 1;
  static const int _limit = 20;
  int _total = 0;

  List<Receivable> get receivables => _receivables;
  String? get error => _error;
  bool get loading => _loading;
  bool get loadingMore => _loadingMore;
  bool get hasMore => _hasMore;
  int get total => _total;

  Future<List<Receivable>> loadReceivables({
    bool refresh = false,
    String search = '',
  }) async {
    if (refresh) {
      _page = 1;
      _hasMore = true;
      _receivables = [];
    }
    if (_loading || _loadingMore || !_hasMore) {
      return _receivables;
    }
    if (_page == 1 && _receivables.isEmpty) {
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
        Endpoints.receivables,
        query: queryParams,
      );
      final data = ApiResponse.decodeMap(response.body);
      final list = data['data'] is List ? data['data'] as List : <dynamic>[];
      _total = (data['total'] as num?)?.toInt() ?? list.length;
      final items = list
          .map((e) => Receivable.fromJson(e as Map<String, dynamic>))
          .toList();
      if (refresh || _page == 1) {
        _receivables = items;
      } else {
        _receivables.addAll(items);
      }
      _hasMore = _receivables.length < _total || items.length >= _limit;
      if (items.isNotEmpty) {
        _page++;
      } else {
        _hasMore = false;
      }
      return _receivables;
    } on ApiException catch (e) {
      _error = e.message;
      return _receivables;
    } catch (e) {
      _error = e.toString();
      return _receivables;
    } finally {
      if (_page == 1 && _receivables.isEmpty && _loading) {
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
    await loadReceivables(refresh: false);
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
