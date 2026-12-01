<?php
defined( 'ABSPATH' ) || exit;
get_header();
get_template_part( 'parts/hero', null, array( 'e' => 'PR services', 't' => 'Be known for the right things.', 'd' => 'Alongside the card, TSB offers PR and profile management for founders, executives and public figures.' ) );
get_template_part(
	'parts/doc',
	null,
	array(
		'blocks' => array(
			array( 'h' => 'Services', 'rows' => array( array( 'PR & media relations', 'Press releases, media pitching and interview preparation.' ), array( 'Reputation & profile', 'Your story, consistent across press, social and search.' ), array( 'TSB Cards for your team', 'Premium cards for a whole team, in one brand, on one invoice.' ), array( 'A feature in The Corner', 'An in-depth profile, written and published by TSB.' ) ) ),
			array( 'h' => 'How we work', 'rows' => array( array( '01 · Brief', 'A call to understand where you are and where you want to be.' ), array( '02 · Plan', 'A written plan with timings and costs before any work starts.' ), array( '03 · Deliver', 'Monthly reporting on coverage and results.' ) ) ),
		),
	)
);
get_template_part( 'parts/cta', null, array( 't' => 'Tell us what you need.', 'd' => 'Message us on WhatsApp and we’ll set up a call.', 'b' => 'See the cards' ) );
get_footer();
