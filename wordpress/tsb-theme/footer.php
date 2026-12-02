<?php defined( 'ABSPATH' ) || exit; ?>
</main>
<footer class="foot">
	<div class="wrap">
		<div class="foot__top">
			<p class="foot__big"><span class="bracket"><?php echo esc_html( tsb_opt( 'foot_heading' ) ?: 'Be remembered.' ); ?></span></p>
			<a class="btn btn--ghost-light" href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener"><?php echo tsb_icon( 'whatsapp', 18 ); // phpcs:ignore ?>Ask on WhatsApp</a>
		</div>
		<div class="foot__cols">
			<?php foreach ( array( 'footer_1', 'footer_2', 'footer_3', 'footer_4' ) as $loc ) : ?>
				<?php list( $head, $links ) = tsb_menu_footer( $loc ); ?>
				<div><p class="eyebrow"><?php echo esc_html( $head ); ?></p>
					<?php foreach ( $links as $l ) { echo tsb_menu_a( $l ); } // phpcs:ignore ?>
				</div>
			<?php endforeach; ?>
		</div>
		<div class="foot__base">
			<p><span><?php echo esc_html( tsb_opt( 'foot_company' ) ?: 'TSB Card is a product of Tech Utility Tools' ); ?></span><br><?php echo esc_html( implode( ' · ', array_filter( array( tsb_opt( 'foot_company_2' ) ?: 'A Communications Technology Solutions Company', '© ' . gmdate( 'Y' ), tsb_opt( 'foot_city' ) ?: 'Abuja, Nigeria' ) ) ) ); ?></p>
			<p class="foot__social">
				<?php foreach ( tsb_socials() as $so ) : ?>
					<a href="<?php echo esc_url( $so[2] ); ?>" target="_blank" rel="noopener" aria-label="TSB on <?php echo esc_attr( $so[1] ); ?>"><?php echo tsb_icon( $so[0], 18 ); // phpcs:ignore ?></a>
				<?php endforeach; ?>
				<span><?php echo esc_html( tsb_opt( 'social_handle' ) ?: '@tsbcard' ); ?></span>
			</p>
			<nav aria-label="Legal"><?php foreach ( tsb_menu_footer( 'legal' )[1] as $l ) { echo tsb_menu_a( $l ); } // phpcs:ignore ?></nav>
		</div>
	</div>
</footer>
<?php wp_footer(); ?>
</body>
</html>
