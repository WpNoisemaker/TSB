<?php
/** Good to know. Native <details>, no JS. */
defined( 'ABSPATH' ) || exit;
$d   = tsb_email_domain();
$faq = array(
	'Can I change what’s printed?'           => 'No. The cards are printed, not digital. Your page changes any time from the app, and new details go on your next pack.',
	'Is there a subscription?'               => 'No. You pay once. The price includes the cards, the case, the app, your page, your email address and delivery in Nigeria.',
	'How long does delivery take?'           => 'TSB Pro arrives in ' . tsb_days( 'pro' ) . ' days. TSB Premium arrives in ' . tsb_days( 'premium' ) . ' days, after you approve a proof on WhatsApp.',
	'What is my @' . $d . ' address?'        => 'Every Pro cardholder gets an official address like yourname@' . $d . '. You send and reply from the TSB App, and everything that arrives is also forwarded to your Gmail or Yahoo, so you never miss a message.',
	'Can I use my own domain?'               => 'Yes, on Premium. Connect the mailbox you already have, from Google Workspace, Microsoft 365, Zoho or any other provider, and send as you@yourdomain.com from the app.',
	'Why isn’t my web address on the card?'  => 'So your page only opens for people you hand a card to. Each card carries its own private QR code. There is no short link to pass around.',
	'Will I see who scanned my card?'        => 'You see how often your page was opened, roughly where, and what people did. Names reach you only when someone emails you, books a meeting, or chooses to send their details back.',
	'When can I order more?'                 => 'When your pack runs out, order more from the app. A new pack opens the same page. Cards are given away, so they are never replaced or cancelled.',
);
?>
<div class="faq">
	<?php foreach ( $faq as $q => $a ) : ?>
		<details><summary><?php echo esc_html( $q ); ?><span class="faq__pm" aria-hidden="true"></span></summary><p><?php echo esc_html( $a ); ?></p></details>
	<?php endforeach; ?>
</div>
