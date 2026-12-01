<?php
defined( 'ABSPATH' ) || exit;
get_header();
get_template_part( 'parts/hero', null, array( 'e' => 'About TSB', 't' => 'A card that starts a relationship.', 'd' => 'TSB is the umbrella brand of The Shina Bello. TSB Card is a product of Tech Utility Tools, a Communications Technology Solutions company based in Abuja, Nigeria.' ) );
get_template_part(
	'parts/doc',
	null,
	array(
		'blocks' => array(
			array( 'h' => 'What we make', 'rows' => array( array( 'TSB Card', 'Pro and Premium cards that open a private page with one scan.' ), array( 'TSB App', 'Contacts, inbox, meetings and business news for cardholders.' ), array( 'The Corner', 'Profiles of founders, executives and public figures.' ) ) ),
			array( 'h' => 'Who we are', 'p' => 'TSB stands for The Shina Bello, the personal brand of Bello Habeeb Adeshina, a digital solutions partner and technology gifts vendor in Abuja. We design, print and ship every card from Abuja.' ),
			array( 'h' => 'Get in touch', 'p' => 'The fastest way to reach us is WhatsApp on ' . esc_html( tsb_opt( 'whatsapp' ) ) . '. We reply during working hours, Monday to Saturday.' ),
		),
	)
);
get_template_part( 'parts/cta' );
get_footer();
