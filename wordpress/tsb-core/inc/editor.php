<?php
/**
 * Edit the website on the page. Signed in as an administrator, press "Edit this page" (top bar, or the
 * pencil button at the bottom left), click any text to change it, click any image to swap it from the
 * Media Library, click a link or button to change where it goes, then Save. Visitors get the changed page straight from the server: no flash, and
 * search engines see it too.
 *
 * How it works: the finished HTML of each page passes through tsb_edit_filter(). Every element that
 * holds text (headings, paragraphs, list items, links, buttons, labels…) gets a key made from its tag
 * and its original content; every <img> gets a key from its original address. Saved changes are looked
 * up by key and swapped in. Because the key comes from the original content, a change only applies while
 * the original is still the same: if a template or a price changes the original, the page shows the new
 * original instead of an out-of-date edit.
 *
 * Changes in the header and footer apply on every page; everything else applies to the page it was made on.
 * Icons inside an edited element are kept. Menus are still edited in Appearance → Menus, prices and
 * links in Settings → TSB Card, and posts in the post editor.
 */

defined( 'ABSPATH' ) || exit;

const TSB_EDIT_OPTION = 'tsb_edits';

/** Elements whose text can be edited. Only the outermost one is editable when they nest. */
function tsb_edit_text_tags(): array {
	return array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'dt', 'dd', 'figcaption', 'blockquote', 'td', 'th', 'label', 'summary', 'caption', 'legend', 'a', 'button', 'span', 'small', 'b', 'strong', 'em', 'i', 'cite', 'time', 'option' );
}

/** Tags allowed inside an editable element. Anything else (a div, a list, a form…) means it isn't one. */
function tsb_edit_inline_tags(): array {
	return array( 'a', 'b', 'strong', 'em', 'i', 'span', 'small', 'br', 'sup', 'sub', 'u', 'mark', 'code', 'abbr', 'time', 's', 'svg', 'img', 'wbr' );
}

const TSB_EDIT_VOID = array( 'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr', 'param' );

/** Icons and images inside an element: kept as they are when its text is edited. */
const TSB_EDIT_ATOM = '~<svg\b.*?</svg>|<i\b[^>]*>\s*</i>|<img\b[^>]*>~is';

function tsb_edit_can(): bool {
	return is_user_logged_in() && current_user_can( 'edit_theme_options' );
}

/** This page's address as saved: "/cards/", "/" for home. */
function tsb_edit_path( ?string $url = null ): string {
	$path = (string) wp_parse_url( $url ?? add_query_arg( array() ), PHP_URL_PATH );
	$home = untrailingslashit( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ) );
	if ( $home && str_starts_with( $path, $home ) ) {
		$path = substr( $path, strlen( $home ) );
	}
	return trailingslashit( '/' . ltrim( $path, '/' ) );
}

function tsb_edits(): array {
	$e = get_option( TSB_EDIT_OPTION, array() );
	return is_array( $e ) ? $e : array();
}

function tsb_edit_key( string $tag, string $inner ): string {
	return $tag . '-' . substr( md5( $tag . '|' . trim( $inner ) ), 0, 12 );
}

function tsb_edit_img_key( string $src ): string {
	return 'img-' . substr( md5( html_entity_decode( $src ) ), 0, 12 );
}

/** A link's key: every link on the page (or in the header and footer) going to the same address shares it. */
function tsb_edit_href_key( string $href ): string {
	return 'href-' . substr( md5( html_entity_decode( $href ) ), 0, 12 );
}

/** An attribute's value from an opening tag, or null. */
function tsb_edit_attr( string $open, string $name ): ?string {
	if ( ! preg_match( '~\s' . $name . '\s*=\s*("([^"]*)"|\'([^\']*)\'|([^\s>]+))~i', $open, $m ) ) {
		return null;
	}
	return ( $m[2] ?? '' ) . ( $m[3] ?? '' ) . ( $m[4] ?? '' );
}

/**
 * Finds the editable elements and images in a page. Returns a list of
 * [type, key, open_start, open_end, inner_start, inner_end, scope] with byte offsets into $html.
 */
