<script lang="ts">
	import type { Snippet } from 'svelte';
	import { ChevronDown, type LucideIcon } from '@lucide/svelte';

	/**
	 * Title row of a foldable panel: the whole row is the toggle button (a
	 * disclosure, with aria-expanded), and `summary` stays visible next to the
	 * title whether the panel is folded or not.
	 */
	let {
		icon: Icon,
		title,
		folded,
		controls,
		ontoggle,
		summary
	}: {
		icon: LucideIcon;
		title: string;
		folded: boolean;
		/** id of the panel body this button shows and hides */
		controls: string;
		ontoggle: () => void;
		summary?: Snippet;
	} = $props();
</script>

<h2>
	<button type="button" class="fold-toggle" aria-expanded={!folded} aria-controls={controls} onclick={ontoggle}>
		<!-- the summary sits next to the title when there's room, under it otherwise -->
		<span class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
			<span class="panel-heading min-w-0"><Icon class="size-5 shrink-0" strokeWidth={3} />{title}</span>
			{@render summary?.()}
		</span>
		<span class="chevron" data-folded={folded} aria-hidden="true">
			<ChevronDown class="size-4" strokeWidth={3.5} />
		</span>
	</button>
</h2>

<style>
	.fold-toggle {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: 2rem;
		text-align: left;
		cursor: pointer;
		border-radius: 0.75rem;
	}
	.fold-toggle:focus-visible {
		outline-offset: 3px;
	}
	.chevron {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 999px;
		border: 2px solid var(--color-night-950);
		background: rgb(11 7 32 / 0.45);
		color: var(--color-night-200);
		transition:
			transform 0.2s ease-out,
			color 0.15s;
	}
	.chevron[data-folded='true'] {
		transform: rotate(-90deg);
	}
	.fold-toggle:hover .chevron {
		color: white;
	}
</style>
