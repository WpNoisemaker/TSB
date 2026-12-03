<?php
/**
 * Order intake: the theme's /order steps post here, we create a WooCommerce order
 * and send the customer to Woo's pay page (Paystack, or any gateway enabled in Woo).
 */

defined( 'ABSPATH' ) || exit;

/** Premium status workflow, shown in the Woo admin. Pro skips the proof states. */
function tsb_order_statuses(): array {
	return array(
		'wc-tsb-proof-sent' => 'Proof sent',
		'wc-tsb-changes'    => 'Changes requested',
		'wc-tsb-approved'   => 'Approved',
		'wc-tsb-printing'   => 'Printing',
		'wc-tsb-shipped'    => 'Shipped',
		'wc-tsb-delivered'  => 'Delivered',
	);
}

add_action(
	'init',
	function () {
		foreach ( tsb_order_statuses() as $key => $label ) {
			register_post_status(
				$key,
				array(
					'label'                     => $label,
					'public'                    => false,
					'exclude_from_search'       => false,
					'show_in_admin_all_list'    => true,
					'show_in_admin_status_list' => true,
					/* translators: %s: count */
					'label_count'               => _n_noop( $label . ' <span class="count">(%s)</span>', $label . ' <span class="count">(%s)</span>' ),
				)
			);
		}
	}
);

add_filter(
	'wc_order_statuses',
	function ( $statuses ) {
		$out = array();
		foreach ( $statuses as $k => $v ) {
			$out[ $k ] = $v;
			if ( 'wc-processing' === $k ) {
				$out = array_merge( $out, tsb_order_statuses() );
			}
		}
		return $out;
	}
);

add_action(
	'rest_api_init',
	function () {
		register_rest_route(
			'tsb/v1',
			'/order',
			array(
				'methods'             => 'POST',
				'permission_callback' => '__return_true',
				'callback'            => 'tsb_rest_create_order',
			)
		);
	}
);

