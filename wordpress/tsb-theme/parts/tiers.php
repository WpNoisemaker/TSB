<?php
/** Pro and Premium, side by side, with prices and delivery. */
defined( 'ABSPATH' ) || exit;
$d = tsb_email_domain();
$tiers = array(
	'pro'     => array(
		'title' => 'TSB Pro',
		'lede'  => tsb_pack( 'pro' ) . ' plastic cards in TSB’s house design, in black.',
		'card'  => tsb_card( 'pro' ),
		'items' => array(
			'Matte plastic, 0.76 mm, soft-touch',
			'Lightly scented, so they remember you',
			'Classic case, included',
			'Your page in the TSB house design',
			'<strong>yourname@' . esc_html( $d ) . '</strong>, forwarded to your Gmail or Yahoo',
			'Business news, with up to two labelled ads',
			'100 coins to start',
			'Arrives in ' . tsb_days( 'pro' ) . ' days',
		),
		'btn'   => 'btn--dark',
	),
	'premium' => array(
		'title' => 'TSB Premium',
		'lede'  => tsb_pack( 'premium' ) . ' stainless-steel cards designed around your own logo, fonts and colours. Horizontal or vertical, your choice.',
		'card'  => tsb_card( 'premium', array( 'finish' => 'black', 'name' => 'Kemi Adetola', 'role' => 'Broadcaster', 'org' => 'KA', 'city' => 'Lagos' ) ),
		'items' => array(
			'Stainless steel, 0.8 mm, black PVD, brushed or colour-matched',
			'Lightly scented, so they remember you',
			'Magnetic case and ring, included',
			'Your page, in your brand',
			'<strong>you@yourdomain.com</strong>: connect your own mailbox from any provider',
			'Premium badge in Community · business news with no ads',
			'1,000 coins to start',
			'Proof on WhatsApp, delivered in ' . tsb_days( 'premium' ) . ' days',
		),
		'btn'   => 'btn--gold',
	),
);
?>
<div class="tiers">
	<?php foreach ( $tiers as $key => $t ) : ?>
		<article class="tier tier--<?php echo esc_attr( $key ); ?>" id="<?php echo esc_attr( $key ); ?>">
			<div class="tier__stage"><?php echo $t['card']; // phpcs:ignore ?></div>
			<div class="tier__head"><h3 class="h3"><?php echo esc_html( $t['title'] ); ?></h3><p class="tier__price"><?php echo esc_html( tsb_price( $key ) ); ?></p></div>
			<p class="tier__lede"><?php echo esc_html( $t['lede'] ); ?></p>
			<ul class="checks">
				<?php foreach ( $t['items'] as $i ) : ?>
					<li><?php echo tsb_icon( 'check', 16 ); // phpcs:ignore ?><span><?php echo wp_kses_post( $i ); ?></span></li>
				<?php endforeach; ?>
			</ul>
			<a class="btn <?php echo esc_attr( $t['btn'] ); ?> btn--block" href="<?php echo esc_url( add_query_arg( 'tier', $key, tsb_url( 'order' ) ) ); ?>">Order <?php echo esc_html( substr( $t['title'], 4 ) ); ?></a>
		</article>
	<?php endforeach; ?>
</div>
<p class="note">Pay once, no subscription. Already on Pro? Upgrade from the app any time, with <?php echo esc_html( tsb_price( 'credit' ) ); ?> of your Pro pack counted towards Premium.</p>
