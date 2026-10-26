library mobile.features.tenders.providers.tender_provider;

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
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
  bool _hasMore = true;
  int _page = 1;

  List<Tender> get tenders => _tenders;
  String? get error => _error;
  bool get loading => _loading;
  bool get hasMore => _hasMore;

  Future<List<Tender>> loadTenders({bool refresh = false}) async {
    if (refresh) {
      _page = 1;
      _hasMore = true;
      _tenders = [];
    }
    if (!_hasMore || _loading) return _tenders;
    _setLoading(true);
    _clearError();
    try {
      final orgId = await _storage.getOrgId();
      final response = await _client.get(
        Endpoints.tenders,
        query: {
          'orgId': orgId ?? '',
          'page': _page.toString(),
          'limit': '20',
        },
      );
      final data = _decodeMap(response.body);
      final page = PaginatedResponse.fromJson(data, Tender.fromJson);
      _tenders.addAll(page.data);
      _hasMore = _tenders.length < page.total;
      _page++;
      return _tenders;
    } on ApiException catch (e) {
      _error = e.message;
      return _tenders;
    } catch (e) {
      _error = e.toString();
      return _tenders;
    } finally {
      _setLoading(false);
    }
  }

  Future<Tender?> createTender(Map<String, dynamic> body) async {
    _setLoading(true);
    _clearError();
    try {
      final orgId = await _storage.getOrgId();
      final payload = {...body, 'orgId': orgId};
      final response = await _client.post(Endpoints.tenders, body: payload);
      final data = _decodeMap(response.body);
      final tender = Tender.fromJson(data);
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

  Map<String, dynamic> _decodeMap(String body) {
    try {
      return jsonDecode(body) as Map<String, dynamic>;
    } catch (_) {
      return <String, dynamic>{};
    }
  }
}
