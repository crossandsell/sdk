<?php

declare(strict_types=1);

namespace Crossandsell;

final class DomainFile
{
    // Only replace a file we previously wrote, never an unrelated file or a symlink.
    public static function publish(string $root, string $code, string $previousHash): ?string
    {
        if ($code === '' || strlen($code) > 4096 || strpos($code, "\0") !== false) {
            return null;
        }
        $dir = $root . '/.well-known';
        if (is_link($dir) || (!is_dir($dir) && !@mkdir($dir, 0755) && !is_dir($dir))) {
            return null;
        }
        $file = $dir . '/crossandsell-verification.txt';
        if (is_link($file)) {
            return null;
        }
        $hash = hash('sha256', $code);
        if (file_exists($file)) {
            if (!is_file($file) || filesize($file) > 4096) {
                return null;
            }
            $current = @hash_file('sha256', $file);
            if ($current === $hash) {
                return $hash;
            }
            if ($previousHash !== $current) {
                return null;
            }
        }
        $temp = $dir . '/.crossandsell-' . bin2hex(random_bytes(12));
        $handle = @fopen($temp, 'xb');
        if (!$handle) {
            return null;
        }
        $ok = @fwrite($handle, $code) === strlen($code);
        fclose($handle);
        if (!$ok || !@chmod($temp, 0644) || !@rename($temp, $file)) {
            @unlink($temp);
            return null;
        }
        return $hash;
    }
}
