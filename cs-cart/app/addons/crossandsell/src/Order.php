<?php

declare(strict_types=1);

namespace Crossandsell;

final class Order
{
    public static function click($value): ?string
    {
        return is_string($value) && preg_match('/\A[A-Za-z0-9._~-]{1,64}\z/', $value) ? $value : null;
    }

    public static function action(string $status, string $refundStatus, bool $sent, bool $refunded, array $paidStatuses): ?string
    {
        if ($refunded) {
            return null;
        }
        if ($status === 'I') {
            return $sent ? 'cancelled' : null;
        }
        if ($refundStatus !== '' && $status === $refundStatus) {
            return $sent ? 'refunded' : null;
        }
        // Open orders may also reserve stock. Inventory movement is not proof of payment.
        return !$sent && in_array($status, $paidStatuses, true) ? 'paid' : null;
    }

    public static function payload(array $order, string $currency, ?string $click, int $now): ?array
    {
        $timestamp = (int) ($order['timestamp'] ?? 0);
        $products = $order['products'] ?? [];
        $currency = strtoupper(trim($currency));
        if (!preg_match('/\A[A-Z]{3}\z/', $currency) || empty($order['order_id'])
            || ($order['is_parent_order'] ?? 'N') === 'Y' || !$products || count($products) > 500
            || $timestamp < $now - 8 * 86400 || $timestamp > $now
        ) {
            return null;
        }

        // order_details.price already includes line discounts. Split only the
        // order-level discount. Never distribute shipping or payment surcharges.
        $base = [];
        foreach ($products as $key => $item) {
            $qty = (int) ($item['amount'] ?? 0);
            if (empty($item['product_id']) || $qty < 1 || $qty > 100000
                || !is_numeric($item['price'] ?? null) || $item['price'] < 0
            ) {
                return null;
            }
            $base[$key] = (float) $item['price'] * $qty;
        }
        $subtotal = array_sum($base);
        $discount = min($subtotal, max(0, (float) ($order['subtotal_discount'] ?? 0)));
        $taxes = array_fill_keys(array_keys($products), 0.0);
        foreach ($order['taxes'] ?? [] as $tax) {
            if (($tax['price_includes_tax'] ?? 'N') === 'Y') {
                continue;
            }
            $applies = $tax['applies'] ?? [];
            if (isset($applies['P'])) {
                // Subtotal tax mode can restrict a tax to a subset of products.
                $eligible = isset($applies['items']['P'])
                    ? array_intersect_key($base, $applies['items']['P']) : $base;
                $sum = array_sum($eligible);
                foreach ($eligible as $key => $amount) {
                    $taxes[$key] += $sum > 0 ? $amount / $sum * (float) $applies['P'] : 0;
                }
            } else {
                foreach ($base as $key => $amount) {
                    $taxes[$key] += (float) ($applies['P_' . $key] ?? 0);
                }
            }
        }

        $lines = [];
        $totals = [];
        foreach ($products as $key => $item) {
            $id = (string) $item['product_id'];
            $qty = (int) $item['amount'];
            $net = $subtotal > 0 ? $base[$key] * (1 - $discount / $subtotal) : 0;
            $unit = round(($net + $taxes[$key]) / $qty, 6);
            $totals[$id] = ($totals[$id] ?? 0) + $unit * $qty;
            if ($unit < 0 || $unit > 9999999999 || $totals[$id] > 9999999999.99) {
                return null;
            }
            $lines[] = ['productId' => $id, 'quantity' => $qty, 'unitPrice' => $unit];
        }

        return [
            'id' => (string) $order['order_id'],
            'createdAt' => gmdate('Y-m-d\TH:i:s\Z', $timestamp),
            'currency' => $currency,
            'clickId' => self::click($click),
            'lines' => $lines,
        ];
    }
}
