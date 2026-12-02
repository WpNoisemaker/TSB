<?php
/**
 * TSB theme. Hand-built, no page builder, no jQuery.
 * Prices and links come from the TSB Core plugin (Settings → TSB Card), never from this theme.
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'after_setup_theme',
	function () {
		add_theme_support( 'title-tag' );
		add_theme_support( 'post-thumbnails' );
		add_theme_support( 'html5', array( 'search-form', 'gallery', 'caption', 'style', 'script' ) );
		add_theme_support( 'woocommerce' );
	}
);

add_action(
	'wp_enqueue_scripts',
	function () {
		// Cache busting: each file's version is its last-modified time, so a re-upload is picked up at once.
		$v = fn( string $f ) => (string) filemtime( get_theme_file_path( $f ) );
		wp_enqueue_style( 'tsb-fonts', 'https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Hanken+Grotesk:wght@800;900&display=swap', array(), null );
		$kit = tsb_opt( 'adobe_kit' );
		if ( $kit ) {
			wp_enqueue_style( 'tsb-halyard', 'https://use.typekit.net/' . rawurlencode( $kit ) . '.css', array(), null );
		}
		wp_enqueue_style( 'tsb', get_theme_file_uri( 'assets/css/main.css' ), array(), $v( 'assets/css/main.css' ) );
		wp_enqueue_script( 'tsb', get_theme_file_uri( 'assets/js/main.js' ), array(), $v( 'assets/js/main.js' ), array( 'strategy' => 'defer' ) );
		// The design's standalone pages and the moving illustrations (How it works, Business phone).
		wp_enqueue_style( 'tsb-pages', get_theme_file_uri( 'assets/css/pages.css' ), array( 'tsb' ), $v( 'assets/css/pages.css' ) );
		if ( is_page( array( 'how-it-works', 'business-phone', 'community' ) ) ) {
			wp_enqueue_style( 'tsb-scenes', get_theme_file_uri( 'assets/css/scenes.css' ), array( 'tsb-pages' ), $v( 'assets/css/scenes.css' ) );
			wp_enqueue_script( 'tsb-scenes', get_theme_file_uri( 'assets/js/scenes.js' ), array(), $v( 'assets/js/scenes.js' ), array( 'strategy' => 'defer' ) );
		}

		if ( is_page( 'order' ) ) {
			wp_enqueue_script( 'tsb-order', get_theme_file_uri( 'assets/js/order.js' ), array(), $v( 'assets/js/order.js' ), array( 'strategy' => 'defer' ) );
			wp_localize_script(
				'tsb-order',
				'TSB_ORDER',
				array(
					'catalog'  => tsb_cat(),
					'endpoint' => esc_url_raw( rest_url( 'tsb/v1/order' ) ),
					'nonce'    => wp_create_nonce( 'wp_rest' ),
				)
			);
		}

		// Marketing pages don't need WooCommerce's scripts and styles.
		if ( function_exists( 'is_woocommerce' ) && ! is_woocommerce() && ! is_cart() && ! is_checkout() && ! is_account_page() ) {
			wp_dequeue_script( 'wc-cart-fragments' );
			wp_dequeue_style( 'woocommerce-general' );
			wp_dequeue_style( 'woocommerce-layout' );
			wp_dequeue_style( 'woocommerce-smallscreen' );
			wp_dequeue_style( 'wc-blocks-style' );
		}
		wp_dequeue_style( 'wp-block-library' );
		wp_dequeue_style( 'global-styles' );
	},
	20
);

add_action(
	'wp_head',
	function () {
		echo '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' . "\n";
		echo '<meta name="theme-color" content="#0D0E11">' . "\n";
		if ( is_front_page() ) {
			echo '<meta name="description" content="TSB Card: a card you hand over, a page that opens when they scan it, and an app that turns every introduction into a relationship. Pay once.">' . "\n";
		}
	},
	1
);

/* ---------- Catalog helpers (read from TSB Core) ---------- */

function tsb_cat(): array {
	return function_exists( 'tsb_catalog' ) ? tsb_catalog() : array();
}

function tsb_opt( string $key ): string {
	return function_exists( 'tsb_settings' ) ? (string) ( tsb_settings()[ $key ] ?? '' ) : '';
}

