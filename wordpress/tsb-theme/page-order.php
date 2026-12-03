<?php
/**
 * /order — four steps for Premium, three for Pro. The summary (total + delivery) is always visible.
 * Steps are one form; order.js shows one step at a time and posts to /wp-json/tsb/v1/order,
 * which creates the WooCommerce order and returns its pay page.
 */
defined( 'ABSPATH' ) || exit;
get_header();
$d    = tsb_email_domain();
$tier = 'premium' === ( $_GET['tier'] ?? '' ) ? 'premium' : 'pro'; // phpcs:ignore
?>
<header class="onav">
	<div class="onav__in">
		<a href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php echo tsb_logo(); // phpcs:ignore ?></a>
		<ol class="stepper" aria-label="Order steps">
			<li data-for="1"><button type="button"><i>1</i>Cards</button></li>
			<li data-for="2"><button type="button"><i>2</i>On the card</button></li>
			<li data-for="3"><button type="button"><i>3</i>Brand details</button></li>
			<li data-for="4"><button type="button"><i>4</i>Delivery &amp; payment</button></li>
		</ol>
		<a class="nav__util" href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener"><?php echo tsb_icon( 'whatsapp', 16 ); // phpcs:ignore ?><span>Questions? WhatsApp us</span></a>
	</div>
</header>

