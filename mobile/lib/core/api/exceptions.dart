library mobile.core.api.exceptions;

class ApiException implements Exception {
  final String message;
  final int? statusCode;

  ApiException(this.message, [this.statusCode]);

  @override
  String toString() => 'ApiException$statusCode: $message';
}

class UnauthorizedException extends ApiException {
  UnauthorizedException([String? message])
      : super(message ?? 'Unauthorized', 401);
}

class NotFoundException extends ApiException {
  NotFoundException([String? message])
      : super(message ?? 'Not found', 404);
}

class ServerException extends ApiException {
  ServerException([String? message])
      : super(message ?? 'Internal server error', 500);
}

class NetworkException extends ApiException {
  NetworkException([String? message])
      : super(message ?? 'Network error', null);
}
