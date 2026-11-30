<?php
defined( 'ABSPATH' ) || exit;
get_header();
?>
<section class="sec wrap page-top narrow">
	<p class="eyebrow">Sign in</p>
	<h1 class="h1">Your account lives in the app.</h1>
	<p class="lede">Your page, contacts, email and orders are all in the TSB app. Sign in there with your phone number.</p>
	<div class="hero__cta"><a class="btn btn--dark" href="<?php echo esc_url( tsb_link( 'app' ) ); ?>">Open the TSB app</a><a class="btn btn--line" href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener">Ask on WhatsApp</a></div>
	<div class="callout callout--light"><b>Haven’t got your cards yet?</b><p>The app opens the day they arrive: scan any card from your pack and enter the 8-character code inside the packaging. Waiting on an order? Message us on WhatsApp with your order number.</p></div>
</section>
<?php
get_footer();
