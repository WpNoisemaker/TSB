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
		'Business phone (Premium)'     => array(
			'phone_monthly_naira'   => array( 'Business Phone System, per month after the free days (naira)', 25000 ),
			'phone_trial_days'      => array( 'Free days for a new business line', 30 ),
			'phone_recording_days'  => array( 'Days recordings are kept', 90 ),
		),
		'Home page'                    => array(
			'home_eyebrow'     => array( 'Small line above the headline', 'TSB Cards · from {pro_price} · pay once' ),
			'home_title'       => array( 'Headline (put *stars* around words for the gold bracket)', 'Be *remembered.*' ),
			'home_lede'        => array( 'Text under the headline', 'A card you hand over, a page that opens when they scan it, and an app that turns every introduction into a relationship. Pay once. It’s yours.' ),
			'home_button'      => array( 'Main button', 'Choose Pro or Premium' ),
			'home_note'        => array( 'Small line under the buttons', 'Pro arrives in {pro_days} days · Premium in {premium_days} · The app is included' ),
			'meta_description' => array( 'Description for Google', 'TSB Card: a card you hand over, a page that opens when they scan it, and an app that turns every introduction into a relationship. Pay once.' ),
		),
		'Closing band and buttons'     => array(
			'cta_title'        => array( 'Closing band on inner pages: title', 'Be remembered.' ),
			'cta_text'         => array( 'Closing band: text', 'Pro from {pro_price}. Premium from {premium_price}. Pay once.' ),
			'cta_button'       => array( 'Closing band: button', 'Choose Pro or Premium' ),
			'menu_button'      => array( 'Phone menu: button at the bottom', 'Choose Pro or Premium' ),
		),
		'Notice bar'                   => array(
			'notice_text'      => array( 'Text across the top of every page (leave empty to hide the bar)', '' ),
			'notice_link'      => array( 'Where it goes when tapped (optional), e.g. /business-phone/', '' ),
		),
		'Footer'                       => array(
			'foot_heading'     => array( 'Big line at the top of the footer', 'Be remembered.' ),
			'foot_company'     => array( 'Company line', 'TSB Card is a product of Tech Utility Tools' ),
			'foot_company_2'   => array( 'Second company line', 'A Communications Technology Solutions Company' ),
			'foot_city'        => array( 'City', 'Abuja, Nigeria' ),
			'social_handle'    => array( 'Social handle shown by the icons', '@tsbcard' ),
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
			'app_url'          => array( 'Web app (PWA on Vercel)', 'https://tsbcard.vercel.app' ),
			'app_store_url'    => array( 'App Store link (optional)', '' ),
			'play_store_url'   => array( 'Google Play link (optional)', '' ),
			'whatsapp'         => array( 'WhatsApp number', '+2349039498519' ),
			'email_domain'     => array( 'Pro email domain', 'tsbcard.ng' ),
			'instagram_url'    => array( 'Instagram', 'https://www.instagram.com/tsbcard' ),
			'tiktok_url'       => array( 'TikTok', 'https://www.tiktok.com/@tsbcard' ),
			'x_url'            => array( 'X (Twitter)', 'https://x.com/tsbcard' ),
			'adobe_kit'        => array( 'Adobe Fonts kit ID for Halyard Display (optional)', '' ),
		),
		'App connection'               => array(
			'app_secret'       => array( 'Shared secret (the same value as TSB_SECRET on Vercel)', '' ),
		),
		'Site email (cPanel mailbox)'  => array(
			'smtp_host'        => array( 'Outgoing server, e.g. mail.tsbcard.ng', '' ),
			'smtp_port'        => array( 'Port (465, or 587)', 465 ),
			'smtp_user'        => array( 'Mailbox, e.g. hello@tsbcard.ng', '' ),
			'smtp_pass'        => array( 'Mailbox password', '' ),
			'smtp_from_name'   => array( 'Sender name', 'TSB Card' ),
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
					$old = (array) get_option( 'tsb_settings', array() );
					foreach ( tsb_setting_fields() as $fields ) {
						foreach ( $fields as $key => $f ) {
							$v = $in[ $key ] ?? '';
							if ( tsb_is_hidden_setting( $key ) ) {
								// Kept exactly as typed: sanitize_text_field() would strip characters such as % or <
								// and the signature would never match. Left blank = keep the saved value.
								$v           = trim( (string) $v );
								$out[ $key ] = '' === $v ? (string) ( $old[ $key ] ?? '' ) : $v;
								continue;
							}
							$out[ $key ] = is_int( $f[1] ) ? absint( $v ) : ( str_ends_with( $key, '_url' ) ? esc_url_raw( $v ) : ( tsb_is_long_setting( $key ) ? sanitize_textarea_field( $v ) : sanitize_text_field( $v ) ) );
						}
					}
					update_option( 'tsb_settings_updated', time() );
					return $out;
				},
			)
		);
	}
);

