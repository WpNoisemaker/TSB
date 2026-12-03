<?php
/**
 * The bridge to the TSB App (app.tsbcard.ng).
 *
 * - When an order is paid, the app makes the pack: card links and the welcome code come back
 *   and are kept on the order, with a CSV for the printer.
 * - Every status change is passed on, so the app's Orders screen and notifications follow Woo.
 * - The app asks the site to make reorder and upgrade orders (paid here with Paystack).
 * - "Sign in with the app": the account page shows a QR code, the app approves it.
 *
 * Both sides sign each call: X-TSB-Signature = HMAC-SHA256(secret, time . "." . body), 5-minute window.
 */

defined( 'ABSPATH' ) || exit;

function tsb_app_secret(): string {
	return trim( (string) ( tsb_settings()['app_secret'] ?? '' ) );
}

function tsb_app_url(): string {
	return untrailingslashit( (string) tsb_settings()['app_url'] );
}

/** Signed POST to the app. Returns the decoded body or a WP_Error. */
function tsb_app_post( string $path, array $payload ) {
	$secret = tsb_app_secret();
	if ( ! $secret ) {
		return new WP_Error( 'tsb_app', 'The app secret is not set in Settings → TSB Card.' );
	}
	$body = wp_json_encode( $payload );
	$time = (string) time();
	$res  = wp_remote_post(
		tsb_app_url() . '/api/' . $path,
		array(
			'timeout' => 20,
			'headers' => array(
				'Content-Type'    => 'application/json',
				'X-TSB-Time'      => $time,
				'X-TSB-Signature' => hash_hmac( 'sha256', $time . '.' . $body, $secret ),
			),
			'body'    => $body,
		)
	);
	if ( is_wp_error( $res ) ) {
		return $res;
	}
	$data = json_decode( wp_remote_retrieve_body( $res ), true );
	if ( wp_remote_retrieve_response_code( $res ) >= 300 ) {
		return new WP_Error( 'tsb_app', $data['error'] ?? 'The app did not answer.' );
	}
	return is_array( $data ) ? $data : array();
}

/** Permission callback for calls from the app. */
function tsb_app_signed( WP_REST_Request $req ) {
	$secret = tsb_app_secret();
	$time   = (int) $req->get_header( 'x_tsb_time' );
	$sig    = (string) $req->get_header( 'x_tsb_signature' );
	if ( ! $secret || abs( time() - $time ) > 300 ) {
		return new WP_Error( 'tsb_auth', 'Expired', array( 'status' => 401 ) );
	}
	$ok = hash_equals( hash_hmac( 'sha256', $time . '.' . $req->get_body(), $secret ), $sig );
	return $ok ? true : new WP_Error( 'tsb_auth', 'Bad signature', array( 'status' => 401 ) );
}

/**
 * The order's tier. Orders from the site's order form carry it; an order made by hand in
 * wp-admin gets it from its TSB product (SKU tsb-pro or tsb-premium), and it is kept from then on.
 */
function tsb_order_tier( WC_Order $order ): string {
	$tier = (string) $order->get_meta( '_tsb_tier' );
	if ( $tier ) {
		return $tier;
	}
	foreach ( $order->get_items() as $item ) {
		$product = is_callable( array( $item, 'get_product' ) ) ? $item->get_product() : null;
		$sku     = $product ? (string) $product->get_sku() : '';
		if ( in_array( $sku, array( 'tsb-pro', 'tsb-premium' ), true ) ) {
			$tier = substr( $sku, 4 );
			$order->update_meta_data( '_tsb_tier', $tier );
			$order->save_meta_data();
			return $tier;
		}
	}
	return '';
}

/** What is missing before the site can talk to the app, or '' when it is ready. */
function tsb_app_not_ready(): string {
	if ( ! tsb_app_secret() ) {
		return 'The shared secret is not set. Paste the same value as TSB_SECRET on Vercel into Settings → TSB Card → App connection.';
	}
	if ( ! wp_http_validate_url( tsb_app_url() ) ) {
		return 'The web app address is not set. Put the app’s address (for example https://tsb-app-six.vercel.app) in Settings → TSB Card → Links.';
	}
	return '';
}

