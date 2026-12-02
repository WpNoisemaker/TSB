<?php
/**
 * Plugin Name: TSB Core
 * Description: Prices and links in one place, the order intake for TSB Card (WooCommerce), and the pages the theme expects.
 * Version: 0.5.0
 * Author: Tech Utility Tools
 * Requires PHP: 8.1
 * Text Domain: tsb
 */

defined( 'ABSPATH' ) || exit;

define( 'TSB_CORE_FILE', __FILE__ );
define( 'TSB_CORE_VERSION', '0.5.0' );

require __DIR__ . '/inc/settings.php';
require __DIR__ . '/inc/order.php';
require __DIR__ . '/inc/setup.php';
require __DIR__ . '/inc/account.php';
require __DIR__ . '/inc/app.php';

/**
 * The catalog: every price, pack size and delivery window the site and the app show.
 * Edited in Settings → TSB Card. The app reads the same values from /wp-json/tsb/v1/catalog.
 */
function tsb_catalog(): array {
	$o = tsb_settings();
	return array(
		'version'      => gmdate( 'Y-m-d', (int) get_option( 'tsb_settings_updated', time() ) ),
		'currency'     => 'NGN',
		'vat_included' => true,
		'tiers'        => array(
			'pro'     => array(
				'price'         => (int) $o['pro_price'],
				'pack_size'     => (int) $o['pro_pack'],
				'reorder_price' => (int) $o['pro_reorder'],
				'delivery_days' => array( (int) $o['pro_days_min'], (int) $o['pro_days_max'] ),
				'default_case'  => 'classic',
			),
			'premium' => array(
				'price'         => (int) $o['premium_price'],
				'pack_size'     => (int) $o['premium_pack'],
				'reorder_price' => (int) $o['premium_reorder'],
				'delivery_days' => array( (int) $o['premium_days_min'], (int) $o['premium_days_max'] ),
				'default_case'  => 'magnetic',
			),
		),
		'upgrade'      => array(
			'from'   => 'pro',
			'to'     => 'premium',
			'credit' => (int) $o['upgrade_credit'],
			'price'  => max( 0, (int) $o['premium_price'] - (int) $o['upgrade_credit'] ),
		),
		'email'        => array(
			'pro_domain' => $o['email_domain'],
		),
		'links'        => array(
			'app'        => $o['app_url'],
			'app_store'  => $o['app_store_url'],
			'play_store' => $o['play_store_url'],
			'whatsapp'   => 'https://wa.me/' . preg_replace( '/\D/', '', $o['whatsapp'] ),
			'instagram'  => $o['instagram_url'],
			'tiktok'     => $o['tiktok_url'],
			'x'          => $o['x_url'],
		),
		'phone'        => array(
			'tier'            => 'premium',
			'analytics_naira' => (int) $o['phone_analytics_naira'],
			'analytics_coins' => (int) $o['phone_analytics_coins'],
			'trial_days'      => (int) $o['phone_trial_days'],
			'recording_days'  => (int) $o['phone_recording_days'],
		),
	);
}

add_action(
	'rest_api_init',
	function () {
		register_rest_route(
			'tsb/v1',
			'/catalog',
			array(
				'methods'             => 'GET',
				'permission_callback' => '__return_true',
				'callback'            => function () {
					$res = rest_ensure_response( tsb_catalog() );
					$res->header( 'Cache-Control', 'public, max-age=300' );
					return $res;
				},
			)
		);
	}
);

/** "₦85,000" */
function tsb_naira( int $amount ): string {
	return '₦' . number_format( $amount );
}