/** Price for 'pro' | 'premium' | 'upgrade' | 'credit' | 'pro_reorder' | 'premium_reorder'. */
function tsb_price( string $what ): string {
	$c = tsb_cat();
	if ( ! $c ) {
		return '';
	}
	$n = match ( $what ) {
		'upgrade'         => $c['upgrade']['price'],
		'credit'          => $c['upgrade']['credit'],
		'pro_reorder'     => $c['tiers']['pro']['reorder_price'],
		'premium_reorder' => $c['tiers']['premium']['reorder_price'],
		default           => $c['tiers'][ $what ]['price'] ?? 0,
	};
	return '₦' . number_format( (int) $n );
}

function tsb_pack( string $tier ): int {
	return (int) ( tsb_cat()['tiers'][ $tier ]['pack_size'] ?? 0 );
}

/** "7–9" */
function tsb_days( string $tier ): string {
	$d = tsb_cat()['tiers'][ $tier ]['delivery_days'] ?? array();
	return $d ? $d[0] . '–' . $d[1] : '';
}

function tsb_link( string $what ): string {
	return (string) ( tsb_cat()['links'][ $what ] ?? '' );
}

function tsb_email_domain(): string {
	return (string) ( tsb_cat()['email']['pro_domain'] ?? 'tsbcard.ng' );
}

function tsb_url( string $slug ): string {
	return home_url( '/' . trim( $slug, '/' ) . ( str_contains( $slug, '#' ) ? '' : '/' ) );
}

/* ---------- Small view helpers ---------- */

/** The logo: "TSB" with the gold bracket. */
function tsb_logo( string $tone = 'dark' ): string {
	return '<span class="logo logo--' . esc_attr( $tone ) . '" aria-label="TSB">TSB<i aria-hidden="true"></i></span>';
}

/**
 * A card, drawn in CSS, following the TSBCard design: CR80 (85.6 × 54 mm), Pro rounded,
 * Premium with the clipped top-right corner.
 * $tier: pro | premium. $o: name, role, org, city, initials, line, back (bool), layout, finish, class.
 */
function tsb_card( string $tier = 'pro', array $o = array() ): string {
	$o = array_merge(
		array(
			'name'     => 'Bello Habeeb Adeshina',
			'role'     => 'Digital Solutions Partner',
			'org'      => 'The Shina Bello',
			'city'     => 'Abuja',
			'initials' => 'SB',
			'line'     => 'pro' === $tier ? 'Save my details, see my work, send me a message.' : 'Our services, client results and a direct line to Bello.',
			'back'     => false,
			'layout'   => 'horizontal',
			'finish'   => 'pro' === $tier ? 'black' : 'colour',
			'class'    => '',
		),
		$o
	);
	// Bello's own sample Premium cards carry The Shina Bello identity (Premium is printed in the customer's brand).
	$sb  = 'premium' === $tier && 'Bello Habeeb Adeshina' === $o['name'];
	$cls = sprintf( 'card card--%s card--%s card--%s %s %s %s', $tier, $o['finish'], $o['layout'], $o['back'] ? 'card--back' : 'card--front', $sb ? 'card--sb' : '', $o['class'] );
	if ( $sb ) {
		$logo = '<span class="sb__logo"><i></i><small>The</small><b>Shina<br>Bello</b></span>';
		$tag  = '<span class="sb__tag">Think Digital, think Shina.</span>';
		$body = $o['back']
			? '<span class="sb__name">' . esc_html( $o['name'] ) . '</span><span class="sb__role">' . esc_html( $o['role'] ) . ' &amp; Technology Gifts Vendor</span>' . $tag . '<span class="sb__scan"><i></i>' . tsb_qr() . '<small>Scan to save my details</small></span><span class="sb__no">TSB Premium · Nº 000214</span>'
			: '<span class="sb__eyebrow">' . esc_html( $o['role'] ) . '</span><span class="sb__city">' . esc_html( $o['city'] ) . ' · Worldwide</span>' . $logo . $tag;
		return '<div class="' . esc_attr( trim( preg_replace( '/\s+/', ' ', $cls ) ) ) . '" aria-hidden="true">' . $body . '</div>';
	}
	ob_start();
	?>
	<div class="<?php echo esc_attr( trim( $cls ) ); ?>" aria-hidden="true">
		<?php if ( $o['back'] ) : ?>
			<span class="card__org-sm" data-bind="org"><?php echo esc_html( $o['org'] ); ?></span>
			<span class="card__line"><?php echo esc_html( $o['line'] ); ?></span>
			<span class="card__lockup"><span class="card__lk-pro"><small>TSB</small>PRO<i></i></span><span class="card__lk-prem">TSB <em>PREMIUM</em><i></i></span></span>
			<span class="card__scan"><small>Scan here to contact me</small><?php echo tsb_qr(); // phpcs:ignore ?><small class="card__no">Nº 000214</small></span>
		<?php else : ?>
			<span class="card__top"><span class="card__mark"><?php echo esc_html( $o['initials'] ); ?></span><span class="card__org" data-bind="org"><?php echo esc_html( $o['org'] ); ?></span><span class="card__city" data-bind="city"><?php echo esc_html( $o['city'] ); ?></span></span>
			<span class="card__ini"><?php echo esc_html( $o['initials'] ); ?></span>
			<span class="card__bottom"><span class="card__name" data-bind="name"><?php echo esc_html( $o['name'] ); ?></span><span class="card__role" data-bind="role"><?php echo esc_html( $o['role'] ); ?></span></span>
		<?php endif; ?>
	</div>
	<?php
	return (string) ob_get_clean();
}

