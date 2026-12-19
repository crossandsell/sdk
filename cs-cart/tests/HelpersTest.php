<?php

declare(strict_types=1);

use Crossandsell\Catalog;
use Crossandsell\DomainFile;
use Crossandsell\Order;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../app/addons/crossandsell/src/Catalog.php';
require_once __DIR__ . '/../app/addons/crossandsell/src/Order.php';
require_once __DIR__ . '/../app/addons/crossandsell/src/DomainFile.php';

final class HelpersTest extends TestCase
{
    public function testPublicProductAllowlist(): void
    {
        $row = [
            'product_id' => 7, 'product' => ' <b>Çanta</b> ', 'status' => 'A', 'price' => '42.10',
            'usergroup_ids' => '0', 'supplier_price' => '12', 'amount' => 21,
            'main_pair' => ['detailed' => ['image_path' => 'https://example.com/bag.jpg']],
        ];
        $url = 'https://example.com/bag';
        self::assertSame([
            'id' => '7', 'title' => 'Çanta', 'url' => $url, 'active' => true,
            'imageUrl' => 'https://example.com/bag.jpg', 'price' => 42.1, 'currency' => 'TRY',
        ], Catalog::product($row, $url, 'TRY'));
        foreach ([['status' => 'H'], ['status' => 'D'], ['usergroup_ids' => '2,3'], ['product' => ' ']] as $change) {
            self::assertNull(Catalog::product($change + $row, $url, 'TRY'));
        }
        self::assertNull(Catalog::product($row, 'http://example.com/bag', 'TRY'));
        $row['main_pair']['detailed']['image_path'] = 'javascript:alert(1)';
        self::assertArrayNotHasKey('imageUrl', Catalog::product($row, $url, 'TRY'));
    }

    public function testPaidUnitPricesAndNoPersonalData(): void
    {
        $order = [
            'order_id' => 42, 'timestamp' => 1700000000, 'email' => 'buyer@example.com',
            'shipping_cost' => 99, 'payment_surcharge' => 4, 'subtotal_discount' => 30,
            'products' => [
                8 => ['product_id' => 5, 'price' => 100, 'amount' => 2, 'discount' => 10, 'extra' => ['notes' => 'private']],
                9 => ['product_id' => 6, 'price' => 100, 'amount' => 1],
            ],
            'taxes' => [
                ['price_includes_tax' => 'Y', 'applies' => ['P_8' => 20]],
                ['price_includes_tax' => 'N', 'applies' => ['P_8' => 36, 'S_1' => 12]],
                ['price_includes_tax' => 'N', 'applies' => ['P' => 9, 'items' => ['P' => [9 => true]], 'S' => 5]],
            ],
        ];
        self::assertSame([
            'id' => '42', 'createdAt' => '2023-11-14T22:13:20Z', 'currency' => 'TRY', 'clickId' => 'demo_123',
            'lines' => [
                ['productId' => '5', 'quantity' => 2, 'unitPrice' => 108.0],
                ['productId' => '6', 'quantity' => 1, 'unitPrice' => 99.0],
            ],
        ], Order::payload($order, 'TRY', 'demo_123', 1700000000));
        self::assertSame('USD', Order::payload($order, 'usd', null, 1700000000)['currency']);
        self::assertNull(Order::payload($order, 'EURO', null, 1700000000));
        self::assertNull(Order::payload($order, 'TRY', null, 1700000001 + 8 * 86400));
        self::assertNull(Order::payload($order, 'TRY', null, 1699999999));
        self::assertNull(Order::payload(['is_parent_order' => 'Y'] + $order, 'TRY', null, 1700000000));
        $order['products'][8]['amount'] = 0;
        self::assertNull(Order::payload($order, 'TRY', null, 1700000000));
    }

    public function testStatusTransitions(): void
    {
        $paid = ['P', 'C', 'X'];
        self::assertNull(Order::action('O', 'R', false, false, $paid));
        self::assertSame('paid', Order::action('P', 'R', false, false, $paid));
        self::assertSame('paid', Order::action('X', 'R', false, false, $paid));
        self::assertNull(Order::action('C', 'R', true, false, $paid));
        self::assertNull(Order::action('I', 'R', false, false, $paid));
        self::assertSame('cancelled', Order::action('I', 'R', true, false, $paid));
        self::assertSame('refunded', Order::action('R', 'R', true, false, $paid));
        self::assertNull(Order::action('R', '', true, false, $paid));
        self::assertNull(Order::action('I', 'R', true, true, $paid));
        self::assertNull(Order::action('P', 'R', true, true, $paid));
    }

    public function testClickValidation(): void
    {
        self::assertSame('demo_a-b.c', Order::click('demo_a-b.c'));
        foreach ([null, [], '', 'a b', "a\nb", str_repeat('x', 65)] as $value) {
            self::assertNull(Order::click($value));
        }
    }

    public function testDomainFileOwnershipAndSymlinks(): void
    {
        $root = __DIR__ . '/.domain-' . bin2hex(random_bytes(6));
        mkdir($root);
        $dir = $root . '/.well-known';
        $file = $dir . '/crossandsell-verification.txt';
        try {
            $hash = DomainFile::publish($root, 'first', '');
            self::assertSame(hash('sha256', 'first'), $hash);
            self::assertNull(DomainFile::publish($root, 'foreign', ''));
            self::assertSame('first', file_get_contents($file));
            self::assertNotNull(DomainFile::publish($root, 'second', $hash));
            self::assertSame('second', file_get_contents($file));
            unlink($file);
            symlink(__FILE__, $file);
            self::assertNull(DomainFile::publish($root, 'third', ''));
            unlink($file);
            rmdir($dir);
            symlink(__DIR__, $dir);
            self::assertNull(DomainFile::publish($root, 'fourth', ''));
        } finally {
            if (is_link($dir)) {
                unlink($dir);
            } elseif (is_dir($dir)) {
                if (is_file($file) || is_link($file)) {
                    unlink($file);
                }
                rmdir($dir);
            }
            rmdir($root);
        }
    }
}