function tsb_edit_scan( string $html ): array {
	$found  = array();
	$stack  = array(); // [tag, open_start, open_end, editable_candidate, has_block]
	$region = 0;       // > 0 while inside the site's <header> or <footer> (not one inside <main>): those edits apply site-wide
	$main   = 0;
	$skip   = 0;       // > 0 inside WordPress's top bar, which isn't page content
	$len    = strlen( $html );
	$texts  = array_flip( tsb_edit_text_tags() );
	$inline = array_flip( tsb_edit_inline_tags() );
	$body   = false;
	$pos    = 0;

	while ( $pos < $len && preg_match( '~<(!--|!|/?)([a-zA-Z][a-zA-Z0-9-]*)?~', $html, $m, PREG_OFFSET_CAPTURE, $pos ) ) {
		$start = $m[0][1];
		if ( '!--' === $m[1][0] ) {
			$end = strpos( $html, '-->', $start + 4 );
			$pos = false === $end ? $len : $end + 3;
			continue;
		}
		if ( '!' === $m[1][0] || empty( $m[2][0] ) ) {
			$pos = $start + 1;
			continue;
		}
		$tag   = strtolower( $m[2][0] );
		$close = '/' === $m[1][0];
		// End of the tag, skipping ">" inside quoted attribute values.
		if ( ! preg_match( '~(?:[^>"\']|"[^"]*"|\'[^\']*\')*>~A', $html, $t, 0, $start ) ) {
			break;
		}
		$open_end = $start + strlen( $t[0] );
		$pos      = $open_end;

		if ( ! $close ) {
			if ( 'body' === $tag ) {
				$body = true;
			}
			// Whatever is inside these is not page text.
			if ( in_array( $tag, array( 'script', 'style', 'textarea', 'title', 'noscript', 'template', 'svg', 'select' ), true ) ) {
				$end = stripos( $html, '</' . $tag, $open_end );
				$end = false === $end ? $len : $end;
				$gt  = strpos( $html, '>', $end );
				$pos = false === $gt ? $len : $gt + 1;
				if ( 'svg' !== $tag && $stack ) {
					$stack[ count( $stack ) - 1 ][4] = true;
				}
				continue;
			}
			if ( 'img' === $tag && $body && ! $skip && preg_match( '~\ssrc\s*=\s*("([^"]*)"|\'([^\']*)\')~i', $t[0], $src ) ) {
				$s       = '' !== ( $src[2] ?? '' ) ? $src[2] : ( $src[3] ?? '' );
				$found[] = array( 'img', tsb_edit_img_key( $s ), $start, $open_end, 0, 0, $region ? '*' : 'page' );
			}
			if ( 'a' === $tag && $body && ! $skip ) {
				$href = tsb_edit_attr( $t[0], 'href' );
				if ( null !== $href && '' !== $href && ! str_starts_with( $href, '#' ) ) {
					$found[] = array( 'href', tsb_edit_href_key( $href ), $start, $open_end, 0, 0, $region ? '*' : 'page' );
				}
			}
			if ( in_array( $tag, TSB_EDIT_VOID, true ) || str_ends_with( rtrim( $t[0], '>' ), '/' ) ) {
				if ( $stack && ! isset( $inline[ $tag ] ) ) {
					$stack[ count( $stack ) - 1 ][4] = true;
				}
				continue;
			}
			// A block inside the parent: the parent isn't a text element.
			if ( $stack && ! isset( $inline[ $tag ] ) ) {
				$stack[ count( $stack ) - 1 ][4] = true;
			}
			$bar       = (bool) preg_match( '~\sid\s*=\s*["\']?wpadminbar\b~i', $t[0] );
			$skip     += $bar ? 1 : 0;
			$site_part = in_array( $tag, array( 'header', 'footer' ), true ) && ! $main;
			$region   += $site_part ? 1 : 0;
			$main     += 'main' === $tag ? 1 : 0;
			$stack[]   = array( $tag, $start, $open_end, $body && ! $skip && isset( $texts[ $tag ] ), false, $site_part, $bar );
			continue;
		}

		// A closing tag: close back to its opener (forgiving about unclosed elements in between).
		for ( $i = count( $stack ) - 1; $i >= 0 && $stack[ $i ][0] !== $tag; $i-- ) {
		}
		if ( $i < 0 ) {
			continue;
		}
		while ( count( $stack ) > $i ) {
			$el = array_pop( $stack );
			$region -= $el[5] ? 1 : 0;
			$skip   -= $el[6] ? 1 : 0;
			$main   -= 'main' === $el[0] ? 1 : 0;
			$inner_end = count( $stack ) === $i ? $start : $el[2];
			if ( $el[3] && ! $el[4] && count( $stack ) === $i ) {
				$inner = substr( $html, $el[2], $inner_end - $el[2] );
				if ( '' !== trim( html_entity_decode( wp_strip_all_tags( preg_replace( TSB_EDIT_ATOM, '', $inner ) ) ), " \t\n\r\0\x0B\xC2\xA0" ) ) {
					// Inner editable elements are dropped: the outermost one wins.
					$found = array_values( array_filter( $found, fn( $f ) => 'text' !== $f[0] || $f[2] < $el[1] || $f[2] >= $inner_end ) );
					$found[] = array( 'text', tsb_edit_key( $el[0], $inner ), $el[1], $el[2], $el[2], $inner_end, $region ? '*' : 'page' );
				}
			}
		}
	}
	return $found;
}

