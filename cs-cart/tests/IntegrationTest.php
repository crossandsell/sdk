<?php

declare(strict_types=1);

namespace Tygh {
    // Exercise the adapter without loading a store or making network calls.
    final class Http
    {
        public static bool $logging = true;
        public static int $status = 200;
        public static array $calls = [];

        public static function get($url, $body, $options)
        {
            return self::record('GET', $url, $body, $options);
        }

        public static function post($url, $body, $options)
        {
            return self::record('POST', $url, $body, $options);
        }

        public static function put($url, $body, $options)
        {
            return self::record('PUT', $url, $body, $options);
        }

        public static function delete($url, $options)
        {
            return self::record('DELETE', $url, null, $options);
        }

        private static function record($method, $url, $body, $options)
        {
            self::$calls[] = [
                $method, self::$logging, $options['connection_timeout'], $options['execution_timeout'],
                $options['log_preprocessor'](), json_decode((string) ($body ?: ''), true),
            ];
            if (self::$status === 0) {
                throw new \RuntimeException('Network failure');
            }
            return '{"data":{"mode":"test","storeName":"Shop","domainVerified":true}}';
        }

        public static function getHeaders()
        {
            return "HTTP/2 429\r\nRetry-After: 16\r\n";
        }

        public static function getStatus()
        {
            return self::$status;
        }
    }

    final class Settings
    {
        public static function instance()
        {
            return new self();
        }

        public function getId($name, $section)
        {
            return $name === 'api_key' && $section === 'crossandsell' ? 17 : 0;
        }
    }

    final class Tygh
    {
        public static array $app = ['session' => ['auth' => ['user_type' => 'A', 'is_root' => 'Y']]];
    }

    final class Registry
    {
        public static function get($name)
        {
            return $name === 'addons.crossandsell.refund_status' ? 'R' : null;
        }
    }
}

namespace {
    use Crossandsell\ApiException;
    use Crossandsell\Client;
    use Crossandsell\Transport;
    use PHPUnit\Framework\TestCase;
    use Tygh\Http;

    define('BOOTSTRAP', true);
    define('AREA', 'A');
    define('CART_LANGUAGE', 'en');
    define('CART_PRIMARY_CURRENCY', 'TRY');
    require_once __DIR__ . '/../app/addons/crossandsell/func.php';

    function db_get_field($sql, ...$args)
    {
        return strpos($sql, 'credential') !== false ? 'encrypted' : 1;
    }

    function db_get_row($sql, ...$args)
    {
        return IntegrationTest::$order;
    }

    function db_query($sql, ...$args)
    {
        if (strpos($sql, 'crossandsell_connection') !== false) {
            IntegrationTest::$connection = $args[0];
        } elseif (strpos($sql, 'REPLACE INTO') !== false) {
            IntegrationTest::$order = ['sent' => 1];
        } elseif (strpos($sql, 'SET refunded') !== false) {
            IntegrationTest::$order['refunded'] = 1;
        }
    }

    function fn_get_products($params, $size, $language)
    {
        IntegrationTest::$params = $params;
        $row = [
            'product_id' => 12, 'status' => 'A', 'product' => 'Hat',
            'price' => 0.10, 'usergroup_ids' => '0',
        ];
        return [[$row, ['status' => 'H', 'product_id' => 13] + $row], ['total_items' => 101]];
    }

    function db_get_hash_single_array(...$args) { return [12 => '15.00']; }
    function fn_gather_additional_products_data(&$rows, $options) {}
    function fn_url($url, ...$args) { return 'https://example.com/' . $url; }

    function fn_get_order_info($id)
    {
        return [
            'order_id' => $id, 'timestamp' => time(),
            'products' => [['product_id' => 1, 'amount' => 2, 'price' => 10]],
        ];
    }

