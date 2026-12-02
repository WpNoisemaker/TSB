<?php
defined( 'ABSPATH' ) || exit;
get_header();
$d = tsb_email_domain();
?>
<section class="sec wrap page-top">
	<p class="eyebrow">Email</p>
	<h1 class="display display--md">An address that matches the card.</h1>
	<p class="lede">People who scan your card can email you from your page. Those emails, and everything else sent to your address, land in the TSB App. Pro comes with an official @<?php echo esc_html( $d ); ?> address. Premium brings the domain you already use.</p>
	<?php get_template_part( 'parts/email' ); ?>
</section>
<section class="sec wrap">
	<?php tsb_section_head( 'Details', 'How it works' ); ?>
	<div class="cols2">
		<div>
			<h3 class="h3">TSB Pro · @<?php echo esc_html( $d ); ?></h3>
			<ul class="checks">
				<li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?><span>Pick your name when you order, e.g. bello@<?php echo esc_html( $d ); ?>. If it’s taken we suggest the closest one.</span></li>
				<li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?><span>Incoming mail is kept in the app and forwarded to your Gmail or Yahoo.</span></li>
				<li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?><span>Reply from the app and it goes out from your @<?php echo esc_html( $d ); ?> address.</span></li>
				<li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?><span>Webmail is there too, for when you’re on a laptop.</span></li>
				<li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?><span>Included in the price. No monthly fee.</span></li>
			</ul>
		</div>
		<div>
			<h3 class="h3">TSB Premium · your domain</h3>
			<ul class="checks">
				<li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?><span>Connect the mailbox you already have: Google Workspace, Microsoft 365, Zoho or any provider with IMAP.</span></li>
				<li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?><span>Send and reply as you@yourdomain.com from the app.</span></li>
				<li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?><span>Your @<?php echo esc_html( $d ); ?> address is included as well, if you want one.</span></li>
				<li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?><span>Your page’s email form delivers to the same inbox.</span></li>
			</ul>
		</div>
	</div>
	<div class="callout"><b>Your inbox stays yours</b><p>TSB shows the conversations that started on your page or at your TSB address. It never reads the rest of your inbox, and people who email you from your page see only your reply, from your own address.</p></div>
</section>
<?php
get_template_part( 'parts/cta' );
get_footer();
