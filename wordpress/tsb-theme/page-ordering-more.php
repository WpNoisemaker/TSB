<?php
defined( 'ABSPATH' ) || exit;
get_header();
get_template_part( 'parts/hero', null, array( 'e' => 'Ordering more', 't' => 'When your pack runs out.', 'd' => 'Reorder from the TSB App in a few taps. Your details and design are saved, so there’s nothing to fill in again.' ) );
get_template_part(
	'parts/doc',
	null,
	array(
		'blocks' => array(
			array( 'h' => 'From the app', 'rows' => array( array( '01', 'Open Card, then Order more.' ), array( '02', 'Choose a pack. Your printed details are already filled in.' ), array( '03', 'Pay, and we print the same design.' ) ) ),
			array( 'h' => 'Changing details', 'p' => 'New title or phone number? Edit it before you pay. Premium reorders get a fresh proof on WhatsApp if anything changes.' ),
			array( 'h' => 'Upgrading to Premium', 'p' => 'Pro cardholders can move to Premium from the app for ' . tsb_price( 'upgrade' ) . ' (' . tsb_price( 'premium' ) . ' less ' . tsb_price( 'credit' ) . ' Pro credit). Your page, contacts and coins come with you.' ),
			array( 'h' => 'Prices', 'rows' => array( array( 'TSB Pro', tsb_price( 'pro_reorder' ) . ' for ' . tsb_pack( 'pro' ) . ' cards' ), array( 'TSB Premium', tsb_price( 'premium_reorder' ) . ' for ' . tsb_pack( 'premium' ) . ' cards' ) ) ),
		),
	)
);
get_template_part( 'parts/cta' );
get_footer();
