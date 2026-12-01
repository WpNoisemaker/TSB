<?php
/**
 * On activation: create the pages the theme has templates for, set the home page,
 * and create the two WooCommerce products if WooCommerce is active.
 */

defined( 'ABSPATH' ) || exit;

register_activation_hook( TSB_CORE_FILE, 'tsb_setup' );
add_action( 'activated_plugin', fn( $p ) => 'woocommerce/woocommerce.php' === $p && tsb_setup() );

function tsb_setup(): void {
	$pages = array(
		'home'       => array( 'Home', '' ),
		'cards'      => array( 'Cards', '' ),
		'email'      => array( 'Email', '' ),
		'app'        => array( 'The app', '' ),
		'order'      => array( 'Order', '' ),
		'account'    => array( 'Sign in', '' ),
		'affiliates' => array( 'Affiliates', '' ),
		'blog'       => array( 'Blog', '' ),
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
