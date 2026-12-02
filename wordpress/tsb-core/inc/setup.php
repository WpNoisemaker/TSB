<?php
/**
 * On activation: create the pages the theme has templates for, set the home page,
 * and create the two WooCommerce products if WooCommerce is active.
 */

defined( 'ABSPATH' ) || exit;

register_activation_hook( TSB_CORE_FILE, 'tsb_setup' );
add_action( 'activated_plugin', fn( $p ) => 'woocommerce/woocommerce.php' === $p && tsb_setup() );

/** Re-run setup once after each plugin update (uploading a new zip doesn't fire activation). */
add_action(
	'admin_init',
	function () {
		if ( get_option( 'tsb_setup_version' ) !== TSB_CORE_VERSION ) {
			tsb_setup();
			update_option( 'tsb_setup_version', TSB_CORE_VERSION );
		}
	}
);

function tsb_setup(): void {
	$pages = array(
		'home'       => array( 'Home', '' ),
		'cards'      => array( 'Cards', '' ),
		'email'      => array( 'Email', '' ),
		'app'        => array( 'The app', '' ),
		'order'      => array( 'Order', '' ),
		'account'    => array( 'Sign in', '' ),
		'affiliates' => array( 'Affiliates', '' ),
		'blog'       => array( 'Business news', '' ),
		'how-it-works'  => array( 'How it works', '' ),
		'business-phone' => array( 'Business Phone System', '' ),
		'cases'         => array( 'Cases', '' ),
		'community'     => array( 'Community', '' ),
		'the-corner'    => array( 'The Corner', '' ),
		'pr-services'   => array( 'PR services', '' ),
		'ordering-more' => array( 'Ordering more', '' ),
		'about'      => array( 'About TSB', '<p>TSB stands for The Shina Bello, the personal brand of Bello Habeeb Adeshina, a digital solutions partner and technology gifts vendor in Abuja.</p><p>TSB Card is his product: a scented card you hand over, a private page that opens when someone scans it, and an app that turns every introduction into a relationship. It is made by Tech Utility Tools, a communications technology solutions company.</p>' ),
		'delivery'   => array( 'Delivery', '<p>We deliver anywhere in Nigeria, included in the price. TSB Pro arrives in 7–9 days. TSB Premium arrives in 10–14 days, counted from when you approve your proof on WhatsApp.</p><p>You get a tracking number by WhatsApp and email when your cards ship.</p>' ),
		'privacy'    => array( 'Privacy', '<p>When someone scans your card, we count the visit and the rough area (district or city). We never store their IP address and never see who they are, unless they choose to email you, book a meeting, or send you their details.</p><p><em>Full privacy policy to be reviewed by counsel under the Nigeria Data Protection Act 2023.</em></p>' ),
		'terms'      => array( 'Terms', '<p>Pay once, no subscription. Printed details cannot change after printing; your page can change any time in the app.</p><p><em>Full terms to be reviewed by counsel.</em></p>' ),
	);
	foreach ( $pages as $slug => $page ) {
		if ( get_page_by_path( $slug ) ) {
			continue;
		}
		$id = wp_insert_post(
			array(
				'post_type'    => 'page',
				'post_status'  => 'publish',
				'post_name'    => $slug,
				'post_title'   => $page[0],
				'post_content' => $page[1],
			)
		);
		if ( 'home' === $slug && $id ) {
			update_option( 'show_on_front', 'page' );
			update_option( 'page_on_front', $id );
		}
	}
	$blog = get_page_by_path( 'blog' );
	if ( $blog && ! get_option( 'page_for_posts' ) ) {
		update_option( 'page_for_posts', $blog->ID );
	}
	if ( $blog && 'Blog' === $blog->post_title ) {
		wp_update_post( array( 'ID' => $blog->ID, 'post_title' => 'Business news' ) );
	}
	// Posts in this category show on The Corner page.
	if ( ! term_exists( 'the-corner', 'category' ) ) {
		wp_insert_term( 'The Corner', 'category', array( 'slug' => 'the-corner' ) );
	}

	// Starter posts so the blog isn't empty on day one. Edit or delete them in Posts.
	if ( ! get_option( 'tsb_starter_posts' ) ) {
		$hello = get_page_by_path( 'hello-world', OBJECT, 'post' );
		if ( $hello && 'Hello world!' === $hello->post_title ) {
			wp_trash_post( $hello->ID );
		}
		$starter = array(
			array( 'Why a card still matters', 'Most business in Nigeria still starts with a handshake. Here is how to make sure your card is the one they keep.', '<p>Most introductions still happen in person: at an event, in a lobby, after a meeting. A card is the one thing that leaves the room with them.</p><h2>What gets lost</h2><p>Paper cards end up in a drawer. Numbers get typed wrong. By next week, nobody remembers which conversation went with which name.</p><h2>What changes with TSB</h2><p>Your TSB Card opens your page when someone scans it. They save your details in one tap, email you or book a meeting, and you see that it happened while the conversation is still warm.</p><blockquote>The goal is simple: be the person they remember.</blockquote>' ),
			array( 'Five follow-ups that win the second meeting', 'The card gets you remembered. The follow-up gets you the work. Five short messages that do the job.', '<p>Most deals are won in the 48 hours after you meet someone. Here are five follow-ups that work, and when to send each one.</p><h2>1. The same-day thank you</h2><p>One line, sent the same evening: where you met and one thing they said. It shows you were listening.</p><h2>2. The useful link</h2><p>Within a week, send something they can use: an article, an introduction, a price they asked about.</p><h2>3. The meeting ask</h2><p>Give two times, not an open question. Your TSB page lets them book straight into your calendar.</p><h2>4. The quiet check-in</h2><p>A month later, a short note with news on your side. No ask.</p><h2>5. The thank-you for a referral</h2><p>When someone sends you work, tell them how it went. It is the best way to get the next one.</p>' ),
			array( 'Pro or Premium: which TSB Card is right for you?', 'Plastic in our design, or metal in your brand. How to choose in two minutes.', '<p>Both cards open your page, both come with the app and your own email address, and you pay once. The difference is how they look and feel in someone’s hand.</p><h2>Choose Pro if</h2><p>You meet a lot of people, want 50 cards in a clean house design, and want an official address at our domain that forwards to your Gmail or Yahoo.</p><h2>Choose Premium if</h2><p>Your brand matters as much as your name. Premium is 25 steel cards designed around your logo and colours, a magnetic case, and email at your own domain. We send you a proof on WhatsApp before anything is printed.</p><p>Still unsure? Message us on WhatsApp and we’ll help you pick.</p>' ),
		);
		foreach ( array_reverse( $starter ) as $i => $post ) {
			wp_insert_post(
				array(
					'post_type'    => 'post',
					'post_status'  => 'publish',
					'post_title'   => $post[0],
					'post_excerpt' => $post[1],
					'post_content' => $post[2],
					'post_date'    => gmdate( 'Y-m-d H:i:s', time() - ( 2 - $i ) * 3 * DAY_IN_SECONDS ),
				)
			);
		}
		update_option( 'tsb_starter_posts', 1 );
	}

	if ( class_exists( 'WC_Product_Simple' ) ) {
		$ids = (array) get_option( 'tsb_products', array() );
		foreach ( tsb_catalog()['tiers'] as $tier => $t ) {
			if ( ! empty( $ids[ $tier ] ) && wc_get_product( $ids[ $tier ] ) ) {
				continue;
			}
			$p = new WC_Product_Simple();
			$p->set_name( 'TSB ' . ucfirst( $tier ) );
			$p->set_sku( 'tsb-' . $tier );
			$p->set_regular_price( (string) $t['price'] );
			$p->set_virtual( false );
			$p->set_catalog_visibility( 'hidden' );
			$ids[ $tier ] = $p->save();
		}
		update_option( 'tsb_products', $ids );
	}
	flush_rewrite_rules();
}

/** Keep the Woo product prices in step with Settings → TSB Card. */
add_action(
	'update_option_tsb_settings',
	function () {
		if ( ! function_exists( 'wc_get_product' ) ) {
			return;
		}
		foreach ( (array) get_option( 'tsb_products', array() ) as $tier => $id ) {
			$p = wc_get_product( $id );
			if ( $p ) {
				$p->set_regular_price( (string) tsb_catalog()['tiers'][ $tier ]['price'] );
				$p->save();
			}
		}
	}
);
