<?php defined( 'ABSPATH' ) || exit; ?>
</main>
<footer class="foot">
	<div class="wrap">
		<div class="foot__top">
			<p class="foot__big">Be <span class="bracket">remembered.</span></p>
			<a class="btn btn--ghost-light" href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener"><?php echo tsb_icon( 'whatsapp', 17 ); // phpcs:ignore ?>Ask on WhatsApp</a>
		</div>
		<div class="foot__cols">
			<div><p class="eyebrow">Cards</p>
				<a href="<?php echo esc_url( tsb_url( 'cards' ) ); ?>">TSB Pro and Premium</a>
				<a href="<?php echo esc_url( tsb_url( 'cases' ) ); ?>">Cases</a>
				<a href="<?php echo esc_url( tsb_url( 'ordering-more' ) ); ?>">Ordering more</a>
				<a href="<?php echo esc_url( tsb_url( 'order' ) ); ?>">Order</a></div>
			<div><p class="eyebrow">App</p>
				<a href="<?php echo esc_url( tsb_url( 'how-it-works' ) ); ?>">How it works</a>
				<a href="<?php echo esc_url( tsb_url( 'app' ) ); ?>">The TSB App</a>
				<a href="<?php echo esc_url( tsb_url( 'email' ) ); ?>">Email @<?php echo esc_html( tsb_email_domain() ); ?></a>
				<a href="<?php echo esc_url( tsb_link( 'app' ) ); ?>">Open the web app</a></div>
			<div><p class="eyebrow">Read</p>
				<a href="<?php echo esc_url( tsb_url( 'blog' ) ); ?>">Business news</a>
				<a href="<?php echo esc_url( tsb_url( 'community' ) ); ?>">Community</a>
				<a href="<?php echo esc_url( tsb_url( 'the-corner' ) ); ?>">The Corner</a></div>
			<div><p class="eyebrow">Company</p>
				<a href="<?php echo esc_url( tsb_url( 'about' ) ); ?>">About TSB</a>
				<a href="<?php echo esc_url( tsb_url( 'pr-services' ) ); ?>">PR services</a>
				<a href="<?php echo esc_url( tsb_url( 'affiliates' ) ); ?>">Affiliates</a></div>
			<div><p class="eyebrow">Help</p>
				<a href="<?php echo esc_url( tsb_url( 'delivery' ) ); ?>">Delivery</a>
				<a href="<?php echo esc_url( tsb_url( 'account' ) ); ?>"><?php echo is_user_logged_in() ? 'Your account' : 'Sign in'; ?></a>
				<a href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener">WhatsApp us</a></div>
		</div>
		<div class="foot__base">
			<p>TSB Card is a product of Tech Utility Tools<br>A Communications Technology Solutions Company · © <?php echo esc_html( gmdate( 'Y' ) ); ?> · Abuja, Nigeria · @tsbcard</p>
			<nav aria-label="Legal"><a href="<?php echo esc_url( tsb_url( 'privacy' ) ); ?>">Privacy</a><a href="<?php echo esc_url( tsb_url( 'terms' ) ); ?>">Terms</a><a href="<?php echo esc_url( tsb_url( 'delivery' ) ); ?>">Delivery</a></nav>
		</div>
	</div>
</footer>
<?php wp_footer(); ?>
</body>
</html>
