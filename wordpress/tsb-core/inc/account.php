<?php
/**
 * Customer and affiliate accounts on the website.
 *
 * Sign-in is passwordless: the customer types the phone number or email from their order,
 * we send a 6-digit code to the email on that order, and they're in. One WordPress user per
 * customer, created the first time they sign in. Orders are matched by billing email.
 * SMS can be added later with the `tsb_send_code` filter (e.g. Termii); return true when sent.
 *
 * Affiliates: any signed-in customer can switch on a referral code. /?ref=CODE sets a 30-day
 * cookie (order.php), orders store it, and the affiliate earns the commission rate on each paid order.
 */

defined( 'ABSPATH' ) || exit;

const TSB_PAID_STATUSES = array( 'processing', 'completed', 'tsb-proof-sent', 'tsb-changes', 'tsb-approved', 'tsb-printing', 'tsb-shipped', 'tsb-delivered' );

add_action(
	'rest_api_init',
	function () {
		register_rest_route( 'tsb/v1', '/signin/code', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => 'tsb_rest_send_code' ) );
		register_rest_route( 'tsb/v1', '/signin/verify', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => 'tsb_rest_verify_code' ) );
	}
);

/** Find (or create) the customer for a phone number or email that appears on an order. */
function tsb_find_customer( string $login ): ?WP_User {
	$login = trim( $login );
	$email = is_email( $login ) ? strtolower( $login ) : '';
	$phone = $email ? '' : tsb_phone_e164( $login );
	if ( ! $email && ! $phone ) {
		return null;
	}
	if ( $email && ( $u = get_user_by( 'email', $email ) ) ) {
		return $u;
	}
	if ( $phone ) {
		$found = get_users( array( 'meta_key' => 'tsb_phone', 'meta_value' => $phone, 'number' => 1 ) );
		if ( $found ) {
			return $found[0];
		}
	}
	if ( ! function_exists( 'wc_get_orders' ) ) {
		return null;
	}
	$args   = array( 'limit' => 1, 'orderby' => 'date', 'order' => 'DESC', 'return' => 'objects' );
	$orders = wc_get_orders( $email ? $args + array( 'billing_email' => $email ) : $args + array( 'billing_phone' => $phone ) );
	if ( ! $orders ) {
		return null;
	}
	$o     = $orders[0];
	$email = strtolower( $o->get_billing_email() );
	$u     = get_user_by( 'email', $email );
	if ( ! $u ) {
		$id = wp_insert_user(
			array(
				'user_login'   => sanitize_user( strstr( $email, '@', true ) . '-' . wp_generate_password( 4, false, false ), true ),
				'user_email'   => $email,
				'user_pass'    => wp_generate_password( 32 ),
				'first_name'   => $o->get_billing_first_name(),
				'last_name'    => $o->get_billing_last_name(),
				'display_name' => trim( $o->get_billing_first_name() . ' ' . $o->get_billing_last_name() ),
				'role'         => get_role( 'customer' ) ? 'customer' : 'subscriber',
			)
		);
		if ( is_wp_error( $id ) ) {
			return null;
		}
		$u = get_user_by( 'id', $id );
	}
	update_user_meta( $u->ID, 'tsb_phone', tsb_phone_e164( $o->get_billing_phone() ) );
	return $u;
}

