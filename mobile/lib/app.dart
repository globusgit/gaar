library mobile.app;

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/storage/token_storage.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/features/auth/providers/auth_provider.dart';
import 'package:mobile/features/dashboard/providers/dashboard_provider.dart';
import 'package:mobile/features/tenders/providers/tender_provider.dart';
import 'package:mobile/features/work_orders/providers/work_order_provider.dart';
import 'package:mobile/features/payments/providers/payment_provider.dart';
import 'package:mobile/features/receivables/providers/receivable_provider.dart';
import 'package:mobile/features/fund_requests/providers/fund_request_provider.dart';
import 'package:mobile/features/employees/providers/employee_provider.dart';
import 'package:mobile/features/clients/providers/client_provider.dart';
import 'package:mobile/features/auth/screens/splash_screen.dart';
import 'package:mobile/features/auth/screens/login_screen.dart';
import 'package:mobile/features/dashboard/screens/dashboard_screen.dart';
import 'package:mobile/features/settings/screens/settings_screen.dart';

class GaarApp extends StatelessWidget {
  const GaarApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        Provider(create: (_) => ApiClient()),
        Provider(create: (_) => TokenStorage()),
        ChangeNotifierProvider(
          create: (_) => AuthProvider(),
        ),
        ChangeNotifierProvider(
          create: (_) => DashboardProvider(),
        ),
        ChangeNotifierProvider(
          create: (_) => TenderProvider(),
        ),
        ChangeNotifierProvider(
          create: (_) => WorkOrderProvider(),
        ),
        ChangeNotifierProvider(
          create: (_) => PaymentProvider(),
        ),
        ChangeNotifierProvider(
          create: (_) => ReceivableProvider(),
        ),
        ChangeNotifierProvider(
          create: (_) => FundRequestProvider(),
        ),
        ChangeNotifierProvider(
          create: (_) => EmployeeProvider(),
        ),
        ChangeNotifierProvider(
          create: (_) => ClientProvider(),
        ),
      ],
      child: MaterialApp(
        title: 'GAAR Mobile',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.lightTheme(),
        home: const SplashScreen(),
        routes: {
          '/login': (_) => const LoginScreen(),
          '/dashboard': (_) => const DashboardScreen(),
          '/settings': (_) => const SettingsScreen(),
        },
      ),
    );
  }
}
