<?php
/**
 * Moving illustrations of how TSB works. Each scene is a dark stage with a list of beats beside it;
 * assets/js/scenes.js steps through the beats while the scene is on screen (and on tap), and
 * assets/css/scenes.css draws and moves everything. With reduced motion, the last beat shows still.
 *
 * $args: only (array of scene keys, in order), start (number of the first scene).
 * Keys: hand, scan, page, owner, call, after.
 * The sample card and page are Bello's own (the same sample the rest of the site uses). Visitors and
 * callers are never named: the owner sees places and actions, as the app does.
 */
defined( 'ABSPATH' ) || exit;

$only  = $args['only'] ?? array( 'hand', 'scan', 'page', 'owner', 'call', 'after' );
$start = (int) ( $args['start'] ?? 1 );
$num   = tsb_num( 'phone_recording_days', 90 );

$scenes = array(
	'hand'  => array(
		'Hand it over',
		'You meet someone and give them your card. It smells faintly of the oil it was packed with, so it stays in their bag instead of the bin.',
		array( 'You hold out your card', 'They take it', 'They turn it over', 'One private code on the back' ),
	),
	'scan'  => array(
		'They scan the back',
		'Any phone camera reads the code. No app to download, no account, nothing to type.',
		array( 'They point their camera at the card', 'The code is found in a second', 'Their phone offers to open your page', 'One tap and it opens' ),
	),
	'page'  => array(
		'Your page opens, and they act on it',
		'Your page is your details, your work and the ways to reach you. Everything they tap is one step, on their phone.',
		array( 'Your page, in your brand', 'Save contact: you land in their phone book', 'WhatsApp or call you, straight away', 'Book a meeting in your free hours' ),
	),
	'owner' => array(
		'You see the visit, the place and what they did',
		'The TSB App tells you the moment a card opens your page: roughly where, from which card, and every action they took.',
		array( 'A notification the moment your card is scanned', 'Where it was opened, to the district', 'What they did on your page', 'Your numbers for the week add up' ),
	),
	'call'  => array(
		'Customers call your business number',
		'Premium comes with a Nigerian business number. Every caller hears your greeting, and nobody hears a busy tone.',
		array( 'A customer calls your business number', 'They hear your greeting', 'It rings your phones, one after another', 'Already on a call? They hold with music', 'You pick up from your own phone' ),
	),
	'after' => array(
		'Nothing said on a call gets lost',
		'Every call lands in the app: missed calls to return, voicemail, recordings and transcripts. Smart Analytics tells you what to do next.',
		array( 'Every call, in one list', 'Voicemail comes to the app', 'Each call written out for you', 'Smart Analytics: who to call back first' ),
	),
);

$phone = function ( string $class, string $inner ): string {
	return '<div class="ph ' . esc_attr( $class ) . '"><div class="ph__scr">' . $inner . '</div><i class="ph__island"></i></div>';
};

// Bello's page, as the app draws it (see "Your page" in the app).
$page_top = '<div class="pg__head"><span class="pg__eyebrow">The Shina Bello</span><b class="pg__name">Bello Habeeb Adeshina</b><span class="pg__role">Digital Solutions Partner · Abuja</span>'
	. '<span class="pg__save" data-tap="1">' . tsb_icon( 'download', 13 ) . 'Save contact</span>'
	. '<span class="pg__grid"><span>' . tsb_icon( 'mail', 12 ) . 'Email</span><span data-tap="3">' . tsb_icon( 'calendar', 12 ) . 'Book a meeting</span><span data-tap="2">' . tsb_icon( 'whatsapp', 12 ) . 'WhatsApp</span><span>' . tsb_icon( 'phone', 12 ) . 'Call</span></span></div>'
	. '<div class="pg__body"><span class="pg__k">About</span><span class="pg__p">I help businesses with digital solutions and technology gifts that people remember.</span><span class="pg__k">Services</span><span class="pg__li">Digital solutions</span><span class="pg__li">Technology gifts</span></div>';
