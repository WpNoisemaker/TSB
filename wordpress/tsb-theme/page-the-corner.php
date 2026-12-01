<?php
defined( 'ABSPATH' ) || exit;
get_header();
get_template_part( 'parts/hero', null, array( 'e' => 'The Corner', 't' => 'Profiles of the people building things.', 'd' => 'The Corner is TSB’s weekly series on founders, executives and public figures, in their own words. Published every Sunday.' ) );
$profiles = new WP_Query( array( 'category_name' => 'the-corner', 'posts_per_page' => 12, 'ignore_sticky_posts' => true ) );
?>
<section class="wrap">
	<div class="grid3">
		<div><h3 class="h3">A new profile every Sunday</h3><p>One founder, executive or public figure each week, on the website and in the TSB App.</p></div>
		<div><h3 class="h3">In their own words</h3><p>We interview them, edit for length and they approve every line before it goes out.</p></div>
		<div><h3 class="h3">Discussed by cardholders</h3><p>Anyone can read. Cardholders can like, reply and share inside the app.</p></div>
	</div>
</section>
<section class="sec wrap">
	<?php if ( $profiles->have_posts() ) : ?>
		<div class="posts">
			<?php
			while ( $profiles->have_posts() ) :
				$profiles->the_post();
				?>
				<article <?php post_class( 'post-card' ); ?>>
					<a href="<?php the_permalink(); ?>">
						<?php if ( has_post_thumbnail() ) : ?><span class="post-card__img"><?php the_post_thumbnail( 'large' ); ?></span><?php endif; ?>
						<small>The Corner · <?php echo esc_html( get_the_date( 'D j M' ) ); ?></small>
						<h2 class="h3"><?php the_title(); ?></h2>
						<p><?php echo esc_html( wp_trim_words( get_the_excerpt(), 26 ) ); ?></p>
						<span class="post-card__more">Read profile</span>
					</a>
				</article>
			<?php endwhile; ?>
		</div>
		<?php wp_reset_postdata(); ?>
	<?php else : ?>
		<div class="callout callout--light"><b>The first profile publishes on Sunday.</b><p>Profiles appear here as soon as they’re published.</p></div>
	<?php endif; ?>
</section>
<?php
get_template_part( 'parts/cta', null, array( 't' => 'Know someone we should profile?', 'd' => 'Tell us about them on WhatsApp, or ask about our PR services.', 'b' => 'PR services', 'url' => tsb_url( 'pr-services' ) ) );
get_footer();
