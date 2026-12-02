<?php defined( 'ABSPATH' ) || exit; ?>
</main>
<footer class="foot">
	<div class="wrap">
		<div class="foot__top">
			<p class="foot__big"><span class="bracket">Be remembered.</span></p>
			<a class="btn btn--ghost-light" href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener"><?php echo tsb_icon( 'whatsapp', 18 ); // phpcs:ignore ?>Ask on WhatsApp</a>
		</div>
		<div class="foot__cols">
			<div><p class="eyebrow">Cards</p>
				<a href="<?php echo esc_url( add_query_arg( 'tier', 'pro', tsb_url( 'order' ) ) ); ?>">TSB Pro</a>
				<a href="<?php echo esc_url( add_query_arg( 'tier', 'premium', tsb_url( 'order' ) ) ); ?>">TSB Premium</a>
				<a href="<?php echo esc_url( tsb_url( 'cases' ) ); ?>">Cases</a></div>
			<div><p class="eyebrow">App</p>
				<a href="<?php echo esc_url( tsb_url( 'how-it-works' ) ); ?>">How it works</a>
				<a href="<?php echo esc_url( tsb_url( 'app' ) ); ?>">The app</a>
				<a href="<?php echo esc_url( tsb_url( 'business-phone' ) ); ?>">Business phone</a>
				<a href="<?php echo esc_url( tsb_url( 'blog' ) ); ?>">Business news</a>
				<a href="<?php echo esc_url( tsb_url( 'community' ) ); ?>">Community</a></div>
			<div><p class="eyebrow">Company</p>
				<a href="<?php echo esc_url( tsb_url( 'about' ) ); ?>">About TSB</a>
				<a href="<?php echo esc_url( tsb_url( 'pr-services' ) ); ?>">PR services</a>
				<a href="<?php echo esc_url( tsb_url( 'the-corner' ) ); ?>">The Corner</a>
				<a href="<?php echo esc_url( tsb_url( 'affiliates' ) ); ?>">Affiliates</a></div>
			<div><p class="eyebrow">Help</p>
				<a href="<?php echo esc_url( tsb_url( 'delivery' ) ); ?>">Delivery</a>
				<a href="<?php echo esc_url( tsb_url( 'ordering-more' ) ); ?>">Ordering more</a>
				<a href="<?php echo esc_url( tsb_url( 'account' ) ); ?>"><?php echo is_user_logged_in() ? 'Your account' : 'Sign in'; ?></a>
				<a href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener">WhatsApp us</a></div>
		</div>
		<div class="foot__base">
			<p><span>TSB Card is a product of Tech Utility Tools</span><br>A Communications Technology Solutions Company · © <?php echo esc_html( gmdate( 'Y' ) ); ?> · Abuja, Nigeria</p>
			<p class="foot__social">
				<?php foreach ( tsb_socials() as $so ) : ?>
					<a href="<?php echo esc_url( $so[2] ); ?>" target="_blank" rel="noopener" aria-label="TSB on <?php echo esc_attr( $so[1] ); ?>"><?php echo tsb_icon( $so[0], 18 ); // phpcs:ignore ?></a>
				<?php endforeach; ?>
				<span>@tsbcard</span>
			</p>
			<nav aria-label="Legal"><a href="<?php echo esc_url( tsb_url( 'privacy' ) ); ?>">Privacy</a><a href="<?php echo esc_url( tsb_url( 'terms' ) ); ?>">Terms</a><a href="<?php echo esc_url( tsb_url( 'delivery' ) ); ?>">Delivery</a></nav>
		</div>
	</div>
</footer>
<?php wp_footer(); ?>
</body>
</html>
