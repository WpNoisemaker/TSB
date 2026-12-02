<?php defined( 'ABSPATH' ) || exit; ?>
<!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<a class="skip" href="#main">Skip to content</a>
<?php if ( ! is_page( 'order' ) ) : ?>
<header class="nav">
	<div class="nav__in">
		<a class="nav__logo" href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php echo tsb_logo(); // phpcs:ignore ?></a>
		<nav class="nav__links" aria-label="Main">
			<?php
			foreach ( tsb_menu_main() as $m ) {
				echo tsb_menu_a( $m ); // phpcs:ignore
			}
			?>
		</nav>
		<div class="nav__right">
			<a class="nav__util" href="<?php echo esc_url( tsb_url( 'account' ) ); ?>"><?php echo tsb_icon( 'user', 17 ); // phpcs:ignore ?><?php echo is_user_logged_in() ? 'Your account' : 'Sign in'; ?></a>
			<a class="nav__util" href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener"><?php echo tsb_icon( 'whatsapp', 17 ); // phpcs:ignore ?>WhatsApp</a>
			<a class="btn btn--dark nav__order" href="<?php echo esc_url( tsb_url( 'order' ) ); ?>">Order<span>your cards</span></a>
			<button class="nav__toggle" aria-controls="mnav" aria-expanded="false" aria-label="Menu"><?php echo tsb_icon( 'menu', 22 ) . tsb_icon( 'x', 22 ); // phpcs:ignore ?></button>
		</div>
	</div>
	<div class="mnav" id="mnav">
		<nav class="mnav__main" aria-label="Menu">
			<?php foreach ( tsb_menu_main() as $i => $m ) : ?>
				<?php if ( ! empty( $m['sub'] ) ) : ?>
					<button class="mnav__item" type="button" aria-expanded="false" aria-controls="mnav-sub-<?php echo (int) $i; ?>"><?php echo esc_html( $m['label'] ); ?><i class="mnav__dot<?php echo $m['on'] ? ' is-on' : ''; ?>"></i><?php echo tsb_icon( 'chevron-down', 18 ); // phpcs:ignore ?></button>
					<div class="mnav__sub" id="mnav-sub-<?php echo (int) $i; ?>" hidden>
						<?php foreach ( $m['sub'] as $su ) : ?>
							<a href="<?php echo esc_url( $su['url'] ); ?>"<?php echo $su['blank'] ? ' target="_blank" rel="noopener"' : ''; ?>><?php echo esc_html( $su['label'] ); ?><small><?php echo esc_html( $su['small'] ); ?></small></a>
						<?php endforeach; ?>
					</div>
				<?php else : ?>
					<a class="mnav__item" href="<?php echo esc_url( $m['url'] ); ?>"<?php echo $m['on'] ? ' aria-current="page"' : ''; ?><?php echo $m['blank'] ? ' target="_blank" rel="noopener"' : ''; ?>><?php echo esc_html( $m['label'] ); ?><i class="mnav__dot<?php echo $m['on'] ? ' is-on' : ''; ?>"></i></a>
				<?php endif; ?>
			<?php endforeach; ?>
		</nav>
		<div class="mnav__more">
			<?php
			foreach ( tsb_menu_more() as $m ) {
				echo tsb_menu_a( $m ); // phpcs:ignore
			}
			?>
		</div>
		<div class="mnav__foot">
			<a class="btn btn--dark btn--block" href="<?php echo esc_url( tsb_url( 'cards' ) ); ?>">Choose Pro or Premium</a>
			<div>
				<a href="<?php echo esc_url( tsb_url( 'account' ) ); ?>"><?php echo tsb_icon( 'user', 17 ); // phpcs:ignore ?><?php echo is_user_logged_in() ? 'Your account' : 'Sign in'; ?></a>
				<a href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener"><?php echo tsb_icon( 'whatsapp', 17 ); // phpcs:ignore ?>WhatsApp us</a>
			</div>
		</div>
	</div>
</header>
<?php endif; ?>
<main id="main">
