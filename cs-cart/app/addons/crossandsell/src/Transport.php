<?php

declare(strict_types=1);

namespace Crossandsell;

use Tygh\Http;

final class Transport
{
    public function __invoke(string $method, string $url, array $headers, ?string $body, int $seconds): array
    {
        $options = [
            'headers' => $headers,
            'connection_timeout' => $seconds,
            'execution_timeout' => $seconds,
            'redirects_left' => 0,
            'log_preprocessor' => static function (): array {
                return ['Cross&Sell', '', ''];
            },
        ];
        $logging = get_class_vars(Http::class);
        $canToggle = array_key_exists('logging', $logging);
        if ($canToggle) {
            $previous = Http::$logging;
            Http::$logging = false;
        }
        try {
            switch ($method) {
                case 'GET':
                    $response = Http::get($url, [], $options);
                    break;
                case 'POST':
                    $response = Http::post($url, $body ?? '', $options);
                    break;
                case 'PUT':
                    $response = Http::put($url, $body, $options);
                    break;
                case 'DELETE':
                    $response = Http::delete($url, $options);
                    break;
                default:
                    throw new \InvalidArgumentException('Unsupported method');
            }
        } finally {
            if ($canToggle) {
                Http::$logging = $previous;
            }
        }
        $received = Http::getHeaders();
        $mapped = [];
        foreach (is_array($received) ? $received : preg_split('/\r?\n/', (string) $received) as $name => $value) {
            if (is_string($name)) {
                $mapped[$name] = $value;
            } elseif (is_string($value) && strpos($value, ':') !== false) {
                [$name, $value] = explode(':', $value, 2);
                $mapped[trim($name)] = trim($value);
            }
        }
        return [
            'status' => $response === false ? 0 : (int) Http::getStatus(),
            'body' => $response,
            'headers' => $mapped,
        ];
    }
}
