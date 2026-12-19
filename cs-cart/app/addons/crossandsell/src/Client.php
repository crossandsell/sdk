<?php

declare(strict_types=1);

namespace Crossandsell;

final class Client
{
    private const BASE_URL = 'https://api.crossandsell.com/v1';
    private const MAX_WAIT_SECONDS = 2;

    private string $key;
    private \Closure $transport;
    private \Closure $sleep;

    /**
     * The transport receives method, URL, header lines, optional JSON and timeout
     * in seconds. It returns status, body and a map of response headers.
     */
    public function __construct(string $key, callable $transport, ?callable $sleep = null)
    {
        if (!preg_match('#\Acs_store_[a-zA-Z0-9._~+/-]+=*\z#', $key)) {
            throw new \InvalidArgumentException('Invalid Cross&Sell key');
        }

        $this->key = $key;
        $this->transport = \Closure::fromCallable($transport);
        $this->sleep = \Closure::fromCallable($sleep ?? 'sleep');
    }

    public function __debugInfo(): array
    {
        return [];
    }

    public function store(): array
    {
        return $this->request('GET', '/store');
    }

    public function upsertProducts(array $products): array
    {
        if (!$products || count($products) > 500) {
            throw new \InvalidArgumentException('Expected 1–500 products');
        }

        $payload = ['products' => array_values($products)];
        try {
            return $this->request('PUT', '/products', $payload);
        } catch (ApiException $error) {
            $delay = $error->getRetryAfter();
            if ($error->getStatus() !== 429 || $delay === null || $delay > self::MAX_WAIT_SECONDS) {
                throw $error;
            }
            ($this->sleep)($delay);
        }

        return $this->request('PUT', '/products', $payload);
    }

    public function deleteProduct(string $id): array
    {
        return $this->request('DELETE', '/products/' . rawurlencode($id));
    }

    public function offers(string $productId, string $visitor): array
    {
        $query = http_build_query([
            'product_id' => $productId,
            'visitor' => $visitor,
            'placement' => 'product_page',
        ], '', '&', PHP_QUERY_RFC3986);

        return $this->request('GET', '/offers?' . $query, null, 2);
    }

    public function createOrder(array $order): array
    {
        return $this->request('POST', '/orders', $order);
    }

    public function refundOrder(string $id, string $status): array
    {
        if (!in_array($status, ['refunded', 'cancelled'], true)) {
            throw new \InvalidArgumentException('Invalid refund status');
        }

        return $this->request('POST', '/orders/' . rawurlencode($id) . '/refund', ['status' => $status]);
    }

    public function verifyDomain(): array
    {
        return $this->request('POST', '/domain/verify');
    }

    private function request(string $method, string $path, ?array $payload = null, int $timeout = 8): array
    {
        $headers = ['Accept: application/json', 'Authorization: Bearer ' . $this->key];
        if ($payload !== null) {
            $headers[] = 'Content-Type: application/json';
        }

        try {
            $body = $payload === null ? null : json_encode($payload, JSON_THROW_ON_ERROR);
            $response = ($this->transport)($method, self::BASE_URL . $path, $headers, $body, $timeout);
        } catch (\Throwable $error) {
            // Do not chain the original exception: it can contain request headers.
            throw new ApiException();
        }

        $status = (int) ($response['status'] ?? 0);
        if ($status === 429) {
            $headers = array_change_key_case($response['headers'] ?? []);
            $delay = $headers['retry-after'] ?? null;
            if (is_array($delay)) {
                $delay = end($delay);
            }
            $delay = trim((string) $delay);
            throw new ApiException(429, preg_match('/^\d+$/', $delay) ? (int) $delay : 1);
        }
        if ($status !== 200) {
            throw new ApiException($status);
        }

        $body = $response['body'] ?? null;
        $result = is_string($body) ? json_decode($body, true) : null;
        if (!is_array($result['data'] ?? null)) {
            throw new ApiException();
        }

        return $result['data'];
    }
}
