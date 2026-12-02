<?php
defined( 'ABSPATH' ) || exit;
get_header();
$d    = tsb_email_domain();
$rows = array(
	'Material'      => array( 'Matte plastic, 0.76 mm', 'Stainless steel, 0.8 mm' ),
	'In the pack'   => array( tsb_pack( 'pro' ) . ' cards', tsb_pack( 'premium' ) . ' cards' ),
	'Scent'         => array( 'Lightly scented', 'Lightly scented' ),
	'Design'        => array( 'TSB house design', 'Designed around your brand' ),
	'Finishes'      => array( 'Black', 'Black steel, brushed or colour-matched' ),
	'Layout'        => array( 'Horizontal', 'Horizontal or vertical' ),
	'Case'          => array( 'Classic case', 'Magnetic case and ring' ),
	'Your page'     => array( 'TSB house design', 'In your brand' ),
	'Email'         => array( 'yourname@' . $d . ', forwarded to Gmail or Yahoo', 'Your own domain, from any provider' ),
	'Community'     => array( 'Your name or a pseudonym', 'Premium badge either way, plus saved posts' ),
	'Business news' => array( 'Up to 2 labelled ads', 'No ads' ),
	'Coins'         => array( '100 to start, +10 a day', '1,000 to start, +20 a day' ),
	'Delivery'      => array( tsb_days( 'pro' ) . ' days', tsb_days( 'premium' ) . ' days, after a WhatsApp proof' ),
	'Price, once'   => array( tsb_price( 'pro' ), tsb_price( 'premium' ) ),
	'More cards'    => array( tsb_price( 'pro_reorder' ) . ' for ' . tsb_pack( 'pro' ), tsb_price( 'premium_reorder' ) . ' for ' . tsb_pack( 'premium' ) ),
);
?>
<section class="sec wrap page-top">
	<p class="eyebrow">The cards</p>
	<h1 class="display display--md">Plastic or metal.<br>Ours or yours.</h1>
	<p class="lede">TSB Pro is <?php echo esc_html( tsb_pack( 'pro' ) ); ?> plastic cards in our house design. TSB Premium is <?php echo esc_html( tsb_pack( 'premium' ) ); ?> steel cards designed around your brand. Both open your page, both come with the app and email, and you pay once.</p>
	<?php get_template_part( 'parts/tiers' ); ?>
</section>
<section class="sec wrap">
	<?php tsb_section_head( 'Compare', 'Side by side' ); ?>
	<div class="table-scroll">
		<table class="compare">
			<thead><tr><th></th><th>TSB Pro</th><th>TSB Premium</th></tr></thead>
			<tbody>
			<?php foreach ( $rows as $k => $r ) : ?>
				<tr><th scope="row"><?php echo esc_html( $k ); ?></th><td><?php echo esc_html( $r[0] ); ?></td><td><?php echo esc_html( $r[1] ); ?></td></tr>
			<?php endforeach; ?>
			</tbody>
		</table>
	</div>
	<p class="note">Upgrade from Pro to Premium in the app any time for <?php echo esc_html( tsb_price( 'upgrade' ) ); ?> (<?php echo esc_html( tsb_price( 'premium' ) ); ?> less <?php echo esc_html( tsb_price( 'credit' ) ); ?> Pro credit). No subscription, ever.</p>
</section>
<section class="sec wrap">
	<?php tsb_section_head( 'TSB vs a regular card', 'A paper card says hello. A TSB Card keeps the conversation going.' ); ?>
	<?php get_template_part( 'parts/versus' ); ?>
</section>
<?php
get_template_part( 'parts/cta' );
get_footer();
