library mobile.core.api.endpoints;

class Endpoints {
  Endpoints._();

  static const String signIn = '/api/signin';   // custom mobile-friendly endpoint (no 302)
  static const String signOut = '/api/auth/signout';

  static const String tenders = '/api/tender';
  static const String tenderById = '/api/tender/{id}';

  static const String workOrders = '/api/work-order';
  static const String workOrderById = '/api/work-order/{id}';

  static const String payments = '/api/payment';
  static const String paymentById = '/api/payment/{id}';

  static const String receivables = '/api/receivable';
  static const String receivableById = '/api/receivable/{id}';

  static const String fundRequests = '/api/fund-request';
  static const String fundRequestById = '/api/fund-request/{id}';

  static const String employees = '/api/employee';
  static const String employeeById = '/api/employee/{id}';

  static const String clients = '/api/client';
  static const String clientById = '/api/client/{id}';

  static String path(String template, String id) =>
      template.replaceAll('{id}', id);
}
