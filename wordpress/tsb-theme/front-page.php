<?php
defined( 'ABSPATH' ) || exit;
get_header();
$d = tsb_email_domain();
?>
<section class="hero">
	<div class="hero__in">
		<div class="hero__copy">
			<div>
				<p class="eyebrow"><?php echo esc_html( tsb_text( 'home_eyebrow', 'TSB Cards · from ' . tsb_price( 'pro' ) . ' · pay once' ) ); ?></p>
				<h1 class="display"><?php echo tsb_text_title( 'home_title', 'Be remembered.' ); // phpcs:ignore ?></h1>
				<p class="lede"><?php echo esc_html( tsb_text( 'home_lede', 'A card you hand over, a page that opens when they scan it, and an app that turns every introduction into a relationship. Pay once. It’s yours.' ) ); ?></p>
			</div>
			<div>
				<div class="hero__cta">
					<a class="btn btn--dark" href="<?php echo esc_url( tsb_url( 'cards' ) ); ?>"><?php echo esc_html( tsb_text( 'home_button', 'Choose Pro or Premium' ) ); ?></a>
					<a class="btn btn--line" href="#see">See what they’ll see</a>
				</div>
				<p class="small"><?php echo esc_html( tsb_text( 'home_note', 'Pro arrives in ' . tsb_days( 'pro' ) . ' days · Premium in ' . tsb_days( 'premium' ) . ' · The app is included' ) ); ?></p>
			</div>
		</div>
		<div class="hero__stage">
			<div class="hero__cards">
				<?php echo tsb_flipcard( 'premium', array(), 'hero__c1' ); // phpcs:ignore ?>
				<?php echo tsb_flipcard( 'premium', array( 'layout' => 'vertical', 'finish' => 'black' ), 'hero__c2' ); // phpcs:ignore ?>
				<?php echo tsb_flipcard( 'pro', array(), 'hero__c3' ); // phpcs:ignore ?>
			</div>
			<p class="hero__cap">TSB Premium · metal · horizontal or vertical &nbsp;·&nbsp; TSB Pro · plastic</p>
		</div>
	</div>
</section>

<section class="sec wrap" id="how">
	<?php tsb_section_head( 'How it works', 'Hand it over. They scan.<br>You hear about it.' ); ?>
	<ol class="steps">
		<li><b>01</b><h3>Order here</h3><p>Pick Pro or Premium and tell us what goes on the card. Pro arrives in <?php echo esc_html( tsb_days( 'pro' ) ); ?> days; Premium in <?php echo esc_html( tsb_days( 'premium' ) ); ?>, after you approve a proof on WhatsApp.</p></li>
		<li><b>02</b><h3>Hand one over</h3><p>They point any phone camera at the back. Your page opens: save your contact, email you, book a meeting. No app, no account.</p></li>
		<li><b>03</b><h3>It lands in your app</h3><p>Emails arrive at your @<?php echo esc_html( $d ); ?> address and your Gmail or Yahoo. Meetings go into your calendar with a Google Meet or Zoom link.</p></li>
	</ol>
</section>

<section class="sec wrap">
	<?php tsb_section_head( 'TSB vs a regular card', 'A paper card says hello. A TSB Card keeps the conversation going.', 'Regular complimentary cards get handed over, then forgotten. Here’s what changes when yours opens a page and reports back.' ); ?>
	<?php get_template_part( 'parts/versus' ); ?>
</section>

<section class="sec wrap" id="cards">
	<?php tsb_section_head( 'The cards', 'Plastic or metal. Ours or yours.' ); ?>
	<?php get_template_part( 'parts/tiers' ); ?>
</section>

<section class="sec wrap" id="email">
	<?php tsb_section_head( 'Email', 'An address that matches the card.', 'Every card comes with email that works inside the TSB App. Pro gets an official @' . esc_html( $d ) . ' address. Premium brings your own domain.' ); ?>
	<?php get_template_part( 'parts/email' ); ?>
	<p class="note"><a class="link" href="<?php echo esc_url( tsb_url( 'email' ) ); ?>">How email works →</a></p>
</section>

