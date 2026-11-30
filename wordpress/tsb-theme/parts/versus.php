<?php
/** TSB vs a regular paper card, scored. */
defined( 'ABSPATH' ) || exit;
$rows = array(
	array( 'After you hand it over', 'Ends up in a drawer', 'Opens your page with one scan' ),
	array( 'Saving your details', 'Typed in by hand, if at all', 'One tap, straight to their phone' ),
	array( 'When something changes', 'Reprint the whole box', 'Update your page any time' ),
	array( 'Knowing it worked', 'No way to tell', 'Visits, saves, emails and bookings' ),
	array( 'Your email address', 'A personal Gmail on a business card', 'An official @' . tsb_email_domain() . ' address, or your own domain' ),
	array( 'Following up', 'Left to memory', 'Emails and meetings land in your app' ),
	array( 'How it feels', 'Thin paper that bends', 'Soft-touch plastic or stainless steel' ),
	array( 'How it smells', 'Paper and ink', 'A soft scent they’ll remember you by' ),
	array( 'First impression', 'One of many', 'The one they keep' ),
);
$n = count( $rows );
?>
<div class="vs" role="table" aria-label="Regular card compared with TSB Card">
	<div class="vs__row vs__row--head" role="row">
		<span role="columnheader"></span>
		<span class="vs__reg" role="columnheader"><strong>Regular card</strong><small>Paper, printed by the box</small></span>
		<span class="vs__tsb" role="columnheader"><?php echo tsb_card( 'premium', array( 'finish' => 'black', 'name' => 'Kemi Adetola', 'role' => 'Broadcaster', 'org' => 'KA', 'city' => 'Lagos', 'class' => 'card--mini' ) ); // phpcs:ignore ?><strong>TSB Card</strong><small>Pro plastic or Premium steel</small></span>
	</div>
	<?php foreach ( $rows as $r ) : ?>
		<div class="vs__row" role="row">
			<span role="rowheader"><?php echo esc_html( $r[0] ); ?></span>
			<span class="vs__reg" role="cell"><?php echo tsb_icon( 'x', 14 ) . esc_html( $r[1] ); // phpcs:ignore ?></span>
			<span class="vs__tsb" role="cell"><?php echo tsb_icon( 'check', 15 ) . esc_html( $r[2] ); // phpcs:ignore ?></span>
		</div>
	<?php endforeach; ?>
	<div class="vs__row vs__row--score" role="row">
		<span class="eyebrow" role="rowheader">The score</span>
		<span class="vs__reg" role="cell"><b>0</b> of <?php echo (int) $n; ?></span>
		<span class="vs__tsb" role="cell"><b><?php echo (int) $n; ?></b> of <?php echo (int) $n; ?> <em class="tag tag--gold">Winner</em></span>
	</div>
</div>
