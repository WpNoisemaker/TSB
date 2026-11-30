<?php
defined( 'ABSPATH' ) || exit;
get_header();
?>
<section class="sec wrap page-top narrow">
	<p class="eyebrow">Affiliates</p>
	<h1 class="h1">Recommend TSB. Earn 10% of every sale.</h1>
	<p class="lede">Share your link or code. For every order it brings in, you get 10% of the price, paid to your bank.</p>
	<ol class="steps steps--compact">
		<li><b>01</b><h3>Join</h3><p>Message us on WhatsApp. We set up your link and code.</p></li>
		<li><b>02</b><h3>Share</h3><p>Your link remembers the people you send for 30 days.</p></li>
		<li><b>03</b><h3>Get paid</h3><p>10% of each order, paid to your bank once the order is delivered.</p></li>
	</ol>
	<a class="btn btn--dark" href="<?php echo esc_url( tsb_link( 'whatsapp' ) . '?text=' . rawurlencode( 'Hello, I would like to join the TSB affiliate programme.' ) ); ?>" target="_blank" rel="noopener">Join on WhatsApp</a>
</section>
<?php
get_footer();
