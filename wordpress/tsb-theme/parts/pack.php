<?php
/**
 * Animated pack: each item turns a full 360°, drops into the box, then the lid
 * closes and the sealed box turns 360°. Loops. Pure CSS (see .pa in main.css).
 * Reduced motion shows the closed box.
 *
 * @package tsb
 */

$tier    = ( $args['tier'] ?? 'pro' ) === 'premium' ? 'premium' : 'pro';
$premium = 'premium' === $tier;
$name    = $premium ? 'Premium' : 'Pro';
$card    = $premium ? array( 'finish' => 'black' ) : array();
$items   = array(
	array( 'card', sprintf( '%d %s cards', tsb_pack( $tier ), $premium ? 'Premium' : 'scented' ) ),
	array( 'case', $premium ? 'Premium case' : 'Classic case' ),
	array( 'note', 'Welcome code' ),
	array( 'oil', $premium ? 'tsb oil · black glass' : 'tsb oil' ),
);
?>
<div class="pa pa--<?php echo esc_attr( $tier ); ?>" aria-hidden="true">
	<div class="pa__scene">
		<div class="pa__spin">
			<div class="pa__box">
				<i class="pa__f pa__f--bottom"></i>
				<i class="pa__f pa__f--back"></i>
				<i class="pa__f pa__f--left"></i>
				<i class="pa__f pa__f--right"></i>
				<span class="pa__f pa__f--front"><?php echo tsb_logo( 'light' ); ?><small>TSB <?php echo esc_html( $name ); ?></small></span>
				<div class="pa__hinge">
					<div class="pa__lid">
						<span class="pa__lid-out"><?php echo tsb_logo( 'light' ); ?><small>TSB <?php echo esc_html( $name ); ?></small></span>
						<span class="pa__lid-in"><small>Inside the lid</small><b>Made for<br>Your name</b></span>
					</div>
				</div>
			</div>
		</div>
		<?php foreach ( $items as $i => $it ) : ?>
			<div class="pa__item pa__item--<?php echo esc_attr( $it[0] ); ?>" style="--i:<?php echo (int) $i; ?>">
				<div class="pa__face">
					<?php if ( 'card' === $it[0] ) : ?>
						<?php echo tsb_card( $tier, $card ); ?>
					<?php elseif ( 'case' === $it[0] ) : ?>
						<span class="case case--<?php echo $premium ? 'magnetic' : 'classic'; ?>"><i>TSB</i></span>
					<?php elseif ( 'note' === $it[0] ) : ?>
						<span class="pa__note"><small>Welcome</small><b>Your cards are ready.</b><code>XXXX-XXXX</code></span>
					<?php else : ?>
						<?php echo tsb_oil( $tier ); ?>
					<?php endif; ?>
				</div>
				<div class="pa__face pa__face--back">
					<?php if ( 'card' === $it[0] ) : ?>
						<?php echo tsb_card( $tier, array_merge( $card, array( 'back' => true ) ) ); ?>
					<?php elseif ( 'case' === $it[0] ) : ?>
						<span class="case case--<?php echo $premium ? 'magnetic' : 'classic'; ?>"></span>
					<?php elseif ( 'note' === $it[0] ) : ?>
						<span class="pa__note pa__note--back"><?php echo tsb_logo(); ?></span>
					<?php else : ?>
						<?php echo tsb_oil( $tier ); ?>
					<?php endif; ?>
				</div>
			</div>
		<?php endforeach; ?>
	</div>
	<ol class="pa__steps">
		<?php foreach ( $items as $i => $it ) : ?>
			<li style="--i:<?php echo (int) $i; ?>"><span><?php echo (int) $i + 1; ?></span><?php echo esc_html( $it[1] ); ?></li>
		<?php endforeach; ?>
		<li class="pa__done" style="--i:4"><span>✓</span>Closed and ready to ship</li>
	</ol>
</div>
