<?php

use Crossandsell\ApiException;

defined('BOOTSTRAP') or die('Access denied');

// CS-Cart checks security_hash on POST. Only the root admin can initiate a job.
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !fn_crossandsell_root()
    || !is_string($_POST['security_hash'] ?? null) || !hash_equals(fn_generate_security_hash(), $_POST['security_hash'])
    || !in_array($mode, ['sync', 'verify'], true)
) {
    return [CONTROLLER_STATUS_DENIED];
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: private, no-store');

try {
    $client = fn_crossandsell_client();
    if (!$client) {
        throw new ApiException();
    }
    if ($mode === 'verify') {
        if (($client->verifyDomain()['domainVerified'] ?? false) !== true) {
            throw new ApiException();
        }
        db_query('UPDATE ?:crossandsell_connection SET verified = 1 WHERE id = 1');
        exit('{"ok":true}');
    }

    $page = max(1, (int) ($_POST['page'] ?? 1));
    [$products, $more] = fn_crossandsell_catalog($page, 100);
    if ($products) {
        $client->upsertProducts($products);
    }
    exit(json_encode(['ok' => true, 'count' => count($products), 'more' => $more]));
} catch (ApiException $error) {
    if ($error->getStatus() === 429) {
        exit(json_encode(['retry' => max(1, $error->getRetryAfter() ?? 1)]));
    }
} catch (Throwable $error) {
    // A store error, URL or response must never reach the settings page.
}
exit('{"ok":false}');