<form class="order wrap" id="order" novalidate data-tier="<?php echo esc_attr( $tier ); ?>">
	<div class="order__main">
		<?php // Phones: one live card, front and back, that follows every choice and every letter typed (desktop has the summary card). ?>
		<div class="mprev" aria-hidden="true">
			<?php echo tsb_flipcard( $tier, array( 'class' => 'mprev__card' ), 'mprev__flip' ); // phpcs:ignore ?>
			<small data-opt-caption></small>
		</div>

		<fieldset data-step="1">
			<legend class="h1">Choose your cards</legend>
			<p class="lede">Both come with the TSB App, your own page, email and a case. You pay once.</p>
			<div class="pick">
				<?php foreach ( array( 'pro', 'premium' ) as $t ) : ?>
					<label class="pick__opt">
						<input type="radio" name="tier" value="<?php echo esc_attr( $t ); ?>" <?php checked( $tier, $t ); ?>>
						<span class="pick__art"><?php echo tsb_card( $t, array( 'class' => 'card--sm' ) ); // phpcs:ignore ?></span>
						<b>TSB <?php echo esc_html( ucfirst( $t ) ); ?></b>
						<small><?php echo 'pro' === $t ? esc_html( tsb_pack( 'pro' ) . ' plastic cards · TSB design · @' . $d . ' email' ) : esc_html( tsb_pack( 'premium' ) . ' metal or plastic cards · your brand · your own domain' ); ?></small>
						<span class="pick__foot"><b><?php echo 'premium' === $t ? esc_html( 'From ' . tsb_naira( min( (int) ( tsb_cat()['tiers']['premium']['price_plastic'] ?? PHP_INT_MAX ), (int) tsb_cat()['tiers']['premium']['price'] ) ) ) : esc_html( tsb_price( $t ) ); ?></b><small><?php echo esc_html( tsb_days( $t ) ); ?> days</small></span>
					</label>
				<?php endforeach; ?>
			</div>
			<div class="only-premium">
				<p class="label">Material</p>
				<div class="chips">
					<label><input type="radio" name="material" value="metal" checked><span>Metal</span></label>
					<label><input type="radio" name="material" value="plastic"><span>Plastic</span></label>
				</div>
				<p class="label">Finish</p>
				<div class="chips">
					<label><input type="radio" name="finish" value="black" checked><span><span class="only-metal">Black steel</span><span class="only-plastic">Matte black</span></span></label>
					<label class="only-metal"><input type="radio" name="finish" value="silver"><span>Brushed silver</span></label>
					<label><input type="radio" name="finish" value="colour"><span>Colour-matched</span></label>
				</div>
				<p class="label">Layout</p>
				<div class="chips">
					<label><input type="radio" name="layout" value="horizontal" checked><span>Horizontal</span></label>
					<label><input type="radio" name="layout" value="vertical"><span>Vertical</span></label>
				</div>
			</div>
			<?php $cs = tsb_cat()['cases'] ?? array( 'colours' => array( 'gold', 'silver', 'black' ), 'extra_price' => 0 ); ?>
			<div class="only-premium">
				<p class="label">Case colour</p>
				<div class="chips chips--cases">
					<?php foreach ( $cs['colours'] as $col ) : ?>
						<label><input type="checkbox" name="cases[]" value="<?php echo esc_attr( $col ); ?>" <?php checked( 'black', $col ); ?>><span><i class="sw sw--<?php echo esc_attr( $col ); ?>"></i><?php echo esc_html( ucfirst( $col ) ); ?></span></label>
					<?php endforeach; ?>
				</div>
				<p class="hint">One case is included. Want more than one colour? Pick each one; every extra case adds <?php echo esc_html( tsb_naira( (int) $cs['extra_price'] ) ); ?>.</p>
			</div>
			<div class="callout callout--light"><b>Your case is included</b><p><span class="only-pro">Pro ships with one metal case in black.</span><span class="only-premium">Premium ships with a metal case in the colour you pick, and you can add more.</span> TSB Card is a complimentary card, not an ID. You give them away, and when your pack runs out you order more from the app.</p></div>
		</fieldset>

		<fieldset data-step="2" hidden>
			<legend class="h1">What goes on your cards</legend>
			<p class="lede">Printed details can’t change once the cards are made. Your page can change any time from the app.</p>
			<div class="detail">
				<div class="fields">
					<label class="field"><span>Name as printed *</span><input name="print_name" maxlength="34" required autocomplete="name"></label>
					<label class="field"><span>Title</span><input name="print_title" maxlength="40" placeholder="e.g. Lead Consultant"></label>
					<label class="field"><span>Organisation</span><input name="print_org" maxlength="32" autocomplete="organization"></label>
					<label class="field"><span>City</span><input name="print_city" maxlength="24" placeholder="Abuja"></label>
				</div>
				<div class="preview" aria-label="Live preview">
					<small class="label">Live preview</small>
					<?php echo tsb_card( $tier, array( 'class' => 'preview__card', 'name' => 'Your name', 'role' => 'Your title', 'org' => 'Organisation', 'city' => 'City' ) ); // phpcs:ignore ?>
					<?php echo tsb_card( $tier, array( 'back' => true, 'class' => 'preview__card' ) ); // phpcs:ignore ?>
				</div>
			</div>
			<div class="callout"><?php echo tsb_icon( 'qr', 18 ); // phpcs:ignore ?><b>No web address on the card</b><p>Each card carries its own QR code with a long private address, so the way to your page is a card in someone’s hand. We count how many of your cards get opened; we never see who opened them.</p></div>
			<p class="label">Your email address</p>
			<label class="field field--addon"><input name="email_handle" maxlength="30" pattern="[a-z0-9.\-]+" placeholder="name" autocapitalize="none" spellcheck="false"><span class="addon">@<?php echo esc_html( $d ); ?></span></label>
			<p class="hint"><span class="only-pro">Your official address. Mail is kept in the app and forwarded to your Gmail or Yahoo.</span><span class="only-premium">Included too. You can also connect your own domain in the app after your cards arrive.</span></p>
		</fieldset>

		<fieldset data-step="3" hidden class="only-premium-step">
			<legend class="h1">Your brand details <em class="tag">Premium</em></legend>
			<p class="lede">Our designers build your cards and your page from these, then send a digital proof to your WhatsApp. Nothing prints until you approve it.</p>
			<div class="fields fields--2">
				<label class="field"><span>Logo (SVG, PDF or large PNG)</span><input type="file" name="logo" accept=".svg,.pdf,.png"></label>
				<label class="field"><span>Brand guidelines (optional PDF)</span><input type="file" name="guidelines" accept=".pdf"></label>
				<label class="field"><span>Brand colours</span><input name="brand_colours" placeholder="#163628, #E7DDC2, #C9B98E"></label>
				<label class="field"><span>Fonts</span><input name="brand_fonts" placeholder="Headings: Georgia · Text: Instrument Sans"></label>
				<label class="field"><span>Font files (optional)</span><input type="file" name="font" accept=".woff,.woff2,.ttf,.otf"></label>
				<label class="field"><span>WhatsApp for your proof *</span><input name="proof_whatsapp" type="tel" inputmode="tel" placeholder="0803 412 7781"></label>
				<label class="field"><span>Who approves the design?</span><input name="approver"></label>
			</div>
			<label class="field"><span>Notes for the designer</span><textarea name="brand_notes" rows="3" placeholder="The crest should sit on the front, small."></textarea></label>
			<ol class="steps steps--compact steps--4">
				<li><b>01</b><h3>We design</h3><p>Within 2 working days of your order.</p></li>
				<li><b>02</b><h3>Proof on WhatsApp</h3><p>Front, back and your page, as images.</p></li>
				<li><b>03</b><h3>You approve</h3><p>Reply APPROVE, or tell us what to change.</p></li>
				<li><b>04</b><h3>We print</h3><p>Delivered within <?php echo esc_html( tsb_days( 'premium' ) ); ?> days.</p></li>
			</ol>
		</fieldset>

		<fieldset data-step="4" hidden>
			<legend class="h1">Delivery and payment</legend>
			<p class="lede">One payment. No subscription, ever.</p>
			<div class="fields fields--2">
				<label class="field"><span>Full name *</span><input name="full_name" required autocomplete="name"></label>
				<label class="field"><span>Phone *</span><input name="phone" type="tel" inputmode="tel" required autocomplete="tel" placeholder="0803 412 7781"></label>
				<label class="field"><span>Email *</span><input name="email" type="email" required autocomplete="email"></label>
				<label class="field"><span>Address *</span><input name="address" required autocomplete="address-line1"></label>
				<label class="field"><span>Area</span><input name="area" autocomplete="address-line2" placeholder="Wuse II"></label>
				<label class="field"><span>City *</span><input name="city" required autocomplete="address-level2"></label>
				<label class="field"><span>State *</span><input name="state" required autocomplete="address-level1" placeholder="FCT"></label>
			</div>
			<p class="label">Check your order</p>
			<dl class="review" data-review></dl>
			<div class="eta"><small>Estimated delivery</small><b data-eta>—</b><span data-eta-note></span><?php echo tsb_icon( 'truck', 28 ); // phpcs:ignore ?></div>
			<p class="hint">You’ll pay on the next screen by card, bank transfer or USSD.</p>
			<label class="confirm"><input type="checkbox" name="confirm" required> I’ve checked what goes on my cards. Printed details can’t change after printing.</label>
			<input class="hp" name="company_website" tabindex="-1" autocomplete="off" aria-hidden="true">
		</fieldset>

		<p class="form-error" role="alert" hidden></p>
	</div>

	<aside class="summary" aria-label="Your order">
		<p class="label">Your order</p>
		<div class="summary__art" data-sum-art><?php echo tsb_card( $tier, array( 'class' => 'card--sm' ) ); // phpcs:ignore ?></div>
		<dl>
			<div><dt data-sum-name>—</dt><dd data-sum-price>—</dd></div>
			<div class="only-premium"><dt>Design and WhatsApp proof</dt><dd>Included</dd></div>
			<div><dt data-sum-case>Case</dt><dd>Included</dd></div>
			<div data-sum-extra hidden><dt data-sum-extra-name>Extra cases</dt><dd data-sum-extra-price></dd></div>
			<div><dt>Email @<?php echo esc_html( $d ); ?></dt><dd>Included</dd></div>
			<div><dt>TSB App and your page</dt><dd>Included</dd></div>
			<div><dt>Delivery in Nigeria</dt><dd>Included</dd></div>
			<div class="summary__total"><dt>Total, paid once</dt><dd data-sum-total>—</dd></div>
		</dl>
		<p class="summary__eta"><?php echo tsb_icon( 'truck', 16 ); // phpcs:ignore ?><span data-sum-eta>—</span></p>
		<button class="btn btn--dark btn--block" type="submit" data-next>Continue</button>
		<button class="btn btn--line btn--block" type="button" data-return hidden>Return</button>
		<button class="btn btn--text btn--block" type="button" data-back hidden>Back</button>
		<p class="small">The app is free. It opens the day your cards arrive and you scan one.</p>
	</aside>
</form>
<?php
get_footer();
