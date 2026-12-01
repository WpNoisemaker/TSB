<?php
/** The blog: posts index, categories and archives. */
defined( 'ABSPATH' ) || exit;
get_header();
?>
<section class="wrap blog-index">
	<header class="blog__head">
		<p class="eyebrow"><?php echo is_category() ? esc_html( single_cat_title( '', false ) ) : 'The TSB blog'; ?></p>
		<h1 class="h1">Notes on being remembered.</h1>
		<p class="lede">Introductions, follow-ups and what happens after someone takes your card.</p>
	</header>
	<?php if ( have_posts() ) : ?>
		<div class="posts">
			<?php
			while ( have_posts() ) :
				the_post();
				?>
				<article <?php post_class( 'post-card' ); ?>>
					<a href="<?php the_permalink(); ?>">
						<?php if ( has_post_thumbnail() ) : ?>
							<span class="post-card__img"><?php the_post_thumbnail( 'large' ); ?></span>
						<?php endif; ?>
						<small><?php echo esc_html( get_the_date() ); ?> · <?php echo esc_html( tsb_read_time() ); ?></small>
						<h2 class="h3"><?php the_title(); ?></h2>
						<p><?php echo esc_html( wp_trim_words( get_the_excerpt(), 26 ) ); ?></p>
						<span class="post-card__more">Read</span>
					</a>
				</article>
			<?php endwhile; ?>
		</div>
		<nav class="pager"><?php echo paginate_links( array( 'prev_text' => 'Newer', 'next_text' => 'Older' ) ); // phpcs:ignore ?></nav>
	<?php else : ?>
		<p class="lede">The first post is on its way.</p>
	<?php endif; ?>
</section>
<?php
get_footer();
