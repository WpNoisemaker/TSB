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
		register_nav_menus(
			array(
				'primary'  => 'Main menu (header)',
				'more'     => 'Small links (phone menu)',
				'footer_1' => 'Footer column 1',
				'footer_2' => 'Footer column 2',
				'footer_3' => 'Footer column 3',
				'footer_4' => 'Footer column 4',
				'legal'    => 'Footer legal links',
			)
		);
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
			echo '<meta name="description" content="' . esc_attr( tsb_text( 'meta_description', 'TSB Card: a card you hand over, a page that opens when they scan it, and an app that turns every introduction into a relationship. Pay once.' ) ) . '">' . "\n";
		}
	},
	1
);

/* ---------- Catalog helpers (read from TSB Core) ---------- */

function tsb_cat(): array {
	return function_exists( 'tsb_catalog' ) ? tsb_catalog() : array();
}

/** Page wording from Settings → TSB Card (price tokens filled in), or the fallback without TSB Core. */
function tsb_text( string $key, string $fallback = '' ): string {
	return function_exists( 'tsb_wording' ) ? tsb_wording( $key ) : $fallback;
}

/** The same for a heading: escaped, *stars* drawn as the gold bracket. */
function tsb_text_title( string $key, string $fallback = '' ): string {
	return function_exists( 'tsb_wording_title' ) ? tsb_wording_title( $key ) : esc_html( $fallback );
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

/**
 * Menus. Each one can be edited in Appearance → Menus; until a menu is set there, the built-in list below is used.
 * The built-in lists are also copied into Appearance → Menus once, so there is something to edit from day one.
 */

/** The built-in main menu: [label, url or page slug, children]. */
function tsb_menu_defaults(): array {
	return array(
		'primary'  => array(
			array( 'Home', '/' ),
			array(
				'Cards',
				'cards',
				array(
					array( 'Compare Pro and Premium', 'cards' ),
					array( 'Order TSB Pro', 'order?tier=pro' ),
					array( 'Order TSB Premium', 'order?tier=premium' ),
				),
			),
			array( 'How it works', 'how-it-works' ),
			array( 'The app', 'app' ),
			array( 'Business phone', 'business-phone' ),
			array( 'Cases', 'cases' ),
			array( 'Business news', 'blog' ),
		),
		'more'     => array( array( 'Community', 'community' ), array( 'The Corner', 'the-corner' ), array( 'Affiliates', 'affiliates' ), array( 'Delivery', 'delivery' ) ),
		'footer_1' => array( 'Cards', array( array( 'TSB Pro', 'order?tier=pro' ), array( 'TSB Premium', 'order?tier=premium' ), array( 'Cases', 'cases' ) ) ),
		'footer_2' => array( 'App', array( array( 'How it works', 'how-it-works' ), array( 'The app', 'app' ), array( 'Business phone', 'business-phone' ), array( 'Business news', 'blog' ), array( 'Community', 'community' ) ) ),
		'footer_3' => array( 'Company', array( array( 'About TSB', 'about' ), array( 'PR services', 'pr-services' ), array( 'The Corner', 'the-corner' ), array( 'Affiliates', 'affiliates' ) ) ),
		'footer_4' => array( 'Help', array( array( 'Delivery', 'delivery' ), array( 'Ordering more', 'ordering-more' ), array( 'Sign in', 'account' ), array( 'WhatsApp us', 'whatsapp' ) ) ),
		'legal'    => array( 'Legal', array( array( 'Privacy', 'privacy' ), array( 'Terms', 'terms' ), array( 'Delivery', 'delivery' ) ) ),
	);
}

/** A built-in target ("/", a page slug, "slug?tier=x" or "whatsapp") as a full URL. */
function tsb_menu_target( string $t ): string {
	if ( '/' === $t ) {
		return home_url( '/' );
	}
	if ( 'whatsapp' === $t ) {
		return tsb_link( 'whatsapp' );
	}
	$q = '';
	if ( str_contains( $t, '?' ) ) {
		list( $t, $q ) = explode( '?', $t, 2 );
	}
	$u = tsb_url( $t );
	if ( $q ) {
		parse_str( $q, $args );
		$u = add_query_arg( $args, $u );
	}
	return $u;
}

/** Is this URL the page being shown? */
function tsb_menu_is_on( string $url, int $object_id = 0 ): bool {
	if ( $object_id && is_page( $object_id ) ) {
		return true;
	}
	if ( str_contains( $url, '?' ) || str_contains( $url, 'wa.me' ) ) {
		return false;
	}
	$here = untrailingslashit( strtok( home_url( add_query_arg( array() ) ), '?' ) );
	$url  = untrailingslashit( $url );
	if ( untrailingslashit( home_url( '/' ) ) === $url ) {
		return is_front_page();
	}
	if ( untrailingslashit( tsb_url( 'blog' ) ) === $url ) {
		return ( is_home() || is_singular( 'post' ) || is_category() ) && ! tsb_is_corner();
	}
	if ( untrailingslashit( tsb_url( 'the-corner' ) ) === $url && tsb_is_corner() ) {
		return true;
	}
	return $here === $url;
}

/** Turn one menu link into the theme's shape: label, url, on, sub, small, blank. */
function tsb_menu_link( string $label, string $url, int $object_id = 0, string $small = '' ): array {
	if ( untrailingslashit( $url ) === untrailingslashit( tsb_url( 'account' ) ) && is_user_logged_in() && in_array( strtolower( $label ), array( 'sign in', 'your account' ), true ) ) {
		$label = 'Your account';
	}
	if ( '' === $small && preg_match( '/[?&]tier=(pro|premium)/', $url, $m ) ) {
		$small = tsb_price( $m[1] );
	}
	$host = (string) wp_parse_url( $url, PHP_URL_HOST );
	return array(
		'label' => $label,
		'url'   => $url,
		'on'    => tsb_menu_is_on( $url, $object_id ),
		'small' => $small,
		'blank' => $host && wp_parse_url( home_url(), PHP_URL_HOST ) !== $host,
		'sub'   => array(),
	);
}

/** The links of a menu location as a tree (one level of children), or null when no menu is set there. */
function tsb_menu_items( string $location ): ?array {
	$locs = get_nav_menu_locations();
	if ( empty( $locs[ $location ] ) ) {
		return null;
	}
	$items = wp_get_nav_menu_items( $locs[ $location ] );
	if ( ! $items ) {
		return null;
	}
	$out = array();
	foreach ( $items as $it ) {
		if ( ! (int) $it->menu_item_parent ) {
			$out[ $it->ID ] = tsb_menu_link( $it->title, $it->url, 'page' === $it->object ? (int) $it->object_id : 0, (string) $it->description );
		}
	}
	foreach ( $items as $it ) {
		$parent = (int) $it->menu_item_parent;
		if ( $parent && isset( $out[ $parent ] ) ) {
			$out[ $parent ]['sub'][] = tsb_menu_link( $it->title, $it->url, 'page' === $it->object ? (int) $it->object_id : 0, (string) $it->description );
		}
	}
	return array_values( $out );
}

/** Built-in links in the theme's shape. */
function tsb_menu_from_defaults( array $list ): array {
	$out = array();
	foreach ( $list as $l ) {
		$link = tsb_menu_link( $l[0], tsb_menu_target( $l[1] ) );
		foreach ( $l[2] ?? array() as $c ) {
			$link['sub'][] = tsb_menu_link( $c[0], tsb_menu_target( $c[1] ) );
		}
		$out[] = $link;
	}
	return $out;
}

/** Main menu. An item with children opens a short list on phones. */
function tsb_menu_main(): array {
	return tsb_menu_items( 'primary' ) ?? tsb_menu_from_defaults( tsb_menu_defaults()['primary'] );
}

/** The smaller links under the main menu on phones. */
function tsb_menu_more(): array {
	return tsb_menu_items( 'more' ) ?? tsb_menu_from_defaults( tsb_menu_defaults()['more'] );
}

/** A footer column: [heading, links]. The heading is the menu's name in Appearance → Menus. */
function tsb_menu_footer( string $location ): array {
	$d     = tsb_menu_defaults()[ $location ];
	$items = tsb_menu_items( $location );
	if ( null === $items ) {
		return array( $d[0], tsb_menu_from_defaults( $d[1] ) );
	}
	$locs = get_nav_menu_locations();
	$menu = wp_get_nav_menu_object( $locs[ $location ] );
	return array( $menu ? $menu->name : $d[0], $items );
}

/** An <a> for a menu link. */
function tsb_menu_a( array $m, string $class = '' ): string {
	return sprintf(
		'<a href="%s"%s%s%s>%s</a>',
		esc_url( $m['url'] ),
		$class ? ' class="' . esc_attr( $class ) . '"' : '',
		$m['on'] ? ' aria-current="page"' : '',
		$m['blank'] ? ' target="_blank" rel="noopener"' : '',
		esc_html( $m['label'] )
	);
}

/** Copy the built-in menus into Appearance → Menus once, so they can be edited there. */
function tsb_seed_menus(): void {
	if ( get_option( 'tsb_menus_seeded' ) || ! function_exists( 'wp_create_nav_menu' ) ) {
		return;
	}
	update_option( 'tsb_menus_seeded', 1 );
	$names = array(
		'primary'  => 'Main menu',
		'more'     => 'Phone menu, small links',
		'footer_1' => 'Cards',
		'footer_2' => 'App',
		'footer_3' => 'Company',
		'footer_4' => 'Help',
		'legal'    => 'Legal',
	);
	$locs = get_theme_mod( 'nav_menu_locations', array() );
	$add  = function ( int $menu, array $l, int $parent = 0 ) use ( &$add ) {
		$t    = $l[1];
		$page = ( '/' !== $t && 'whatsapp' !== $t && ! str_contains( $t, '?' ) && 'blog' !== $t ) ? get_page_by_path( $t ) : null;
		$args = array(
			'menu-item-title'     => $l[0],
			'menu-item-status'    => 'publish',
			'menu-item-parent-id' => $parent,
		);
		if ( $page ) {
			$args += array( 'menu-item-type' => 'post_type', 'menu-item-object' => 'page', 'menu-item-object-id' => $page->ID );
		} else {
			$args += array( 'menu-item-type' => 'custom', 'menu-item-url' => tsb_menu_target( $t ) );
		}
		$id = wp_update_nav_menu_item( $menu, 0, $args );
		foreach ( $l[2] ?? array() as $c ) {
			if ( ! is_wp_error( $id ) ) {
				$add( $menu, $c, (int) $id );
			}
		}
	};
	foreach ( tsb_menu_defaults() as $loc => $d ) {
		if ( ! empty( $locs[ $loc ] ) || wp_get_nav_menu_object( $names[ $loc ] ) ) {
			continue;
		}
		$menu = wp_create_nav_menu( $names[ $loc ] );
		if ( is_wp_error( $menu ) ) {
			continue;
		}
		foreach ( 'primary' === $loc || 'more' === $loc ? $d : $d[1] as $l ) {
			$add( (int) $menu, $l );
		}
		$locs[ $loc ] = (int) $menu;
	}
	set_theme_mod( 'nav_menu_locations', $locs );
}
add_action( 'admin_init', 'tsb_seed_menus' );
add_action( 'after_switch_theme', 'tsb_seed_menus' );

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