/** Front and back of one card, flipping on a loop (and on hover/tap). */
function tsb_flipcard( string $tier, array $o = array(), string $class = '' ): string {
	$layout = $o['layout'] ?? 'horizontal';
	return sprintf(
		'<div class="flip flip--%s %s" tabindex="0" aria-label="%s"><div class="flip__in">%s%s</div></div>',
		esc_attr( $layout ),
		esc_attr( $class ),
		esc_attr( 'TSB ' . ucfirst( $tier ) . ' card, front and back' ),
		tsb_card( $tier, $o ),
		tsb_card( $tier, array_merge( $o, array( 'back' => true ) ) )
	);
}

/** A QR-looking SVG (decorative; real codes are printed per card). */
function tsb_qr(): string {
	static $svg = null;
	if ( $svg ) {
		return $svg;
	}
	$n    = 25;
	$seed = 214;
	$rect = '';
	$fin  = function ( $x, $y ) {
		return sprintf( '<path d="M%1$d %2$dh7v7h-7zM%3$d %4$dv5h5v-5z" fill-rule="evenodd"/><rect x="%5$d" y="%6$d" width="3" height="3"/>', $x, $y, $x + 1, $y + 1, $x + 2, $y + 2 );
	};
	for ( $y = 0; $y < $n; $y++ ) {
		for ( $x = 0; $x < $n; $x++ ) {
			$in_finder = ( $x < 8 && $y < 8 ) || ( $x > 16 && $y < 8 ) || ( $x < 8 && $y > 16 );
			$seed      = ( $seed * 1103515245 + 12345 ) & 0x7fffffff;
			if ( ! $in_finder && ( $seed >> 16 ) % 100 < 48 ) {
				$rect .= "M{$x} {$y}h1v1h-1z";
			}
		}
	}
	$svg = '<svg class="card__qr" viewBox="-2 -2 29 29" shape-rendering="crispEdges">' . $fin( 0, 0 ) . $fin( 18, 0 ) . $fin( 0, 18 ) . '<path d="' . $rect . '"/></svg>';
	return $svg;
}

/** The tsb oil bottle, drawn in CSS. Pro: matte black. Premium: black glass, gold cap. */
function tsb_oil( string $tier = 'pro', string $class = '' ): string {
	return sprintf(
		'<span class="oil oil--%s %s" role="img" aria-label="tsb oil bottle"><i class="oil__cap"></i><i class="oil__collar"></i><span class="oil__body"><span class="oil__label"><b>tsb<i></i></b><small>oil</small></span></span></span>',
		esc_attr( $tier ),
		esc_attr( $class )
	);
}

