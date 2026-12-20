import 'dart:convert';
import 'dart:io';

const baseUrl = 'https://api.crossandsell.com/v1';
const bagId = 'example-linen-bag';
const pouchId = 'example-canvas-pouch';
const timeout = Duration(seconds: 15);

Future<void> main() async {
  final apiKey = Platform.environment['CROSSANDSELL_API_KEY'];
  if (apiKey == null || apiKey.trim().isEmpty) {
    stderr.writeln('Set CROSSANDSELL_API_KEY to your test store API key.');
    exitCode = 1;
    return;
  }

  final client = HttpClient()..connectionTimeout = timeout;
  try {
    await run(client, apiKey);
  } catch (error) {
    stderr.writeln(error.toString().replaceAll(apiKey, '[redacted]'));
    exitCode = 1;
  } finally {
    client.close(force: true);
  }
}

Future<void> run(HttpClient client, String apiKey) async {
  final store = await sendRequest(
    client,
    apiKey,
    'GET',
    Uri.parse('$baseUrl/store'),
  ) as Map;
  print('Store: ${store['storeName'] ?? 'Unknown store'}');
  if (store['mode'] != 'test') {
    throw StateError('This example requires a store in test mode.');
  }
  final domain = store['domain'] as String?;
  if (domain == null || domain.trim().isEmpty) {
    throw StateError(
      'Set your store domain in the Cross&Sell dashboard first.',
    );
  }
  final origin = Uri(scheme: 'https', host: domain);

  final upserted = await sendRequest(
    client,
    apiKey,
    'PUT',
    Uri.parse('$baseUrl/products'),
    {
      'products': [
        {
          'id': bagId,
          'title': 'Linen bag',
          'url': '$origin/products/$bagId',
          'price': 450,
          'currency': 'TRY',
        },
        {
          'id': pouchId,
          'title': 'Canvas pouch',
          'url': '$origin/products/$pouchId',
          'price': 250,
          'currency': 'TRY',
        },
      ],
    },
  ) as Map;
  print('Products upserted: ${upserted['upserted']}');

  final selection = await sendRequest(
    client,
    apiKey,
    'PUT',
    Uri.parse('$baseUrl/products/selection'),
    {
      'selected_ids': [bagId, pouchId],
      'offer_ids': [bagId],
    },
  ) as Map;
  print(
    'Products selected: ${selection['selected']} (offers enabled: ${selection['offers']})',
  );

  final offersUrl = Uri.parse('$baseUrl/offers').replace(
    queryParameters: {'product_id': bagId, 'visitor': 'example-visitor'},
  );
  final offers = await sendRequest(client, apiKey, 'GET', offersUrl) as List;
  print('Offers found: ${offers.length}');

  final order = await sendRequest(
    client,
    apiKey,
    'POST',
    Uri.parse('$baseUrl/orders'),
    {
      'id': 'example-order-1',
      'createdAt': DateTime.now().toUtc().toIso8601String(),
      'currency': 'TRY',
      'lines': [
        {'productId': bagId, 'quantity': 1, 'unitPrice': 450},
      ],
    },
  ) as Map;
  print('Order accepted (attributed: ${order['attributed']})');
}

Future<Object?> sendRequest(
  HttpClient client,
  String apiKey,
  String method,
  Uri uri, [
  Map<String, Object>? payload,
]) async {
  final request = await client.openUrl(method, uri).timeout(timeout);
  request.followRedirects = false;
  request.headers.set(HttpHeaders.authorizationHeader, 'Bearer $apiKey');
  request.headers.set(HttpHeaders.acceptHeader, 'application/json');
  if (payload != null) {
    request.headers.contentType = ContentType.json;
    request.add(utf8.encode(jsonEncode(payload)));
  }

  final response = await request.close().timeout(timeout);
  final text = await response.transform(utf8.decoder).join().timeout(timeout);
  if (response.statusCode < 200 || response.statusCode >= 300) {
    var message = '$method ${uri.path}: HTTP ${response.statusCode}';
    try {
      final body = jsonDecode(text);
      final error = body is Map ? body['error'] : null;
      if (error is Map &&
          error['code'] is String &&
          error['message'] is String) {
        message += ' ${error['code']}: ${error['message']}';
      }
    } on FormatException {
      // Keep the HTTP status if the response has no Store API error body.
    }
    throw HttpException(message);
  }

  return (jsonDecode(text) as Map)['data'];
}