function tsb_rest_create_order( WP_REST_Request $req ) {
	$p = array_map( fn( $v ) => is_string( $v ) ? sanitize_text_field( wp_unslash( $v ) ) : $v, $req->get_params() );

	if ( ! empty( $p['company_website'] ) ) { // honeypot.
		return new WP_Error( 'tsb_spam', 'Something went wrong.', array( 'status' => 400 ) );
	}

	$ip_key = 'tsb_order_' . md5( (string) ( $_SERVER['REMOTE_ADDR'] ?? '' ) );
	$tries  = (int) get_transient( $ip_key );
	if ( $tries >= 8 ) {
		return new WP_Error( 'tsb_slow_down', 'Too many attempts. Please wait a few minutes, or message us on WhatsApp.', array( 'status' => 429 ) );
	}
	set_transient( $ip_key, $tries + 1, 10 * MINUTE_IN_SECONDS );

	$tier = 'premium' === ( $p['tier'] ?? '' ) ? 'premium' : 'pro';
	$cat  = tsb_catalog()['tiers'][ $tier ];

	$required = array( 'print_name', 'full_name', 'phone', 'email', 'address', 'city', 'state' );
	if ( 'premium' === $tier ) {
		$required[] = 'proof_whatsapp';
	}
	foreach ( $required as $f ) {
		if ( empty( $p[ $f ] ) ) {
			return new WP_Error( 'tsb_missing', 'Please fill in every required field.', array( 'status' => 400, 'field' => $f ) );
		}
	}
	if ( ! is_email( $p['email'] ) ) {
		return new WP_Error( 'tsb_email', 'Check the email address.', array( 'status' => 400, 'field' => 'email' ) );
	}
	$phone = tsb_phone_e164( $p['phone'] );
	if ( ! $phone ) {
		return new WP_Error( 'tsb_phone', 'Check the phone number, e.g. 0803 412 7781.', array( 'status' => 400, 'field' => 'phone' ) );
	}

	if ( ! function_exists( 'wc_create_order' ) ) {
		return new WP_Error( 'tsb_no_shop', 'Online payment is not switched on yet. Please order on WhatsApp.', array( 'status' => 503 ) );
	}

	$order = wc_create_order();
	if ( get_current_user_id() ) {
		$order->set_customer_id( get_current_user_id() );
	}
	$names = explode( ' ', $p['full_name'], 2 );
	$addr  = array(
		'first_name' => $names[0],
		'last_name'  => $names[1] ?? '',
		'email'      => $p['email'],
		'phone'      => $phone,
		'address_1'  => $p['address'],
		'address_2'  => $p['area'] ?? '',
		'city'       => $p['city'],
		'state'      => $p['state'],
		'country'    => 'NG',
	);
	$order->set_address( $addr, 'billing' );
	$order->set_address( $addr, 'shipping' );

	$product_id = (int) ( get_option( 'tsb_products', array() )[ $tier ] ?? 0 );
	$product    = $product_id ? wc_get_product( $product_id ) : null;
	// Premium: metal or plastic. Pro is always plastic. Brushed silver is metal-only.
	$material = 'premium' === $tier && 'plastic' === ( $p['material'] ?? '' ) ? 'plastic' : ( 'premium' === $tier ? 'metal' : 'plastic' );
	$finishes = 'metal' === $material ? array( 'black', 'silver', 'colour' ) : array( 'black', 'colour' );
	$finish   = 'premium' === $tier && in_array( $p['finish'] ?? '', $finishes, true ) ? $p['finish'] : 'black';
	$layout   = 'premium' === $tier && 'vertical' === ( $p['layout'] ?? '' ) ? 'vertical' : 'horizontal';
	$label    = sprintf( 'TSB %s · %d %s cards', ucfirst( $tier ), $cat['pack_size'], $material );
	$price    = tsb_order_price( $tier, $material, array_map( 'sanitize_key', (array) $req->get_param( 'cases' ) ) );
	if ( $product ) {
		$order->add_product( $product, 1, array( 'name' => $label, 'subtotal' => $price['base'], 'total' => $price['base'] ) );
	} else {
		$item = new WC_Order_Item_Fee();
		$item->set_name( $label );
		$item->set_total( $price['base'] );
		$order->add_item( $item );
	}
	// One case is included; every further colour is its own line.
	foreach ( array_slice( $price['cases'], 1 ) as $colour ) {
		$item = new WC_Order_Item_Fee();
		$item->set_name( sprintf( 'Extra case · %s', ucfirst( $colour ) ) );
		$item->set_total( $price['extra_price'] );
		$order->add_item( $item );
	}

	$meta = array(
		'tier'           => $tier,
		'material'       => $material,
		'finish'         => $finish,
		'layout'         => $layout,
		'case'           => $cat['default_case'],
		'case_colours'   => implode( ', ', $price['cases'] ),
		'print_name'     => $p['print_name'],
		'print_title'    => $p['print_title'] ?? '',
		'print_org'      => $p['print_org'] ?? '',
		'print_city'     => $p['print_city'] ?? '',
		'email_handle'   => sanitize_user( strtolower( $p['email_handle'] ?? '' ), true ),
		'proof_whatsapp' => tsb_phone_e164( $p['proof_whatsapp'] ?? '' ),
		'approver'       => $p['approver'] ?? '',
		'brand_colours'  => $p['brand_colours'] ?? '',
		'brand_fonts'    => $p['brand_fonts'] ?? '',
		'brand_notes'    => sanitize_textarea_field( wp_unslash( $req->get_param( 'brand_notes' ) ?? '' ) ),
		'referral'       => sanitize_text_field( $_COOKIE['tsb_ref'] ?? ( $p['ref'] ?? '' ) ),
	);
	foreach ( $meta as $k => $v ) {
		$order->update_meta_data( '_tsb_' . $k, $v );
	}

	if ( 'premium' === $tier ) {
		$files = tsb_save_brand_files( $req->get_file_params() );
		if ( is_wp_error( $files ) ) {
			$order->delete( true );
			return $files;
		}
		$order->update_meta_data( '_tsb_brand_files', $files );
	}

	$order->calculate_totals( false );
	$order->set_status( 'pending' );
	$order->save();

	return array(
		'order'   => $order->get_order_number(),
		'pay_url' => $order->get_checkout_payment_url(),
	);
}

/** Nigerian numbers → E.164 (+234…). Returns '' when it doesn't look right. */
function tsb_phone_e164( string $raw ): string {
	$d = preg_replace( '/\D/', '', $raw );
	if ( str_starts_with( $d, '234' ) ) {
		$d = substr( $d, 3 );
	}
	$d = ltrim( $d, '0' );
	return preg_match( '/^[789]\d{9}$/', $d ) ? '+234' . $d : '';
}

