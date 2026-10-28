import 'package:flutter/material.dart';

class DashboardNavigationScope extends InheritedWidget {
  const DashboardNavigationScope({super.key, required this.onBack, required super.child});
  final VoidCallback onBack;

  static DashboardNavigationScope? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<DashboardNavigationScope>();

  @override
  bool updateShouldNotify(DashboardNavigationScope oldWidget) => onBack != oldWidget.onBack;
}

class DashboardBackButton extends StatelessWidget {
  const DashboardBackButton({super.key, this.color});
  final Color? color;

  @override
  Widget build(BuildContext context) => IconButton(
    tooltip: 'Back',
    icon: Icon(Icons.arrow_back, color: color),
    onPressed: () {
      final scope = DashboardNavigationScope.maybeOf(context);
      if (scope != null) {
        scope.onBack();
      } else {
        Navigator.of(context).maybePop();
      }
    },
  );
}
