<?php
/** Page heading: eyebrow, big title, lede. $args: e, t, d. */
defined( 'ABSPATH' ) || exit;
?>
<section class="sec wrap page-top page-hero">
	<p class="eyebrow"><?php echo esc_html( $args['e'] ); ?></p>
	<h1 class="display display--md"><?php echo wp_kses_post( $args['t'] ); ?></h1>
	<p class="lede"><?php echo wp_kses_post( $args['d'] ); ?></p>
</section>
