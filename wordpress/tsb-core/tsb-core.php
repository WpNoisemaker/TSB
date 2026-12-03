<?php
/**
 * Plugin Name: TSB Core
 * Description: Prices and links in one place, the order intake for TSB Card (WooCommerce), and the pages the theme expects.
 * Version: 0.4.0
 * Author: Tech Utility Tools
 * Requires PHP: 8.1
 * Text Domain: tsb
 */

defined( 'ABSPATH' ) || exit;

define( 'TSB_CORE_FILE', __FILE__ );
define( 'TSB_CORE_VERSION', '0.4.0' );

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
				// Premium comes in metal (price) or plastic (price_plastic); one case is included
				// and every extra case colour adds cases.extra_price.
				'price_plastic' => (int) $o['premium_plastic'],
			),
		),
		'cases'        => array(
			'colours'     => array( 'gold', 'silver', 'black' ),
			'pro'         => 'black',
			'extra_price' => (int) $o['extra_case'],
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

/**
 * What an order costs. Pro: one price, one black case. Premium: the metal or plastic price,
 * one case included, each further case colour adds the extra-case price.
 * $cases: colours chosen (gold, silver, black); unknown values are dropped.
 */
function tsb_order_price( string $tier, string $material, array $cases ): array {
	$c = tsb_catalog();
	if ( 'premium' !== $tier ) {
		$p = $c['tiers']['pro']['price'];
		return array( 'base' => $p, 'cases' => array( 'black' ), 'extra_cases' => 0, 'extra_price' => 0, 'total' => $p );
	}
	$cases = array_values( array_unique( array_intersect( array_map( 'strval', $cases ), $c['cases']['colours'] ) ) );
	if ( ! $cases ) {
		$cases = array( 'black' );
	}
	$base  = 'plastic' === $material ? $c['tiers']['premium']['price_plastic'] : $c['tiers']['premium']['price'];
	$extra = count( $cases ) - 1;
	return array( 'base' => $base, 'cases' => $cases, 'extra_cases' => $extra, 'extra_price' => $c['cases']['extra_price'], 'total' => $base + $extra * $c['cases']['extra_price'] );
}

/** "₦85,000" */
function tsb_naira( int $amount ): string {
	return '₦' . number_format( $amount );
}
