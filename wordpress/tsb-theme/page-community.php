<?php
defined( 'ABSPATH' ) || exit;
get_header();
get_template_part( 'parts/hero', null, array( 'e' => 'Community', 't' => 'Talk shop with people who carry a card.', 'd' => 'Every member is a verified cardholder. Post under your name or a pseudonym. Either way, people know you’re real.' ) );
// The six threads TSB opens Community with in the app (one per room). They are TSB's own posts, not members'.
$threads = array(
	array( 'General', 'Welcome to Community. Start here.', 'Six rooms, your name or your pseudonym, and three house rules: be kind and specific, no selling in threads, and keep what people share here in here.' ),
	array( 'Leadership', 'What’s one decision from this year you’d make again tomorrow?', 'Big or small. A hire, a no, a price rise, a client you walked away from. Tell us what it was and how you knew it was right.' ),
	array( 'Scaling', 'What broke first when your team doubled?', 'Payroll, communication, quality, your calendar? Share what broke and what you changed. Someone here is about to hit the same wall.' ),
	array( 'Hiring', 'Where are you finding good people right now?', 'Referrals, LinkedIn, universities? Share what has worked for you in Nigeria this year, and what you’d never do again.' ),
	array( 'Work-Life', 'What does a good Sunday look like for you?', 'Some members keep a no-email Sunday, some plan the week, some disappear completely. What’s yours, and how do you protect it?' ),
);
$join = array(
	array( '01', 'Get your TSB Card', 'Choose Pro or Premium. Every pack includes the app.' ),
	array( '02', 'Open the app', 'Scan any card from your pack and enter the welcome code.' ),
	array( '03', 'Join the conversation', 'Post as yourself or a pseudonym, reply, like and share.' ),
);
?>
<section class="wrap dp-trio">
	<div><h3>Your name or a pseudonym</h3><p>Choose for each post. Your card proves you’re real either way.</p></div>
	<div><h3>A badge for Premium</h3><p>Premium authors carry a badge, named or not.</p></div>
	<div><h3>Saved posts stay private</h3><p>Premium members can save posts. Authors are never told.</p></div>
</section>
<section class="wrap cm">
	<div class="cm__feed">
		<p class="eyebrow">Open threads in Community</p>
		<?php foreach ( $threads as $i => $t ) : ?>
			<article class="cm-post rv-up" style="--d:<?php echo (int) $i * 70; ?>ms">
				<header class="cm-post__who">
					<span class="cm-post__av" aria-hidden="true">TSB</span>
					<span><b>TSB Card <i class="cm-post__badge">Official</i></b><small><?php echo esc_html( $t[0] ); ?> room</small></span>
				</header>
				<h3><?php echo esc_html( $t[1] ); ?></h3>
				<p><?php echo esc_html( $t[2] ); ?></p>
				<div class="cm-post__acts">
					<button type="button" data-gate="like posts"><?php echo tsb_icon( 'heart', 18 ); // phpcs:ignore ?>Like</button>
					<button type="button" data-gate="reply to posts"><?php echo tsb_icon( 'chat', 18 ); // phpcs:ignore ?>Reply</button>
					<button type="button" data-gate="share posts" class="cm-post__share"><?php echo tsb_icon( 'share', 18 ); // phpcs:ignore ?>Share</button>
				</div>
			</article>
		<?php endforeach; ?>
		<p class="small">Members’ threads stay inside the app. These are the threads TSB opens each room with.</p>
	</div>
	<aside class="cm__aside">
		<div class="joinbox">
			<p class="eyebrow eyebrow--gold">Members only</p>
			<h2>Join the conversation.</h2>
			<p class="joinbox__d">Community lives in the TSB App, and the app comes with every TSB Card. Get your card, open the app, then post, reply and like alongside verified cardholders.</p>
			<ol class="joinbox__steps">
				<?php foreach ( $join as $j ) : ?><li><b><?php echo esc_html( $j[0] ); ?></b><span><strong><?php echo esc_html( $j[1] ); ?></strong><?php echo esc_html( $j[2] ); ?></span></li><?php endforeach; ?>
			</ol>
			<a class="btn btn--gold" href="<?php echo esc_url( tsb_url( 'cards' ) ); ?>">Get your TSB Card</a>
			<p class="joinbox__fine">Pro from <?php echo esc_html( tsb_price( 'pro' ) ); ?> · Premium from <?php echo esc_html( tsb_price( 'premium' ) ); ?>. Paid once, the app included.</p>
		</div>
	</aside>
</section>
<div class="gate" id="cm-gate" hidden>
	<div class="gate__box joinbox" role="dialog" aria-modal="true" aria-labelledby="cm-gate-t">
		<button type="button" class="gate__x" aria-label="Close"><?php echo tsb_icon( 'x', 20 ); // phpcs:ignore ?></button>
		<p class="gate__line"><?php echo tsb_icon( 'lock', 16 ); // phpcs:ignore ?><span>To like posts, join Community in the TSB App.</span></p>
		<p class="eyebrow eyebrow--gold">Members only</p>
		<h2 id="cm-gate-t">Join the conversation.</h2>
		<p class="joinbox__d">Community lives in the TSB App, and the app comes with every TSB Card.</p>
		<ol class="joinbox__steps">
			<?php foreach ( $join as $j ) : ?><li><b><?php echo esc_html( $j[0] ); ?></b><span><strong><?php echo esc_html( $j[1] ); ?></strong><?php echo esc_html( $j[2] ); ?></span></li><?php endforeach; ?>
		</ol>
		<a class="btn btn--gold" href="<?php echo esc_url( tsb_url( 'cards' ) ); ?>">Get your TSB Card</a>
	</div>
</div>
<?php
get_template_part( 'parts/cta' );
get_footer();