/** Send a paid order to the app once; keep the pack, code and card links on the order. */
function tsb_app_send_paid( WC_Order $order ) {
	if ( $order->get_meta( '_tsb_pack' ) ) {
		return true;
	}
	$m    = fn( $k ) => (string) $order->get_meta( '_tsb_' . $k );
	$tier = 'premium' === $m( 'tier' ) ? 'premium' : 'pro';
	$r    = tsb_app_post(
		'wp',
		array(
			'event'   => 'paid',
			'order'   => (string) $order->get_order_number(),
			'tier'    => $tier,
			'size'    => (int) ( $m( 'size' ) ?: tsb_catalog()['tiers'][ $tier ]['pack_size'] ),
			'material' => $m( 'material' ) ?: ( 'premium' === $tier ? 'metal' : 'plastic' ),
			'finish'  => $m( 'finish' ) ?: 'black',
			'cases'   => $m( 'case_colours' ) ? array_map( 'trim', explode( ',', $m( 'case_colours' ) ) ) : array( 'black' ),
			'layout'  => $m( 'layout' ) ?: 'horizontal',
			'printed' => array( 'name' => $m( 'print_name' ), 'title' => $m( 'print_title' ), 'org' => $m( 'print_org' ), 'city' => $m( 'print_city' ) ),
			'buyer'   => array( 'email' => $order->get_billing_email(), 'name' => $order->get_formatted_billing_full_name(), 'phone' => $order->get_billing_phone(), 'handle' => $m( 'email_handle' ) ),
		)
	);
	if ( is_wp_error( $r ) ) {
		$order->add_order_note( 'Not sent to the app yet: ' . $r->get_error_message() . ' Use “Send to the app” on this order to try again.' );
		return $r;
	}
	$order->update_meta_data( '_tsb_pack', $r['pack'] ?? '' );
	$order->update_meta_data( '_tsb_code', $r['code'] ?? '' );
	$order->update_meta_data( '_tsb_cards', $r['cards'] ?? array() );
	$order->save();
	$order->add_order_note( sprintf( 'Pack made in the app: %d card links and the welcome code. Download the print file from this order.', count( $r['cards'] ?? array() ) ) );
	return true;
}

add_action(
	'woocommerce_order_status_changed',
	function ( $id, $from, $to, $order ) {
		if ( ! $order instanceof WC_Order || ! tsb_order_tier( $order ) ) {
			return;
		}
		if ( in_array( $to, TSB_PAID_STATUSES, true ) && true !== tsb_app_send_paid( $order ) ) {
			return;
		}
		if ( $order->get_meta( '_tsb_pack' ) ) {
			tsb_app_post( 'wp', array( 'event' => 'status', 'order' => (string) $order->get_order_number(), 'status' => $to ) );
		}
	},
	10,
	4
);

/** On the order screen: the welcome code, the print file, and a send button. */
add_action(
	'woocommerce_admin_order_data_after_shipping_address',
	function ( $order ) {
		if ( ! $order instanceof WC_Order || ! tsb_order_tier( $order ) ) {
			return;
		}
		$send = wp_nonce_url( admin_url( 'admin-post.php?action=tsb_app_sync&order=' . $order->get_id() ), 'tsb_cards_' . $order->get_id() );
		echo '<h3>TSB App</h3><p>';
		if ( $order->get_meta( '_tsb_pack' ) ) {
			printf( '<strong>Welcome code (goes in the pack):</strong> <code>%s</code><br>', esc_html( $order->get_meta( '_tsb_code' ) ) );
			printf( '<strong>Cards:</strong> %d &nbsp; ', count( (array) $order->get_meta( '_tsb_cards' ) ) );
			printf( '<a class="button" href="%s">Download print file (CSV)</a>', esc_url( wp_nonce_url( admin_url( 'admin-post.php?action=tsb_cards_csv&order=' . $order->get_id() ), 'tsb_cards_' . $order->get_id() ) ) );
		} elseif ( $problem = tsb_app_not_ready() ) {
			printf( '<strong style="color:#b32d2e">Can’t reach the app yet.</strong> %s <a href="%s">Open settings</a>', esc_html( $problem ), esc_url( admin_url( 'options-general.php?page=tsb' ) ) );
		} elseif ( $order->is_paid() ) {
			printf( 'No welcome code yet: this order is not in the app. <a class="button button-primary" href="%s">Send to the app</a><br><small>App: %s</small>', esc_url( $send ), esc_html( tsb_app_url() ) );
		} else {
			printf( 'The welcome code and card links are made when the order is paid (Processing or Completed). <a class="button" href="%s">Send to the app now</a>', esc_url( $send ) );
		}
		if ( $order->get_meta( '_tsb_activated' ) ) {
			printf( '<br><strong>Switched on in the app:</strong> %s', esc_html( wp_date( 'j M Y, H:i', (int) $order->get_meta( '_tsb_activated' ) ) ) );
		}
		echo '</p>';
	},
	20
);

function tsb_admin_order_from_request(): WC_Order {
	$id = absint( $_GET['order'] ?? 0 );
	check_admin_referer( 'tsb_cards_' . $id );
	$order = wc_get_order( $id );
	if ( ! $order || ! current_user_can( 'edit_shop_orders' ) ) {
		wp_die( 'Not allowed.' );
	}
	return $order;
}

