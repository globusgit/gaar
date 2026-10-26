// Basic widget test for GAAR mobile app.
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/app.dart';

void main() {
  testWidgets('App smoke test', (WidgetTester tester) async {
    await tester.pumpWidget(const GaarApp());
    expect(find.byType(GaarApp), findsOneWidget);
  });
}