function tsb_rest_send_code( WP_REST_Request $req ) {
	$ip_key = 'tsb_code_' . md5( (string) ( $_SERVER['REMOTE_ADDR'] ?? '' ) );
	$tries  = (int) get_transient( $ip_key );
	if ( $tries >= 6 ) {
		return new WP_Error( 'tsb_slow_down', 'Too many attempts. Please wait a few minutes.', array( 'status' => 429 ) );
	}
	set_transient( $ip_key, $tries + 1, 15 * MINUTE_IN_SECONDS );

	$generic = array( 'sent' => true, 'message' => 'If that matches an order, a 6-digit code is on its way to the email on that order.' );
	$u       = tsb_find_customer( sanitize_text_field( wp_unslash( (string) $req->get_param( 'login' ) ) ) );
	if ( ! $u ) {
		return $generic; // Same answer either way, so nobody can test whose number is a customer.
	}
	$code = (string) random_int( 100000, 999999 );
	update_user_meta( $u->ID, 'tsb_code', array( 'hash' => wp_hash_password( $code ), 'exp' => time() + 10 * MINUTE_IN_SECONDS, 'tries' => 0 ) );

	if ( ! apply_filters( 'tsb_send_code', false, $u, $code ) ) {
		wp_mail(
			$u->user_email,
			'Your TSB sign-in code: ' . $code,
			"Your code is {$code}. It works for 10 minutes.\n\nIf you didn't ask for it, you can ignore this email.\n\nTSB Card"
		);
	}
	return $generic;
}

function tsb_rest_verify_code( WP_REST_Request $req ) {
	$bad = new WP_Error( 'tsb_code', 'That code didn’t work. Check it, or ask for a new one.', array( 'status' => 400 ) );
	$u   = tsb_find_customer( sanitize_text_field( wp_unslash( (string) $req->get_param( 'login' ) ) ) );
	$c   = $u ? get_user_meta( $u->ID, 'tsb_code', true ) : null;
	if ( ! $u || ! is_array( $c ) || $c['exp'] < time() || $c['tries'] >= 5 ) {
		return $bad;
	}
	$code = preg_replace( '/\D/', '', (string) $req->get_param( 'code' ) );
	if ( ! wp_check_password( $code, $c['hash'] ) ) {
		$c['tries']++;
		update_user_meta( $u->ID, 'tsb_code', $c );
		return $bad;
	}
	delete_user_meta( $u->ID, 'tsb_code' );
	wp_set_current_user( $u->ID );
	wp_set_auth_cookie( $u->ID, true, is_ssl() );
	return array( 'ok' => true );
}

/** Every order for a user: by customer id or by the email on the order. */
function tsb_user_orders( WP_User $u ): array {
	if ( ! function_exists( 'wc_get_orders' ) ) {
		return array();
	}
	$by_email = wc_get_orders( array( 'billing_email' => $u->user_email, 'limit' => 50 ) );
	$by_id    = wc_get_orders( array( 'customer_id' => $u->ID, 'limit' => 50 ) );
	$all      = array();
	foreach ( array_merge( $by_email, $by_id ) as $o ) {
		$all[ $o->get_id() ] = $o;
	}
	krsort( $all );
	return array_values( $all );
}

/** What the customer sees for each order status. */
function tsb_status_label( string $status ): string {
	return array(
		'pending'        => 'Awaiting payment',
		'on-hold'        => 'Checking payment',
		'processing'     => 'Paid · in design',
		'tsb-proof-sent' => 'Awaiting your approval',
		'tsb-changes'    => 'Making your changes',
		'tsb-approved'   => 'Approved',
		'tsb-printing'   => 'Printing',
		'tsb-shipped'    => 'On its way',
		'tsb-delivered'  => 'Delivered',
		'completed'      => 'Delivered',
		'cancelled'      => 'Cancelled',
		'refunded'       => 'Refunded',
		'failed'         => 'Payment failed',
	)[ $status ] ?? ucfirst( $status );
}

/* ---------- Affiliates ---------- */

function tsb_affiliate_rate(): float {
	return (float) tsb_settings()['affiliate_rate'] / 100;
}

/** Switch on a referral code for a user, made from their first name. */
function tsb_make_affiliate( WP_User $u ): string {
	$code = (string) get_user_meta( $u->ID, 'tsb_ref_code', true );
	if ( $code ) {
		return $code;
	}
	$base = sanitize_key( $u->first_name ?: strstr( $u->user_email, '@', true ) ) ?: 'tsb';
	$code = $base;
	for ( $i = 2; get_users( array( 'meta_key' => 'tsb_ref_code', 'meta_value' => $code, 'number' => 1, 'fields' => 'ID' ) ); $i++ ) {
		$code = $base . $i;
	}
	update_user_meta( $u->ID, 'tsb_ref_code', $code );
	return $code;
}