    function fn_get_settled_order_statuses() { return ['P', 'C']; }
    function fn_encrypt_text($key) { return 'encrypted'; }
    function fn_decrypt_text($cipher) { return 'cs_store_test_xxx'; }
    function fn_set_notification(...$args) {}
    function __($name) { return $name; }

    final class IntegrationTest extends TestCase
    {
        public static array $order = [];
        public static array $params = [];
        public static array $connection = [];

        protected function setUp(): void
        {
            Http::$status = 200;
            Http::$calls = [];
            self::$order = ['click_id' => 'demo_at_checkout'];
            self::$connection = [];
        }

        public function testSecretNotSavedInSettingsAndStoreTested(): void
        {
            $value = 'cs_store_test_xxx';
            $form = ['options' => [17 => $value]];
            $data = ['value' => $value];
            fn_crossandsell_settings_update_value_by_id_pre(new Tygh\Settings(), 17, $value, 0, true, $data, [], '', 0);
            self::assertTrue($value === '' && $data['value'] === '');
            $_REQUEST['addon'] = 'crossandsell';
            fn_crossandsell_update_addon_post($form, 0);
            unset($_REQUEST['addon']);
            self::assertSame('Shop', self::$connection['store_name']);
            self::assertSame('test', self::$connection['mode']);
            self::assertTrue(self::$connection['credential'] === 'encrypted');
            self::assertSame('GET', Http::$calls[0][0]);
        }

        public function testTransportTimeoutRedactionAndRetryHeader(): void
        {
            $client = new Client('cs_store_test_xxx', new Transport());
            $client->offers('9', 'visitor');
            self::assertSame(['GET', false, 2, 2, ['Cross&Sell', '', ''], null], Http::$calls[0]);
            $client->deleteProduct('9');
            self::assertSame('DELETE', Http::$calls[1][0]);
            Http::$status = 429;
            try {
                $client->upsertProducts([['id' => '9']]);
                self::fail('Expected a rate limit');
            } catch (ApiException $error) {
                self::assertSame(16, $error->getRetryAfter());
            }
            self::assertSame('PUT', Http::$calls[2][0]);
            Http::$status = 0;
            try {
                $client->store();
                self::fail('Expected transport failure');
            } catch (ApiException $error) {
                self::assertTrue(Http::$logging);
            }
        }

        public function testGuestPricesAndProductHooks(): void
        {
            [$products, $more] = fn_crossandsell_catalog(1, 100);
            self::assertTrue($more);
            self::assertCount(1, $products);
            self::assertSame(15.0, $products[0]['price']);
            self::assertSame('C', self::$params['area']);
            self::assertSame([0, 1], self::$params['usergroup_ids']);
            self::assertFalse(fn_crossandsell_catalog(2, 100)[1]);
            fn_crossandsell_update_product_post([], 12, 'en', true);
            self::assertSame('PUT', Http::$calls[0][0]);
            self::assertSame('12', Http::$calls[0][5]['products'][0]['id']);
            fn_crossandsell_delete_product_post(12, false);
            self::assertCount(1, Http::$calls);
            fn_crossandsell_delete_product_post(12, true);
            self::assertSame('DELETE', Http::$calls[1][0]);
        }

        public function testPaymentCallbackRetriesOnceThenDeduplicates(): void
        {
            $transition = static function ($status) {
                fn_crossandsell_change_order_status_post(17, $status, 'O', [], false, [], []);
            };
            $transition('O');
            self::assertCount(0, Http::$calls);
            Http::$status = 503;
            $transition('P');
            self::assertArrayNotHasKey('sent', self::$order);
            Http::$status = 200;
            $transition('P');
            $transition('C');
            self::assertCount(2, Http::$calls);
            self::assertSame('demo_at_checkout', Http::$calls[1][5]['clickId']);
            self::assertSame(['sent' => 1], self::$order);
            $transition('R');
            $transition('I');
            self::assertCount(3, Http::$calls);
            self::assertSame(['status' => 'refunded'], Http::$calls[2][5]);
        }
    }
}
