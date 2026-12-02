<?php
/** Closing call to action, a full-width grey band above the footer. $args: t, d, b (button label), url. The default wording is set in Settings → TSB Card → Closing band. */
defined( 'ABSPATH' ) || exit;
$a = array_merge(
	array(
		't'   => tsb_text( 'cta_title', 'Be remembered.' ),
		'd'   => tsb_text( 'cta_text', 'Pro from ' . tsb_price( 'pro' ) . '. Premium from ' . tsb_price( 'premium' ) . '. Pay once.' ),
		'b'   => tsb_text( 'cta_button', 'Choose Pro or Premium' ),
		'url' => tsb_url( 'cards' ),
	),
	(array) ( $args ?? array() )
);
?>
<section class="pband">
	<div class="wrap pband__in">
		<div class="pband__txt"><h2><?php echo esc_html( $a['t'] ); ?></h2><p><?php echo esc_html( $a['d'] ); ?></p></div>
		<div class="pband__btns">
			<a class="btn btn--dark" href="<?php echo esc_url( $a['url'] ); ?>"><?php echo esc_html( $a['b'] ); ?></a>
			<a class="btn btn--line" href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener"><?php echo tsb_icon( 'whatsapp', 18 ); // phpcs:ignore ?>WhatsApp us</a>
		</div>
	</div>
</section>
