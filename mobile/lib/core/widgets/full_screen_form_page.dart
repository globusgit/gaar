import 'package:flutter/material.dart';
import 'package:mobile/core/theme/app_theme.dart';

/// Full-screen page used for every "create" and "edit" form in the mobile app.
///
/// It replaces the old pop-up card (AlertDialog) with a proper page that has:
///  * an AppBar with a back button (always visible),
///  * a scrollable body ([content]),
///  * a fixed bottom action bar ([actions], e.g. Cancel / Save).
///
/// The page is opened with [pushFullScreenForm] and closed with
/// `Navigator.pop(context, result)` exactly like the old dialogs, so the
/// existing save / cancel logic keeps working unchanged.
class FullScreenFormPage extends StatelessWidget {
  const FullScreenFormPage({
    super.key,
    required this.title,
    required this.content,
    this.actions = const [],
    this.busy = false,
  });

  /// Title shown in the AppBar.
  final String title;

  /// Body of the form. Should scroll by itself (e.g. SingleChildScrollView).
  final Widget content;

  /// Buttons shown in the bottom bar (usually Cancel + Save).
  final List<Widget> actions;

  /// When true (e.g. while saving) the back button and the system back
  /// gesture are disabled so a request in flight is not abandoned.
  final bool busy;

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !busy,
      child: Scaffold(
        backgroundColor: AppTheme.background,
        appBar: AppBar(
          leading: IconButton(
            tooltip: 'Back',
            icon: const Icon(Icons.arrow_back, color: Colors.white),
            onPressed: busy ? null : () => Navigator.of(context).maybePop(),
          ),
          title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
          backgroundColor: AppTheme.primary,
          elevation: 0,
        ),
        body: SafeArea(
          top: false,
          bottom: actions.isEmpty,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
            child: content,
          ),
        ),
        bottomNavigationBar: actions.isEmpty
            ? null
            : Material(
                color: AppTheme.surface,
                elevation: 8,
                child: SafeArea(
                  top: false,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
                    child: Row(
                      children: [
                        for (var i = 0; i < actions.length; i++) ...[
                          if (i > 0) const SizedBox(width: 12),
                          Expanded(child: actions[i]),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
      ),
    );
  }
}

/// Opens [builder] as a full-screen page (instead of a pop-up dialog) and
/// returns the value passed to `Navigator.pop`.
Future<T?> pushFullScreenForm<T>(BuildContext context, WidgetBuilder builder) {
  return Navigator.of(context).push<T>(MaterialPageRoute<T>(builder: builder));
}