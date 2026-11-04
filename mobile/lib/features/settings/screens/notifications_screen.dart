library mobile.features.settings.screens.notifications_screen;

import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:mobile/core/api/api_client.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/api/api_response.dart';
import 'package:provider/provider.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});
  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<Map<String, dynamic>> _items = [];
  bool _loading = true;
  String? _error;
  @override
  void initState() { super.initState(); _load(); }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final response = await context.read<ApiClient>().get('/api/notification', query: {'limit': '100'});
      final body = jsonDecode(response.body) as Map<String, dynamic>;
      if (!mounted) return;
      setState(() => _items = ApiResponse.decodeList(response.body));
    } catch (e) { if (mounted) setState(() => _error = e.toString()); }
    finally { if (mounted) setState(() => _loading = false); }
  }

  Future<void> _markRead(Map<String, dynamic> item) async {
    if (item['read'] == true) return;
    try { await context.read<ApiClient>().patch('/api/notification', body: {'notificationId': item['_id']}); await _load(); }
    catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString()))); }
  }

  Future<void> _clearOne(Map<String, dynamic> item) async {
    try { await context.read<ApiClient>().delete('/api/notification', query: {'notificationId': item['_id'].toString()}); await _load(); }
    catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString()))); }
  }

  Future<void> _clearAll() async {
    if (_items.isEmpty) return;
    try { await context.read<ApiClient>().delete('/api/notification', query: {'all': 'true'}); await _load(); }
    catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString()))); }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: AppTheme.background,
        appBar: AppBar(
          leading: const DashboardBackButton(color: Colors.white),
          title: const Text('Notifications'),
          backgroundColor: AppTheme.primary,
          actions: [
            TextButton(
              onPressed: _items.isEmpty ? null : _clearAll,
              child: const Text('Clear all', style: TextStyle(color: Colors.white)),
            ),
            IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
          ],
        ), body: _loading && _items.isEmpty ? const Center(child: CircularProgressIndicator()) : _error != null && _items.isEmpty ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Column(mainAxisSize: MainAxisSize.min, children: [Text(_error!, textAlign: TextAlign.center), const SizedBox(height: 12), FilledButton(onPressed: _load, child: const Text('Retry'))]))) : RefreshIndicator(onRefresh: _load, child: _items.isEmpty ? ListView(children: const [SizedBox(height: 180), Icon(Icons.notifications_none, size: 52, color: AppTheme.textTertiary), SizedBox(height: 12), Center(child: Text('No notifications'))]) : ListView.separated(padding: const EdgeInsets.all(12), itemCount: _items.length, separatorBuilder: (_, __) => const SizedBox(height: 8), itemBuilder: (context, index) {
    final item = _items[index];
    final read = item['read'] == true;
    return Card(child: ListTile(onTap: () => _markRead(item), leading: Icon(read ? Icons.notifications_none : Icons.notifications_active, color: read ? AppTheme.textTertiary : AppTheme.primary), title: Text(item['title']?.toString() ?? 'Notification', style: TextStyle(fontWeight: read ? FontWeight.normal : FontWeight.w700)), subtitle: Text('${item['message'] ?? ''}\n${item['createdAt'] ?? ''}'), isThreeLine: true, trailing: IconButton(tooltip: 'Clear', icon: const Icon(Icons.close), onPressed: () => _clearOne(item))));
  })));
}
