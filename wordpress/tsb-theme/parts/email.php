<?php
/** The email offer: Pro @tsbcard address vs Premium own domain. */
defined( 'ABSPATH' ) || exit;
$d = tsb_email_domain();
?>
<div class="mail">
	<article class="mail__card">
		<p class="eyebrow">TSB Pro</p>
		<p class="mail__addr">adaeze<b>@<?php echo esc_html( $d ); ?></b></p>
		<p>An official address that comes with your cards. Send and reply from the TSB app. Everything that arrives is forwarded to your Gmail or Yahoo too.</p>
		<ol class="flow">
			<li><?php echo tsb_icon( 'mail', 16 ); // phpcs:ignore ?>Someone writes to adaeze@<?php echo esc_html( $d ); ?></li>
			<li><?php echo tsb_icon( 'forward', 16 ); // phpcs:ignore ?>It lands in your TSB inbox and your Gmail or Yahoo</li>
			<li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?>You reply from the app, as adaeze@<?php echo esc_html( $d ); ?></li>
		</ol>
	</article>
	<article class="mail__card mail__card--dark">
		<p class="eyebrow eyebrow--gold">TSB Premium</p>
		<p class="mail__addr">adaeze<b>@greenfield.ng</b></p>
		<p>Keep the address your clients already know. Connect your existing mailbox from any provider and use it inside the app, next to your card, your contacts and your meetings.</p>
		<ol class="flow">
			<li><?php echo tsb_icon( 'link', 16 ); // phpcs:ignore ?>Connect Google Workspace, Microsoft 365, Zoho or any IMAP mailbox</li>
			<li><?php echo tsb_icon( 'mail', 16 ); // phpcs:ignore ?>Emails from your page arrive in the same inbox</li>
			<li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?>You reply as you@yourdomain.com, from the app</li>
		</ol>
	</article>
</div>