/** Puts the saved icons back in place of the {{tsb:N}} markers of an edit. */
function tsb_edit_restore_atoms( string $edited, string $original ): string {
	preg_match_all( TSB_EDIT_ATOM, $original, $atoms );
	return (string) preg_replace_callback( '~\{\{tsb:(\d+)\}\}~', fn( $m ) => $atoms[0][ (int) $m[1] ] ?? '', $edited );
}

/** One <img> tag with its saved replacement, and marked for the editor. */
function tsb_edit_img_tag( string $open, string $key, string $scope, ?array $edit, bool $editing ): string {
	if ( $edit && ! empty( $edit['src'] ) ) {
		$open = (string) preg_replace( '~\s(srcset|sizes)\s*=\s*("[^"]*"|\'[^\']*\')~i', '', $open );
		$open = (string) preg_replace( '~(\ssrc\s*=\s*)("[^"]*"|\'[^\']*\')~i', '${1}"' . esc_url( $edit['src'] ) . '"', $open, 1 );
		if ( isset( $edit['alt'] ) ) {
			$open = preg_match( '~\salt\s*=~i', $open )
				? (string) preg_replace( '~(\salt\s*=\s*)("[^"]*"|\'[^\']*\')~i', '${1}"' . esc_attr( $edit['alt'] ) . '"', $open, 1 )
				: (string) preg_replace( '~^<img~i', '<img alt="' . esc_attr( $edit['alt'] ) . '"', $open );
		}
	}
	if ( $editing ) {
		$open = (string) preg_replace( '~^<img~i', sprintf( '<img data-tsb-img="%s" data-tsb-scope="%s"%s', esc_attr( $key ), esc_attr( $scope ), $edit ? ' data-tsb-changed' : '' ), $open );
	}
	return $open;
}

/** One <a> tag pointing where it was changed to, and marked for the editor. */
function tsb_edit_href_tag( string $open, string $key, string $scope, ?array $edit, bool $editing ): string {
	if ( $edit && ! empty( $edit['href'] ) ) {
		$open = (string) preg_replace( '~(\shref\s*=\s*)("[^"]*"|\'[^\']*\'|[^\s>]+)~i', '${1}"' . esc_url( $edit['href'] ) . '"', $open, 1 );
		if ( isset( $edit['blank'] ) ) {
			$open = (string) preg_replace( '~\s(target|rel)\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)~i', '', $open );
			if ( $edit['blank'] ) {
				$open = (string) preg_replace( '~^<a\b~i', '<a target="_blank" rel="noopener"', $open );
			}
		}
	}
	if ( $editing ) {
		$open = (string) preg_replace( '~^<a\b~i', sprintf( '<a data-tsb-href="%s" data-tsb-href-scope="%s"%s', esc_attr( $key ), esc_attr( $scope ), $edit ? ' data-tsb-href-changed' : '' ), $open );
	}
	return $open;
}