/** Inline icons (stroke, 24 grid). */
function tsb_icon( string $name, int $size = 18 ): string {
	$p = array(
		'check'    => '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
		'x'        => '<path d="M7 7l10 10M17 7L7 17"/>',
		'user'     => '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
		'whatsapp' => '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.8z"/><path d="M9 9.5c.3 2.2 2.3 4.3 4.6 4.8l1.2-1.2 1.7.8c-.2 1-1 1.7-2 1.7C11 15.5 8.5 13 8.4 10.5c0-1 .7-1.8 1.7-2l.8 1.7z"/>',
		'mail'     => '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3.5 6l8.5 7 8.5-7"/>',
		'calendar' => '<rect x="3.5" y="5" width="17" height="15" rx="1"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
		'download' => '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
		'lock'     => '<rect x="5" y="10.5" width="14" height="10" rx="1"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
		'qr'       => '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
		'truck'    => '<path d="M2.5 6h11v10h-11zM13.5 9.5h4l3 3.5v3h-7"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
		'forward'  => '<path d="M14 5l6 6-6 6M20 11H9a5 5 0 0 0-5 5v3"/>',
		'link'     => '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
		'menu'     => '<path d="M4 7h16M4 12h16M4 17h16"/>',
		'chevron-down' => '<path d="M5 9l7 7 7-7"/>',
		'chevron'  => '<path d="M9 5l7 7-7 7"/>',
		'phone'    => '<path d="M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
		'heart'    => '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
		'chat'     => '<path d="M4 5h16v11H9l-5 4z"/>',
		'share'    => '<path d="M12 4v11M7.5 8.5L12 4l4.5 4.5M5 13v7h14v-7"/>',
		'mic'      => '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
		'chart'    => '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
		'pin'      => '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
		'play'     => '<path d="M8 5.5v13l10.5-6.5z"/>',
		'clock'    => '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
		'music'    => '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
		'text'     => '<path d="M5 6h14M5 10h14M5 14h9M5 18h6"/>',
		'eye'      => '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
		'save'     => '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1.2-3.6 3.8-5.5 7-5.5M17.5 14v6M14.5 17h6"/>',
		'instagram' => '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/>',
		'tiktok'   => '<path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5M14 4c.4 2.6 2.2 4.2 5 4.5"/>',
		'x-logo'   => '<path d="M4.5 4.5l15 15M19.5 4.5l-6.2 6.6M10.7 12.9L4.5 19.5"/>',
	);
	return sprintf(
		'<svg class="icon" width="%1$d" height="%1$d" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">%2$s</svg>',
		$size,
		$p[ $name ] ?? ''
	);
}

/* ---------- Menu ---------- */

/** Main menu: label, url, current. "Cards" opens a short list on mobile. */
function tsb_menu_main(): array {
	$news = is_home() || is_singular( 'post' ) || is_category();
	return array(
		array( 'label' => 'Home', 'url' => home_url( '/' ), 'on' => is_front_page() ),
		array(
			'label' => 'Cards',
			'url'   => tsb_url( 'cards' ),
			'on'    => is_page( 'cards' ),
			'sub'   => array(
				array( 'Compare Pro and Premium', tsb_url( 'cards' ), '' ),
				array( 'Order TSB Pro', add_query_arg( 'tier', 'pro', tsb_url( 'order' ) ), tsb_price( 'pro' ) ),
				array( 'Order TSB Premium', add_query_arg( 'tier', 'premium', tsb_url( 'order' ) ), tsb_price( 'premium' ) ),
			),
		),
		array( 'label' => 'How it works', 'url' => tsb_url( 'how-it-works' ), 'on' => is_page( 'how-it-works' ) ),
		array( 'label' => 'The app', 'url' => tsb_url( 'app' ), 'on' => is_page( 'app' ) || is_page( 'email' ) ),
		array( 'label' => 'Business phone', 'url' => tsb_url( 'business-phone' ), 'on' => is_page( 'business-phone' ) ),
		array( 'label' => 'Cases', 'url' => tsb_url( 'cases' ), 'on' => is_page( 'cases' ) ),
		array( 'label' => 'Business news', 'url' => tsb_url( 'blog' ), 'on' => $news && ! tsb_is_corner() ),
	);
}