/** Referral orders and totals for an affiliate code. */
function tsb_affiliate_stats( WP_User $u ): array {
	$code   = (string) get_user_meta( $u->ID, 'tsb_ref_code', true );
	$rate   = tsb_affiliate_rate();
	$orders = $code && function_exists( 'wc_get_orders' ) ? wc_get_orders( array( 'limit' => 100, 'meta_key' => '_tsb_referral', 'meta_value' => $code, 'status' => TSB_PAID_STATUSES ) ) : array();
	$earned = 0;
	$rows   = array();
	foreach ( $orders as $o ) {
		$c       = round( (float) $o->get_total() * $rate );
		$earned += $c;
		$rows[]  = array( 'label' => 'TSB ' . ucfirst( (string) $o->get_meta( '_tsb_tier' ) ), 'date' => $o->get_date_created(), 'commission' => $c );
	}
	$paid = (float) get_user_meta( $u->ID, 'tsb_paid_out', true );
	return array(
		'code'   => $code,
		'clicks' => (int) get_user_meta( $u->ID, 'tsb_ref_clicks', true ),
		'orders' => count( $orders ),
		'earned' => $earned,
		'paid'   => $paid,
		'due'    => max( 0, $earned - $paid ),
		'rows'   => array_slice( $rows, 0, 10 ),
	);
}

/** Count clicks on referral links. */
add_action(
	'init',
	function () {
		if ( empty( $_GET['ref'] ) || is_admin() || ! empty( $_COOKIE['tsb_ref'] ) ) {
			return;
		}
		$users = get_users( array( 'meta_key' => 'tsb_ref_code', 'meta_value' => sanitize_key( wp_unslash( $_GET['ref'] ) ), 'number' => 1, 'fields' => 'ID' ) );
		if ( $users ) {
			update_user_meta( (int) $users[0], 'tsb_ref_clicks', (int) get_user_meta( (int) $users[0], 'tsb_ref_clicks', true ) + 1 );
		}
	},
	9
);

/** Account page actions: become an affiliate, save payout details, sign out. */
add_action(
	'template_redirect',
	function () {
		if ( ! is_page( 'account' ) || ! is_user_logged_in() || 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
			return;
		}
		check_admin_referer( 'tsb_account' );
		$u = wp_get_current_user();
		if ( isset( $_POST['become_affiliate'] ) ) {
			tsb_make_affiliate( $u );
		}
		if ( isset( $_POST['payout'] ) ) {
			foreach ( array( 'bank', 'account_number', 'account_name' ) as $k ) {
				update_user_meta( $u->ID, 'tsb_payout_' . $k, sanitize_text_field( wp_unslash( $_POST[ $k ] ?? '' ) ) );
			}
		}
		wp_safe_redirect( add_query_arg( array_filter( array( 'view' => 'affiliate', 'saved' => isset( $_POST['payout'] ) ? 1 : 0 ) ), tsb_url( 'account' ) ) );
		exit;
	}
);

