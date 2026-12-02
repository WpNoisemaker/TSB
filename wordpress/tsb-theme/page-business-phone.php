<?php
/** Business Phone System: the Premium business line (greeting, hours, queue, forwarding, recordings, transcripts, voicemail, Smart Analytics). */
defined( 'ABSPATH' ) || exit;
get_header();
$rec   = tsb_num( 'phone_recording_days', 90 );
$trial = tsb_num( 'phone_trial_days', 30 );
$month = '₦' . number_format( tsb_num( 'phone_monthly_naira', 25000 ) );
get_template_part( 'parts/hero', null, array( 'e' => 'Business Phone System · Premium', 't' => 'Every call answered, held or written down.', 'd' => 'TSB Premium comes with a Nigerian business number. Callers hear your greeting, hold in a queue instead of hearing busy, and reach you on up to three phones. Every call, recording and voicemail lands in the TSB App. Free for your first ' . $trial . ' days, then ' . $month . ' a month.' ) );
$feats = array(
	array( 'text', 'Caller greeting', 'Type what callers hear and it’s read out in a clear voice, or upload your own recording. When recording is on, they hear “This call may be recorded” first.' ),
	array( 'clock', 'Business hours', 'Choose your days and hours. After hours, callers hear your closed message and can leave a voicemail.' ),
	array( 'forward', 'Forwarding', 'Ring up to three Nigerian mobiles, one after another or all at once. The call shows your business number, so you know it’s a customer.' ),
	array( 'music', 'Call queue and hold music', 'Already on a call? The next caller holds with music, yours or ours. You get a push, and pick them up by calling your business number.' ),
	array( 'phone', 'Call history', 'Every call in one list: answered, missed, after hours and voicemail, with talk time and time on hold.' ),
	array( 'mic', 'Recordings, ' . $rec . ' days', 'Recorded calls are kept privately for ' . $rec . ' days, then deleted automatically. Play them back in the app.' ),
	array( 'chat', 'Transcripts', 'Each recorded call and voicemail is written out, so you can read it in a meeting instead of listening.' ),
	array( 'mail', 'Voicemail', 'When nobody answers or you’re closed, callers leave up to two minutes. It arrives in the app with its transcript.' ),
	array( 'user', 'Call back from your number', 'Tap Call back. We ring you first, then connect the caller from your business number. Save new callers to your Network in one tap.' ),
);
$sa = array(
	array( 'Answer rate', 'How many calls you picked up, and the trend against the month before.' ),
	array( 'Who to call back first', 'People still waiting, with how many times they tried.' ),
	array( 'Hours you miss most', 'When calls slip through, so you can add a phone or keep the queue on.' ),
	array( 'Your busiest time', 'The day and hour your phone rings most.' ),
	array( 'After-hours calls', 'How many people call when you’re closed.' ),
	array( 'Hung up on hold', 'Callers who gave up waiting, and the average time on hold.' ),
	array( 'What callers want', 'The topics people call about, read from your transcripts, with what to do next.' ),
);
?>
<section class="wrap dp-feat">
	<?php foreach ( $feats as $i => $f ) : ?>
		<div class="dp-feat__i rv-up" style="--d:<?php echo (int) ( $i % 3 ) * 80; ?>ms"><span class="dp-feat__ic"><?php echo tsb_icon( $f[0], 20 ); // phpcs:ignore ?></span><h3><?php echo esc_html( $f[1] ); ?></h3><p><?php echo esc_html( $f[2] ); ?></p></div>
	<?php endforeach; ?>
</section>
<section class="wrap dp-sec">
	<header class="dp-head"><p class="eyebrow">How a call works</p><div><h2>From the first ring to the call back.</h2><p>Tap any step to see it again.</p></div></header>
	<?php get_template_part( 'parts/scenes', null, array( 'only' => array( 'call', 'after' ) ) ); ?>
</section>
<section class="wrap dp-sec">
	<div class="dp-sa">
		<span class="stage__corner" aria-hidden="true"></span>
		<div class="dp-sa__txt">
			<p class="eyebrow eyebrow--gold">Smart Decision-Making Analytics</p>
			<h2>Your calls, turned into decisions.</h2>
			<p>Smart Analytics reads your call history and transcripts and tells you what to do next: who to ring back, when to stay open, and what to put in your greeting. It comes with your business line at no extra cost.</p>
		</div>
		<ul class="dp-sa__list">
			<?php foreach ( $sa as $s ) : ?><li><?php echo tsb_icon( 'chart', 16 ); // phpcs:ignore ?><span><b><?php echo esc_html( $s[0] ); ?></b><?php echo esc_html( $s[1] ); ?></span></li><?php endforeach; ?>
		</ul>
	</div>
</section>
<section class="wrap dp-sec">
	<header class="dp-head"><p class="eyebrow">Price</p><div><h2>Try the whole system free.</h2><p>One price covers everything on this page: your number, greeting, hours, queue, forwarding, recordings, transcripts, voicemail and Smart Analytics.</p></div></header>
	<div class="dp-price">
		<div><b>Free</b><span>for your first <?php echo (int) $trial; ?> days</span></div>
		<div><b><?php echo esc_html( $month ); ?></b><span>a month after that</span></div>
	</div>
	<p class="dp-price__fine">Paid monthly in the TSB App.</p>
</section>
<section class="wrap dp-sec">
	<header class="dp-head"><p class="eyebrow">Getting your number</p><div><h2>Ready the day you’re Premium.</h2></div></header>
	<div class="dp-steps dp-steps--3">
		<div><b>01</b><h3>We assign your number</h3><p>Every Premium member gets a Nigerian business number. The app tells you the moment yours is ready.</p></div>
		<div><b>02</b><h3>Set it up in the app</h3><p>Me → Business line: your greeting, hours, forwarding phones, queue, recording and voicemail.</p></div>
		<div><b>03</b><h3>Put it everywhere</h3><p>On your page, your receipts and your WhatsApp profile. Every call it brings in is counted.</p></div>
	</div>
</section>
<?php
get_template_part(
	'parts/doc',
	null,
	array(
		'blocks' => array(
			array( 'h' => 'Who gets it', 'p' => 'The business line is for TSB Premium members. It’s free for the first ' . $trial . ' days, then ' . $month . ' a month. Pro members can upgrade from the app and keep their page, contacts and coins.' ),
			array( 'h' => 'Privacy', 'rows' => array( array( 'Recording', 'Only when you switch it on, and callers always hear that first.' ), array( 'Storage', 'Recordings are private to you and deleted after ' . $rec . ' days.' ), array( 'Callers', 'Shown by number. A name appears only when they’re already in your Network.' ) ) ),
			array( 'h' => 'Forwarding', 'p' => 'Up to three Nigerian mobile numbers. Calls you pick up show your business number, so you always know it’s a customer.' ),
		),
	)
);
get_template_part( 'parts/cta', null, array( 't' => 'Get a business line with Premium.', 'd' => 'TSB Premium from ' . tsb_price( 'premium' ) . ', paid once. Your business line is free for ' . $trial . ' days, then ' . $month . ' a month.', 'b' => 'Order TSB Premium', 'url' => add_query_arg( 'tier', 'premium', tsb_url( 'order' ) ) ) );
get_footer();
