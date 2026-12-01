<?php
/**
 * The full pack, open, seen from the front: lid, cards, case, welcome code and tsb oil.
 * $args['tier']: pro | premium.
 */
defined( 'ABSPATH' ) || exit;
$tier    = $args['tier'] ?? 'pro';
$premium = 'premium' === $tier;
?>
<div class="pack pack--<?php echo esc_attr( $tier ); ?>" aria-hidden="true">
	<div class="pack__lid">
		<?php if ( $premium ) : ?><span class="pack__sb"><i></i><small>The</small><b>Shina<br>Bello</b></span><?php endif; ?>
		<?php if ( ! $premium ) : ?><small>Inside the lid</small><?php endif; ?>
		<b>Made for<br>Bello Habeeb Adeshina</b>
		<span><?php echo esc_html( tsb_pack( $tier ) ); ?> cards · TSB <?php echo $premium ? 'Premium' : 'Pro'; ?></span>
		<?php echo tsb_logo( 'light' ); // phpcs:ignore ?>
	</div>
	<div class="pack__tray">
		<div class="pack__slot pack__slot--cards">
			<?php echo tsb_card( $tier, $premium ? array( 'finish' => 'black', 'class' => 'card--stack' ) : array( 'class' => 'card--stack' ) ); // phpcs:ignore ?>
		</div>
		<div class="pack__slot pack__slot--case"><span class="case case--<?php echo $premium ? 'magnetic' : 'classic'; ?>"><i>TSB</i></span><?php if ( $premium ) : ?><i class="box__ring"></i><?php endif; ?></div>
		<div class="pack__slot pack__slot--note"><small>Welcome</small><b>Bello, your cards are ready.</b><code>7K2Q-9X4M</code></div>
		<div class="pack__slot pack__slot--oil"><?php echo tsb_oil( $tier ); // phpcs:ignore ?></div>
	</div>
</div>