add_action(
	'admin_post_tsb_cards_csv',
	function () {
		$order = tsb_admin_order_from_request();
		$m     = fn( $k ) => (string) $order->get_meta( '_tsb_' . $k );
		header( 'Content-Type: text/csv; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename="tsb-' . $order->get_order_number() . '-cards.csv"' );
		$out = fopen( 'php://output', 'w' );
		fputcsv( $out, array( 'order', 'card_no', 'qr_url', 'print_name', 'print_title', 'print_org', 'print_city', 'tier', 'material', 'finish', 'layout', 'welcome_code' ) );
		foreach ( (array) $order->get_meta( '_tsb_cards' ) as $c ) {
			fputcsv( $out, array( $order->get_order_number(), $c['no'], $c['url'], $m( 'print_name' ), $m( 'print_title' ), $m( 'print_org' ), $m( 'print_city' ), $m( 'tier' ), $m( 'material' ) ?: ( 'premium' === $m( 'tier' ) ? 'metal' : 'plastic' ), $m( 'finish' ), $m( 'layout' ), $m( 'code' ) ) );
		}
		exit;
	}
);

add_action(
	'admin_post_tsb_app_sync',
	function () {
		$order = tsb_admin_order_from_request();
		tsb_order_tier( $order );
		$r = tsb_app_send_paid( $order );
		if ( is_wp_error( $r ) ) {
			set_transient( 'tsb_sync_error_' . get_current_user_id(), $r->get_error_message(), MINUTE_IN_SECONDS );
		}
		wp_safe_redirect( $order->get_edit_order_url() );
		exit;
	}
);

/** After "Send to the app", say why it failed at the top of the order screen. */
add_action(
	'admin_notices',
	function () {
		$key = 'tsb_sync_error_' . get_current_user_id();
		$msg = get_transient( $key );
		if ( $msg ) {
			delete_transient( $key );
			printf( '<div class="notice notice-error"><p><strong>Not sent to the app:</strong> %s</p></div>', esc_html( $msg ) );
		}
	}
);

add_action(
	'rest_api_init',
	function () {
		$signed = array( 'methods' => 'POST', 'permission_callback' => 'tsb_app_signed' );
		register_rest_route( 'tsb/v1', '/handoff', $signed + array( 'callback' => 'tsb_rest_handoff' ) );
		register_rest_route( 'tsb/v1', '/app-event', $signed + array( 'callback' => 'tsb_rest_app_event' ) );
		register_rest_route( 'tsb/v1', '/qr/approve', $signed + array( 'callback' => 'tsb_rest_qr_approve' ) );
		register_rest_route( 'tsb/v1', '/qr/new', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => 'tsb_rest_qr_new' ) );
		register_rest_route( 'tsb/v1', '/qr/status', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => 'tsb_rest_qr_status' ) );
	}
);

/** The app asks for a reorder or an upgrade: make a pending order with the same details and return its pay link. */
function tsb_rest_handoff( WP_REST_Request $req ) {
	$kind = 'upgrade' === $req->get_param( 'kind' ) ? 'upgrade' : 'reorder';
	$prev = wc_get_order( absint( $req->get_param( 'order' ) ) );
	if ( ! $prev || strtolower( $prev->get_billing_email() ) !== strtolower( (string) $req->get_param( 'email' ) ) ) {
		return new WP_Error( 'tsb_order', 'We couldn’t find your first order. Message us on WhatsApp.', array( 'status' => 404 ) );
	}
	$cat   = tsb_catalog();
	$tier  = 'upgrade' === $kind ? 'premium' : ( $prev->get_meta( '_tsb_tier' ) ?: 'pro' );
	$price = 'upgrade' === $kind ? $cat['upgrade']['price'] : $cat['tiers'][ $tier ]['reorder_price'];
	$size  = $cat['tiers'][ $tier ]['pack_size'];

	$order = wc_create_order( array( 'customer_id' => $prev->get_customer_id() ) );
	$order->set_address( $prev->get_address( 'billing' ), 'billing' );
	$order->set_address( $prev->get_address( 'shipping' ), 'shipping' );
	$item = new WC_Order_Item_Fee();
	$item->set_name( sprintf( 'upgrade' === $kind ? 'Upgrade to TSB Premium · %d cards' : 'TSB %s · %d more cards', ucfirst( $tier ), $size ) );
	$item->set_total( $price );
	$order->add_item( $item );
	foreach ( array( 'material', 'finish', 'layout', 'print_name', 'print_title', 'print_org', 'print_city', 'email_handle', 'proof_whatsapp', 'referral' ) as $k ) {
		$order->update_meta_data( '_tsb_' . $k, $prev->get_meta( '_tsb_' . $k ) );
	}
	if ( 'upgrade' === $kind ) { // Pro cards are plastic; an upgrade to Premium starts as metal.
		$order->update_meta_data( '_tsb_material', 'metal' );
	}
	$order->update_meta_data( '_tsb_tier', $tier );
	$order->update_meta_data( '_tsb_size', $size );
	$order->update_meta_data( '_tsb_kind', $kind );
	$order->update_meta_data( '_tsb_case', $cat['tiers'][ $tier ]['default_case'] );
	if ( 'upgrade' === $kind && ! $order->get_meta( '_tsb_proof_whatsapp' ) ) {
		$order->update_meta_data( '_tsb_proof_whatsapp', $prev->get_billing_phone() );
	}
	$order->calculate_totals( false );
	$order->set_status( 'pending' );
	$order->save();
	$order->add_order_note( sprintf( '%s from the app, after order #%s.', 'upgrade' === $kind ? 'Upgrade' : 'Reorder', $prev->get_order_number() ) );
	return array( 'order' => $order->get_order_number(), 'pay_url' => $order->get_checkout_payment_url() );
}

