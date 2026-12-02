<?php
/** Business news: posts index, categories and archives. */
defined( 'ABSPATH' ) || exit;
get_header();
$kicker = function () {
	$c = get_the_category();
	$c = array_values( array_filter( $c, fn( $x ) => (int) $x->term_id !== (int) get_option( 'default_category' ) ) );
	return ( $c ? $c[0]->name . ' · ' : '' ) . str_replace( ' read', '', tsb_read_time() );
};
get_template_part(
	'parts/hero',
	null,
	array(
		'e' => is_category() ? single_cat_title( '', false ) : 'Business news',
		't' => 'The day’s business, briefly.',
		'd' => 'Short, sourced stories on Nigerian and African business. Free for everyone to read; the discussion belongs to cardholders.',
	)
);
$cats = get_categories( array( 'hide_empty' => true, 'exclude' => array( (int) get_option( 'default_category' ) ) ) );
?>
<section class="wrap news">
	<?php if ( $cats ) : ?>
		<nav class="news__chips" aria-label="Topics">
			<a href="<?php echo esc_url( tsb_url( 'blog' ) ); ?>"<?php echo is_category() ? '' : ' aria-current="page"'; ?>>All</a>
			<?php foreach ( $cats as $c ) : ?>
				<a href="<?php echo esc_url( get_category_link( $c ) ); ?>"<?php echo is_category( $c->term_id ) ? ' aria-current="page"' : ''; ?>><?php echo esc_html( $c->name ); ?></a>
			<?php endforeach; ?>
		</nav>
	<?php endif; ?>
	<?php if ( have_posts() ) : ?>
		<?php
		the_post();
		?>
		<a class="news__lead" href="<?php the_permalink(); ?>">
			<span class="news__k"><?php echo esc_html( $kicker() ); ?></span>
			<span class="news__lt"><?php the_title(); ?></span>
			<span class="news__ld"><?php echo esc_html( wp_trim_words( get_the_excerpt(), 22 ) ); ?></span>
		</a>
		<div class="news__grid">
			<?php
			while ( have_posts() ) :
				the_post();
				?>
				<a class="news__item" href="<?php the_permalink(); ?>">
					<span class="news__k"><?php echo esc_html( $kicker() ); ?></span>
					<span class="news__t"><?php the_title(); ?></span>
					<span class="news__m"><?php echo esc_html( tsb_is_corner() || has_category( 'the-corner' ) ? 'The Corner' : 'TSB Briefing' ); ?> · <?php echo esc_html( get_the_date( 'D j M' ) ); ?></span>
				</a>
			<?php endwhile; ?>
		</div>
		<nav class="pager"><?php echo paginate_links( array( 'prev_text' => 'Newer', 'next_text' => 'Older' ) ); // phpcs:ignore ?></nav>
		<p class="news__fine">Free to read for everyone. Ads on Pro are always labelled; Premium has none.</p>
	<?php else : ?>
		<p class="lede">The first story is on its way.</p>
	<?php endif; ?>
</section>
<?php
get_template_part( 'parts/cta' );
get_footer();
