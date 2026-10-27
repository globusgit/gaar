library mobile.core.config;

class AppConfig {
  AppConfig._();

  static const String appName = 'GAAR Mobile';
  static const String appVersion = '1.0.1';

  // Production API — always points to gaar.pro
  static const String apiBaseUrl = 'https://gaar.pro';

  static const Duration requestTimeout = Duration(seconds: 30);
}

