<?php
/** A text page in blocks: a heading on the left, a paragraph and/or rows on the right. $args: blocks. */
defined( 'ABSPATH' ) || exit;
?>
<section class="wrap doc">
	<?php foreach ( $args['blocks'] as $b ) : ?>
		<div class="doc__block">
			<h2 class="doc__h"><?php echo esc_html( $b['h'] ); ?></h2>
			<div class="doc__body">
				<?php if ( ! empty( $b['p'] ) ) : ?><p><?php echo wp_kses_post( $b['p'] ); ?></p><?php endif; ?>
				<?php if ( ! empty( $b['rows'] ) ) : ?>
					<dl class="doc__rows">
						<?php foreach ( $b['rows'] as $r ) : ?><div><dt><?php echo esc_html( $r[0] ); ?></dt><dd><?php echo wp_kses_post( $r[1] ); ?></dd></div><?php endforeach; ?>
					</dl>
				<?php endif; ?>
			</div>
		</div>
	<?php endforeach; ?>
</section>
