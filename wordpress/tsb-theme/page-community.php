<?php
defined( 'ABSPATH' ) || exit;
get_header();
get_template_part( 'parts/hero', null, array( 'e' => 'Community', 't' => 'Talk shop with people who carry a card.', 'd' => 'Every member is a verified cardholder. Post under your name or a pseudonym. Either way, people know you’re real.' ) );
?>
<section class="wrap">
	<div class="grid3">
		<div><h3 class="h3">Your name or a pseudonym</h3><p>Choose for each post. Your card proves you’re real either way.</p></div>
		<div><h3 class="h3">A badge for Premium</h3><p>Premium authors carry a badge, named or not.</p></div>
		<div><h3 class="h3">Saved posts stay private</h3><p>Premium members can save posts. Authors are never told.</p></div>
	</div>
</section>
<section class="sec wrap">
	<div class="join">
		<p class="eyebrow eyebrow--gold">Members only</p>
		<h2 class="h2 h2--light">Join the conversation.</h2>
		<p>Community lives in the TSB App, and the app comes with every TSB Card. Get your card, open the app, then post, reply and like alongside verified cardholders.</p>
		<ol class="join__steps">
			<li><b>01</b><span><strong>Get your TSB Card</strong>Choose Pro or Premium. Every pack includes the app.</span></li>
			<li><b>02</b><span><strong>Open the app</strong>Scan any card from your pack and enter the welcome code.</span></li>
			<li><b>03</b><span><strong>Join the conversation</strong>Post as yourself or a pseudonym, reply, like and share.</span></li>
		</ol>
		<a class="btn btn--gold" href="<?php echo esc_url( tsb_url( 'cards' ) ); ?>">Get your TSB Card</a>
		<p class="small">Pro from <?php echo esc_html( tsb_price( 'pro' ) ); ?> · Premium from <?php echo esc_html( tsb_price( 'premium' ) ); ?>. Paid once, the app included.</p>
	</div>
</section>
<?php
get_footer();