/** The smaller links under the main menu. */
function tsb_menu_more(): array {
	return array(
		array( 'label' => 'Community', 'url' => tsb_url( 'community' ), 'on' => is_page( 'community' ) ),
		array( 'label' => 'The Corner', 'url' => tsb_url( 'the-corner' ), 'on' => is_page( 'the-corner' ) || tsb_is_corner() ),
		array( 'label' => 'Affiliates', 'url' => tsb_url( 'affiliates' ), 'on' => is_page( 'affiliates' ) ),
		array( 'label' => 'Delivery', 'url' => tsb_url( 'delivery' ), 'on' => is_page( 'delivery' ) ),
	);
}

/** A profile from The Corner (posts in the "The Corner" category). */
function tsb_is_corner(): bool {
	return is_category( 'the-corner' ) || ( is_singular( 'post' ) && has_category( 'the-corner' ) );
}

/** Section heading with the small uppercase label on the left. */
function tsb_section_head( string $label, string $title, string $lede = '' ): void {
	printf(
		'<header class="sec__head"><p class="eyebrow">%s</p><div><h2 class="h2">%s</h2>%s</div></header>',
		esc_html( $label ),
		wp_kses_post( $title ),
		$lede ? '<p class="lede">' . wp_kses_post( $lede ) . '</p>' : ''
	);
}

/** A setting from TSB Core as a number, with a fallback for an older plugin. */
function tsb_num( string $key, int $fallback ): int {
	$s = function_exists( 'tsb_settings' ) ? tsb_settings() : array();
	return isset( $s[ $key ] ) && (int) $s[ $key ] > 0 ? (int) $s[ $key ] : $fallback;
}

/** Social profiles for the footer: [icon, label, url]. Empty URLs are left out. */
function tsb_socials(): array {
	$s   = function_exists( 'tsb_settings' ) ? tsb_settings() : array();
	$all = array(
		array( 'instagram', 'Instagram', $s['instagram_url'] ?? 'https://www.instagram.com/tsbcard' ),
		array( 'tiktok', 'TikTok', $s['tiktok_url'] ?? 'https://www.tiktok.com/@tsbcard' ),
		array( 'x-logo', 'X', $s['x_url'] ?? 'https://x.com/tsbcard' ),
	);
	return array_values( array_filter( $all, fn( $a ) => '' !== (string) $a[2] ) );
}

/** "4 min read", from the post's word count. */
function tsb_read_time(): string {
	$words = str_word_count( wp_strip_all_tags( (string) get_post_field( 'post_content', get_the_ID() ) ) );
	return max( 1, (int) ceil( $words / 220 ) ) . ' min read';
}

/** Favicon and home-screen icon, unless a Site Icon is set in Appearance → Customize. */
add_action(
	'wp_head',
	function () {
		if ( has_site_icon() ) {
			return;
		}
		printf( '<link rel="icon" type="image/png" sizes="32x32" href="%s">' . "\n", esc_url( get_theme_file_uri( 'assets/img/favicon-32.png' ) . '?v=' . filemtime( get_theme_file_path( 'assets/img/favicon-32.png' ) ) ) );
		printf( '<link rel="icon" type="image/png" sizes="512x512" href="%s">' . "\n", esc_url( get_theme_file_uri( 'assets/img/icon-512.png' ) . '?v=' . filemtime( get_theme_file_path( 'assets/img/icon-512.png' ) ) ) );
		printf( '<link rel="apple-touch-icon" href="%s">' . "\n", esc_url( get_theme_file_uri( 'assets/img/apple-touch-icon.png' ) . '?v=' . filemtime( get_theme_file_path( 'assets/img/apple-touch-icon.png' ) ) ) );
	},
	5
);

/** Browsers ask for /favicon.ico directly; send them the TSB icon instead of WordPress's. */
add_action(
	'do_favicon',
	function () {
		if ( ! has_site_icon() ) {
			wp_safe_redirect( get_theme_file_uri( 'assets/img/favicon-32.png' ), 301 );
			exit;
		}
	},
	5
);

/** Pages built from the design's standalone page template (TSBSitePages) get the "dp" body class. */
add_filter(
	'body_class',
	function ( array $c ): array {
		$slugs = array( 'how-it-works', 'business-phone', 'cases', 'community', 'the-corner', 'about', 'pr-services', 'delivery', 'ordering-more', 'cards', 'app', 'email', 'privacy', 'terms', 'affiliates' );
		if ( is_page( $slugs ) || is_home() || is_category() ) {
			$c[] = 'dp';
		}
		return $c;
	}
);