/** Longer wording, edited in a bigger box. */
function tsb_is_long_setting( string $key ): bool {
	return in_array( $key, array( 'home_lede', 'meta_description', 'cta_text' ), true );
}

/** Secrets and passwords: never printed back into the page, kept exactly as typed. */
function tsb_is_hidden_setting( string $key ): bool {
	return str_ends_with( $key, '_secret' ) || str_ends_with( $key, '_pass' );
}

function tsb_settings_page(): void {
	$o = tsb_settings();
	echo '<div class="wrap"><h1>TSB Card</h1>';
	$notice = get_transient( 'tsb_notice_' . get_current_user_id() );
	if ( $notice ) {
		delete_transient( 'tsb_notice_' . get_current_user_id() );
		printf( '<div class="notice notice-%s"><p>%s</p></div>', $notice[0] ? 'success' : 'error', esc_html( $notice[1] ) );
	}
	echo '<p>Prices, links and page wording set here show on the website (prices also in the app). To change the menus, go to <a href="' . esc_url( admin_url( 'nav-menus.php' ) ) . '">Appearance → Menus</a>.</p>';
	echo '<p>In any wording you can write <code>{pro_price}</code>, <code>{premium_price}</code>, <code>{upgrade_price}</code>, <code>{phone_price}</code>, <code>{phone_trial_days}</code>, <code>{pro_days}</code>, <code>{premium_days}</code> or <code>{email_domain}</code>, and it follows the prices below. Empty a box and save to get the original wording back.</p><form method="post" action="options.php">';
	settings_fields( 'tsb' );
	foreach ( tsb_setting_fields() as $group => $fields ) {
		echo '<h2>' . esc_html( $group ) . '</h2>';
		if ( 'Site email (cPanel mailbox)' === $group ) {
			echo '<p>Fixes “Could not instantiate mail function”. Fill these in with a mailbox from cPanel → Email Accounts → Connect Devices, and every email the site sends (orders, sign-in codes, Woo emails) goes out through that mailbox. Leave the server empty to switch it off.</p>';
		}
		echo '<table class="form-table">';
		foreach ( $fields as $key => $f ) {
			$hidden = tsb_is_hidden_setting( $key );
			if ( tsb_is_long_setting( $key ) ) {
				printf( '<tr><th><label for="tsb_%1$s">%2$s</label></th><td><textarea id="tsb_%1$s" name="tsb_settings[%1$s]" class="large-text" rows="3">%3$s</textarea></td></tr>', esc_attr( $key ), esc_html( $f[0] ), esc_textarea( (string) $o[ $key ] ) );
				continue;
			}
			printf(
				'<tr><th><label for="tsb_%1$s">%2$s</label></th><td><input id="tsb_%1$s" name="tsb_settings[%1$s]" value="%3$s" class="regular-text" type="%4$s" autocomplete="off"%5$s></td></tr>',
				esc_attr( $key ),
				esc_html( $f[0] ),
				$hidden ? '' : esc_attr( $o[ $key ] ),
				is_int( $f[1] ) ? 'number' : ( $hidden ? 'password' : 'text' ),
				$hidden && '' !== (string) $o[ $key ] ? ' placeholder="Saved. Leave blank to keep it."' : ''
			);
		}
		echo '</table>';
	}
	submit_button();
	echo '</form>';
	$btn = function ( string $action, string $label, string $extra = '' ) {
		printf( '<form method="post" action="%s" style="display:inline-block;margin:0 12px 12px 0">', esc_url( admin_url( 'admin-post.php' ) ) );
		wp_nonce_field( $action );
		printf( '<input type="hidden" name="action" value="%s">%s', esc_attr( $action ), $extra ); // phpcs:ignore
		submit_button( $label, 'secondary', 'submit', false );
		echo '</form>';
	};
	echo '<h2>Check the connections</h2><p>Save first, then:</p>';
	$btn( 'tsb_test_app', 'Test the app connection' );
	$btn( 'tsb_test_mail', 'Send a test email', '<input type="email" name="to" required placeholder="Send it to…" class="regular-text" style="margin-right:6px" value="' . esc_attr( wp_get_current_user()->user_email ) . '">' );
	echo '</div>';
}

