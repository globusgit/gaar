library mobile.features.clients.screens.client_list_screen;

import 'package:flutter/material.dart';
import 'package:mobile/core/widgets/dashboard_navigation.dart';
import 'package:provider/provider.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/core/widgets/app_error.dart';
import 'package:mobile/core/widgets/app_loading.dart';
import 'package:mobile/core/widgets/empty_state.dart';
import 'package:mobile/features/clients/providers/client_provider.dart';
import 'package:mobile/core/widgets/record_actions.dart';

class ClientListScreen extends StatefulWidget {
  const ClientListScreen({super.key});

  @override
  State<ClientListScreen> createState() => _ClientListScreenState();
}

class _ClientListScreenState extends State<ClientListScreen> {
  final _searchCtrl = TextEditingController();
  final _scrollController = ScrollController();
  String _search = '';

  Future<void> _createClient() async {
    final saved = await showRecordForm(
      context,
      title: 'New Client',
      endpoint: '/api/client',
      fields: const [
        RecordField('client', 'Client Name', required: true),
        RecordField('website', 'Website'),
        RecordField('emailId', 'Email'),
        RecordField('phone', 'Phone'),
        RecordField('gstNo', 'GST Number'),
        RecordField('state', 'State'),
        RecordField('address', 'Address', multiline: true),
      ],
    );
    if (saved && mounted)
      await context.read<ClientProvider>().loadClients(refresh: true);
  }

  Future<void> _openClient(dynamic client) async {
    final values = {
      'client': client.name,
      'website': client.website,
      'emailId': client.email,
      'phone': client.phone,
      'gstNo': client.gst,
      'state': client.state,
    };
    await showRecordDetails(
      context,
      client.name,
      client.toJson(),
      onEdit: () async {
        final saved = await showRecordForm(
          context,
          title: 'Edit Client',
          endpoint: '/api/client',
          recordId: client.id,
          initialValues: values,
          fields: const [
            RecordField('client', 'Client Name', required: true),
            RecordField('website', 'Website'),
            RecordField('emailId', 'Email'),
            RecordField('phone', 'Phone'),
            RecordField('gstNo', 'GST Number'),
            RecordField('state', 'State'),
            RecordField('address', 'Address', multiline: true),
          ],
        );
        if (saved && mounted)
          await context.read<ClientProvider>().loadClients(refresh: true);
      },
      onDelete: () async {
        if (await deleteRecord(context, 'client', '/api/client', client.id) &&
            mounted)
          await context.read<ClientProvider>().loadClients(refresh: true);
      },
    );
  }

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<ClientProvider>().loadClients(refresh: true);
    });
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final maxScroll = _scrollController.position.maxScrollExtent;
    final currentScroll = _scrollController.position.pixels;
    if (currentScroll >= maxScroll - 200) {
      context.read<ClientProvider>().loadMore();
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        leading: const DashboardBackButton(color: Colors.white),
        title: const Text('Clients'),
        backgroundColor: AppTheme.clientColor,
        elevation: 0,
        actions: [
          IconButton(
            onPressed: () =>
                context.read<ClientProvider>().loadClients(refresh: true),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _createClient,
        child: const Icon(Icons.add),
        backgroundColor: AppTheme.clientColor,
      ),
      body: Column(
        children: [
          Container(
            color: AppTheme.clientColor,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: TextField(
              controller: _searchCtrl,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                hintText: 'Search clients...',
                hintStyle: TextStyle(color: Colors.white.withOpacity(0.6)),
                prefixIcon: Icon(
                  Icons.search,
                  color: Colors.white.withOpacity(0.7),
                ),
                filled: true,
                fillColor: Colors.white.withOpacity(0.15),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
                contentPadding: const EdgeInsets.symmetric(vertical: 12),
                suffixIcon: _search.isNotEmpty
                    ? IconButton(
                        icon: Icon(
                          Icons.clear,
                          color: Colors.white.withOpacity(0.7),
                        ),
                        onPressed: () {
                          _searchCtrl.clear();
                          setState(() => _search = '');
                        },
                      )
                    : null,
              ),
              onChanged: (v) => setState(() => _search = v),
            ),
          ),
          Expanded(
            child: Consumer<ClientProvider>(
              builder: (_, c, __) {
                if (c.loading && c.clients.isEmpty) return const PageLoading();
                if (c.error != null && c.clients.isEmpty) {
                  return AppError(
                    message: c.error!,
                    onRetry: () => c.loadClients(refresh: true),
                  );
                }
                final filtered = c.clients
                    .where(
                      (cl) =>
                          _search.isEmpty ||
                          cl.name.toLowerCase().contains(
                            _search.toLowerCase(),
                          ) ||
                          cl.clientId.toLowerCase().contains(
                            _search.toLowerCase(),
                          ),
                    )
                    .toList();
                if (filtered.isEmpty) {
                  return const EmptyState(
                    icon: Icons.business_center_outlined,
                    title: 'No clients',
                    subtitle: 'Clients will appear here.',
                  );
                }
                return RefreshIndicator(
                  onRefresh: () => c.loadClients(refresh: true),
                  child: ListView.builder(
                    controller: _scrollController,
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                    itemCount: filtered.length + (c.loadingMore ? 1 : 0),
                    itemBuilder: (_, i) {
                      if (i >= filtered.length) {
                        return const Padding(
                          padding: EdgeInsets.symmetric(vertical: 16),
                          child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                        );
                      }
                      final cl = filtered[i];
                      final initials = cl.name.isNotEmpty
                          ? cl.name[0].toUpperCase()
                          : '?';
                      return Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        decoration: BoxDecoration(
                          color: AppTheme.surface,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: AppTheme.divider, width: 1),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withOpacity(0.03),
                              blurRadius: 8,
                              offset: const Offset(0, 2),
                            ),
                          ],
                        ),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(16),
                          onTap: () => _openClient(cl),
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Row(
                              children: [
                                CircleAvatar(
                                  radius: 24,
                                  backgroundColor: AppTheme.clientColor
                                      .withOpacity(0.15),
                                  child: Text(
                                    initials,
                                    style: const TextStyle(
                                      color: AppTheme.clientColor,
                                      fontSize: 18,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 14),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        cl.name,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                          fontSize: 14,
                                          color: AppTheme.textPrimary,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        cl.clientId,
                                        style: const TextStyle(
                                          fontSize: 12,
                                          color: AppTheme.textSecondary,
                                        ),
                                      ),
                                      if (cl.gst != null && cl.gst!.isNotEmpty)
                                        Text(
                                          'GST: ${cl.gst}',
                                          style: const TextStyle(
                                            fontSize: 11,
                                            color: AppTheme.textTertiary,
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                                const Icon(
                                  Icons.chevron_right_rounded,
                                  color: AppTheme.textTertiary,
                                  size: 20,
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
