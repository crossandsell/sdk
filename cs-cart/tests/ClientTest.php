<?php

declare(strict_types=1);

use Crossandsell\ApiException;
use Crossandsell\Client;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../app/addons/crossandsell/src/ApiException.php';
require_once __DIR__ . '/../app/addons/crossandsell/src/Client.php';

final class ClientTest extends TestCase
{
    private const KEY = 'cs_store_test_xxx';
    private const URL = 'https://api.crossandsell.com/v1';

    private array $requests = [];
    private array $delays = [];

    private function client(array $responses): Client
    {
        return new Client(
            self::KEY,
            function (string $method, string $url, array $headers, ?string $json, int $seconds) use (&$responses): array {
                $authorized = in_array('Authorization: Bearer ' . self::KEY, $headers, true);
                $isJson = in_array('Content-Type: application/json', $headers, true);
                $body = $json === null ? null : json_decode($json, true, 512, JSON_THROW_ON_ERROR);
                $this->requests[] = compact('method', 'url', 'body', 'seconds', 'authorized', 'isJson');
                return array_shift($responses);
            },
            function (int $seconds): void {
                $this->delays[] = $seconds;
            }
        );
    }

    public function testApiRequests(): void
    {
        $products = [['id' => '12', 'title' => 'Ürün', 'url' => 'https://example.com/item']];
        $order = [
            'id' => '20',
            'createdAt' => '2026-12-19T12:00:00Z',
            'lines' => [['productId' => '12', 'quantity' => 1, 'unitPrice' => 19.95]],
        ];
        $client = $this->client([
            ['status' => 200, 'body' => '{"data":{"mode":"test"}}'],
            ['status' => 200, 'body' => '{"data":{"upserted":1}}'],
            ['status' => 200, 'body' => '{"data":{"deleted":true}}'],
            ['status' => 200, 'body' => '{"object":"list","data":[]}'],
            ['status' => 200, 'body' => '{"data":{"attributed":0,"reason":"no_click_id"}}'],
            ['status' => 200, 'body' => '{"data":{"updated":0}}'],
            ['status' => 200, 'body' => '{"data":{"domainVerified":true}}'],
        ]);

        self::assertSame(['mode' => 'test'], $client->store());
        self::assertSame(['upserted' => 1], $client->upsertProducts([12 => $products[0]]));
        self::assertSame(['deleted' => true], $client->deleteProduct('a/b'));
        self::assertSame([], $client->offers('a/b', 'foo & bar'));
        self::assertSame(['attributed' => 0, 'reason' => 'no_click_id'], $client->createOrder($order));
        self::assertSame(['updated' => 0], $client->refundOrder('20/1', 'cancelled'));
        self::assertSame(['domainVerified' => true], $client->verifyDomain());

        $expected = [
            ['GET', '/store', null],
            ['PUT', '/products', ['products' => $products]],
            ['DELETE', '/products/a%2Fb', null],
            ['GET', '/offers?product_id=a%2Fb&visitor=foo%20%26%20bar&placement=product_page', null],
            ['POST', '/orders', $order],
            ['POST', '/orders/20%2F1/refund', ['status' => 'cancelled']],
            ['POST', '/domain/verify', null],
        ];
        self::assertCount(count($expected), $this->requests);
        foreach ($expected as $index => [$method, $path, $body]) {
            $request = $this->requests[$index];
            self::assertSame($method, $request['method']);
            self::assertSame(self::URL . $path, $request['url']);
            self::assertSame($body, $request['body']);
            self::assertTrue($request['authorized']);
            self::assertSame($body !== null, $request['isJson']);
        }
        self::assertSame(2, $this->requests[3]['seconds']);
    }

    public function testProductRetryWaitsAndResendsTheSamePayload(): void
    {
        $client = $this->client([
            ['status' => 429, 'headers' => ['rEtRy-AfTeR' => '2']],
            ['status' => 200, 'body' => '{"data":{"upserted":1}}'],
        ]);
        self::assertSame(['upserted' => 1], $client->upsertProducts([['id' => '1']]));
        self::assertSame([2], $this->delays);
        self::assertSame($this->requests[0], $this->requests[1]);
    }

    public function testProductRetriesAreBounded(): void
    {
        $responses = [
            ['status' => 429, 'headers' => ['retry-after' => 1]],
            ['status' => 429, 'headers' => ['Retry-After' => ['2']]],
            ['status' => 429, 'headers' => ['Retry-After' => '60']],
        ];
        $client = $this->client($responses);
        foreach ([2, 60] as $delay) {
            try {
                $client->upsertProducts([['id' => '1']]);
                self::fail('Expected rate limit');
            } catch (ApiException $error) {
                self::assertSame(429, $error->getStatus());
                self::assertSame($delay, $error->getRetryAfter());
            }
        }
        self::assertSame([1], $this->delays);
        self::assertCount(3, $this->requests);
    }

    public function testOffersNeverRetryAndRejectMalformedResponses(): void
    {
        $client = $this->client([
            ['status' => 429, 'headers' => ['Retry-After' => '1']],
            ['status' => 503, 'body' => self::KEY],
            ['status' => 200, 'body' => 'not JSON'],
            ['status' => 200, 'body' => '{"data":null}'],
        ]);
        foreach ([429, 503, 0, 0] as $expected) {
            try {
                $client->offers('1', 'visitor');
                self::fail('Expected request failure');
            } catch (ApiException $error) {
                self::assertSame($expected, $error->getStatus());
                self::assertStringNotContainsString(self::KEY, $error->getMessage());
            }
        }
        self::assertSame([], $this->delays);
        self::assertCount(4, $this->requests);
    }

    public function testTransportErrorDoesNotExposeTheKey(): void
    {
        $client = new Client(self::KEY, static function (): void {
            throw new RuntimeException(self::KEY);
        });
        try {
            $client->store();
            self::fail('Expected transport failure');
        } catch (ApiException $error) {
            self::assertSame(0, $error->getStatus());
            self::assertNull($error->getPrevious());
            self::assertStringNotContainsString(self::KEY, (string) $error);
        }
    }

    public function testHeaderInjectionIsRejectedBeforeDispatch(): void
    {
        $this->expectException(InvalidArgumentException::class);
        new Client(self::KEY . "\r\nAnother: header", static function (): void {});
    }

    public function testInvalidBatchesAreRejectedBeforeDispatch(): void
    {
        $client = $this->client([]);
        foreach ([[], array_fill(0, 501, ['id' => '1'])] as $products) {
            try {
                $client->upsertProducts($products);
                self::fail('Expected invalid batch size');
            } catch (InvalidArgumentException $error) {
                self::assertSame([], $this->requests);
            }
        }
    }

    public function testPartialRefundIsRejected(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->client([])->refundOrder('15', 'partial');
    }
}
