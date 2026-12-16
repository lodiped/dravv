<!--
	iOS Safari (26+) ignores `theme-color` and tints its status bar and bottom toolbar with the
	background of a fixed element touching the top / bottom edge. Pinned sections (GSAP pins are
	`position: fixed` while active, e.g. the Colors bars) get sampled, and Safari keeps that color
	after the pin is released.

	These two strips are always on top at both edges and inherit the background of their parent
	(the main element of the brand page, whose color GSAP animates), so Safari always samples the page color.
	Sizes follow the observed sampling rules: full width, at least ~6px tall, within ~4px of the
	edge. They hang off-screen so only 4px is ever painted, and only on iOS (touch-callout check).
	Place it as a direct child of the element whose background the bars should follow.
-->
<div aria-hidden="true" class="safari-tint top-[-8px]"></div>
<div aria-hidden="true" class="safari-tint bottom-[-8px]"></div>

<style>
	.safari-tint {
		display: none;
		position: fixed;
		left: 0;
		right: 0;
		height: 12px;
		z-index: 45;
		pointer-events: none;
		background-color: inherit;
	}

	@supports (-webkit-touch-callout: none) {
		.safari-tint {
			display: block;
		}
	}
</style>