<section class="sec wrap" id="cases">
	<?php tsb_section_head( 'In the box', 'Packed in a box. Carried in a case.' ); ?>
	<div class="box">
		<figure><?php get_template_part( 'parts/pack', null, array( 'tier' => 'pro' ) ); ?>
			<figcaption><b>TSB Pro pack</b><?php echo esc_html( tsb_pack( 'pro' ) ); ?> scented cards, the classic case, your welcome code and a bottle of tsb oil.</figcaption></figure>
		<figure><?php get_template_part( 'parts/pack', null, array( 'tier' => 'premium' ) ); ?>
			<figcaption><b>TSB Premium box</b><?php echo esc_html( tsb_pack( 'premium' ) ); ?> scented metal cards, the magnetic case and ring, your welcome code and tsb oil in black glass.</figcaption></figure>
	</div>
	<div class="oilsec">
		<div class="oilsec__art"><figure><?php echo tsb_oil( 'pro', 'oil--lg' ); // phpcs:ignore ?><figcaption>Pro</figcaption></figure><figure><?php echo tsb_oil( 'premium', 'oil--lg' ); // phpcs:ignore ?><figcaption>Premium</figcaption></figure></div>
		<div class="oilsec__copy">
			<p class="eyebrow">tsb oil · in every pack</p>
			<h3 class="h2">The scent they’ll remember you by.</h3>
			<p class="lede">Your cards carry the TSB scent. Every pack comes with a small bottle of tsb oil, the same scent, for you to wear.</p>
			<dl class="spec spec--light"><div><dt>TSB Pro</dt><dd>tsb oil in a matte black bottle.</dd></div><div><dt>TSB Premium</dt><dd>A richer blend in black glass with a gold cap.</dd></div></dl>
		</div>
	</div>
	<div class="cases">
		<div class="cases__copy">
			<p class="eyebrow eyebrow--gold">The case is included</p>
			<h3 class="h2 h2--light">Classic for Pro. Magnetic for Premium.</h3>
			<p>Both are brushed metal with a flip-top lid and the TSB mark engraved. They hold the full pack, keep every card flat and keep the scent in. The magnetic case also snaps onto the back of your phone.</p>
			<dl class="spec"><div><dt>Holds</dt><dd>The full pack</dd></div><div><dt>Lid</dt><dd>Flip-top, engraved TSB mark</dd></div><div><dt>Other styles</dt><dd>Coming soon in the app</dd></div></dl>
		</div>
		<div class="cases__art"><figure><span class="case case--classic"><i>TSB</i></span><figcaption>Classic · black</figcaption></figure><figure><span class="case case--magnetic"><i>TSB</i></span><figcaption>Magnetic · with ring</figcaption></figure></div>
	</div>
</section>

<section class="sec sec--tint" id="see">
	<div class="wrap see">
		<div>
			<p class="eyebrow">What they see</p>
			<h2 class="h2">Your page opens from your card, and only from your card.</h2>
			<p class="lede">There’s no web address printed and no short link to pass around. Each card carries its own private code, so the way to your page is a card in someone’s hand.</p>
			<dl class="spec spec--light">
				<div><dt>Save contact</dt><dd>One tap, straight to their phone.</dd></div>
				<div><dt>Email</dt><dd>Lands in your app and your Gmail or Yahoo.</dd></div>
				<div><dt>Book a meeting</dt><dd>Google Meet or Zoom, in the hours you choose.</dd></div>
				<div><dt>WhatsApp and call</dt><dd>If you switch them on.</dd></div>
			</dl>
			<div class="callout"><b>Who scanned my card?</b><p>You’ll see how often your page was opened, roughly where and what people did. Names reach you only when people email you, book a meeting or choose to send their details back after saving yours.</p></div>
		</div>
		<?php get_template_part( 'parts/phone-page' ); ?>
	</div>
</section>

<section class="sec wrap" id="app">
	<?php tsb_section_head( 'The app', 'Included with every card.', 'It opens when you scan one of your own cards. Every introduction lands in one place, with business news and a community of cardholders around it.' ); ?>
	<div class="phones-wrap"><?php get_template_part( 'parts/app-phones' ); ?></div>
</section>

<section class="sec wrap">
	<?php tsb_section_head( 'Questions', 'Good to know' ); ?>
	<?php get_template_part( 'parts/faq' ); ?>
</section>
<?php
get_footer();
