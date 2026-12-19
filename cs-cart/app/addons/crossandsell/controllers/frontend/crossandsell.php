<?php

use Tygh\Registry;

defined('BOOTSTRAP') or die('Access denied');

if ($mode !== 'offers' || $_SERVER['REQUEST_METHOD'] !== 'GET') {
    return [CONTROLLER_STATUS_NO_PAGE];
}

// The product page itself may be cached. Only this response contains visitor tokens.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: private, no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Cross-Origin-Resource-Policy: same-origin');

try {
    $id = filter_var($_GET['product_id'] ?? null, FILTER_VALIDATE_INT, [
        'options' => ['min_range' => 1, 'max_range' => 4294967295],
    ]);
    if (!$id || Registry::get('addons.crossandsell.enabled') !== 'Y'
        || !($client = fn_crossandsell_client()) || !fn_crossandsell_public_product($id)
    ) {
        exit('[]');
    }

    $limit = max(1, min(6, (int) Registry::get('addons.crossandsell.max_offers')));
    $offers = $client->offers((string) $id, fn_crossandsell_visitor());
    $cards = [];
    foreach ($offers as $offer) {
        if (!is_array($offer) || !is_string($offer['title'] ?? null)
            || !is_string($offer['store_name'] ?? null)
        ) {
            continue;
        }
        // Never forward the entire upstream response, even in test mode.
        $cards[] = array_intersect_key($offer, array_flip([
            'title', 'store_name', 'image_url', 'price', 'currency', 'click_url', 'impression_url',
        ]));
        if (count($cards) === $limit) {
            break;
        }
    }
    exit(json_encode($cards, JSON_THROW_ON_ERROR));
} catch (Throwable $error) {
    exit('[]');
}