/** Links and images inside an editable text element: handled with its text. */
function tsb_edit_inner_tags( string $inner, string $scope, callable $pick, bool $editing ): string {
	return (string) preg_replace_callback(
		'~<(img|a)\b[^>]*>~i',
		function ( $m ) use ( $pick, $scope, $editing ) {
			if ( 'a' === strtolower( $m[1] ) ) {
				$href = tsb_edit_attr( $m[0], 'href' );
				if ( null === $href || '' === $href || str_starts_with( $href, '#' ) ) {
					return $m[0];
				}
				$k = tsb_edit_href_key( $href );
				return tsb_edit_href_tag( $m[0], $k, $scope, $pick( $k ), $editing );
			}
			$src = tsb_edit_attr( $m[0], 'src' );
			if ( null === $src ) {
				return $m[0];
			}
			$k = tsb_edit_img_key( $src );
			return tsb_edit_img_tag( $m[0], $k, $scope, $pick( $k ), $editing );
		},
		$inner
	);
}

/** Applies saved edits to a finished page, and marks editable elements for the editor. */
function tsb_edit_filter( string $html ): string {
	if ( ! str_contains( $html, '<body' ) ) {
		return $html;
	}
	$all     = tsb_edits();
	$path    = tsb_edit_path();
	$page    = (array) ( $all[ $path ] ?? array() );
	$site    = (array) ( $all['*'] ?? array() );
	$editing = tsb_edit_can();
	if ( ! $page && ! $site && ! $editing ) {
		return $html;
	}
	$pick  = fn( string $key ) => $page[ $key ] ?? $site[ $key ] ?? null;
	$found = tsb_edit_scan( $html );
	$texts = array_filter( $found, fn( $f ) => 'text' === $f[0] );
	// Images and links inside an editable text element, or a link that is one, are handled with its text,
	// so the offsets stay right.
	$found = array_filter( $found, fn( $f ) => 'text' === $f[0] || ! array_filter( $texts, fn( $t ) => ( $f[2] >= $t[4] && $f[2] < $t[5] ) || $f[2] === $t[2] ) );
	// Back to front, so the offsets still hold.
	usort( $found, fn( $a, $b ) => $b[2] <=> $a[2] );
	foreach ( $found as $f ) {
		list( $type, $key, $open_start, $open_end, $inner_start, $inner_end, $scope ) = $f;
		$edit = $pick( $key );
		$open = substr( $html, $open_start, $open_end - $open_start );
		if ( 'img' === $type || 'href' === $type ) {
			$tag  = 'img' === $type ? tsb_edit_img_tag( $open, $key, $scope, $edit, $editing ) : tsb_edit_href_tag( $open, $key, $scope, $edit, $editing );
			$html = substr_replace( $html, $tag, $open_start, $open_end - $open_start );
			continue;
		}
		// A link that is itself the text element: its address can change too.
		if ( preg_match( '~^<a\b~i', $open ) ) {
			$href = tsb_edit_attr( $open, 'href' );
			if ( null !== $href && '' !== $href && ! str_starts_with( $href, '#' ) ) {
				$hk   = tsb_edit_href_key( $href );
				$open = tsb_edit_href_tag( $open, $hk, $scope, $pick( $hk ), $editing );
			}
		}
		$inner = tsb_edit_inner_tags( substr( $html, $inner_start, $inner_end - $inner_start ), $scope, $pick, $editing );
		if ( $edit && isset( $edit['html'] ) ) {
			$inner = tsb_edit_restore_atoms( (string) $edit['html'], $inner );
		}
		if ( $editing ) {
			$open = (string) preg_replace( '~^<([a-zA-Z0-9]+)~', sprintf( '<$1 data-tsb-edit="%s" data-tsb-scope="%s"%s', esc_attr( $key ), esc_attr( $scope ), $edit ? ' data-tsb-changed' : '' ), $open );
		}
		$html = substr_replace( $html, $open . $inner, $open_start, $inner_end - $open_start );
	}
	return $html;
}

/** Every page on the public site goes through the filter. */
add_action(
	'template_redirect',
	function () {
		if ( is_admin() || is_feed() || is_robots() || is_trackback() || wp_doing_ajax() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) || is_customize_preview() ) {
			return;
		}
		ob_start( 'tsb_edit_filter' );
	},
	0
);

/* ---------- The editor (administrators only) ---------- */

