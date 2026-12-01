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
		<nav class="nav__links" id="nav-links" aria-label="Main">
			<?php
			foreach ( array(
				'Home'         => array( home_url( '/' ), is_front_page() ),
				'Cards'        => array( tsb_url( 'cards' ), is_page( 'cards' ) ),
				'How it works' => array( home_url( '/#how' ), false ),
				'The app'      => array( tsb_url( 'app' ), is_page( 'app' ) ),
				'Email'        => array( tsb_url( 'email' ), is_page( 'email' ) ),
				'Cases'        => array( home_url( '/#cases' ), false ),
				'Blog'         => array( tsb_url( 'blog' ), is_home() || is_singular( 'post' ) || is_category() ),
			) as $label => $l ) {
				printf( '<a href="%s"%s>%s</a>', esc_url( $l[0] ), $l[1] ? ' aria-current="page"' : '', esc_html( $label ) );
			}
			?>
			<span class="nav__mobile-extra">
				<a href="<?php echo esc_url( tsb_url( 'account' ) ); ?>"><?php echo is_user_logged_in() ? 'Your account' : 'Sign in'; ?></a>
				<a href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener">WhatsApp us</a>
			</span>
		</nav>
		<div class="nav__right">
			<a class="nav__util" href="<?php echo esc_url( tsb_url( 'account' ) ); ?>"><?php echo tsb_icon( 'user', 17 ); // phpcs:ignore ?><?php echo is_user_logged_in() ? 'Your account' : 'Sign in'; ?></a>
			<a class="nav__util" href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener"><?php echo tsb_icon( 'whatsapp', 17 ); // phpcs:ignore ?>WhatsApp</a>
			<a class="btn btn--dark btn--sm" href="<?php echo esc_url( tsb_url( 'order' ) ); ?>">Order your cards</a>
			<button class="nav__toggle" aria-controls="nav-links" aria-expanded="false" aria-label="Menu"><?php echo tsb_icon( 'menu', 22 ); // phpcs:ignore ?></button>
		</div>
	</div>
</header>
<?php endif; ?>
<main id="main">
