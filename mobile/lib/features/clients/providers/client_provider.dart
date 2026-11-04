library mobile.features.clients.providers.client_provider;

import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/api/api_response.dart';
import 'package:mobile/core/api/exceptions.dart';
import 'package:mobile/core/api/endpoints.dart';
import 'package:mobile/core/storage/token_storage.dart';
import 'package:mobile/features/clients/models/client_model.dart';

class ClientProvider extends ChangeNotifier {
  ClientProvider({ApiClient? client, TokenStorage? storage})
      : _client = client ?? ApiClient(),
        _storage = storage ?? TokenStorage();

  final ApiClient _client;
  final TokenStorage _storage;

  List<Client> _clients = [];
  String? _error;
  bool _loading = false;
  bool _loadingMore = false;
  bool _hasMore = true;
  int _page = 1;
  static const int _limit = 20;

  List<Client> get clients => _clients;
  String? get error => _error;
  bool get loading => _loading;
  bool get loadingMore => _loadingMore;
  bool get hasMore => _hasMore;

  Future<List<Client>> loadClients({
    bool refresh = false,
    String search = '',
  }) async {
    if (refresh) {
      _page = 1;
      _hasMore = true;
      _clients = [];
    }
    if (_loading || _loadingMore || !_hasMore) {
      return _clients;
    }
    if (_page == 1 && _clients.isEmpty) {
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
        Endpoints.clients,
        query: queryParams,
      );
      final data = ApiResponse.decodeMap(response.body);
      final items = data['data'] is List
          ? (data['data'] as List)
              .whereType<Map>()
              .map((e) => Client.fromJson(Map<String, dynamic>.from(e)))
              .toList()
          : <Client>[];
      final total = data['total'] is int
          ? data['total'] as int
          : (data['totalPages'] is int ? (data['totalPages'] as int) * _limit : items.length + _clients.length);
      if (refresh || _page == 1) {
        _clients = items;
      } else {
        _clients.addAll(items);
      }
      _hasMore = _clients.length < total;
      if (items.isNotEmpty) {
        _page++;
      } else {
        _hasMore = false;
      }
      return _clients;
    } on ApiException catch (e) {
      _error = e.message;
      return _clients;
    } catch (e) {
      _error = e.toString();
      return _clients;
    } finally {
      if (_page == 1 && _clients.isEmpty && _loading) {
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
    await loadClients(refresh: false);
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
