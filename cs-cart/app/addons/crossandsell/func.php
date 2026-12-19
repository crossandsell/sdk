<?php

use Crossandsell\ApiException;
use Crossandsell\Catalog;
use Crossandsell\Client;
use Crossandsell\DomainFile;
use Crossandsell\Order;
use Crossandsell\Transport;
use Tygh\Registry;
use Tygh\Settings;
use Tygh\Tygh;

defined('BOOTSTRAP') or die('Access denied');

require_once __DIR__ . '/src/ApiException.php';
require_once __DIR__ . '/src/Client.php';
require_once __DIR__ . '/src/Transport.php';
require_once __DIR__ . '/src/Catalog.php';
require_once __DIR__ . '/src/DomainFile.php';
require_once __DIR__ . '/src/Order.php';

function fn_crossandsell_root(): bool
{
    $auth = Tygh::$app['session']['auth'] ?? [];
    return AREA === 'A' && ($auth['user_type'] ?? '') === 'A'
        && ($auth['is_root'] ?? '') === 'Y' && empty($auth['company_id'])
        && !Registry::get('runtime.company_id');
}

function fn_crossandsell_client(): ?Client
{
    $cipher = db_get_field('SELECT credential FROM ?:crossandsell_connection WHERE id = 1');
    if (!$cipher) {
        return null;
    }
    try {
        return new Client(fn_decrypt_text($cipher), new Transport());
    } catch (Throwable $error) {
        return null;
    }
}

function fn_crossandsell_cookie(string $name, string $value, int $days): void
{
    if (!headers_sent()) {
        setcookie($name, $value, [
            'expires' => time() + $days * 86400, 'path' => '/', 'secure' => true,
            'httponly' => true, 'samesite' => 'Lax',
        ]);
    }
}

function fn_crossandsell_before_dispatch($controller, $mode, $action, $dispatch_extra, $area)
{
    if ($area === 'C' && ($click = Order::click($_GET['cs_click'] ?? null)) !== null) {
        fn_crossandsell_cookie('cs_click', $click, 7);
    }
}

function fn_crossandsell_visitor(): string
{
    $visitor = $_COOKIE['cs_visitor'] ?? null;
    if (!is_string($visitor) || !preg_match('/\A[a-f0-9]{32}\z/', $visitor)) {
        $visitor = bin2hex(random_bytes(16));
        fn_crossandsell_cookie('cs_visitor', $visitor, 30);
    }
    return $visitor;
}

// Leave the native password field empty. Only the encrypted, validated key is persisted.
function fn_crossandsell_settings_update_value_by_id_pre(
    $settings, $object_id, &$value, $company_id, $execute_functions, &$data, $old_data, $table, $storefront_id
) {
    if ($object_id && (int) $object_id === (int) $settings->getId('api_key', 'crossandsell')) {
        $data['value'] = $value = '';
    }
}

function fn_crossandsell_update_addon_post($settings, $storefront_id)
{
    if (($_REQUEST['addon'] ?? '') !== 'crossandsell' || !fn_crossandsell_root() || $storefront_id) {
        return;
    }
    try {
        $id = Settings::instance()->getId('api_key', 'crossandsell');
        $key = trim((string) ($settings['options'][$id] ?? ''));
        unset($_POST['addon_data']['options'][$id], $_REQUEST['addon_data']['options'][$id]);
        $old = db_get_row('SELECT credential, verification_hash FROM ?:crossandsell_connection WHERE id = 1');
        if ($key === '') {
            $key = !empty($old['credential']) ? fn_decrypt_text($old['credential']) : '';
        }
        $store = (new Client($key, new Transport()))->store();
        if (!in_array($store['mode'] ?? '', ['test', 'live'], true)) {
            throw new ApiException();
        }
        $verified = ($store['domainVerified'] ?? null) === true;
        $hash = $old['verification_hash'] ?? '';
        if (($store['domainVerified'] ?? null) === false && !empty($store['verificationCode'])) {
            $domain = strtolower((string) ($store['domain'] ?? ''));
            $host = strtolower((string) parse_url(fn_url('', 'C', 'https'), PHP_URL_HOST));
            $sameHost = $host && preg_replace('/^www\./', '', $host) === preg_replace('/^www\./', '', $domain);
            $written = $sameHost && strpos($store['verificationCode'], $key) === false
                ? DomainFile::publish(DIR_ROOT, $store['verificationCode'], $hash) : null;
            if (!$written) {
                fn_set_notification('W', __('warning'), __('crossandsell.file_error'));
            } else {
                $hash = $written;
            }
        }
        db_query('REPLACE INTO ?:crossandsell_connection ?e', [
            'id' => 1, 'credential' => fn_encrypt_text($key),
            'store_name' => str_replace($key, '', (string) ($store['storeName'] ?? '')),
            'mode' => $store['mode'], 'verified' => (int) $verified, 'verification_hash' => $hash,
        ]);
        fn_set_notification('N', __('notice'), __('crossandsell.connected'));
    } catch (Throwable $error) {
        fn_set_notification('E', __('error'), __('crossandsell.connection_error'));
    }
}

function fn_settings_variants_addons_crossandsell_refund_status()
{
    $variants = ['' => __('crossandsell.no_refund_status')];
    foreach (fn_get_statuses(STATUSES_ORDER) as $status => $row) {
        if (!in_array($status, ['I', 'C', 'P', 'O', 'F', 'D', 'B', 'Y', 'N'], true)) {
            $variants[$status] = $row['description'];
        }
    }
    return $variants;
}

