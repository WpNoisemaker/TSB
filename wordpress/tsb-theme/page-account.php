<?php
/**
 * /account — sign in with a code, then the customer account (cards, orders, case, details)
 * and the affiliate account (link, referrals, payouts). Page content and printed details
 * are edited in the app; this page is for orders and referrals.
 */
defined( 'ABSPATH' ) || exit;
get_header();

if ( ! is_user_logged_in() || ! function_exists( 'tsb_user_orders' ) ) :
	?>
	<section class="wrap acct acct--signin">
		<div>
			<p class="eyebrow">Sign in</p>
			<h1 class="h1">Your account, from your card.</h1>
			<p class="lede">See your orders and cards. Affiliates use the same sign-in to see referrals and payouts.</p>
			<p class="small">Your page, contacts and email live in the <a href="<?php echo esc_url( tsb_link( 'app' ) ); ?>"><u>TSB App</u></a>.</p>
		</div>
		<form class="acct__box" id="signin" novalidate>
			<div data-step="1">
				<p class="label">Phone number or email</p>
				<label class="field"><span class="screen-reader-text">Phone number or email</span><input name="login" autocomplete="username" inputmode="email" placeholder="0803 412 7781" required></label>
				<p class="hint">The one you used when you ordered. We’ll email you a 6-digit code.</p>
				<button class="btn btn--dark btn--block" type="submit">Send a code</button>
			</div>
			<div data-step="2" hidden>
				<p class="label">Enter your code</p>
				<label class="field"><span class="screen-reader-text">6-digit code</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456"></label>
				<p class="hint" data-msg></p>
				<button class="btn btn--dark btn--block" type="submit">Sign in</button>
				<button class="btn btn--text btn--block" type="button" data-again>Use a different number or email</button>
			</div>
			<p class="form-error" role="alert" hidden></p>
			<div class="acct__qr" data-qr hidden>
				<img alt="Sign-in code for the TSB App" width="112" height="112">
				<p class="small"><strong>Or sign in with the app.</strong> Open the TSB App, go to Me → Sign in on tsbcard.ng and scan this code.</p>
			</div>
			<p class="small acct__foot">One sign-in for everything. If you’re also an affiliate, switch between your customer and affiliate accounts after you sign in.</p>
		</form>
	</section>
	<script>
	( () => {
		const f = document.getElementById( 'signin' ), err = f.querySelector( '.form-error' ), s1 = f.querySelector( '[data-step="1"]' ), s2 = f.querySelector( '[data-step="2"]' );
		const post = ( path, body ) => fetch( <?php echo wp_json_encode( esc_url_raw( rest_url( 'tsb/v1/signin/' ) ) ); ?> + path, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify( body ) } ).then( async r => ( { ok: r.ok, data: await r.json() } ) );
		f.addEventListener( 'submit', async e => {
			e.preventDefault(); err.hidden = true;
			const btn = ( s2.hidden ? s1 : s2 ).querySelector( '[type=submit]' ); btn.disabled = true;
			const login = f.login.value.trim();
			if ( s2.hidden ) {
				if ( ! login ) { err.textContent = 'Enter your phone number or email.'; err.hidden = false; btn.disabled = false; return; }
				const r = await post( 'code', { login } );
				btn.disabled = false;
				if ( ! r.ok ) { err.textContent = r.data.message; err.hidden = false; return; }
				f.querySelector( '[data-msg]' ).textContent = r.data.message;
				s1.hidden = true; s2.hidden = false; f.code.focus();
			} else {
				const r = await post( 'verify', { login, code: f.code.value } );
				if ( r.ok ) { location.reload(); return; }
				btn.disabled = false; err.textContent = r.data.message; err.hidden = false;
			}
		} );
		const qr = f.querySelector( '[data-qr]' ), qrApi = <?php echo wp_json_encode( esc_url_raw( rest_url( 'tsb/v1/qr/' ) ) ); ?>;
		const qrPost = ( path, body ) => fetch( qrApi + path, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify( body || {} ) } ).then( r => r.json() );
		const qrStart = async () => {
			const n = await qrPost( 'new' ).catch( () => null );
			if ( ! n || ! n.sid ) return;
			qr.querySelector( 'img' ).src = n.qr; qr.hidden = false;
			const until = Date.now() + 290000;
			const poll = async () => {
				if ( s1.hidden ) return setTimeout( poll, 3000 );
				const r = await qrPost( 'status', { sid: n.sid } ).catch( () => ( { state: 'waiting' } ) );
				if ( 'in' === r.state ) return location.reload();
				if ( 'waiting' === r.state && Date.now() < until ) return setTimeout( poll, 2500 );
				qrStart();
			};
			setTimeout( poll, 2500 );
		};
		qrStart();
		f.querySelector( '[data-again]' ).addEventListener( 'click', () => { s2.hidden = true; s1.hidden = false; err.hidden = true; f.login.focus(); } );
	} )();
	</script>
	<?php
