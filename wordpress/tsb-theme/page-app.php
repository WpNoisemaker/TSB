<?php
defined( 'ABSPATH' ) || exit;
get_header();
$app = tsb_link( 'app' );
?>
<section class="sec wrap page-top">
	<p class="eyebrow">The app</p>
	<h1 class="display display--md">Included with every card.</h1>
	<p class="lede">It opens when you scan one of your own cards and enter the code from the packaging. No card, no app: one pack, one page, one account.</p>
	<div class="hero__cta"><a class="btn btn--dark" href="<?php echo esc_url( $app ); ?>">Open the web app</a><a class="btn btn--line" href="<?php echo esc_url( tsb_url( 'order' ) ); ?>">Order your cards</a></div>
	<div class="phones-wrap"><?php get_template_part( 'parts/app-phones' ); ?></div>
</section>
<section class="sec wrap">
	<?php tsb_section_head( 'Inside', 'Five tabs, your card in the middle.' ); ?>
	<div class="grid3">
		<div><h3 class="h3">Today</h3><p>Visits, saves and emails from the last 7 days, your next meeting, follow-ups due and a simple planner.</p></div>
		<div><h3 class="h3">Network</h3><p>Everyone you’ve handed a card to, how you met, your inbox and your meetings on Google Meet or Zoom.</p></div>
		<div><h3 class="h3">Card</h3><p>Your card twin, your page editor, insights, and ordering more or upgrading when your pack runs out.</p></div>
		<div><h3 class="h3">Discover</h3><p>A morning business briefing, audio lessons, stories, roles and a community of cardholders.</p></div>
		<div><h3 class="h3">Me</h3><p>Coins and status, a private space kept apart from everything else, and your connected accounts.</p></div>
		<div><h3 class="h3">Email</h3><p>Your @<?php echo esc_html( tsb_email_domain() ); ?> address on Pro, or your own domain on Premium. <a class="link" href="<?php echo esc_url( tsb_url( 'email' ) ); ?>">How email works</a></p></div>
	</div>
	<p class="note">Install it from your browser: open <a class="link" href="<?php echo esc_url( $app ); ?>"><?php echo esc_html( wp_parse_url( $app, PHP_URL_HOST ) ); ?></a> on your phone and choose “Add to Home Screen”.</p>
</section>
<?php
get_template_part( 'parts/cta' );
get_footer();