function tsb_rest_app_event( WP_REST_Request $req ) {
	$order = wc_get_order( absint( $req->get_param( 'order' ) ) );
	if ( $order && 'activated' === $req->get_param( 'event' ) && ! $order->get_meta( '_tsb_activated' ) ) {
		$order->update_meta_data( '_tsb_activated', time() );
		$order->save();
		$order->add_order_note( 'The customer switched their cards on in the app.' );
	}
	return array( 'ok' => true );
}

/*
 * Sign in with the app. The browser gets a random id (also kept in an http-only cookie, so only
 * that browser can collect the sign-in), shows it as a QR code, and polls. The app approves it
 * for the signed-in cardholder's email.
 */
function tsb_rest_qr_new() {
	$sid = wp_generate_password( 32, false );
	set_transient( 'tsb_qr_' . $sid, array( 'email' => '' ), 5 * MINUTE_IN_SECONDS );
	setcookie( 'tsb_qr', $sid, time() + 5 * MINUTE_IN_SECONDS, COOKIEPATH, COOKIE_DOMAIN, is_ssl(), true );
	$link = tsb_app_url() . '/approve?s=' . $sid;
	return array(
		'sid' => $sid,
		'qr'  => tsb_app_url() . '/api/site?a=qr&d=' . rawurlencode( $link ),
	);
}

function tsb_rest_qr_status( WP_REST_Request $req ) {
	$sid = preg_replace( '/[^A-Za-z0-9]/', '', (string) $req->get_param( 'sid' ) );
	if ( ! $sid || ( $_COOKIE['tsb_qr'] ?? '' ) !== $sid ) {
		return array( 'state' => 'expired' );
	}
	$t = get_transient( 'tsb_qr_' . $sid );
	if ( ! is_array( $t ) ) {
		return array( 'state' => 'expired' );
	}
	if ( ! $t['email'] ) {
		return array( 'state' => 'waiting' );
	}
	delete_transient( 'tsb_qr_' . $sid );
	$u = tsb_find_customer( $t['email'] );
	if ( ! $u ) {
		return array( 'state' => 'unknown' );
	}
	wp_set_current_user( $u->ID );
	wp_set_auth_cookie( $u->ID, true, is_ssl() );
	return array( 'state' => 'in' );
}

function tsb_rest_qr_approve( WP_REST_Request $req ) {
	$sid = preg_replace( '/[^A-Za-z0-9]/', '', (string) $req->get_param( 'sid' ) );
	$t   = $sid ? get_transient( 'tsb_qr_' . $sid ) : false;
	if ( ! is_array( $t ) || $t['email'] ) {
		return new WP_Error( 'tsb_qr', 'That sign-in code has expired. Refresh the page on tsbcard.ng.', array( 'status' => 404 ) );
	}
	set_transient( 'tsb_qr_' . $sid, array( 'email' => sanitize_email( (string) $req->get_param( 'email' ) ) ), MINUTE_IN_SECONDS );
	return array( 'ok' => true );
}

/** Card and share links printed or sent with the website's address go to the app. */
add_action(
	'template_redirect',
	function () {
		$path = (string) wp_parse_url( $_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH );
		if ( preg_match( '#^/(c|n)/([A-Za-z0-9-]{6,40})/?$#', $path, $m ) ) {
			wp_redirect( tsb_app_url() . '/' . $m[1] . '/' . $m[2], 302 );
			exit;
		}
	},
	1
);
