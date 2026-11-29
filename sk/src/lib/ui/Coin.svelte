<script lang="ts">
	/**
	 * A chunky gold coin — the in-game currency icon for points. Its colours
	 * are the --coin-* tokens (src/routes/layout.css), so a design can
	 * re-mint it.
	 */
	let { class: className = 'size-5' }: { class?: string } = $props();
</script>

<svg viewBox="0 0 24 24" class="coin-icon shrink-0 {className}" aria-hidden="true">
	<circle cx="12" cy="12" r="10.5" style="fill: var(--coin-edge)" />
	<circle cx="12" cy="12" r="9" style="fill: var(--coin-rim)" />
	<circle cx="12" cy="11" r="8" style="fill: var(--coin-face)" />
	<circle cx="12" cy="11" r="5.9" fill="none" stroke-width="1.3" style="stroke: var(--coin-ring)" />
	<path
		class="coin-star"
		d="M12 7.4 12.94 9.91 15.61 10.03 13.52 11.69 14.23 14.27 12 12.8 9.77 14.27 10.48 11.69 8.39 10.03 11.06 9.91Z"
		stroke-width="0.9"
		stroke-linejoin="round"
		style="fill: var(--coin-star); stroke: var(--coin-rim)"
	/>
	<path
		class="coin-glint"
		d="M6.3 8.6a6.6 6.6 0 0 1 3.6-3.8"
		fill="none"
		stroke-width="1.5"
		stroke-linecap="round"
		opacity="0.85"
		style="stroke: var(--coin-glint)"
	/>
</svg>
