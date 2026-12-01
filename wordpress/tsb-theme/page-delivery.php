<?php
defined( 'ABSPATH' ) || exit;
get_header();
get_template_part( 'parts/hero', null, array( 'e' => 'Delivery', 't' => 'To your door, anywhere in Nigeria.', 'd' => 'Delivery is included in the price. Pro arrives in ' . tsb_days( 'pro' ) . ' days; Premium in ' . tsb_days( 'premium' ) . ', after you approve your proof.' ) );
get_template_part(
	'parts/doc',
	null,
	array(
		'blocks' => array(
			array( 'h' => 'Timing', 'rows' => array( array( 'TSB Pro', tsb_days( 'pro' ) . ' days from your order, tracked.' ), array( 'TSB Premium', tsb_days( 'premium' ) . ' days. Your proof arrives on WhatsApp within 2 working days; printing starts when you approve.' ) ) ),
			array( 'h' => 'Where we deliver', 'p' => 'Every state in Nigeria, at no extra cost. Lagos and Abuja are usually a day faster.' ),
			array( 'h' => 'Tracking', 'p' => 'You get a tracking number by WhatsApp and email when your pack leaves us, and another message when it’s out for delivery.' ),
			array( 'h' => 'What’s in the box', 'rows' => array( array( 'Pro', tsb_pack( 'pro' ) . ' lightly scented cards in a classic metal case, your welcome code and a bottle of tsb oil.' ), array( 'Premium', tsb_pack( 'premium' ) . ' lightly scented steel cards in a magnetic metal case, a ring, your welcome code and tsb oil in black glass.' ) ) ),
		),
	)
);
get_template_part( 'parts/cta' );
get_footer();
