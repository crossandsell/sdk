<?php

defined('BOOTSTRAP') or die('Access denied');

if ($mode === 'update' && ($_REQUEST['addon'] ?? '') === 'crossandsell' && !fn_crossandsell_root()) {
    return [CONTROLLER_STATUS_DENIED];
}
