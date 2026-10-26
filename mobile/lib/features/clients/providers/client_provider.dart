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

  List<Client> get clients => _clients;
  String? get error => _error;
  bool get loading => _loading;

  Future<List<Client>> loadClients({bool refresh = false}) async {
    if (refresh) _clients = [];
    _setLoading(true);
    _clearError();
    try {
      final orgId = await _storage.getOrgId();
      final response = await _client.get(
        Endpoints.clients,
        query: {
          'orgId': orgId ?? '',
          'page': '1',
          'limit': '50',
        },
      );
      final list = ApiResponse.decodeList(response.body);
      _clients = list
          .map((e) => Client.fromJson(e as Map<String, dynamic>))
          .toList();
      return _clients;
    } on ApiException catch (e) {
      _error = e.message;
      return _clients;
    } catch (e) {
      _error = e.toString();
      return _clients;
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
