<?php
defined( 'ABSPATH' ) || exit;
get_header();
?>
<div class="wrap prose-page">
	<p class="eyebrow">Not found</p>
	<h1 class="h1">This page isn’t here.</h1>
	<p class="lede">If you scanned a card, ask the person who gave it to you. Otherwise, start from the home page.</p>
	<p><a class="btn btn--dark" href="<?php echo esc_url( home_url( '/' ) ); ?>">Go to the home page</a></p>
</div>
<?php
get_footer();
