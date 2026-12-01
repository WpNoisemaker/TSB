<?php
defined( 'ABSPATH' ) || exit;
get_header();
get_template_part( 'parts/hero', null, array( 'e' => 'How it works', 't' => 'Hand it over. They scan. You hear about it.', 'd' => 'No app for them, no account, no web address to type. One scan opens your page, and everything they do there comes back to you.' ) );
?>
<section class="wrap">
	<ol class="steps steps--4">
		<li><b>01</b><h3>Order on <?php echo esc_html( preg_replace( '/^www\./', '', (string) wp_parse_url( home_url(), PHP_URL_HOST ) ) ); ?></h3><p>Choose Pro or Premium and tell us what goes on the card.</p></li>
		<li><b>02</b><h3>We make it</h3><p>Pro prints straight away and arrives in <?php echo esc_html( tsb_days( 'pro' ) ); ?> days. Premium starts with a proof on WhatsApp and arrives in <?php echo esc_html( tsb_days( 'premium' ) ); ?> days.</p></li>
		<li><b>03</b><h3>Hand one over</h3><p>Any phone camera opens your page. No app, no account.</p></li>
		<li><b>04</b><h3>It lands in your app</h3><p>Emails in Gmail and the app, meetings in your calendar.</p></li>
	</ol>
</section>
<section class="sec wrap">
	<div class="see">
		<div>
			<p class="eyebrow">What they see</p>
			<h2 class="h2">Your page opens from your card, and only your card.</h2>
			<p class="lede">No web address is printed. Each card carries its own private code.</p>
			<dl class="spec spec--light">
				<div><dt>Save contact</dt><dd>One tap, straight to their phone.</dd></div>
				<div><dt>Email</dt><dd>Lands in your Gmail and the app.</dd></div>
				<div><dt>Book a meeting</dt><dd>Google Meet or Zoom, in your hours.</dd></div>
				<div><dt>WhatsApp and call</dt><dd>If you switch them on.</dd></div>
			</dl>
		</div>
		<figure class="backstage">
			<?php echo tsb_card( 'premium', array( 'back' => true ) ); // phpcs:ignore ?>
			<figcaption>The back · one private code per card</figcaption>
		</figure>
	</div>
	<div class="callout"><b>Who scanned my card?</b><p>You see visits, places and actions. Names reach you only when people email you, book you or send their details back.</p></div>
</section>
<section class="sec wrap">
	<?php tsb_section_head( 'TSB vs a regular card', 'A paper card says hello. A TSB Card keeps the conversation going.' ); ?>
	<?php get_template_part( 'parts/versus' ); ?>
</section>
<?php
get_template_part( 'parts/cta' );
get_footer();
