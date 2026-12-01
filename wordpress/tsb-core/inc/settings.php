<?php
/**
 * Settings → TSB Card. One screen for prices, delivery windows and links.
 */

defined( 'ABSPATH' ) || exit;

function tsb_setting_fields(): array {
	return array(
		'Prices (naira, VAT included)' => array(
			'pro_price'        => array( 'TSB Pro pack', 85000 ),
			'pro_pack'         => array( 'Cards in a Pro pack', 50 ),
			'pro_reorder'      => array( 'Pro reorder price', 45000 ),
			'premium_price'    => array( 'TSB Premium pack', 450000 ),
			'premium_pack'     => array( 'Cards in a Premium pack', 25 ),
			'premium_reorder'  => array( 'Premium reorder price', 280000 ),
			'upgrade_credit'   => array( 'Pro credit when upgrading to Premium', 50000 ),
		),
		'Affiliates'                   => array(
			'affiliate_rate'   => array( 'Commission on each paid order (%)', 10 ),
		),
		'Delivery (days)'              => array(
			'pro_days_min'     => array( 'Pro, from', 7 ),
			'pro_days_max'     => array( 'Pro, to', 9 ),
			'premium_days_min' => array( 'Premium, from', 10 ),
			'premium_days_max' => array( 'Premium, to', 14 ),
		),
		'Links'                        => array(
			'app_url'          => array( 'Web app (PWA on Vercel)', 'https://app.tsbcard.ng' ),
			'app_store_url'    => array( 'App Store link (optional)', '' ),
			'play_store_url'   => array( 'Google Play link (optional)', '' ),
			'whatsapp'         => array( 'WhatsApp number', '+2349039498519' ),
			'email_domain'     => array( 'Pro email domain', 'tsbcard.ng' ),
			'adobe_kit'        => array( 'Adobe Fonts kit ID for Halyard Display (optional)', '' ),
		),
		'App connection'               => array(
			'app_secret'       => array( 'Shared secret (the same value as TSB_SECRET on Vercel)', '' ),
		),
	);
}

function tsb_settings(): array {
	$defaults = array();
	foreach ( tsb_setting_fields() as $fields ) {
		foreach ( $fields as $key => $f ) {
			$defaults[ $key ] = $f[1];
		}
	}
	$saved = array_filter( (array) get_option( 'tsb_settings', array() ), fn( $v ) => '' !== $v && 0 !== $v );
	return array_merge( $defaults, $saved );
}

add_action(
	'admin_menu',
	function () {
		add_options_page( 'TSB Card', 'TSB Card', 'manage_options', 'tsb', 'tsb_settings_page' );
	}
);

add_action(
	'admin_init',
	function () {
		register_setting(
			'tsb',
			'tsb_settings',
			array(
				'sanitize_callback' => function ( $in ) {
					$out = array();
					foreach ( tsb_setting_fields() as $fields ) {
						foreach ( $fields as $key => $f ) {
							$v           = $in[ $key ] ?? '';
							$out[ $key ] = is_int( $f[1] ) ? absint( $v ) : ( str_ends_with( $key, '_url' ) ? esc_url_raw( $v ) : sanitize_text_field( $v ) );
						}
					}
					update_option( 'tsb_settings_updated', time() );
					return $out;
				},
			)
		);
	}
);

function tsb_settings_page(): void {
	$o = tsb_settings();
	echo '<div class="wrap"><h1>TSB Card</h1><p>Prices and links set here show on the website and in the app.</p><form method="post" action="options.php">';
	settings_fields( 'tsb' );
	foreach ( tsb_setting_fields() as $group => $fields ) {
		echo '<h2>' . esc_html( $group ) . '</h2><table class="form-table">';
		foreach ( $fields as $key => $f ) {
			printf(
				'<tr><th><label for="tsb_%1$s">%2$s</label></th><td><input id="tsb_%1$s" name="tsb_settings[%1$s]" value="%3$s" class="regular-text" type="%4$s"></td></tr>',
				esc_attr( $key ),
				esc_html( $f[0] ),
				esc_attr( $o[ $key ] ),
				is_int( $f[1] ) ? 'number' : ( str_ends_with( $key, '_secret' ) ? 'password' : 'text' )
			);
		}
		echo '</table>';
	}
	submit_button();
	echo '</form></div>';
}
