<?php

use Tygh\Tygh;

defined('BOOTSTRAP') or die('Access denied');

if ($mode === 'update' && ($_REQUEST['addon'] ?? '') === 'crossandsell' && fn_crossandsell_root()) {
    Tygh::$app['view']->assign('crossandsell_store', db_get_row(
        'SELECT store_name, mode, verified FROM ?:crossandsell_connection WHERE id = 1'
    ));
}
