library mobile.features.tenders.providers.tender_provider;

import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/api/api_response.dart';
import 'package:mobile/core/api/exceptions.dart';
import 'package:mobile/core/api/endpoints.dart';
import 'package:mobile/core/storage/token_storage.dart';
import 'package:mobile/features/tenders/models/tender_model.dart';

class TenderProvider extends ChangeNotifier {
  TenderProvider({ApiClient? client, TokenStorage? storage})
      : _client = client ?? ApiClient(),
        _storage = storage ?? TokenStorage();

  final ApiClient _client;
  final TokenStorage _storage;

  List<Tender> _tenders = [];
  String? _error;
  bool _loading = false;
  bool _loadingMore = false;
  bool _hasMore = true;
  int _page = 1;
  static const int _limit = 20;

  List<Tender> get tenders => _tenders;
  String? get error => _error;
  bool get loading => _loading;
  bool get loadingMore => _loadingMore;
  bool get hasMore => _hasMore;

  Future<List<Tender>> loadTenders({
    bool refresh = false,
    String search = '',
  }) async {
    if (refresh) {
      _page = 1;
      _hasMore = true;
      _tenders = [];
    }
    if (_loading || _loadingMore || !_hasMore) {
      return _tenders;
    }
    if (_page == 1 && _tenders.isEmpty) {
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
        Endpoints.tenders,
        query: queryParams,
      );
      final data = ApiResponse.decodeMap(response.body);
      final items = data['data'] is List
          ? (data['data'] as List)
              .whereType<Map>()
              .map((e) => Tender.fromJson(Map<String, dynamic>.from(e)))
              .toList()
          : <Tender>[];
      final total = data['total'] is int
          ? data['total'] as int
          : items.length + _tenders.length;
      if (refresh || _page == 1) {
        _tenders = items;
      } else {
        _tenders.addAll(items);
      }
      _hasMore = _tenders.length < total;
      if (items.isNotEmpty) {
        _page++;
      } else {
        _hasMore = false;
      }
      return _tenders;
    } on ApiException catch (e) {
      _error = e.message;
      return _tenders;
    } catch (e) {
      _error = e.toString();
      return _tenders;
    } finally {
      if (_page == 1 && _tenders.isEmpty && _loading) {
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
    await loadTenders(refresh: false);
  }

  Future<Tender?> createTender(Map<String, dynamic> body) async {
    _setLoading(true);
    _clearError();
    try {
      final orgId = await _storage.getOrgId();
      final payload = {...body, 'orgId': orgId};
      final response = await _client.post(Endpoints.tenders, body: payload);
      final data = ApiResponse.decodeMap(response.body);
      final record = data['data'] is Map
          ? Map<String, dynamic>.from(data['data'] as Map)
          : data;
      final tender = Tender.fromJson(record);
      _tenders.insert(0, tender);
      notifyListeners();
      return tender;
    } on ApiException catch (e) {
      _error = e.message;
      return null;
    } catch (e) {
      _error = e.toString();
      return null;
    } finally {
      _setLoading(false);
    }
  }

  Future<bool> updateTender(String id, Map<String, dynamic> body) async {
    _setLoading(true);
    _clearError();
    try {
      await _client.patch(
        Endpoints.path(Endpoints.tenderById, id),
        body: body,
      );
      _tenders = _tenders.map((t) {
        if (t.id == id) return Tender.fromJson({...t.toJson(), ...body});
        return t;
      }).toList();
      notifyListeners();
      return true;
    } on ApiException catch (e) {
      _error = e.message;
      return false;
    } catch (e) {
      _error = e.toString();
      return false;
    } finally {
      _setLoading(false);
    }
  }

  Future<bool> deleteTender(String id) async {
    _setLoading(true);
    _clearError();
    try {
      await _client.delete(Endpoints.path(Endpoints.tenderById, id));
      _tenders.removeWhere((t) => t.id == id);
      notifyListeners();
      return true;
    } on ApiException catch (e) {
      _error = e.message;
      return false;
    } catch (e) {
      _error = e.toString();
      return false;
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
