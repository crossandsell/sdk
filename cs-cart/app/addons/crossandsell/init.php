<?php

defined('BOOTSTRAP') or die('Access denied');

fn_register_hooks(
    'before_dispatch',
    'settings_update_value_by_id_pre',
    'update_addon_post',
    'update_product_post',
    'delete_product_post',
    'create_order_details_post',
    'change_order_status_post'
);