/** Store a one-time notice and go back to the settings screen. */
function tsb_settings_back( bool $ok, string $msg ): void {
	set_transient( 'tsb_notice_' . get_current_user_id(), array( $ok, $msg ), 120 );
	wp_safe_redirect( admin_url( 'options-general.php?page=tsb' ) );
	exit;
}

add_action(
	'admin_post_tsb_test_app',
	function () {
		check_admin_referer( 'tsb_test_app' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( 'Not allowed.' );
		}
		$missing = tsb_app_not_ready();
		if ( $missing ) {
			tsb_settings_back( false, $missing );
		}
		$r = tsb_app_post( 'wp', array( 'event' => 'ping' ) );
		if ( ! is_wp_error( $r ) || 'order is required' === $r->get_error_message() ) {
			tsb_settings_back( true, 'Connected. The app accepted the shared secret, so orders will reach it.' );
		}
		$m = $r->get_error_message();
		if ( 'Bad signature' === $m ) {
			$m = 'The app rejected the shared secret: it is not exactly the same as TSB_SECRET on Vercel. Paste the same value in both places, then in Vercel go to Deployments → ⋯ → Redeploy (Vercel only picks up a changed variable after a redeploy).';
		} elseif ( 'Expired' === $m ) {
			$m = 'The app says the request is too old. This server’s clock is more than 5 minutes off; ask your host to fix the server time.';
		}
		tsb_settings_back( false, 'Not connected: ' . $m );
	}
);

add_action(
	'admin_post_tsb_test_mail',
	function () {
		check_admin_referer( 'tsb_test_mail' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( 'Not allowed.' );
		}
		$to  = sanitize_email( wp_unslash( $_POST['to'] ?? '' ) );
		$err = '';
		$log = function ( $e ) use ( &$err ) {
			$err = $e->get_error_message();
		};
		add_action( 'wp_mail_failed', $log );
		$ok = $to && wp_mail( $to, 'TSB test email', "This is a test from Settings → TSB Card.\n\nIf you can read this, the site's email works." );
		tsb_settings_back( (bool) $ok, $ok ? 'Sent to ' . $to . '. Check the inbox (and spam, the first time).' : 'Not sent: ' . ( $err ?: 'enter an address to send to.' ) );
	}
);

/** Send all site email through the cPanel mailbox over SMTP when a server is set. */
add_action(
	'phpmailer_init',
	function ( $mail ) {
		$o = tsb_settings();
		if ( empty( $o['smtp_host'] ) || empty( $o['smtp_user'] ) ) {
			return;
		}
		$port = (int) $o['smtp_port'] ?: 465;
		$mail->isSMTP();
		$mail->Host       = $o['smtp_host'];
		$mail->Port       = $port;
		$mail->SMTPAuth   = true;
		$mail->Username   = $o['smtp_user'];
		$mail->Password   = (string) $o['smtp_pass'];
		$mail->SMTPSecure = 465 === $port ? 'ssl' : 'tls';
		$mail->Timeout    = 20;
		// The mailbox must be the sender, or the server refuses or spam-folders the email.
		$mail->setFrom( $o['smtp_user'], (string) ( $o['smtp_from_name'] ?: get_bloginfo( 'name' ) ), false );
	}
);
