<?php
/** What the other person sees: the card page on a phone. No real address is shown. */
defined( 'ABSPATH' ) || exit;
?>
<div class="phone phone--dark" aria-hidden="true">
	<div class="phone__bar"><span>9:41</span><span class="phone__url"><?php echo tsb_icon( 'lock', 11 ); // phpcs:ignore ?> private card page</span></div>
	<div class="pg">
		<div class="pg__who"><span class="pg__photo"></span><div><small>TSB Pro cardholder</small><b>Bello Habeeb Adeshina</b></div></div>
		<p class="pg__role">Digital Solutions Partner · The Shina Bello · Abuja</p>
		<span class="pg__btn pg__btn--light"><?php echo tsb_icon( 'download', 15 ); // phpcs:ignore ?>Save contact</span>
		<div class="pg__two"><span class="pg__btn"><?php echo tsb_icon( 'mail', 15 ); // phpcs:ignore ?>Email</span><span class="pg__btn"><?php echo tsb_icon( 'calendar', 15 ); // phpcs:ignore ?>Book a meeting</span></div>
		<p class="pg__bio">I help businesses with digital solutions and technology gifts that people remember. Always glad to meet founders, leaders and partners.</p>
		<small class="pg__label">Services</small>
		<p class="pg__li">Digital solutions</p><p class="pg__li">Technology gifts</p>
	</div>
</div>
