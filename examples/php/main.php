<?php

declare(strict_types=1);

const BASE_URL = 'https://api.crossandsell.com/v1';
const BAG_ID = 'example-linen-bag';
const POUCH_ID = 'example-canvas-pouch';

function request(string $apiKey, string $method, string $path, ?array $payload = null): array
{
    $curl = curl_init(BASE_URL . $path);
    $headers = ['Authorization: Bearer ' . $apiKey, 'Accept: application/json'];
    $options = [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
    ];
    if ($payload !== null) {
        $headers[] = 'Content-Type: application/json';
        $options[CURLOPT_POSTFIELDS] = json_encode($payload, JSON_THROW_ON_ERROR);
    }
    $options[CURLOPT_HTTPHEADER] = $headers;
    curl_setopt_array($curl, $options);

    $response = curl_exec($curl);
    if ($response === false) {
        throw new RuntimeException("Could not complete $method $path.");
    }
    $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    $body = json_decode($response, true);
    if ($status < 200 || $status >= 300) {
        $code = str_replace($apiKey, '[redacted]', $body['error']['code'] ?? 'unknown_error');
        $message = str_replace($apiKey, '[redacted]', $body['error']['message'] ?? 'Request failed.');
        throw new RuntimeException("HTTP $status $code: $message");
    }
    if (!isset($body['data']) || !is_array($body['data'])) {
        throw new RuntimeException('Unexpected response from the Cross&Sell Store API.');
    }
    return $body['data'];
}

$apiKey = trim(getenv('CROSSANDSELL_API_KEY') ?: '');
if ($apiKey === '') {
    fwrite(STDERR, "Set CROSSANDSELL_API_KEY to a key from a test-mode store.\n");
    exit(1);
}
if (!extension_loaded('curl')) {
    fwrite(STDERR, "Enable the PHP cURL extension to run this example.\n");
    exit(1);
}

try {
    $store = request($apiKey, 'GET', '/store');
    echo 'Store: ' . ($store['storeName'] ?? '(unnamed)') . PHP_EOL;
    if (($store['mode'] ?? null) !== 'test') {
        throw new RuntimeException('This example requires a test-mode store.');
    }
    $domain = $store['domain'] ?? null;
    if (!$domain) {
        throw new RuntimeException('Set a store domain in the dashboard first.');
    }

    $products = request($apiKey, 'PUT', '/products', ['products' => [
        ['id' => BAG_ID, 'title' => 'Linen bag', 'url' => "https://$domain/products/" . BAG_ID, 'price' => 450, 'currency' => 'TRY'],
        ['id' => POUCH_ID, 'title' => 'Canvas pouch', 'url' => "https://$domain/products/" . POUCH_ID, 'price' => 250, 'currency' => 'TRY'],
    ]]);
    echo "Products upserted: {$products['upserted']}\n";

    $selection = request($apiKey, 'PUT', '/products/selection', [
        'selected_ids' => [BAG_ID, POUCH_ID],
        'offer_ids' => [BAG_ID],
    ]);
    echo "Products selected: {$selection['selected']} (offers enabled: {$selection['offers']})\n";

    $query = http_build_query(['product_id' => BAG_ID, 'visitor' => 'example-visitor']);
    $offers = request($apiKey, 'GET', '/offers?' . $query);
    echo 'Offers found: ' . count($offers) . PHP_EOL;

    $order = request($apiKey, 'POST', '/orders', [
        'id' => 'example-order-1',
        'createdAt' => gmdate('Y-m-d\TH:i:s\Z'),
        'currency' => 'TRY',
        'lines' => [['productId' => BAG_ID, 'quantity' => 1, 'unitPrice' => 450]],
    ]);
    echo "Order accepted (attributed: {$order['attributed']})\n";
} catch (RuntimeException $error) {
    fwrite(STDERR, $error->getMessage() . PHP_EOL);
    exit(1);
}
