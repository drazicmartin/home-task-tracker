<script lang="ts">
	import { Check, Target } from '@lucide/svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { DailyGoal } from '$lib/dailyGoal';
	import { formatPoints } from '$lib/game';
	import Avatar from '$lib/ui/Avatar.svelte';
	import Coin from '$lib/ui/Coin.svelte';

	let {
		goal,
		members,
		cyclePoints,
		recentPoints,
		userId
	}: {
		goal: DailyGoal;
		members: { id: string; name?: string; email?: string }[];
		/** each member's points over the last `goal.cycleDays` (UTC) days */
		cyclePoints: Record<string, number>;
		/** completions of the last couple of days, to add up the viewer's local "today" */
		recentPoints: { user: string; score: number; at: string }[];
		userId?: string;
	} = $props();

	// Today is the viewer's local calendar day, which the server can't know:
	// the counts fill in after mount (the meters start empty).
	let mounted = $state(false);
	$effect(() => {
		mounted = true;
	});

	const todayPoints = $derived.by(() => {
		const totals: Record<string, number> = {};
		if (!mounted) return totals;
		const start = new Date();
		start.setHours(0, 0, 0, 0);
		for (const record of recentPoints) {
			if (Date.parse(record.at) < start.getTime()) continue;
			totals[record.user] = Math.round(((totals[record.user] ?? 0) + record.score) * 100) / 100;
		}
		return totals;
	});

	const showCycle = $derived(goal.cycleDays > 1);
	const percent = (done: number, target: number) => (target > 0 ? Math.min(100, (done / target) * 100) : 100);
</script>

<section class="panel flex flex-col gap-3 px-3.5 py-3.5" aria-labelledby="goal-heading">
	<div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
		<h2 id="goal-heading" class="panel-heading">
			<Target class="size-5" strokeWidth={3} />
			{m.goal_heading()}
		</h2>
		<span class="flex items-center gap-1.5 font-display text-lg leading-none text-gold-200">
			<Coin class="size-5" />
			{m.goal_per_day({ points: formatPoints(goal.perMemberDaily) })}
		</span>
	</div>

	<p class="text-xs font-bold text-night-300">
		{#if showCycle}
			{m.goal_explain({
				total: formatPoints(goal.householdCycle),
				days: goal.cycleDays,
				each: formatPoints(goal.perMemberCycle)
			})}
		{:else}
			{m.goal_explain_daily({ total: formatPoints(goal.householdDaily) })}
		{/if}
	</p>

	<ul class="flex flex-col gap-2">
		{#each members as member (member.id)}
			{@const name = member.name || member.email || '?'}
			{@const today = todayPoints[member.id] ?? 0}
			{@const cycle = cyclePoints[member.id] ?? 0}
			{@const todayDone = today >= goal.perMemberDaily}
			{@const cycleDone = cycle >= goal.perMemberCycle}
			<li class="goal-row">
				<Avatar {name} seed={member.id} class="size-10 shrink-0 text-base" />
				<div class="flex min-w-0 flex-1 flex-col gap-1.5">
					<div class="flex items-center gap-2">
						<span class="min-w-0 flex-1 truncate text-sm font-black" class:text-gold-200={member.id === userId}>
							{name}
						</span>
						{#if todayDone}
							<span class="chip chip-ok" title={m.goal_reached()}>
								<Check class="size-3" strokeWidth={4} /><span class="sr-only">{m.goal_reached()}</span>
							</span>
						{/if}
					</div>

					<div class="goal-line">
						<span class="goal-label">{m.goal_today()}</span>
						<span
							class="meter goal-meter flex-1"
							class:goal-met={todayDone}
							role="progressbar"
							aria-label={m.goal_today_aria({ name, done: formatPoints(today), goal: formatPoints(goal.perMemberDaily) })}
							aria-valuemin={0}
							aria-valuemax={goal.perMemberDaily}
							aria-valuenow={today}
						>
							<span class="meter-fill" style="width: {percent(today, goal.perMemberDaily)}%"></span>
						</span>
						<span class="goal-count">
							{m.goal_progress({ done: formatPoints(today), goal: formatPoints(goal.perMemberDaily) })}
						</span>
					</div>

					{#if showCycle}
						<div class="goal-line">
							<span class="goal-label">{m.goal_cycle({ days: goal.cycleDays })}</span>
							<span
								class="meter goal-meter goal-meter-thin flex-1"
								class:goal-met={cycleDone}
								role="progressbar"
								aria-label={m.goal_cycle_aria({
									name,
									done: formatPoints(cycle),
									goal: formatPoints(goal.perMemberCycle),
									days: goal.cycleDays
								})}
								aria-valuemin={0}
								aria-valuemax={goal.perMemberCycle}
								aria-valuenow={cycle}
							>
								<span class="meter-fill" style="width: {percent(cycle, goal.perMemberCycle)}%"></span>
							</span>
							<span class="goal-count">
								{m.goal_progress({ done: formatPoints(cycle), goal: formatPoints(goal.perMemberCycle) })}
							</span>
						</div>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
</section>

<style>
	.goal-row {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.5rem 0.6rem;
		border-radius: 1rem;
		border: 3px solid var(--color-night-950);
		background: rgb(11 7 32 / 0.4);
	}
	.goal-line {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.goal-label {
		flex-shrink: 0;
		width: 6.5rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.7rem;
		font-weight: 900;
		color: var(--color-night-300);
	}
	.goal-count {
		flex-shrink: 0;
		min-width: 4.5rem;
		text-align: right;
		font-size: 0.75rem;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		color: var(--color-night-100);
	}
	.goal-meter {
		height: 0.65rem;
	}
	.goal-meter-thin {
		height: 0.5rem;
	}
	.goal-meter .meter-fill {
		--fill: linear-gradient(90deg, var(--color-gold-500), var(--color-gold-300));
	}
	.goal-meter.goal-met .meter-fill {
		--fill: linear-gradient(90deg, #179a48, #4fdc83);
	}

	@media (max-width: 359px) {
		.goal-label {
			width: 4.5rem;
		}
		.goal-count {
			min-width: 3.75rem;
		}
	}
</style>