/** Logo / guidelines / font uploads for Premium, kept out of the media library. */
function tsb_save_brand_files( array $files ) {
	$allowed = array(
		'svg'   => 'image/svg+xml',
		'pdf'   => 'application/pdf',
		'png'   => 'image/png',
		'woff'  => 'font/woff',
		'woff2' => 'font/woff2',
		'ttf'   => 'font/ttf',
		'otf'   => 'font/otf',
	);
	require_once ABSPATH . 'wp-admin/includes/file.php';
	$dir_filter = function ( $dirs ) {
		$dirs['subdir'] = '/tsb-briefs/' . wp_generate_password( 16, false );
		$dirs['path']   = $dirs['basedir'] . $dirs['subdir'];
		$dirs['url']    = $dirs['baseurl'] . $dirs['subdir'];
		return $dirs;
	};
	add_filter( 'upload_dir', $dir_filter );
	$saved = array();
	foreach ( array( 'logo', 'guidelines', 'font' ) as $field ) {
		if ( empty( $files[ $field ]['name'] ) ) {
			continue;
		}
		$f = $files[ $field ];
		if ( $f['size'] > 25 * MB_IN_BYTES ) {
			remove_filter( 'upload_dir', $dir_filter );
			return new WP_Error( 'tsb_file', 'Each file must be 25 MB or smaller.', array( 'status' => 400 ) );
		}
		$r = wp_handle_upload( $f, array( 'test_form' => false, 'mimes' => $allowed, 'test_type' => false ) );
		if ( empty( $r['error'] ) ) {
			$saved[ $field ] = $r['url'];
		}
	}
	remove_filter( 'upload_dir', $dir_filter );
	return $saved;
}

/** Order details in the Woo admin, plus a one-click WhatsApp link for sending the proof. */
add_action(
	'woocommerce_admin_order_data_after_shipping_address',
	function ( $order ) {
		$m = fn( $k ) => $order->get_meta( '_tsb_' . $k );
		if ( ! $m( 'tier' ) ) {
			return;
		}
		echo '<h3>TSB Card</h3><p>';
		foreach ( array( 'tier', 'material', 'finish', 'layout', 'case', 'case_colours', 'print_name', 'print_title', 'print_org', 'print_city', 'email_handle', 'approver', 'brand_colours', 'brand_fonts', 'brand_notes', 'referral' ) as $k ) {
			if ( $m( $k ) ) {
				printf( '<strong>%s:</strong> %s<br>', esc_html( ucfirst( str_replace( '_', ' ', $k ) ) ), esc_html( $m( $k ) ) );
			}
		}
		foreach ( (array) $m( 'brand_files' ) as $k => $url ) {
			printf( '<strong>%s:</strong> <a href="%s" target="_blank">download</a><br>', esc_html( ucfirst( $k ) ), esc_url( $url ) );
		}
		if ( $m( 'proof_whatsapp' ) ) {
			$msg = rawurlencode( "Hello, here's the proof for your TSB Premium cards (order #{$order->get_order_number()}). Reply APPROVE to print, or tell us what to change." );
			printf( '<a class="button" target="_blank" href="https://wa.me/%s?text=%s">Send proof on WhatsApp</a>', esc_attr( ltrim( $m( 'proof_whatsapp' ), '+' ) ), esc_attr( $msg ) );
		}
		echo '</p>';
	}
);

/** After payment: what happens next, and get the app ready. */
add_action(
	'woocommerce_thankyou',
	function ( $order_id ) {
		$order = wc_get_order( $order_id );
		if ( ! $order || ! $order->get_meta( '_tsb_tier' ) ) {
			return;
		}
		$premium = 'premium' === $order->get_meta( '_tsb_tier' );
		$links   = tsb_catalog()['links'];
		echo '<section class="tsb-next"><h2>What happens next</h2><ol>';
		if ( $premium ) {
			echo '<li><strong>Your proof on WhatsApp</strong> within 2 working days: front, back and your page.</li>';
			echo '<li><strong>Reply APPROVE</strong>, or tell us what to change. Nothing prints before you approve.</li>';
		}
		echo '<li><strong>We print your cards</strong> and check them by hand.</li>';
		echo '<li><strong>Delivered to your door</strong> with your case and the welcome code inside.</li></ol>';
		printf(
			'<div class="tsb-next__app"><h3>Get the app ready</h3><p>It opens the day your cards arrive: scan one card, enter the code inside the packaging, and your page goes live.</p><a class="btn btn--gold" href="%s">Open the web app</a></div>',
			esc_url( $links['app'] )
		);
		echo '</section>';
	}
);

/** Referral links: /?ref=HANDLE sets a 30-day cookie. */
add_action(
	'init',
	function () {
		if ( ! empty( $_GET['ref'] ) && ! is_admin() ) {
			setcookie( 'tsb_ref', sanitize_key( wp_unslash( $_GET['ref'] ) ), time() + 30 * DAY_IN_SECONDS, COOKIEPATH, COOKIE_DOMAIN, is_ssl(), true );
		}
	}
);
