<?php
/** Closing call to action. $args: t, d, b (button label), url. Defaults to "Be remembered." */
defined( 'ABSPATH' ) || exit;
$a = array_merge(
	array(
		't'   => 'Be remembered.',
		'd'   => 'Pro from ' . tsb_price( 'pro' ) . '. Premium from ' . tsb_price( 'premium' ) . '. Pay once.',
		'b'   => 'Choose Pro or Premium',
		'url' => tsb_url( 'cards' ),
	),
	(array) ( $args ?? array() )
);
?>
<section class="wrap">
	<div class="pcta">
		<div><h2 class="h3"><?php echo esc_html( $a['t'] ); ?></h2><p><?php echo esc_html( $a['d'] ); ?></p></div>
		<div class="pcta__btns">
			<a class="btn btn--dark" href="<?php echo esc_url( $a['url'] ); ?>"><?php echo esc_html( $a['b'] ); ?></a>
			<a class="btn btn--line" href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener"><?php echo tsb_icon( 'whatsapp', 18 ); // phpcs:ignore ?>WhatsApp us</a>
		</div>
	</div>
</section>
