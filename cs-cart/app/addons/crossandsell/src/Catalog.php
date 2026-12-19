<?php

declare(strict_types=1);

namespace Crossandsell;

final class Catalog
{
    public static function product(array $row, string $url, string $currency): ?array
    {
        $title = trim(strip_tags((string) ($row['product'] ?? '')));
        $groups = explode(',', (string) ($row['usergroup_ids'] ?? '0'));
        if (empty($row['product_id']) || ($row['status'] ?? '') !== 'A'
            || (!in_array('0', $groups, true) && !in_array('1', $groups, true))
            || $title === '' || !self::https($url)
        ) {
            return null;
        }
        $item = [
            'id' => (string) $row['product_id'],
            'title' => mb_substr($title, 0, 300),
            'url' => $url,
            'active' => true,
        ];
        $image = $row['main_pair']['detailed']['image_path'] ?? $row['main_pair']['icon']['image_path'] ?? '';
        if (self::https($image)) {
            $item['imageUrl'] = $image;
        }
        if (isset($row['price']) && is_numeric($row['price']) && $row['price'] >= 0
            && $row['price'] <= 9999999999 && preg_match('/^[A-Z]{3}$/D', $currency)
        ) {
            $item['price'] = (float) $row['price'];
            $item['currency'] = $currency;
        }
        return $item;
    }

    private static function https(string $url): bool
    {
        return strlen($url) <= 2000 && filter_var($url, FILTER_VALIDATE_URL)
            && parse_url($url, PHP_URL_SCHEME) === 'https'
            && parse_url($url, PHP_URL_USER) === null;
    }
}
