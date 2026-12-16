<script lang="ts">
	import { deserialize, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { navigating } from '$app/state';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { Dialog } from 'bits-ui';
	import { toast } from 'svelte-sonner';
	import { Check, Flame, Hand, Minus, Pencil, Plus, Scale, SearchX, SkipForward, Sparkles, Swords } from '@lucide/svelte';
	import DailyGoal from '$lib/DailyGoal.svelte';
	import QuestFilterBar from '$lib/QuestFilterBar.svelte';
	import QuestTimeline from '$lib/QuestTimeline.svelte';
	import { emptyFilters, filterQuests, isFiltering, type QuestFilters } from '$lib/questFilters';
	import { questStatus, urgencyHue, type QuestStatus } from '$lib/scoring';
	import { formatPoints } from '$lib/game';
	import { equalSplit, fromCents, isEqualSplit, rescaleSplit, shiftShare, toCents } from '$lib/split';
	import * as m from '$lib/paraglide/messages.js';
	import Avatar from '$lib/ui/Avatar.svelte';
	import Coin from '$lib/ui/Coin.svelte';
	import EmptyState from '$lib/ui/EmptyState.svelte';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import RewardBurst from '$lib/ui/RewardBurst.svelte';
	import type { ActionData, PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let dialogOpen = $state(false);
	let selectedTask = $state<PageData['tasks'][number] | null>(null);
	let selectedUserIds = $state<string[]>([]);
	let score = $state(0);
	// each selected member's part of the reward, in hundredths of a point
	let shares = $state<Record<string, number>>({});
	// set once someone moves points around, so a reward change keeps the proportions
	let customSplit = $state(false);
	let submitting = $state(false);
	let skipping = $state(false);
	let burst = $state<{ id: number; points: string } | null>(null);
	let burstTimer: ReturnType<typeof setTimeout> | undefined;

	const statusLabels: Record<QuestStatus, () => string> = {
		ok: m.dashboard_health_ok,
		dueSoon: m.dashboard_health_due_soon,
		overdue: m.dashboard_health_overdue
	};
	const unitLabels: Record<string, () => string> = {
		day: m.unit_day,
		week: m.unit_week,
		month: m.unit_month,
		year: m.unit_year
	};

	// Search/filters live only in this browser tab: sessionStorage keeps them
	// while hopping to a quest's edit page and back, and is optional (private
	// mode, blocked storage) so every access is guarded.
	const FILTERS_KEY = 'board-filters';
	function loadFilters(): QuestFilters {
		try {
			const saved = sessionStorage.getItem(FILTERS_KEY);
			if (saved) return { ...emptyFilters(), ...JSON.parse(saved) };
		} catch {
			// ignore unreadable / unavailable storage
		}
		return emptyFilters();
	}
	// SSR and hydration render unfiltered; saved filters are applied right after.
	let filters = $state<QuestFilters>(emptyFilters());
	let filtersRestored = $state(false);
	$effect(() => {
		filters = loadFilters();
		filtersRestored = true;
	});
	$effect(() => {
		const snapshot = JSON.stringify(filters); // read first so every field is tracked
		if (!filtersRestored) return;
		try {
			sessionStorage.setItem(FILTERS_KEY, snapshot);
		} catch {
			// ignore
		}
	});
	const visibleTasks = $derived(filterQuests(data.tasks, filters));

	// Only the first quest cards are put on the page; more are added as the
	// end of the list scrolls into view. A household with hundreds of quests
	// otherwise builds every card (forms, icons, animations) up front.
	// Search and filters still run over every quest. The count belongs to the
	// filters it was reached with, so changing them starts again from the top.
	const PAGE_SIZE = 20;
	const RENDER_KEY = 'board-render-limit';
	const filterKey = $derived(JSON.stringify(filters));
	let rendered = $state({ key: '', count: PAGE_SIZE });
	const renderLimit = $derived(rendered.key === filterKey ? rendered.count : PAGE_SIZE);
	const renderedTasks = $derived(visibleTasks.slice(0, renderLimit));
	const hasMore = $derived(renderLimit < visibleTasks.length);

	function showMore() {
		rendered = { key: filterKey, count: renderLimit + PAGE_SIZE };
		try {
			sessionStorage.setItem(RENDER_KEY, JSON.stringify(rendered));
		} catch {
			// ignore
		}
	}

	// Coming back with the browser's back button: put back as many cards as
	// were shown, so the restored scroll position lands on the same quest.
	$effect(() => {
		if (untrack(() => navigating.type) !== 'popstate') return;
		try {
			const saved = JSON.parse(sessionStorage.getItem(RENDER_KEY) ?? 'null');
			if (saved && typeof saved.key === 'string' && Number.isFinite(saved.count)) {
				rendered = { key: saved.key, count: Math.max(PAGE_SIZE, saved.count) };
			}
		} catch {
			// ignore unreadable / unavailable storage
		}
	});
	// Any change of search/filters/sort forgets the count, so going back to
	// earlier filters also starts from the first cards. Declared after the
	// restore above, which it must not undo.
	$effect(() => {
		const key = filterKey;
		untrack(() => {
			if (rendered.key && rendered.key !== key) rendered = { key: '', count: PAGE_SIZE };
		});
	});

	// Watches an element at the end of the list; re-created after every batch
	// (see the {#key} below) so a screen tall enough to show it again right
	// away keeps loading until the page can scroll.
	const loadMoreWhenVisible: Attachment<HTMLElement> = (node) => {
		if (typeof IntersectionObserver === 'undefined') return;
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					observer.disconnect();
					showMore();
				}
			},
			{ rootMargin: '0px 0px 600px 0px' }
		);
		observer.observe(node);
		return () => observer.disconnect();
	};

	// neutral violet tint for on-demand quests, outside the green -> red urgency scale
	const ON_DEMAND_HUE = 265;

	const overdueCount = $derived(data.tasks.filter((t) => questStatus(t.todoPercentage) === 'overdue').length);
	// in the household's member order, whatever order they were tapped in
	const selectedMembers = $derived(data.members.filter((member) => selectedUserIds.includes(member.id)));
	const shareOf = (userId: string) => shares[userId] ?? 0;
	const evenSplit = $derived(isEqualSplit(selectedMembers.map((member) => shareOf(member.id))));

	function setShares(values: number[]) {
		shares = Object.fromEntries(selectedMembers.map((member, i) => [member.id, values[i] ?? 0]));
	}

	// Recomputes the split after the party or the reward changed.
	function resplit() {
		const total = toCents(score);
		const current = selectedMembers.map((member) => shareOf(member.id));
		setShares(customSplit ? rescaleSplit(current, total) : equalSplit(total, selectedMembers.length));
	}

	function openTask(task: PageData['tasks'][number]) {
		selectedTask = task;
		selectedUserIds = [];
		score = task.score;
		shares = {};
		customSplit = false;
		dialogOpen = true;
	}

	function toggleMember(userId: string) {
		selectedUserIds = selectedUserIds.includes(userId)
			? selectedUserIds.filter((id) => id !== userId)
			: [...selectedUserIds, userId];
		// a new party starts from an even split
		customSplit = false;
		resplit();
	}

	function adjustScore(delta: number) {
		if (!selectedTask) return;
		score = Math.min(Math.max(score + delta, 0), selectedTask.score + 2);
		resplit();
	}

	function shiftMember(index: number, direction: 1 | -1) {
		setShares(shiftShare(selectedMembers.map((member) => shareOf(member.id)), index, direction));
		customSplit = !isEqualSplit(selectedMembers.map((member) => shareOf(member.id)));
	}

	function resetSplit() {
		customSplit = false;
		resplit();
	}

	function celebrate(points: number) {
		clearTimeout(burstTimer);
		burst = { id: Date.now(), points: formatPoints(points) };
		burstTimer = setTimeout(() => (burst = null), 2000);
		navigator.vibrate?.([25, 40, 25]);
	}

	const submitResult: SubmitFunction = () => {
		submitting = true;
		const claimed = score;
		return async ({ result, update }) => {
			submitting = false;
			const data = result.type === 'success' || result.type === 'failure' ? (result.data as ActionData) : undefined;
			if (result.type === 'failure' || result.type === 'error') {
				toast.error(data?.message ?? m.generic_error());
			} else {
				toast.success(data?.message ?? m.generic_saved());
				dialogOpen = false;
				celebrate(claimed);
			}
			await update();
		};
	};

	// Used both by the card's quick action and by the completion sheet.
	const submitSkip = (taskName: string): SubmitFunction => () => {
		skipping = true;
		return async ({ result, update }) => {
			skipping = false;
			if (result.type === 'success' && result.data?.skipped) {
				const { taskId, previous } = result.data.skipped as { taskId: string; previous: string };
				dialogOpen = false;
				toast.success(m.board_skip_done({ name: taskName }), {
					action: { label: m.board_skip_undo(), onClick: () => undoSkip(taskId, previous) }
				});
			} else {
				const data = result.type === 'failure' ? (result.data as ActionData) : undefined;
				toast.error(data?.message ?? m.generic_error());
			}
			await update();
		};
	};

	async function undoSkip(taskId: string, previous: string) {
		const body = new FormData();
		body.set('task_id', taskId);
		body.set('previous', previous);
		try {
			const response = await fetch('?/task_unskip', {
				method: 'POST',
				body,
				headers: { 'x-sveltekit-action': 'true' }
			});
			const result = deserialize(await response.text());
			if (result.type !== 'success') throw new Error('undo failed');
			toast.success(m.board_skip_undone());
		} catch {
			toast.error(m.generic_error());
		}
		await invalidateAll();
	}
