library mobile.features.employees.models.employee_model;

class Employee {
  final Map<String, dynamic> raw;
  final String id;
  final String name;
  final String empId;
  final String email;
  final String phone;
  final String designation;
  final String status;
  final String orgId;
  final String? photo;
  final String? managerName;
  final bool isManager;
  final String? createdAt;

  Employee({
    this.raw = const {},
    required this.id,
    required this.name,
    required this.empId,
    required this.email,
    required this.phone,
    required this.designation,
    required this.status,
    required this.orgId,
    this.photo,
    this.managerName,
    this.isManager = false,
    this.createdAt,
  });

  factory Employee.fromJson(Map<String, dynamic> json) {
    return Employee(raw: Map<String, dynamic>.from(json),
      id: json['_id'] ?? json['id'] ?? '',
      name: json['name'] ?? '',
      empId: json['empId'] ?? '',
      email: json['email'] ?? '',
      phone: json['phone'] ?? '',
      designation: json['designation'] ?? '',
      status: json['status'] ?? 'Active',
      orgId: json['orgId'] ?? '',
      photo: json['photo'] ??
          json['photoUrl'] ??
          json['avatar'] ??
          json['image'] ??
          json['personPhoto'],
      managerName: json['managerName'],
      isManager: json['isManager'] ?? false,
      createdAt: json['createdAt']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {...raw,
        'name': name,
        'empId': empId,
        'email': email,
        'phone': phone,
        'designation': designation,
        'status': status,
        'orgId': orgId,
        'photo': photo,
        'managerName': managerName,
        'isManager': isManager,
      };
}
