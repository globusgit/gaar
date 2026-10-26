library mobile.features.clients.models.client_model;

class Client {
  final String id;
  final String name;
  final String clientId;
  final String? website;
  final String? gst;
  final String? state;
  final String? phone;
  final String? email;
  final String orgId;
  final String? createdAt;

  Client({
    required this.id,
    required this.name,
    required this.clientId,
    this.website,
    this.gst,
    this.state,
    this.phone,
    this.email,
    required this.orgId,
    this.createdAt,
  });

  factory Client.fromJson(Map<String, dynamic> json) {
    return Client(
      id: json['_id'] ?? json['id'] ?? '',
      name: json['client'] ?? json['name'] ?? '',
      clientId: json['clientId'] ?? '',
      website: json['website']?.toString(),
      gst: (json['gstNo'] ?? json['gst'])?.toString(),
      state: json['state']?.toString(),
      phone: json['phone']?.toString(),
      email: (json['emailId'] ?? json['email'])?.toString(),
      orgId: json['orgId'] ?? '',
      createdAt: json['createdAt']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'name': name,
        'clientId': clientId,
        'website': website,
        'gst': gst,
        'state': state,
        'phone': phone,
        'email': email,
        'orgId': orgId,
      };
}