</script>

<div class="flex flex-col gap-4">
	<PageHeader title={m.board_title()} eyebrow={data.activeHousehold?.name} icon={Swords}>
		{#snippet actions()}
			<a href="/board/tasks/new" class="btn btn-gold btn-sm" aria-label={m.board_new_task()}>
				<Plus class="size-5" strokeWidth={3.5} />
				<span class="hidden sm:inline">{m.board_new_task()}</span>
			</a>
		{/snippet}
	</PageHeader>

	{#if data.goal}
		<DailyGoal
			goal={data.goal}
			members={data.members}
			cyclePoints={data.cyclePoints}
			recentPoints={data.recentPoints}
			userId={data.user?.id}
			folded={data.folded.includes('goal')}
		/>
	{/if}

	{#if data.tasks.length > 0 || data.timeline.length > 0}
		<QuestTimeline events={data.timeline} days={data.timelineDays} folded={data.folded.includes('timeline')} />
	{/if}

	{#if data.tasks.length === 0}
		<EmptyState icon={Swords} message={m.board_empty()}>
			<a href="/board/tasks/new" class="btn btn-gold">
				<Plus class="size-5" strokeWidth={3.5} />
				{m.board_new_task()}
			</a>
		</EmptyState>
	{:else}
		<div>
			{#if overdueCount > 0}
				<span class="chip chip-overdue"><Flame class="size-3.5" strokeWidth={3} />{m.board_overdue_count({ count: overdueCount })}</span>
			{:else}
				<span class="chip chip-ok"><Check class="size-3.5" strokeWidth={3.5} />{m.board_all_clear()}</span>
			{/if}
		</div>

		<QuestFilterBar bind:filters shown={visibleTasks.length} total={data.tasks.length} />

		{#if visibleTasks.length === 0 && isFiltering(filters)}
			<EmptyState icon={SearchX} message={m.filter_no_match()}>
				<button type="button" class="btn" onclick={() => (filters = { ...emptyFilters(), sort: filters.sort })}>
					{m.filter_reset()}
				</button>
			</EmptyState>
		{/if}

		<!-- one column on phones; cards need ~340px, so two columns only from md -->
		<ul class="grid grid-cols-1 gap-3 md:grid-cols-2">
			{#each renderedTasks as task, i (task.id)}
				{@const status = questStatus(task.todoPercentage)}
				<li
					class="quest animate-rise"
					data-status={task.onDemand ? 'onDemand' : status}
					style="--hue: {task.onDemand ? ON_DEMAND_HUE : urgencyHue(task.todoPercentage)}; animation-delay: {Math.min(i % PAGE_SIZE, 12) * 35}ms"
				>
					<button type="button" class="quest-main" onclick={() => openTask(task)}>
						<span class="quest-emblem text-outline font-display" aria-hidden="true">
							{[...task.name.trim()][0]?.toUpperCase() ?? '?'}
							{#if status === 'overdue'}
								<span class="quest-alert">!</span>
							{/if}
						</span>

						<span class="flex min-w-0 flex-1 flex-col gap-1.5">
							<span class="quest-name">{task.name}</span>
							<span class="flex flex-wrap items-center gap-x-2 gap-y-1">
								{#if task.onDemand}
									<span class="chip chip-onDemand"><Hand class="size-3" strokeWidth={3} />{m.board_on_demand()}</span>
								{:else}
									<span class="chip chip-{status}">{statusLabels[status]()}</span>
									{#if task.skipped}
										<span class="chip chip-skipped"><SkipForward class="size-3" strokeWidth={3} />{m.board_skipped()}</span>
									{/if}
									<span class="text-xs font-extrabold text-night-300">
										{m.board_recurrence({ frequency: task.frequency, unit: unitLabels[task.unit]?.() ?? task.unit })}
									</span>
								{/if}
							</span>
							{#if !task.onDemand}
								<span class="meter mt-0.5 {status === 'overdue' ? 'meter-striped' : ''}" aria-hidden="true">
									<span class="meter-fill" style="width: {Math.min(100, Math.max(0, task.todoPercentage))}%"></span>
								</span>
							{/if}
						</span>

						<span class="flex shrink-0 flex-col items-center gap-0.5 pl-1">
							<Coin class="size-8" />
							<span class="text-outline font-display text-xl leading-none text-gold-200" aria-hidden="true">
								{task.score}
							</span>
							<span class="sr-only">{m.board_pts({ score: task.score })}</span>
						</span>
					</button>

					<span class="quest-tools">
						<a href="/board/tasks/{task.id}/edit" class="quest-tool" aria-label={m.board_edit_aria({ name: task.name })}>
							<Pencil class="size-4" strokeWidth={3} />
						</a>
						{#if !task.onDemand}
							<form method="post" action="?/task_skip" use:enhance={submitSkip(task.name)} class="quest-tool-form">
								<input type="hidden" name="task_id" value={task.id} />
								<button
									type="submit"
									class="quest-tool"
									disabled={skipping}
									title={m.board_skip()}
									aria-label={m.board_skip_aria({ name: task.name })}
								>
									<SkipForward class="size-4" strokeWidth={3} />
								</button>
							</form>
						{/if}
					</span>
				</li>
			{/each}
		</ul>

		{#if hasMore}
			{#key renderLimit}
				<div class="flex justify-center" {@attach loadMoreWhenVisible}>
					<button type="button" class="btn btn-sm" onclick={showMore}>
						{m.board_show_more({ shown: renderLimit, total: visibleTasks.length })}
					</button>
				</div>
			{/key}
		{/if}
	{/if}
</div>

{#if burst}
	{#key burst.id}
		<RewardBurst points={burst.points} label={m.board_dialog_ribbon()} />
	{/key}
{/if}

<Dialog.Root bind:open={dialogOpen}>
	<Dialog.Portal>
		<Dialog.Overlay class="overlay" />
		<Dialog.Content class="panel sheet">
			{#if selectedTask}
				<div class="flex flex-col items-center gap-3 text-center">
					<span class="ribbon"><Sparkles class="size-4" strokeWidth={3} />{m.board_dialog_ribbon()}</span>
					<Dialog.Title class="text-outline font-display text-2xl leading-tight break-words text-ink">
						{selectedTask.name}
					</Dialog.Title>
				</div>

				<form method="post" action="?/task_done" use:enhance={submitResult} class="mt-5 flex flex-col gap-5">
					<input type="hidden" name="task_id" value={selectedTask.id} />
					<input type="hidden" name="score" value={score} />

					<fieldset>
						<legend class="field-label mb-2.5">{m.board_dialog_who()}</legend>
						<div class="grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-2.5">
							{#each data.members as member (member.id)}
								{@const selected = selectedUserIds.includes(member.id)}
								<label class="hero" data-selected={selected}>
									<input
										type="checkbox"
										class="sr-only"
										checked={selected}
										onchange={() => toggleMember(member.id)}
									/>
									{#if selected}
										<input type="hidden" name="user_ids" value={member.id} />
										<input type="hidden" name="user_names" value={member.name || member.email} />
										<input type="hidden" name="user_scores" value={fromCents(shareOf(member.id))} />
									{/if}
									<Avatar name={member.name || member.email} seed={member.id} class="size-12 text-lg" />
									<span class="hero-name">{member.name || member.email}</span>
									<span class="hero-check" aria-hidden="true"><Check class="size-3.5" strokeWidth={4} /></span>
								</label>
							{/each}
						</div>
					</fieldset>

					<div class="panel-inset flex flex-col items-center gap-2 px-3 py-3">
						<span class="field-label">{m.board_dialog_reward()}</span>
						<div class="flex items-center gap-4">
							<button
								type="button"
								onclick={() => adjustScore(-1)}
								disabled={score <= 0}
								aria-label={m.board_score_down()}
								class="btn btn-icon btn-red"
							>
								<Minus class="size-5" strokeWidth={4} />
							</button>
							<span class="flex min-w-24 items-center justify-center gap-1.5">
								<Coin class="size-9" />
								<span class="text-outline font-display text-4xl text-gold-200 tabular-nums" aria-live="polite">
									{score}
								</span>
							</span>
							<button
								type="button"
								onclick={() => adjustScore(1)}
								disabled={score >= selectedTask.score + 2}
								aria-label={m.board_score_up()}
								class="btn btn-icon btn-green"
							>
								<Plus class="size-5" strokeWidth={4} />
							</button>
						</div>
						{#if selectedMembers.length > 1 && evenSplit}
							<p class="text-sm font-extrabold text-night-200">
								{m.board_split_each({ score: formatPoints(fromCents(shareOf(selectedMembers[0].id))) })}
							</p>
						{/if}
					</div>

					{#if selectedMembers.length > 1}
						{@const total = toCents(score)}
						<div class="flex flex-col gap-2" role="group" aria-labelledby="split-title">
							<div class="flex min-h-7 items-center justify-between gap-2">
								<span id="split-title" class="field-label">{m.board_split_title()}</span>
								{#if !evenSplit}
									<button type="button" class="split-reset" onclick={resetSplit}>
										<Scale class="size-3.5" strokeWidth={3} />
										{m.board_split_even()}
									</button>
								{/if}
							</div>
							<ul class="flex flex-col gap-2">
								{#each selectedMembers as member, i (member.id)}
									{@const share = shareOf(member.id)}
									{@const name = member.name || member.email}
									<li class="split-row">
										<Avatar {name} seed={member.id} class="size-9 shrink-0 text-sm" />
										<span class="flex min-w-0 flex-1 flex-col gap-1">
											<span class="truncate text-sm font-black">{name}</span>
											<span class="meter split-meter" aria-hidden="true">
												<span class="meter-fill" style="width: {total > 0 ? (share / total) * 100 : 0}%"></span>
											</span>
										</span>
										<button
											type="button"
											class="btn btn-icon btn-sm btn-red"
											onclick={() => shiftMember(i, -1)}
											disabled={share <= 0}
											aria-label={m.board_split_less({ name })}
										>
											<Minus class="size-4" strokeWidth={4} />
										</button>
										<span
											class="text-outline min-w-12 text-center font-display text-xl text-gold-200 tabular-nums"
											aria-live="polite"
										>
											{formatPoints(fromCents(share))}
										</span>
										<button
											type="button"
											class="btn btn-icon btn-sm btn-green"
											onclick={() => shiftMember(i, 1)}
											disabled={share >= total}
											aria-label={m.board_split_more({ name })}
										>
											<Plus class="size-4" strokeWidth={4} />
										</button>
									</li>
								{/each}
							</ul>
							<p class="text-center text-xs font-bold text-night-300">{m.board_split_hint()}</p>
						</div>
					{/if}

					<div class="grid grid-cols-[auto_1fr] gap-3">
						<Dialog.Close type="button" class="btn">{m.board_cancel()}</Dialog.Close>
						<button
							type="submit"
							disabled={selectedUserIds.length === 0 || submitting}
							class="btn btn-green shine"
						>
							<Check class="size-5" strokeWidth={4} />
							{m.board_validate()}
						</button>
					</div>
				</form>

				{#if !selectedTask.onDemand}
					<form
						method="post"
						action="?/task_skip"
						use:enhance={submitSkip(selectedTask.name)}
						class="mt-4 flex flex-col items-center gap-1 border-t-2 border-night-950/60 pt-3 text-center"
					>
						<input type="hidden" name="task_id" value={selectedTask.id} />
						<button type="submit" disabled={skipping || submitting} class="skip-btn">
							<SkipForward class="size-4" strokeWidth={3} />
							{m.board_skip()}
						</button>
						<p class="text-xs font-bold text-night-300">{m.board_skip_hint()}</p>
					</form>
				{/if}
			{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<style>
	/* Quest card: the whole left part is the "complete" button, the narrow
	 * right column is the edit link. Tinted from the left by urgency hue. */
	.quest {
		position: relative;
		display: flex;
		min-width: 0;
		align-items: stretch;
		border-radius: 1.25rem;
		border: 3px solid var(--color-night-950);
		background:
			linear-gradient(100deg, hsl(var(--hue) 75% 45% / 0.38), transparent 55%),
			linear-gradient(180deg, var(--color-night-700), var(--color-night-800));
		box-shadow:
			inset 0 2px 0 rgb(255 255 255 / 0.12),
			inset 0 -3px 0 rgb(0 0 0 / 0.25),
			0 4px 0 var(--color-night-950);
		transition:
			transform 80ms ease-out,
			box-shadow 80ms ease-out;
	}
	.quest:has(.quest-main:active) {
		transform: translateY(3px);
		box-shadow:
			inset 0 2px 0 rgb(255 255 255 / 0.12),
			inset 0 -3px 0 rgb(0 0 0 / 0.25),
			0 1px 0 var(--color-night-950);
	}
	/* Overdue quests pulse a red ring to draw the eye. */
	.quest[data-status='overdue']::after {
		content: '';
		position: absolute;
		inset: -3px;
		border-radius: inherit;
		pointer-events: none;
		animation: ring 1.6s ease-out infinite;
	}
	@keyframes ring {
		from {
			box-shadow: 0 0 0 0 rgb(244 63 94 / 0.6);
		}
		to {
			box-shadow: 0 0 0 8px rgb(244 63 94 / 0);
		}
	}

	.quest-main {
		display: flex;
		flex: 1;
		min-width: 0;
		align-items: center;
		gap: 0.85rem;
		padding: 0.85rem 0.6rem 0.85rem 0.85rem;
		border-radius: 1.05rem 0 0 1.05rem;
		text-align: left;
		cursor: pointer;
	}
	.quest-main:hover .quest-emblem {
		transform: rotate(-6deg) scale(1.05);
	}
	.quest-main:focus-visible {
		outline-offset: -3px;
	}

	.quest-emblem {
		position: relative;
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 3.25rem;
		height: 3.25rem;
		border-radius: 1rem;
		border: 3px solid var(--color-night-950);
		background: linear-gradient(180deg, hsl(var(--hue) 80% 60%), hsl(var(--hue) 70% 38%));
		font-size: 1.6rem;
		line-height: 1;
		color: white;
		box-shadow:
			inset 0 3px 0 rgb(255 255 255 / 0.35),
			inset 0 -4px 0 hsl(var(--hue) 70% 24%),
			0 3px 0 var(--color-night-950);
		transition: transform 0.2s cubic-bezier(0.2, 1.5, 0.4, 1);
	}
	.quest-alert {
		position: absolute;
		top: -0.65rem;
		right: -0.65rem;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 999px;
		border: 2.5px solid var(--color-night-950);
		background: var(--color-gold-400);
		color: var(--color-gold-900);
		font-size: 1rem;
		text-shadow: none;
		animation: bob 0.9s ease-in-out infinite;
	}

	.quest-name {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		font-family: var(--font-display);
		font-size: 1.15rem;
		line-height: 1.15;
		color: white;
		overflow-wrap: anywhere;
	}

	.quest .meter-fill {
		--fill: linear-gradient(90deg, hsl(var(--hue) 80% 42%), hsl(var(--hue) 90% 58%));
	}

	/* Right column: edit (top) and skip this round (bottom) stacked. */
	.quest-tools {
		display: flex;
		flex-direction: column;
		flex-shrink: 0;
		width: 3rem;
		border-left: 3px solid var(--color-night-950);
		border-radius: 0 1.05rem 1.05rem 0;
		overflow: hidden;
		background: rgb(11 7 32 / 0.3);
	}
	.quest-tool {
		display: grid;
		flex: 1;
		place-items: center;
		color: var(--color-night-300);
		transition:
			color 0.15s,
			background 0.15s;
	}
	.quest-tools > * + * {
		border-top: 3px solid var(--color-night-950);
	}
	.quest-tool-form {
		display: flex;
		flex: 1;
	}
	.quest-tool-form .quest-tool {
		width: 100%;
		cursor: pointer;
	}
	.quest-tool:hover:not(:disabled) {
		color: white;
		background: rgb(11 7 32 / 0.5);
	}
	.quest-tool:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.quest-tool:focus-visible {
		outline-offset: -3px;
	}

	/* Small phones (e.g. 320px wide): tighten the card so the status chip and
	 * reward still fit next to each other. */
	@media (max-width: 359px) {
		.quest-main {
			gap: 0.7rem;
			padding: 0.75rem 0.5rem 0.75rem 0.7rem;
		}
		.quest-emblem {
			width: 2.75rem;
			height: 2.75rem;
			font-size: 1.35rem;
		}
		.quest-name {
			font-size: 1.05rem;
		}
		.quest-tools {
			width: 2.6rem;
		}
	}

	/* Secondary "skip this round" action under the completion form */
	.skip-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.75rem;
		padding: 0.5rem 1rem;
		border-radius: 999px;
		font-weight: 900;
		color: var(--color-night-200);
		cursor: pointer;
		transition:
			color 0.15s,
			background 0.15s;
	}
	.skip-btn:hover:not(:disabled) {
		color: white;
		background: rgb(11 7 32 / 0.5);
	}
	.skip-btn:disabled {
		opacity: 0.5;
		cursor: default;
	}

	/* Per-member split of the reward, under the reward counter */
	.split-row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		border: 3px solid var(--color-night-950);
		background: rgb(11 7 32 / 0.4);
	}
	.split-meter {
		height: 0.55rem;
	}
	.split-meter .meter-fill {
		--fill: linear-gradient(90deg, var(--color-gold-500), var(--color-gold-300));
		transition-duration: 0.25s;
	}
	.split-reset {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.25rem 0.6rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 900;
		color: var(--color-night-200);
		cursor: pointer;
		transition:
			color 0.15s,
			background 0.15s;
	}
	.split-reset:hover {
		color: white;
		background: rgb(11 7 32 / 0.5);
	}

	/* Party picker tiles in the completion sheet */
	.hero {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.45rem;
		padding: 0.8rem 0.4rem 0.65rem;
		border-radius: 1rem;
		border: 3px solid var(--color-night-950);
		background: rgb(11 7 32 / 0.4);
		cursor: pointer;
		user-select: none;
		transition:
			transform 0.15s cubic-bezier(0.2, 1.5, 0.4, 1),
			background 0.15s,
			border-color 0.15s;
	}
	.hero:hover {
		background: rgb(11 7 32 / 0.6);
	}
	.hero:has(input:focus-visible) {
		outline: 3px solid var(--color-gold-300);
		outline-offset: 2px;
	}
	.hero[data-selected='true'] {
		transform: translateY(-3px);
		border-color: #4fdc83;
		background: linear-gradient(180deg, rgb(79 220 131 / 0.32), rgb(23 154 72 / 0.32));
		box-shadow: 0 4px 0 var(--color-night-950);
	}
	.hero-name {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.85rem;
		font-weight: 900;
	}
	.hero-check {
		position: absolute;
		top: -0.55rem;
		right: -0.55rem;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		border: 2.5px solid var(--color-night-950);
		background: #4fdc83;
		color: var(--color-night-950);
		transform: scale(0);
		transition: transform 0.2s cubic-bezier(0.2, 1.6, 0.4, 1);
	}
	.hero[data-selected='true'] .hero-check {
		transform: scale(1);
	}
</style>
