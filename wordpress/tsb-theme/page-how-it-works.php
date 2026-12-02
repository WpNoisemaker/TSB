<?php
defined( 'ABSPATH' ) || exit;
get_header();
get_template_part( 'parts/hero', null, array( 'e' => 'How it works', 't' => 'Hand it over. They scan. You hear about it.', 'd' => 'No app for them, no account, no web address to type. One scan opens your page, and everything they do there comes back to you.' ) );
?>
<section class="wrap dp-steps">
	<div><b>01</b><h3>Order on <?php echo esc_html( preg_replace( '/^www\./', '', (string) wp_parse_url( home_url(), PHP_URL_HOST ) ) ); ?></h3><p>Choose Pro or Premium and tell us what goes on the card.</p></div>
	<div><b>02</b><h3>We make it</h3><p>Pro prints straight away. Premium starts with a proof on WhatsApp.</p></div>
	<div><b>03</b><h3>Hand one over</h3><p>Any phone camera opens your page. No app, no account.</p></div>
	<div><b>04</b><h3>It lands in your app</h3><p>Emails in Gmail and the app, meetings in your calendar.</p></div>
</section>
<section class="wrap dp-sec">
	<header class="dp-head"><p class="eyebrow">Step by step</p><div><h2>Watch a card at work.</h2><p>From the handshake to the follow-up. Tap any step to see it again.</p></div></header>
	<?php get_template_part( 'parts/scenes', null, array( 'only' => array( 'hand', 'scan', 'page', 'owner' ) ) ); ?>
</section>
<section class="wrap dp-sec">
	<header class="dp-head"><p class="eyebrow">Premium · Business phone</p><div><h2>And when they call instead.</h2><p>TSB Premium members can add a business number with a greeting, a queue, forwarding, voicemail and transcripts. Free for <?php echo (int) tsb_num( 'phone_trial_days', 30 ); ?> days, then ₦<?php echo esc_html( number_format( tsb_num( 'phone_monthly_naira', 25000 ) ) ); ?> a month. <a class="link" href="<?php echo esc_url( tsb_url( 'business-phone' ) ); ?>">See the Business Phone System</a></p></div></header>
	<?php get_template_part( 'parts/scenes', null, array( 'only' => array( 'call', 'after' ), 'start' => 5 ) ); ?>
</section>
<section class="wrap dp-see">
	<div class="dp-see__txt">
		<p class="eyebrow">What they see</p>
		<h2>Your page opens from your card, and only your card.</h2>
		<p>No web address is printed. Each card carries its own private code.</p>
		<dl>
			<div><dt>Save contact</dt><dd>One tap, straight to their phone.</dd></div>
			<div><dt>Email</dt><dd>Lands in your Gmail and the app.</dd></div>
			<div><dt>Book a meeting</dt><dd>Google Meet or Zoom, in your hours.</dd></div>
			<div><dt>WhatsApp and call</dt><dd>If you switch them on.</dd></div>
		</dl>
	</div>
	<figure class="dp-see__stage">
		<div class="dp-see__card"><?php echo tsb_card( 'premium', array( 'back' => true ) ); // phpcs:ignore ?></div>
		<figcaption>The back · one private code per card</figcaption>
	</figure>
</section>
<section class="wrap"><div class="dp-callout"><b>Who scanned my card?</b><p>You see visits, places and actions. Names reach you only when people email you, book you or send their details back.</p></div></section>
<?php
get_template_part( 'parts/cta' );
get_footer();