add_action(
	'wp_enqueue_scripts',
	function () {
		if ( ! tsb_edit_can() ) {
			return;
		}
		wp_enqueue_media();
		$dir = plugin_dir_url( TSB_CORE_FILE ) . 'assets/';
		$ver = fn( string $f ) => (string) filemtime( plugin_dir_path( TSB_CORE_FILE ) . 'assets/' . $f );
		wp_enqueue_style( 'tsb-editor', $dir . 'editor.css', array(), $ver( 'editor.css' ) );
		wp_enqueue_script( 'tsb-editor', $dir . 'editor.js', array(), $ver( 'editor.js' ), array( 'strategy' => 'defer', 'in_footer' => true ) );
		wp_localize_script(
			'tsb-editor',
			'TSB_EDIT',
			array(
				'endpoint' => esc_url_raw( rest_url( 'tsb/v1/edits' ) ),
				'nonce'    => wp_create_nonce( 'wp_rest' ),
				'path'     => tsb_edit_path(),
			)
		);
	},
	30
);

add_action(
	'admin_bar_menu',
	function ( $bar ) {
		if ( is_admin() || ! tsb_edit_can() ) {
			return;
		}
		$bar->add_node(
			array(
				'id'    => 'tsb-edit',
				'title' => '<span class="ab-icon dashicons dashicons-edit" style="top:2px"></span>Edit this page',
				'href'  => '#tsb-edit',
				'meta'  => array( 'class' => 'tsb-edit-toggle' ),
			)
		);
	},
	80
);

/** Keeps the inline formatting a person can type (bold, italic, a line break, links) and nothing else. */
function tsb_edit_clean_html( string $html ): string {
	$allowed = array(
		'b'      => array(),
		'strong' => array(),
		'em'     => array(),
		'i'      => array(),
		'u'      => array(),
		'br'     => array(),
		'small'  => array( 'class' => true ),
		'span'   => array( 'class' => true ),
		'a'      => array( 'href' => true, 'class' => true, 'target' => true, 'rel' => true, 'aria-label' => true, 'title' => true ),
		'sup'    => array(),
		'sub'    => array(),
	);
	$html = str_replace( "\xC2\xA0", '&nbsp;', $html );
	return trim( wp_kses( $html, $allowed ) );
}

/**
 * POST /tsb/v1/edits { path, items: [{ key, scope: "page"|"*", html? , src?, alt?, reset? }] }
 * Saves or removes edits and returns the keys that are changed on this page.
 */
function tsb_rest_edits( WP_REST_Request $req ) {
	$b     = (array) $req->get_json_params();
	$path  = tsb_edit_path( home_url( (string) ( $b['path'] ?? '/' ) ) );
	$all   = tsb_edits();
	$saved = 0;
	foreach ( array_slice( (array) ( $b['items'] ?? array() ), 0, 500 ) as $it ) {
		$key = (string) ( $it['key'] ?? '' );
		if ( ! preg_match( '/^[a-z0-9]+-[a-f0-9]{12}$/', $key ) ) {
			continue;
		}
		$scope = '*' === ( $it['scope'] ?? '' ) ? '*' : $path;
		// One place per key: an edit made site-wide replaces a page one and the other way round.
		unset( $all['*'][ $key ], $all[ $path ][ $key ] );
		if ( ! empty( $it['reset'] ) ) {
			++$saved;
			continue;
		}
		if ( str_starts_with( $key, 'href-' ) ) {
			$href = trim( (string) ( $it['href'] ?? '' ) );
			if ( str_starts_with( $href, '/' ) && ! str_starts_with( $href, '//' ) ) {
				$href = home_url( $href ); // "/cards/" means a page on this site, wherever WordPress is installed.
			} elseif ( '' !== $href && ! preg_match( '~^(https?:|mailto:|tel:|#)~i', $href ) ) {
				$href = 'https://' . $href;
			}
			$href = esc_url_raw( $href, array( 'http', 'https', 'mailto', 'tel' ) );
			if ( ! $href ) {
				continue;
			}
			$all[ $scope ][ $key ] = array( 'href' => $href, 'blank' => ! empty( $it['blank'] ) );
		} elseif ( str_starts_with( $key, 'img-' ) ) {
			$src = esc_url_raw( (string) ( $it['src'] ?? '' ) );
			if ( ! $src ) {
				continue;
			}
			$all[ $scope ][ $key ] = array( 'src' => $src, 'alt' => sanitize_text_field( (string) ( $it['alt'] ?? '' ) ) );
		} else {
			$all[ $scope ][ $key ] = array( 'html' => tsb_edit_clean_html( (string) ( $it['html'] ?? '' ) ) );
		}
		++$saved;
	}
	$all = array_filter( $all );
	update_option( TSB_EDIT_OPTION, $all, true );
	update_option( 'tsb_edits_updated', time() );
	do_action( 'tsb_edits_saved', $path ); // For page caches: purge here if the host caches pages.
	if ( function_exists( 'wp_cache_flush' ) ) {
		wp_cache_flush();
	}
	return array(
		'saved'   => $saved,
		'changed' => array_keys( array_merge( (array) ( $all['*'] ?? array() ), (array) ( $all[ $path ] ?? array() ) ) ),
	);
}