else :
	$u      = wp_get_current_user();
	$view   = 'affiliate' === ( $_GET['view'] ?? '' ) ? 'affiliate' : 'customer'; // phpcs:ignore
	$orders = tsb_user_orders( $u );
	$first  = $u->first_name ?: $u->display_name;
	$base   = tsb_url( 'account' );
	?>
	<section class="wrap acct">
		<p class="eyebrow"><?php echo 'affiliate' === $view ? 'Affiliate account' : 'Customer account'; ?></p>
		<h1 class="h1"><?php echo esc_html( ( 'affiliate' === $view ? 'Your referrals, ' : 'Welcome back, ' ) . $first . '.' ); ?></h1>
		<p class="lede"><?php echo 'affiliate' === $view ? 'Clicks, orders and earnings from your link. Payouts go out on the 1st of each month.' : 'Your cards, orders, case and details in one place.'; ?></p>
		<nav class="acct__tabs">
			<a href="<?php echo esc_url( $base ); ?>" <?php echo 'customer' === $view ? 'aria-current="page"' : ''; ?>>Customer account</a>
			<a href="<?php echo esc_url( add_query_arg( 'view', 'affiliate', $base ) ); ?>" <?php echo 'affiliate' === $view ? 'aria-current="page"' : ''; ?>>Affiliate</a>
			<a href="<?php echo esc_url( wp_logout_url( home_url( '/' ) ) ); ?>">Sign out</a>
		</nav>

		<?php
		if ( 'customer' === $view ) :
			$latest = null;
			foreach ( $orders as $o ) {
				if ( in_array( $o->get_status(), TSB_PAID_STATUSES, true ) ) {
					$latest = $o;
					break;
				}
			}
			$latest = $latest ?: ( $orders[0] ?? null );
			?>
			<div class="acct__grid">
				<div class="acct__box">
					<p class="label">Your cards</p>
					<?php
					if ( $latest ) :
						$tier = 'premium' === $latest->get_meta( '_tsb_tier' ) ? 'premium' : 'pro';
						echo tsb_card( // phpcs:ignore
							$tier,
							array_filter(
								array(
									'name'   => $latest->get_meta( '_tsb_print_name' ),
									'role'   => $latest->get_meta( '_tsb_print_title' ),
									'org'    => $latest->get_meta( '_tsb_print_org' ),
									'city'   => $latest->get_meta( '_tsb_print_city' ),
									'finish' => $latest->get_meta( '_tsb_finish' ),
									'layout' => 'horizontal',
									'class'  => 'card--sm',
								)
							)
						);
						?>
						<p class="acct__row"><b>TSB <?php echo esc_html( ucfirst( $tier ) ); ?></b><span><?php echo esc_html( tsb_pack( $tier ) ); ?> cards</span></p>
						<p class="small">See how many you have left and order more in the app, at <?php echo esc_html( tsb_naira( tsb_catalog()['tiers'][ $tier ]['reorder_price'] ) ); ?> a pack.</p>
						<a class="btn btn--line btn--block" href="<?php echo esc_url( tsb_link( 'app' ) ); ?>">Order more cards</a>
					<?php else : ?>
						<p>No cards yet.</p>
						<a class="btn btn--dark btn--block" href="<?php echo esc_url( tsb_url( 'order' ) ); ?>">Order your cards</a>
					<?php endif; ?>
				</div>

				<div class="acct__box acct__box--wide">
					<p class="label">Orders</p>
					<?php if ( $orders ) : ?>
						<ul class="acct__list">
							<?php foreach ( $orders as $o ) : ?>
								<li>
									<span><b><?php echo esc_html( implode( ', ', array_map( fn( $i ) => $i->get_name(), $o->get_items( array( 'line_item', 'fee' ) ) ) ) ); ?></b>
									<small>TSB-<?php echo esc_html( $o->get_order_number() ); ?> · <?php echo esc_html( wc_format_datetime( $o->get_date_created(), 'D j M Y' ) ); ?></small></span>
									<?php if ( $o->needs_payment() ) : ?>
										<a class="btn btn--dark btn--sm" href="<?php echo esc_url( $o->get_checkout_payment_url() ); ?>">Pay now</a>
									<?php else : ?>
										<em class="pill pill--<?php echo esc_attr( $o->get_status() ); ?>"><?php echo esc_html( tsb_status_label( $o->get_status() ) ); ?></em>
									<?php endif; ?>
								</li>
							<?php endforeach; ?>
						</ul>
						<?php if ( $latest && 'tsb-proof-sent' === $latest->get_status() ) : ?>
							<p class="small">Your proof is on WhatsApp. Reply APPROVE there, or tell us what to change.</p>
						<?php endif; ?>
					<?php else : ?>
						<p>No orders yet.</p>
					<?php endif; ?>
				</div>

				<?php if ( $latest ) : ?>
					<div class="acct__box">
						<p class="label">Your case</p>
						<?php $case = 'magnetic' === $latest->get_meta( '_tsb_case' ) ? 'magnetic' : 'classic'; ?>
						<span class="case case--<?php echo esc_attr( $case ); ?> acct__case"><i>TSB</i></span>
						<p class="acct__row"><b><?php echo esc_html( 'magnetic' === $case ? 'Premium' : 'Classic' ); ?> case</b></p>
						<p class="small">Comes with order TSB-<?php echo esc_html( $latest->get_order_number() ); ?>. Extra cases are coming to the app.</p>
					</div>
				<?php endif; ?>

				<div class="acct__box acct__box--wide">
					<p class="label">Your details</p>
					<dl class="spec spec--light">
						<div><dt>Name</dt><dd><?php echo esc_html( $u->display_name ); ?></dd></div>
						<div><dt>Phone</dt><dd><?php echo esc_html( get_user_meta( $u->ID, 'tsb_phone', true ) ?: '—' ); ?></dd></div>
						<div><dt>Email</dt><dd><?php echo esc_html( $u->user_email ); ?></dd></div>
						<?php if ( $latest ) : ?>
							<div><dt>Delivery</dt><dd><?php echo esc_html( implode( ', ', array_filter( array( $latest->get_shipping_address_2(), $latest->get_shipping_city() ) ) ) ); ?></dd></div>
						<?php endif; ?>
					</dl>
					<p class="small">Your page and printed details are edited in the <a href="<?php echo esc_url( tsb_link( 'app' ) ); ?>"><u>TSB App</u></a>. To change a delivery address, message us on WhatsApp.</p>
				</div>
			</div>

		<?php else : ?>
			<?php $s = tsb_affiliate_stats( $u ); ?>
			<?php if ( ! $s['code'] ) : ?>
				<div class="acct__box acct__box--cta">
					<p class="label">Become an affiliate</p>
					<h2 class="h3">Earn <?php echo esc_html( (string) round( tsb_affiliate_rate() * 100 ) ); ?>% on every order you send us.</h2>
					<p>Get your own link and code. Anyone who orders within 30 days of using it counts as yours, and you’re paid monthly to your bank.</p>
					<form method="post"><?php wp_nonce_field( 'tsb_account' ); ?><button class="btn btn--dark" name="become_affiliate" value="1">Get my referral link</button></form>
				</div>
			<?php else : ?>
				<?php $link = add_query_arg( 'ref', $s['code'], home_url( '/' ) ); ?>
				<div class="acct__stats">
					<div><small>Link clicks</small><b><?php echo esc_html( number_format( $s['clicks'] ) ); ?></b><span>Since you joined</span></div>
					<div><small>Orders</small><b><?php echo esc_html( (string) $s['orders'] ); ?></b><span>Paid orders from your link</span></div>
					<div><small>Earned so far</small><b><?php echo esc_html( tsb_naira( $s['earned'] ) ); ?></b><span><?php echo esc_html( tsb_naira( $s['paid'] ) ); ?> paid out</span></div>
					<div><small>Next payout</small><b><?php echo esc_html( tsb_naira( $s['due'] ) ); ?></b><span>On <?php echo esc_html( wp_date( 'D j M', strtotime( 'first day of next month' ) ) ); ?></span></div>
				</div>
				<div class="acct__grid">
					<div class="acct__box acct__box--wide">
						<p class="label">Your referral link</p>
						<p class="acct__link"><code><?php echo esc_html( preg_replace( '#^https?://#', '', $link ) ); ?></code></p>
						<p class="small">Or share the code <b><?php echo esc_html( strtoupper( $s['code'] ) ); ?></b>. You earn <?php echo esc_html( (string) round( tsb_affiliate_rate() * 100 ) ); ?>% of every order it brings in.</p>
						<div class="hero__cta">
							<button class="btn btn--dark" type="button" onclick="navigator.clipboard.writeText(<?php echo esc_attr( wp_json_encode( $link ) ); ?>);this.textContent='Copied'">Copy link</button>
							<a class="btn btn--line" target="_blank" rel="noopener" href="<?php echo esc_url( 'https://wa.me/?text=' . rawurlencode( 'Get a TSB Card, the card people keep: ' . $link ) ); ?>">Share on WhatsApp</a>
						</div>
					</div>
					<div class="acct__box acct__box--wide">
						<p class="label">Recent referrals</p>
						<?php if ( $s['rows'] ) : ?>
							<ul class="acct__list">
								<?php foreach ( $s['rows'] as $r ) : ?>
									<li><span><b><?php echo esc_html( $r['label'] ); ?></b><small><?php echo esc_html( wc_format_datetime( $r['date'], 'D j M' ) ); ?></small></span><b><?php echo esc_html( tsb_naira( $r['commission'] ) ); ?></b></li>
								<?php endforeach; ?>
							</ul>
						<?php else : ?>
							<p>No referral orders yet. Share your link to get started.</p>
						<?php endif; ?>
					</div>
					<form class="acct__box acct__box--full" method="post">
						<p class="label">Payouts</p>
						<?php wp_nonce_field( 'tsb_account' ); ?>
						<div class="fields fields--3">
							<label class="field"><span>Bank</span><input name="bank" value="<?php echo esc_attr( get_user_meta( $u->ID, 'tsb_payout_bank', true ) ); ?>" placeholder="Access Bank"></label>
							<label class="field"><span>Account number</span><input name="account_number" inputmode="numeric" maxlength="10" value="<?php echo esc_attr( get_user_meta( $u->ID, 'tsb_payout_account_number', true ) ); ?>"></label>
							<label class="field"><span>Account name</span><input name="account_name" value="<?php echo esc_attr( get_user_meta( $u->ID, 'tsb_payout_account_name', true ) ); ?>"></label>
						</div>
						<p class="small">Paid on the 1st of every month. Minimum payout ₦10,000.<?php echo ! empty( $_GET['saved'] ) ? ' <b>Saved.</b>' : ''; // phpcs:ignore ?></p>
						<button class="btn btn--line" name="payout" value="1">Save payout details</button>
					</form>
				</div>
			<?php endif; ?>
		<?php endif; ?>
	</section>
	<?php
endif;
get_footer();