/** Admin: set a customer's referral code and record payouts on their user screen. */
add_action( 'show_user_profile', 'tsb_user_fields' );
add_action( 'edit_user_profile', 'tsb_user_fields' );
function tsb_user_fields( WP_User $u ): void {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$s = tsb_affiliate_stats( $u );
	echo '<h2>TSB affiliate</h2><table class="form-table">';
	printf( '<tr><th>Referral code</th><td><input name="tsb_ref_code" value="%s"> <span class="description">Leave empty if not an affiliate.</span></td></tr>', esc_attr( $s['code'] ) );
	printf( '<tr><th>Paid out so far (₦)</th><td><input type="number" name="tsb_paid_out" value="%s"> <span class="description">Earned: %s. Due: %s.</span></td></tr>', esc_attr( (string) $s['paid'] ), esc_html( tsb_naira( $s['earned'] ) ), esc_html( tsb_naira( $s['due'] ) ) );
	printf( '<tr><th>Payout account</th><td>%s</td></tr>', esc_html( implode( ' · ', array_filter( array( get_user_meta( $u->ID, 'tsb_payout_bank', true ), get_user_meta( $u->ID, 'tsb_payout_account_number', true ), get_user_meta( $u->ID, 'tsb_payout_account_name', true ) ) ) ) ?: '—' ) );
	echo '</table>';
}
add_action( 'personal_options_update', 'tsb_save_user_fields' );
add_action( 'edit_user_profile_update', 'tsb_save_user_fields' );
function tsb_save_user_fields( int $id ): void {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	update_user_meta( $id, 'tsb_ref_code', sanitize_key( wp_unslash( $_POST['tsb_ref_code'] ?? '' ) ) ); // phpcs:ignore WordPress.Security.NonceVerification
	update_user_meta( $id, 'tsb_paid_out', (float) ( $_POST['tsb_paid_out'] ?? 0 ) ); // phpcs:ignore WordPress.Security.NonceVerification
}

/** Customers never need the WordPress dashboard or toolbar. */
add_filter( 'show_admin_bar', fn( $show ) => current_user_can( 'edit_posts' ) ? $show : false );

/*
 * For the app's admin area (Admin → Affiliates). Signed calls only, like the rest of the app bridge.
 * The app checks who is asking (owner or finance) before it calls these.
 */
add_action(
	'rest_api_init',
	function () {
		$signed = array( 'methods' => 'POST', 'permission_callback' => 'tsb_app_signed' );
		register_rest_route( 'tsb/v1', '/admin/affiliates', $signed + array( 'callback' => 'tsb_rest_admin_affiliates' ) );
		register_rest_route( 'tsb/v1', '/admin/payout', $signed + array( 'callback' => 'tsb_rest_admin_payout' ) );
	}
);

function tsb_rest_admin_affiliates() {
	$out = array();
	foreach ( get_users( array( 'meta_key' => 'tsb_ref_code', 'meta_compare' => '!=', 'meta_value' => '', 'number' => 500 ) ) as $u ) {
		$s     = tsb_affiliate_stats( $u );
		$out[] = array(
			'id'     => $u->ID,
			'name'   => trim( $u->first_name . ' ' . $u->last_name ) ?: $u->display_name,
			'email'  => $u->user_email,
			'code'   => $s['code'],
			'clicks' => $s['clicks'],
			'orders' => $s['orders'],
			'earned' => $s['earned'],
			'paid'   => $s['paid'],
			'due'    => $s['due'],
			'bank'   => implode( ' · ', array_filter( array( get_user_meta( $u->ID, 'tsb_payout_bank', true ), get_user_meta( $u->ID, 'tsb_payout_account_number', true ), get_user_meta( $u->ID, 'tsb_payout_account_name', true ) ) ) ),
		);
	}
	usort( $out, fn( $a, $b ) => $b['due'] <=> $a['due'] );
	return array( 'rate' => (float) tsb_settings()['affiliate_rate'], 'affiliates' => $out );
}

/** Record a payout: adds the amount to what's been paid so far. */
function tsb_rest_admin_payout( WP_REST_Request $req ) {
	$u      = get_user_by( 'id', absint( $req->get_param( 'user' ) ) );
	$amount = (float) $req->get_param( 'amount' );
	if ( ! $u || ! get_user_meta( $u->ID, 'tsb_ref_code', true ) ) {
		return new WP_Error( 'tsb_affiliate', 'That affiliate wasn’t found.', array( 'status' => 404 ) );
	}
	if ( $amount <= 0 ) {
		return new WP_Error( 'tsb_affiliate', 'Enter an amount above zero.', array( 'status' => 400 ) );
	}
	update_user_meta( $u->ID, 'tsb_paid_out', (float) get_user_meta( $u->ID, 'tsb_paid_out', true ) + $amount );
	$s = tsb_affiliate_stats( $u );
	return array( 'ok' => true, 'paid' => $s['paid'], 'due' => $s['due'] );
}