/** Use storefront rules and guest prices even when initiated from the admin area. */
function fn_crossandsell_catalog(int $page, int $size, ?int $id = null): array
{
    $params = [
        'area' => 'C', 'usergroup_ids' => [0, 1], 'status' => ['A'],
        'page' => $page, 'items_per_page' => $size, 'sort_by' => 'status', 'sort_order' => 'asc',
    ];
    if ($id !== null) {
        $params['pid'] = [$id];
    }
    [$rows, $search] = fn_get_products($params, $size, CART_LANGUAGE);
    $products = [];
    if ($rows) {
        // Product prices loaded by CS-Cart can depend on the current user's groups.
        // Never export an administrator's or a vendor's negotiated price.
        $publicPrices = db_get_hash_single_array(
            'SELECT product_id, MIN(price) AS public_price FROM ?:product_prices'
            . ' WHERE product_id IN (?n) AND lower_limit = 1 AND usergroup_id IN (0, 1)'
            . ' AND percentage_discount = 0 GROUP BY product_id',
            ['product_id', 'public_price'],
            array_column($rows, 'product_id')
        );
        fn_gather_additional_products_data($rows, [
            'get_icon' => true, 'get_detailed' => true, 'get_options' => false,
            'get_discounts' => false, 'get_features' => false,
        ]);
    }
    foreach ($rows as $row) {
        $productId = (int) $row['product_id'];
        $row['price'] = $publicPrices[$productId] ?? null;
        $url = fn_url('products.view?product_id=' . $productId, 'C', 'https', CART_LANGUAGE);
        $item = Catalog::product($row, $url, CART_PRIMARY_CURRENCY);
        if ($item && ($id === null || $id === $productId)) {
            $products[] = $item;
        }
    }
    return [$products, $page * $size < (int) ($search['total_items'] ?? 0)];
}

function fn_crossandsell_public_product(int $id): ?array
{
    return fn_crossandsell_catalog(1, 1, $id)[0][0] ?? null;
}

function fn_crossandsell_catalog_change(int $id, bool $deleted): void
{
    try {
        $client = fn_crossandsell_client();
        if (!$client || $id < 1) {
            return;
        }
        $product = $deleted ? null : fn_crossandsell_public_product($id);
        if ($product) {
            $client->upsertProducts([$product]);
        } else {
            $client->deleteProduct((string) $id);
        }
    } catch (Throwable $error) {
        if (fn_crossandsell_root() && !($error instanceof ApiException && $error->getStatus() === 404)) {
            fn_set_notification('W', __('warning'), __('crossandsell.sync_error'));
        }
    }
}

function fn_crossandsell_update_product_post($product_data, $product_id, $lang_code, $create)
{
    fn_crossandsell_catalog_change((int) $product_id, false);
}

function fn_crossandsell_delete_product_post($product_id, $product_deleted)
{
    if ($product_deleted) {
        fn_crossandsell_catalog_change((int) $product_id, true);
    }
}

// Capture at checkout, before asynchronous payment callbacks lose the browser cookie.
function fn_crossandsell_create_order_details_post($order_id, $cart, $order_details, $extra, $popularity)
{
    if (AREA === 'C' && ($click = Order::click($_COOKIE['cs_click'] ?? null)) !== null) {
        db_query('INSERT IGNORE INTO ?:crossandsell_orders (order_id, click_id) VALUES (?i, ?s)', $order_id, $click);
    }
}

function fn_crossandsell_change_order_status_post(
    $order_id, $status_to, $status_from, $force_notification, $place_order, $order_info, $edp_data
) {
    $refundStatus = (string) Registry::get('addons.crossandsell.refund_status');
    $paidStatuses = fn_get_settled_order_statuses();
    if (!in_array($status_to, array_merge($paidStatuses, ['I', $refundStatus]), true)
        || ($order_info['is_parent_order'] ?? 'N') === 'Y'
    ) {
        return;
    }
    // A connection-scoped lock also serializes a cancellation racing the paid event.
    $lock = 'crossandsell:' . (int) $order_id;
    try {
        $client = fn_crossandsell_client();
        if (!$client || !db_get_field('SELECT GET_LOCK(?s, 10)', $lock)) {
            return;
        }
        try {
            $row = db_get_row('SELECT * FROM ?:crossandsell_orders WHERE order_id = ?i', $order_id);
            $action = Order::action($status_to, $refundStatus, !empty($row['sent']), !empty($row['refunded']), $paidStatuses);
            if ($action === 'paid') {
                $info = fn_get_order_info($order_id);
                $payload = Order::payload($info, CART_PRIMARY_CURRENCY, $row['click_id'] ?? null, time());
                if ($payload) {
                    $client->createOrder($payload);
                    db_query('REPLACE INTO ?:crossandsell_orders (order_id, sent) VALUES (?i, 1)', $order_id);
                }
            } elseif ($action !== null) {
                $client->refundOrder((string) $order_id, $action);
                db_query('UPDATE ?:crossandsell_orders SET refunded = 1 WHERE order_id = ?i', $order_id);
            }
        } finally {
            db_get_field('SELECT RELEASE_LOCK(?s)', $lock);
        }
    } catch (Throwable $error) {
        if (fn_crossandsell_root()) {
            fn_set_notification('W', __('warning'), __('crossandsell.order_error'));
        }
    }
}
