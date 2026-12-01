<?php
defined( 'ABSPATH' ) || exit;
get_header();
get_template_part( 'parts/hero', null, array( 'e' => 'Cases', 't' => 'Every pack comes with a case.', 'd' => 'Every pack ships in a brushed-metal case that keeps your cards flat and scented. Classic with Pro, magnetic with Premium, in black, gold or silver.' ) );
$cases = array(
	array( 'classic', 'Classic case', 'With TSB Pro', 'A slim flip-top metal case for your desk, bag or jacket.', array( 'Hand-finished edges and a thumb cut-out', 'Holds the full pack of ' . tsb_pack( 'pro' ) . ' cards', 'Included with every Pro pack' ) ),
	array( 'magnetic', 'Magnetic case', 'With TSB Premium', 'The same metal case with a magnet that snaps onto the back of your phone. A ring is included for phones without magnets.', array( 'Holds your ' . tsb_pack( 'premium' ) . ' steel cards flat', 'Snaps onto your phone, ring included', 'Included with every Premium pack' ) ),
);
?>
<section class="wrap casegrid">
	<?php foreach ( $cases as $c ) : ?>
		<figure class="casecard">
			<div class="casecard__stage"><span class="case case--<?php echo esc_attr( $c[0] ); ?>"><i>TSB</i></span></div>
			<figcaption>
				<p class="casecard__head"><b class="h3"><?php echo esc_html( $c[1] ); ?></b><span class="eyebrow"><?php echo esc_html( $c[2] ); ?></span></p>
				<p class="casecard__d"><?php echo esc_html( $c[3] ); ?></p>
				<p class="swatches" aria-label="Finishes: black, gold or silver"><i class="sw sw--black"></i><i class="sw sw--gold"></i><i class="sw sw--silver"></i><span>Black, gold or silver finish</span></p>
				<ul class="checks">
					<?php foreach ( $c[4] as $row ) : ?><li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?><span><?php echo esc_html( $row ); ?></span></li><?php endforeach; ?>
				</ul>
			</figcaption>
		</figure>
	<?php endforeach; ?>
</section>
<section class="wrap"><p class="note">Every case holds a full pack and keeps the cards lightly scented. Other styles are coming soon in the app.</p></section>
<?php
get_template_part( 'parts/cta' );
get_footer();
