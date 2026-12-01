<?php
/** Three app screens, drawn simply: Today, Inbox, Community. */
defined( 'ABSPATH' ) || exit;
$d = tsb_email_domain();
?>
<div class="phones">
	<figure>
		<div class="phone" aria-hidden="true"><div class="scr">
			<small class="scr__k">Monday · 2 November</small><b class="scr__h">Morning, Bello.</b>
			<div class="scr__stats"><small>Your card · last 7 days</small><div><span><b>23</b>Page visits</span><span><b>11</b>Saved you</span><span><b>5</b>Emails</span></div><i class="scr__bars"><em style="--h:30%"></em><em style="--h:45%"></em><em style="--h:25%"></em><em class="g" style="--h:80%"></em><em style="--h:50%"></em><em style="--h:35%"></em><em style="--h:55%"></em></i></div>
			<div class="scr__row"><b class="scr__av">10:00</b><span><b>Kunle Ogunleye · 30 min</b>Google Meet, booked from your page</span></div>
			<small class="scr__k">Follow up today</small>
			<div class="scr__row"><b class="scr__av">KO</b><span><b>Kunle Ogunleye</b>Met at AfroTech · send the deck</span></div>
			<div class="scr__row"><b class="scr__av">AM</b><span><b>Amara Mensah</b>Emailed from your page</span></div>
		</div></div>
		<figcaption><b>Today</b>Visits, saves, emails and the next meeting, every morning.</figcaption>
	</figure>
	<figure>
		<div class="phone" aria-hidden="true"><div class="scr">
			<b class="scr__t">Inbox</b>
			<div class="scr__dark"><?php echo tsb_icon( 'mail', 13 ); // phpcs:ignore ?><span><b>bello@<?php echo esc_html( $d ); ?></b>Forwarding to Gmail · on</span></div>
			<div class="scr__row"><b class="scr__av">AM</b><span><b>Amara Mensah</b>Help planning our Abuja launch <em class="scr__tag">From your page</em></span></div>
			<div class="scr__row"><b class="scr__av">KO</b><span><b>Kunle Ogunleye</b>Booked: Thu 5 Nov, 10:00 <em class="scr__tag">Meeting</em></span></div>
			<div class="scr__row"><b class="scr__av">CN</b><span><b>Chidi Nnamdi</b>Thank you for the time at the open day</span></div>
			<div class="scr__row"><b class="scr__av">IB</b><span><b>Ifeoma Bassey</b>Speaking at Kola’s founders’ evening?</span></div>
		</div></div>
		<figcaption><b>Inbox</b>Your @<?php echo esc_html( $d ); ?> mail, or your own domain on Premium.</figcaption>
	</figure>
	<figure>
		<div class="phone" aria-hidden="true"><div class="scr">
			<b class="scr__t">Community</b>
			<div class="scr__dark"><span><b>Post as</b>Bello Habeeb Adeshina · or Quiet Falcon 82</span></div>
			<div class="scr__post"><small>Amber Heron 14 · <em class="scr__tag scr__tag--k">Premium</em></small><b>How do you tell a co-founder they’re the bottleneck?</b>We’ve been friends for twelve years…</div>
			<div class="scr__post"><small>Ngozi Okafor · Hiring</small><b>First senior hire: pay above market or offer equity?</b>Series A in Lagos, 22 people…</div>
		</div></div>
		<figcaption><b>Community</b>Post as yourself or anonymously. Premium shows a badge either way.</figcaption>
	</figure>
</div>
