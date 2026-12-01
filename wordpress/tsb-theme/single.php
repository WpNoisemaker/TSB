<?php
/** One blog post. */
defined( 'ABSPATH' ) || exit;
get_header();
while ( have_posts() ) :
	the_post();
	?>
	<article <?php post_class( 'wrap entry' ); ?>>
		<header class="post__head">
			<a class="eyebrow" href="<?php echo esc_url( tsb_url( 'blog' ) ); ?>">← The TSB blog</a>
			<h1 class="h1"><?php the_title(); ?></h1>
			<p class="post__meta"><?php echo esc_html( get_the_date() ); ?> · <?php echo esc_html( tsb_read_time() ); ?></p>
		</header>
		<?php if ( has_post_thumbnail() ) : ?>
			<figure class="post__img"><?php the_post_thumbnail( 'large' ); ?></figure>
		<?php endif; ?>
		<div class="prose"><?php the_content(); ?></div>
		<aside class="post__cta">
			<b>Be remembered.</b>
			<p>A card you hand over, a page that opens when they scan it, and an app that keeps the conversation going.</p>
			<a class="btn btn--dark" href="<?php echo esc_url( tsb_url( 'cards' ) ); ?>">Choose Pro or Premium</a>
		</aside>
		<nav class="post__nav">
			<?php previous_post_link( '%link', '← %title' ); ?>
			<?php next_post_link( '%link', '%title →' ); ?>
		</nav>
	</article>
	<?php
endwhile;
get_footer();