add_action(
	'rest_api_init',
	function () {
		register_rest_route(
			'tsb/v1',
			'/edits',
			array(
				'methods'             => 'POST',
				'permission_callback' => 'tsb_edit_can',
				'callback'            => 'tsb_rest_edits',
			)
		);
	}
);

/* ---------- Appearance → Page edits: see and undo what was changed ---------- */

add_action(
	'admin_menu',
	function () {
		add_theme_page( 'Page edits', 'Page edits', 'edit_theme_options', 'tsb-edits', 'tsb_edits_page' );
	}
);

function tsb_edits_page(): void {
	$all = tsb_edits();
	echo '<div class="wrap"><h1>Page edits</h1>';
	echo '<p>To change text, an image, or where a link or button goes, open the page on the website while signed in and press <b>Edit this page</b> in the top bar. This list shows what has been changed, and lets you undo it.</p>';
	if ( isset( $_GET['done'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
		echo '<div class="notice notice-success"><p>Undone.</p></div>';
	}
	if ( ! $all ) {
		echo '<p><i>Nothing changed yet.</i></p></div>';
		return;
	}
	foreach ( $all as $path => $items ) {
		printf( '<h2>%s</h2><table class="widefat striped"><tbody>', '*' === $path ? 'Every page (header and footer)' : '<a href="' . esc_url( home_url( $path ) ) . '" target="_blank">' . esc_html( $path ) . '</a>' );
		foreach ( (array) $items as $key => $e ) {
			$what = isset( $e['href'] ) ? 'Link now goes to <a href="' . esc_url( $e['href'] ) . '" target="_blank">' . esc_html( $e['href'] ) . '</a>' : ( isset( $e['src'] ) ? '<img src="' . esc_url( $e['src'] ) . '" style="max-height:40px;vertical-align:middle"> ' . esc_html( $e['alt'] ?? '' ) : esc_html( wp_strip_all_tags( preg_replace( '~\{\{tsb:\d+\}\}~', '', (string) ( $e['html'] ?? '' ) ) ) ) );
			printf(
				'<tr><td style="width:140px"><code>%s</code></td><td>%s</td><td style="width:90px"><form method="post" action="%s">%s<input type="hidden" name="action" value="tsb_edit_undo"><input type="hidden" name="path" value="%s"><input type="hidden" name="key" value="%s"><button class="button">Undo</button></form></td></tr>',
				esc_html( array( 'href' => 'link', 'img' => 'image' )[ strtok( $key, '-' ) ] ?? 'text' ),
				$what, // phpcs:ignore -- escaped above
				esc_url( admin_url( 'admin-post.php' ) ),
				wp_nonce_field( 'tsb_edit_undo', '_wpnonce', true, false ), // phpcs:ignore
				esc_attr( $path ),
				esc_attr( $key )
			);
		}
		echo '</tbody></table>';
	}
	echo '</div>';
}

add_action(
	'admin_post_tsb_edit_undo',
	function () {
		check_admin_referer( 'tsb_edit_undo' );
		if ( ! current_user_can( 'edit_theme_options' ) ) {
			wp_die( 'Not allowed.' );
		}
		$all  = tsb_edits();
		$path = sanitize_text_field( wp_unslash( $_POST['path'] ?? '' ) );
		$key  = sanitize_text_field( wp_unslash( $_POST['key'] ?? '' ) );
		unset( $all[ $path ][ $key ] );
		update_option( TSB_EDIT_OPTION, array_filter( $all ), true );
		do_action( 'tsb_edits_saved', $path );
		wp_safe_redirect( admin_url( 'themes.php?page=tsb-edits&done=1' ) );
		exit;
	}
);
