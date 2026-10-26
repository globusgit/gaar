library mobile.features.receivables.providers.receivable_provider;

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:mobile/core/api/api_client.dart';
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

  List<Receivable> get receivables => _receivables;
  String? get error => _error;
  bool get loading => _loading;

  Future<List<Receivable>> loadReceivables({bool refresh = false}) async {
    if (refresh) _receivables = [];
    _setLoading(true);
    _clearError();
    try {
      final orgId = await _storage.getOrgId();
      final response = await _client.get(
        Endpoints.receivables,
        query: {
          'orgId': orgId ?? '',
          'page': '1',
          'limit': '50',
        },
      );
      final data = _decodeMap(response.body);
      final list = (data['data'] ?? data) as List;
      _receivables = list
          .map((e) => Receivable.fromJson(e as Map<String, dynamic>))
          .toList();
      return _receivables;
    } on ApiException catch (e) {
      _error = e.message;
      return _receivables;
    } catch (e) {
      _error = e.toString();
      return _receivables;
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