?>
<div class="scenes">
	<?php
	$n = $start;
	foreach ( $only as $key ) :
		if ( empty( $scenes[ $key ] ) ) {
			continue;
		}
		list( $title, $desc, $beats ) = $scenes[ $key ];
		?>
		<article class="scene scene--<?php echo esc_attr( $key ); ?>" data-scene data-beats="<?php echo count( $beats ); ?>">
			<div class="scene__txt">
				<span class="scene__n"><?php echo esc_html( str_pad( (string) $n, 2, '0', STR_PAD_LEFT ) ); ?></span>
				<h3 class="scene__t"><?php echo esc_html( $title ); ?></h3>
				<p class="scene__d"><?php echo esc_html( $desc ); ?></p>
				<ol class="scene__beats">
					<?php foreach ( $beats as $i => $b ) : ?>
						<li><button type="button" data-go="<?php echo (int) $i; ?>"><i></i><?php echo esc_html( $b ); ?></button></li>
					<?php endforeach; ?>
				</ol>
			</div>
			<div class="stage" data-stage data-beat="0" role="img" aria-label="<?php echo esc_attr( $title . ': ' . implode( ', then ', $beats ) . '.' ); ?>">
				<span class="stage__corner" aria-hidden="true"></span>
				<div class="stage__cv" aria-hidden="true">
				<?php if ( 'hand' === $key ) : ?>
					<svg class="hand hand--give hand--b" viewBox="0 0 220 120"><defs><linearGradient id="sk1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8A5A3C"/><stop offset=".55" stop-color="#6E4329"/><stop offset="1" stop-color="#4E2E1B"/></linearGradient><linearGradient id="sl1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A2D36"/><stop offset="1" stop-color="#14161B"/></linearGradient></defs><path d="M-40 26h118v72H-40z" fill="url(#sl1)"/><path d="M70 30h14v64H70z" fill="#ECE8DF"/><path d="M84 36c22-9 48-11 74-4 10 3 12 13 4 17 12 1 15 13 5 17 10 3 9 15-2 16 4 8-4 14-14 12-24 4-46 2-67-6z" fill="url(#sk1)"/><path d="M150 50c6 1 9 3 10 6M148 67c6 1 9 3 9 6M140 84c5 1 8 3 8 5" stroke="#3E2414" stroke-opacity=".45" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>
					<div class="hcard"><div class="hcard__in"><div class="hcard__f"><?php echo tsb_card( 'pro' ); // phpcs:ignore ?></div><div class="hcard__b"><?php echo tsb_card( 'pro', array( 'back' => true ) ); // phpcs:ignore ?></div></div><span class="hcard__glow"></span></div>
					<svg class="hand hand--give hand--t" viewBox="0 0 220 120"><path d="M98 44c14-12 38-17 58-13 9 2 10 11 2 14-14 4-30 8-46 15-8 3-15-9-14-16z" fill="url(#sk1)"/><ellipse cx="152" cy="36.5" rx="6.5" ry="4" fill="#C9A38A" fill-opacity=".55"/></svg>
					<svg class="hand hand--take hand--b" viewBox="0 0 220 120"><defs><linearGradient id="sk2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7A4A2E"/><stop offset=".55" stop-color="#5E3722"/><stop offset="1" stop-color="#432617"/></linearGradient><linearGradient id="sl2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4C4F57"/><stop offset="1" stop-color="#2A2C32"/></linearGradient></defs><path d="M-40 26h118v72H-40z" fill="url(#sl2)"/><path d="M70 30h14v64H70z" fill="#DCE3EC"/><path d="M84 36c22-9 48-11 74-4 10 3 12 13 4 17 12 1 15 13 5 17 10 3 9 15-2 16 4 8-4 14-14 12-24 4-46 2-67-6z" fill="url(#sk2)"/><path d="M150 50c6 1 9 3 10 6M148 67c6 1 9 3 9 6M140 84c5 1 8 3 8 5" stroke="#2E190D" stroke-opacity=".45" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>
					<svg class="hand hand--take hand--t" viewBox="0 0 220 120"><path d="M98 44c14-12 38-17 58-13 9 2 10 11 2 14-14 4-30 8-46 15-8 3-15-9-14-16z" fill="url(#sk2)"/><ellipse cx="152" cy="36.5" rx="6.5" ry="4" fill="#B88C70" fill-opacity=".5"/></svg>
					<span class="scent"><i></i><i></i><i></i></span>
					<span class="stage__cap" data-show="3"><?php echo tsb_icon( 'qr', 14 ); // phpcs:ignore ?>Scan here to contact me</span>
				<?php elseif ( 'scan' === $key ) : ?>
					<div class="table"><div class="table__card"><?php echo tsb_card( 'pro', array( 'back' => true ) ); // phpcs:ignore ?></div></div>
					<?php
					echo $phone( // phpcs:ignore
						'ph--scan',
						'<div class="cam"><div class="cam__view"><div class="cam__card">' . tsb_card( 'pro', array( 'back' => true ) ) . '</div></div><span class="cam__lock"><i></i><i></i><i></i><i></i></span><span class="cam__line"></span><span class="cam__mode">PHOTO</span><span class="cam__shut"></span></div>'
						. '<div class="banner">' . tsb_icon( 'link', 14 ) . '<span><b>Open in browser</b><small>' . esc_html( wp_parse_url( tsb_link( 'app' ) ? tsb_link( 'app' ) : 'https://tsbcard.vercel.app', PHP_URL_HOST ) ) . '/c/…</small></span></div>'
						. '<span class="tap tap--banner"></span><div class="pg pg--load">' . $page_top . '</div>'
					);
					?>
				<?php elseif ( 'page' === $key ) : ?>
					<?php echo $phone( 'ph--page', '<div class="pg">' . $page_top . '</div><span class="tap tap--page"></span><div class="sheet sheet--save"><b>' . tsb_icon( 'check', 14 ) . 'Saved to contacts</b><span>Bello Habeeb Adeshina · Digital Solutions Partner</span></div><div class="sheet sheet--wa"><b>' . tsb_icon( 'whatsapp', 14 ) . 'WhatsApp</b><span class="bub">Hi Bello, we met at the launch today. Can we talk about a website?</span></div><div class="sheet sheet--book"><b>' . tsb_icon( 'calendar', 14 ) . 'Book a meeting</b><span class="slots"><i>Wed 2:00</i><i class="is-pick">Thu 10:00</i><i>Fri 11:30</i></span><span class="ok">Booked · Google Meet</span></div>' ); // phpcs:ignore ?>
					<ul class="acts">
						<li data-show="1"><?php echo tsb_icon( 'save', 15 ); // phpcs:ignore ?>Contact saved</li>
						<li data-show="2"><?php echo tsb_icon( 'whatsapp', 15 ); // phpcs:ignore ?>WhatsApp opened</li>
						<li data-show="3"><?php echo tsb_icon( 'calendar', 15 ); // phpcs:ignore ?>Meeting booked</li>
					</ul>
				<?php elseif ( 'owner' === $key ) : ?>
					<?php
					echo $phone( // phpcs:ignore
						'ph--owner ph--dark',
						'<div class="lock"><span class="lock__t">9:41</span><span class="lock__d">Wednesday 2 December</span></div>'
						. '<div class="push"><span class="push__app">' . tsb_logo( 'light' ) . '</span><span><b>Your card was scanned</b><small>Wuse II, Abuja · card Nº 000214 · now</small></span></div>'
						. '<div class="app"><span class="app__h">Visits</span>'
						. '<div class="map"><i class="map__road r1"></i><i class="map__road r2"></i><i class="map__road r3"></i><i class="map__road r4"></i><span class="map__pin">' . tsb_icon( 'pin', 16 ) . '<b>Wuse II, Abuja</b></span><span class="map__ping"></span></div>'
						. '<ul class="feed"><li data-show="2">' . tsb_icon( 'save', 14 ) . '<span><b>Saved your contact</b><small>Wuse II, Abuja · 9:41</small></span></li><li data-show="2">' . tsb_icon( 'whatsapp', 14 ) . '<span><b>Tapped WhatsApp</b><small>Wuse II, Abuja · 9:42</small></span></li><li data-show="2">' . tsb_icon( 'calendar', 14 ) . '<span><b>Booked Thu 10:00</b><small>Google Meet · details sent to you</small></span></li></ul>'
						. '<div class="nums"><span><b data-count="24">23</b>Page visits</span><span><b data-count="12">11</b>Saved you</span><span><b data-count="3">2</b>Meetings</span></div></div>'
					);
					?>
					<span class="stage__cap stage__cap--left" data-show="1"><?php echo tsb_icon( 'pin', 14 ); // phpcs:ignore ?>A place, never a name</span>
				<?php elseif ( 'call' === $key ) : ?>
					<?php echo $phone( 'ph--caller', '<div class="dial"><span class="dial__k">Calling</span><b>0201 ••• 8812</b><span class="dial__s">Your business number</span><span class="dial__ring"><i></i><i></i><i></i></span><span class="dial__end">' . tsb_icon( 'phone', 16 ) . '</span></div>' ); // phpcs:ignore ?>
					<div class="line">
						<span class="line__wire"><i></i></span>
						<div class="line__node"><span class="line__k">Your TSB line</span><b>0201 ••• 8812</b><span class="line__open">Open now · Mon–Sat 9–6</span></div>
						<div class="greet" data-only="1"><span class="greet__wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><span>“Thank you for calling The Shina Bello. This call may be recorded.”</span></div>
						<div class="hold" data-only="3"><?php echo tsb_icon( 'music', 16 ); // phpcs:ignore ?><span><b>1 caller holding</b><small>Hold music playing · you get a push</small></span></div>
					</div>
					<div class="fwd">
						<?php foreach ( array( 'Your phone', 'Phone 2', 'Phone 3' ) as $i => $f ) : ?>
							<span class="fwd__ph fwd__ph--<?php echo (int) $i; ?>"><i><?php echo tsb_icon( 'phone', 14 ); // phpcs:ignore ?></i><?php echo esc_html( $f ); ?></span>
						<?php endforeach; ?>
						<span class="fwd__live" data-show="4"><?php echo tsb_icon( 'mic', 14 ); // phpcs:ignore ?>Connected · recording</span>
					</div>
				<?php elseif ( 'after' === $key ) : ?>
					<?php
					echo $phone( // phpcs:ignore
						'ph--after ph--dark',
						'<div class="app"><span class="app__h">Calls</span>'
						. '<ul class="calls"><li class="is-miss">' . tsb_icon( 'phone', 14 ) . '<span><b>0803 ••• 4567</b><small>Missed · 9:12</small></span></li><li class="is-vm">' . tsb_icon( 'mic', 14 ) . '<span><b>0701 ••• 2208</b><small>Voicemail · 0:38 · transcript</small></span></li><li>' . tsb_icon( 'phone', 14 ) . '<span><b>0906 ••• 1180</b><small>Answered · 4:01 · recording</small></span></li></ul>'
						. '<div class="vm" data-show="1"><span class="vm__play">' . tsb_icon( 'play', 14 ) . '</span><span class="vm__wave"><i style="--h:.4"></i><i style="--h:.8"></i><i style="--h:.55"></i><i style="--h:1"></i><i style="--h:.7"></i><i style="--h:.35"></i><i style="--h:.9"></i><i style="--h:.6"></i><i style="--h:.45"></i><i style="--h:.85"></i><i style="--h:.5"></i><i style="--h:.3"></i></span><span class="vm__t">0:38</span></div>'
						. '<p class="tr" data-show="2"><span class="tr__k">Transcript</span><span class="tr__x">Good morning. I need a price for 40 branded notebooks for our staff party. Please call me back today.</span></p>'
						. '<div class="sa" data-show="3"><span class="sa__k">Smart Analytics</span><span class="sa__row"><span><b>86%</b>answered</span><span><b>3</b>to call back</span></span><span class="sa__bars"><i style="--h:.3"></i><i style="--h:.55"></i><i style="--h:1"></i><i style="--h:.7"></i><i style="--h:.45"></i><i style="--h:.8"></i><i style="--h:.35"></i><i style="--h:.2"></i></span><span class="sa__tip">Busiest: Fri 11 AM–12 PM. Keep it free.</span></div></div>'
					);
					?>
					<span class="stage__cap" data-show="0"><?php echo tsb_icon( 'clock', 14 ); // phpcs:ignore ?>Recordings kept <?php echo (int) $num; ?> days</span>
				<?php endif; ?>
				</div>
			</div>
		</article>
		<?php
		++$n;
	endforeach;
	?>
</div>
