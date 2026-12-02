<?php
defined( 'ABSPATH' ) || exit;
get_header();
get_template_part( 'parts/hero', null, array( 'e' => 'The Corner', 't' => 'Profiles of the people building things.', 'd' => 'The Corner is TSB’s weekly series on founders, executives and public figures, in their own words. Published every Sunday.' ) );
$profiles = new WP_Query( array( 'category_name' => 'the-corner', 'posts_per_page' => 12, 'ignore_sticky_posts' => true ) );
// Tiles take turns: black, light, gold, light, as in the design.
$tones = array( 'dark', 'light', 'gold', 'light' );
?>
<section class="wrap dp-trio dp-trio--tight">
	<div><h3>A new profile every Sunday</h3><p>One founder, executive or public figure each week, on the website and in the TSB App.</p></div>
	<div><h3>In their own words</h3><p>We interview them, edit for length and they approve every line before it goes out.</p></div>
	<div><h3>Discussed by cardholders</h3><p>Anyone can read. Cardholders can like, reply and share inside the app.</p></div>
</section>
<section class="wrap corner">
	<?php
	if ( $profiles->have_posts() ) :
		$i = 0;
		while ( $profiles->have_posts() ) :
			$profiles->the_post();
			$tone = $tones[ $i % 4 ];
			// Optional custom fields on the post: "person" (their name) and "role" (e.g. Founder, payments).
			$person = (string) get_post_meta( get_the_ID(), 'person', true );
			$role   = (string) get_post_meta( get_the_ID(), 'role', true );
			$kind   = has_tag( 'in-their-words' ) ? 'In their words' : 'Profile';
			?>
			<a class="ctile ctile--<?php echo esc_attr( $tone ); ?> rv-up" style="--d:<?php echo (int) $i * 80; ?>ms" href="<?php the_permalink(); ?>">
				<span class="ctile__k">The Corner · <?php echo esc_html( $kind ); ?> · <?php echo esc_html( get_the_date( 'D j M' ) ); ?></span>
				<span class="ctile__t"><?php the_title(); ?></span>
				<span class="ctile__foot">
					<span class="ctile__who"><b><?php echo esc_html( $person ? $person : wp_trim_words( get_the_excerpt(), 6 ) ); ?></b><?php if ( $role ) : ?><span><?php echo esc_html( $role ); ?></span><?php endif; ?></span>
					<span class="ctile__more">Read profile</span>
				</span>
			</a>
			<?php
			++$i;
		endwhile;
		wp_reset_postdata();
	else :
		?>
		<div class="ctile ctile--dark ctile--empty">
			<span class="ctile__k">The Corner · Sundays</span>
			<span class="ctile__t">The first profile publishes on Sunday.</span>
			<span class="ctile__foot"><span class="ctile__who"><b>New every week</b><span>On the website and in the TSB App</span></span></span>
		</div>
		<div class="ctile ctile--light ctile--empty">
			<span class="ctile__k">The Corner · How it’s made</span>
			<span class="ctile__t">An interview, edited for length, approved line by line.</span>
			<span class="ctile__foot"><span class="ctile__who"><b>In their own words</b><span>Nothing goes out without their yes</span></span></span>
		</div>
		<div class="ctile ctile--gold ctile--empty">
			<span class="ctile__k">The Corner · Nominate</span>
			<span class="ctile__t">Know someone we should profile?</span>
			<span class="ctile__foot"><span class="ctile__who"><b>Tell us on WhatsApp</b><span>Founders, executives, public figures</span></span><a class="ctile__more" href="<?php echo esc_url( tsb_link( 'whatsapp' ) ); ?>" target="_blank" rel="noopener">Nominate</a></span>
		</div>
	<?php endif; ?>
</section>
<?php if ( ! $profiles->found_posts ) : ?><p class="wrap dp-note">Profiles appear here as soon as they’re published.</p><?php endif; ?>
<?php
get_template_part( 'parts/cta', null, array( 't' => 'Know someone we should profile?', 'd' => 'Tell us about them on WhatsApp, or ask about our PR services.', 'b' => 'PR services', 'url' => tsb_url( 'pr-services' ) ) );
get_footer();
