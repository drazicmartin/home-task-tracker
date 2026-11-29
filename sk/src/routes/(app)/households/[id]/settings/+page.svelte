<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { CalendarDays, ChevronLeft, Copy, Crown, DoorOpen, Eye, Link, Paintbrush, Plus, Settings, ShieldCheck, ShieldOff, Skull, Trash, TriangleAlert, Users, X } from '@lucide/svelte';
	import * as m from '$lib/paraglide/messages.js';
	import DesignPicker from '$lib/DesignPicker.svelte';
	import { designPreview } from '$lib/designPreview.svelte';
	import { householdDesign, type Design } from '$lib/designs';
	import KindPicker from '$lib/KindPicker.svelte';
	import { householdKind, type HouseholdKind } from '$lib/householdKinds';
	import { KIND_ICONS } from '$lib/kindUi';
	import { householdTimelineDays, TIMELINE_DAY_OPTIONS } from '$lib/timeline';
	import Avatar from '$lib/ui/Avatar.svelte';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	function inviteUrl(code: string): string {
		return `${page.url.origin}/invite/${code}`;
	}

	async function copyInvite(code: string) {
		await navigator.clipboard.writeText(inviteUrl(code));
		toast.success(m.settings_copied());
	}

	let confirmName = $state('');

	const savedKind = $derived(householdKind(data.household));
	let kind = $state<HouseholdKind>('chores');
	// follow the saved value (initial load, after saving, or another household's settings)
	$effect.pre(() => {
		kind = savedKind;
	});
	const KindIcon = $derived(KIND_ICONS[kind]);

	const savedDesign = $derived(householdDesign(data.household));
	let design = $state<Design>('arcade');
	$effect.pre(() => {
		design = savedDesign;
	});
	// try the picked design on the whole app until it's saved (or the page is left)
	$effect(() => {
		designPreview.design = design === savedDesign ? null : design;
	});
	$effect(() => () => {
		designPreview.design = null;
	});

	const savedTimelineDays = $derived(householdTimelineDays(data.household));
	let timelineDays = $state(30);
	$effect.pre(() => {
		timelineDays = savedTimelineDays;
	});

	// who inherits the household if the owner leaves: oldest admin, else oldest
	// other member (same choice as the server's leave action)
	const successor = $derived.by(() => {
		const others = data.members.filter((member) => member.user.id !== data.household.owner);
		return (others.find((member) => data.admins.includes(member.user.id)) ?? others[0])?.user;
	});
	const canLeave = $derived(!data.isOwner || Boolean(successor));
</script>

<div class="mx-auto flex max-w-xl flex-col gap-4">
	<a href="/board" class="btn btn-sm self-start">
		<ChevronLeft class="size-4" strokeWidth={3.5} />{m.back_to_board()}
	</a>
	<PageHeader title={m.settings_title()} eyebrow={data.household.name} icon={Settings} />

	<section class="panel p-4 sm:p-5">
		<h2 class="panel-heading">{m.settings_household_name()}</h2>
		{#if form?.action === 'rename' && form?.message}
			<p class="alert-error mt-3" role="alert"><TriangleAlert class="size-4 shrink-0" strokeWidth={3} />{form.message}</p>
		{/if}
		<form method="post" action="?/rename" use:enhance class="mt-3 flex gap-2">
			<input
				name="name"
				value={data.household.name}
				disabled={!data.canManage}
				aria-label={m.settings_household_name()}
				class="input min-w-0 flex-1"
			/>
			{#if data.canManage}
				<button type="submit" class="btn btn-gold">{m.settings_rename()}</button>
			{/if}
		</form>
	</section>

	<section class="panel p-4 sm:p-5">
		<h2 class="panel-heading"><KindIcon class="size-5" strokeWidth={3} />{m.kind_label()}</h2>
		<p class="mt-1.5 text-sm font-bold text-night-200">{m.settings_kind_hint()}</p>
		{#if form?.action === 'changeKind' && form?.message}
			<p class="alert-error mt-3" role="alert"><TriangleAlert class="size-4 shrink-0" strokeWidth={3} />{form.message}</p>
		{/if}
		<form method="post" action="?/changeKind" use:enhance class="mt-3 flex flex-col gap-3">
			<KindPicker bind:value={kind} disabled={!data.canManage} />
			{#if data.canManage}
				<button type="submit" class="btn btn-gold btn-block" disabled={kind === savedKind}>{m.settings_kind_save()}</button>
			{/if}
		</form>
	</section>

	<section class="panel p-4 sm:p-5">
		<h2 class="panel-heading"><Paintbrush class="size-5" strokeWidth={3} />{m.design_label()}</h2>
		<p class="mt-1.5 text-sm font-bold text-night-200">{m.settings_design_hint()}</p>
		{#if form?.action === 'changeDesign' && form?.message}
			<p class="alert-error mt-3" role="alert"><TriangleAlert class="size-4 shrink-0" strokeWidth={3} />{form.message}</p>
		{/if}
		<form
			method="post"
			action="?/changeDesign"
			use:enhance={() =>
				async ({ result, update }) => {
					await update({ reset: false });
					if (result.type === 'success') toast.success(m.settings_design_saved());
				}}
			class="mt-3 flex flex-col gap-3"
		>
			<DesignPicker bind:value={design} disabled={!data.canManage} />
			{#if data.canManage}
				<div class="sticky bottom-[calc(6.5rem_+_env(safe-area-inset-bottom))] z-10 flex flex-col gap-2">
					{#if design !== savedDesign}
						<p class="chip chip-gold self-center"><Eye class="size-3" strokeWidth={3} />{m.settings_design_previewing()}</p>
					{/if}
					<button type="submit" class="btn btn-gold btn-block" disabled={design === savedDesign}>{m.settings_design_save()}</button>
				</div>
			{/if}
		</form>
	</section>

	<section class="panel p-4 sm:p-5">
		<h2 class="panel-heading"><CalendarDays class="size-5" strokeWidth={3} />{m.settings_timeline_heading()}</h2>
		<p class="mt-1.5 text-sm font-bold text-night-200">{m.settings_timeline_hint()}</p>
		{#if form?.action === 'changeTimelineDays' && form?.message}
			<p class="alert-error mt-3" role="alert"><TriangleAlert class="size-4 shrink-0" strokeWidth={3} />{form.message}</p>
		{/if}
		<form method="post" action="?/changeTimelineDays" use:enhance class="mt-3 flex flex-col gap-3">
			<fieldset class="panel-inset grid grid-cols-5 gap-1 p-1" disabled={!data.canManage}>
				<legend class="sr-only">{m.settings_timeline_heading()}</legend>
				{#each TIMELINE_DAY_OPTIONS as days (days)}
					<label class="segment">
						<input type="radio" name="timeline_days" value={days} bind:group={timelineDays} class="sr-only" />
						{m.settings_timeline_days({ days })}
					</label>
				{/each}
			</fieldset>
			{#if data.canManage}
				<button type="submit" class="btn btn-gold btn-block" disabled={timelineDays === savedTimelineDays}>
					{m.settings_timeline_save()}
				</button>
			{/if}
		</form>
	</section>

	<section class="panel p-4 sm:p-5">
		<h2 class="panel-heading"><Users class="size-5" strokeWidth={3} />{m.settings_members()}</h2>
		{#if data.isOwner}
			<p class="mt-1.5 text-sm font-bold text-night-200">{m.settings_admin_hint()}</p>
		{/if}
		<ul class="mt-3 flex flex-col gap-2">
			{#each data.members as member (member.membershipId)}
				{@const isOwner = member.user.id === data.household.owner}
				{@const isAdmin = !isOwner && data.admins.includes(member.user.id)}
				{@const isMe = member.user.id === data.userId}
				<li class="panel-inset flex flex-wrap items-center gap-x-3 gap-y-2 py-2 pr-2 pl-2.5">
					<Avatar name={member.user.name || member.user.email} seed={member.user.id} class="size-10 text-base" />
					<span class="min-w-0 flex-1">
						<span class="block truncate font-display text-lg leading-tight text-ink">
							{member.user.name || member.user.email}
						</span>
						{#if isOwner}
							<span class="chip chip-gold mt-0.5">
								<Crown class="size-3" strokeWidth={3} fill="currentColor" />{m.settings_owner_tag()}
							</span>
						{:else if isAdmin}
							<span class="chip mt-0.5">
								<ShieldCheck class="size-3" strokeWidth={3} />{m.settings_admin_tag()}
							</span>
						{/if}
					</span>
					<!-- owner: admin toggle + remove; admin: remove (not the owner, not themself).
					     Wraps below the name on narrow screens. -->
					{#if !isOwner && !isMe && data.canManage}
						<div class="ml-auto flex gap-2">
							{#if data.isOwner}
								<form
									method="post"
									action="?/setAdmin"
									use:enhance={() => {
										// read before update() refreshes `isAdmin`
										const wasAdmin = isAdmin;
										const name = member.user.name || member.user.email;
										return async ({ result, update }) => {
											await update();
											if (result.type === 'success') {
												toast.success(wasAdmin ? m.settings_admin_revoked({ name }) : m.settings_admin_granted({ name }));
											}
										};
									}}
								>
									<input type="hidden" name="userId" value={member.user.id} />
									<input type="hidden" name="admin" value={isAdmin ? 'false' : 'true'} />
									<button type="submit" class="btn btn-sm {isAdmin ? '' : 'btn-blue'}">
										{#if isAdmin}
											<ShieldOff class="size-4" strokeWidth={3} />{m.settings_revoke_admin()}
										{:else}
											<ShieldCheck class="size-4" strokeWidth={3} />{m.settings_make_admin()}
										{/if}
									</button>
								</form>
							{/if}
							<form
								method="post"
								action="?/removeMember"
								use:enhance={({ cancel }) => {
									if (!confirm(m.settings_remove_confirm({ name: member.user.name || member.user.email }))) cancel();
								}}
							>
								<input type="hidden" name="membershipId" value={member.membershipId} />
								<button type="submit" class="btn btn-sm btn-red">{m.settings_remove()}</button>
							</form>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
		{#if (form?.action === 'removeMember' || form?.action === 'setAdmin') && form?.message}
			<p class="alert-error mt-3" role="alert"><TriangleAlert class="size-4 shrink-0" strokeWidth={3} />{form.message}</p>
		{/if}
	</section>

	<section class="panel p-4 sm:p-5">
		<div class="flex items-center justify-between gap-3">
			<h2 class="panel-heading"><Link class="size-5" strokeWidth={3} />{m.settings_invitations()}</h2>
			<form method="post" action="?/createInvite" use:enhance>
				<button type="submit" class="btn btn-sm btn-green">
					<Plus class="size-4" strokeWidth={3.5} />{m.settings_new_link()}
				</button>
			</form>
		</div>
		{#if form?.action === 'createInvite' && form?.message}
			<p class="alert-error mt-3" role="alert"><TriangleAlert class="size-4 shrink-0" strokeWidth={3} />{form.message}</p>
		{/if}
		<ul class="mt-3 flex flex-col gap-2">
			{#each data.invites as invite (invite.id)}
				<li class="panel-inset flex flex-col gap-2 p-2.5">
					<code class="truncate rounded-lg bg-night-950/60 px-2.5 py-1.5 text-sm font-bold text-night-100">
						{inviteUrl(invite.code)}
					</code>
					<span class="px-1 text-xs font-extrabold text-night-300">{m.settings_uses({ count: invite.uses_count })}</span>
					<div class="grid grid-cols-2 gap-2">
						<button type="button" onclick={() => copyInvite(invite.code)} class="btn btn-sm btn-blue">
							<Copy class="size-4" strokeWidth={3} />{m.settings_copy()}
						</button>
						<form method="post" action="?/revokeInvite" use:enhance class="contents">
							<input type="hidden" name="inviteId" value={invite.id} />
							<button type="submit" class="btn btn-sm btn-red">
								<X class="size-4" strokeWidth={3.5} />{m.settings_revoke()}
							</button>
						</form>
					</div>
				</li>
			{:else}
				<p class="font-bold text-night-300">{m.settings_no_invites()}</p>
			{/each}
		</ul>
	</section>

	<!-- Danger zone: leave / delete the household -->
	<section class="panel border-rose-500/70 p-4 sm:p-5">
		<h2 class="panel-heading text-rose-300"><Skull class="size-5" strokeWidth={3} />{m.settings_danger_heading()}</h2>

		{#if (form?.action === 'leave' || form?.action === 'deleteHousehold') && form?.message}
			<p class="alert-error mt-3" role="alert"><TriangleAlert class="size-4 shrink-0" strokeWidth={3} />{form.message}</p>
		{/if}

		<div class="panel-inset mt-3 flex flex-col gap-2 p-3">
			<p class="font-display text-lg text-ink">{m.settings_leave_heading()}</p>
			<p class="text-sm font-bold text-night-200">
				{#if !data.isOwner}
					{m.settings_leave_hint()}
				{:else if successor}
					{m.settings_leave_owner_hint({ name: successor.name || successor.email })}
				{:else}
					{m.settings_leave_alone_hint()}
				{/if}
			</p>
			<form
				method="post"
				action="?/leave"
				use:enhance={({ cancel }) => {
					if (!confirm(m.settings_leave_confirm({ household: data.household.name }))) cancel();
				}}
			>
				<button type="submit" class="btn btn-sm btn-red btn-block" disabled={!canLeave}>
					<DoorOpen class="size-4" strokeWidth={3} />{m.settings_leave_button()}
				</button>
			</form>
		</div>

		{#if data.isOwner}
			<form
				method="post"
				action="?/deleteHousehold"
				use:enhance={({ cancel }) => {
					if (!confirm(m.settings_delete_confirm({ household: data.household.name }))) cancel();
				}}
				class="panel-inset mt-3 flex flex-col gap-2 border-dashed border-rose-500/60 p-3"
			>
				<p class="font-display text-lg text-ink">{m.settings_delete_heading()}</p>
				<p class="text-sm font-bold text-night-200">{m.settings_delete_hint()}</p>
				<label class="field">
					<span class="field-label">{m.settings_delete_type_name({ household: data.household.name })}</span>
					<input name="confirmName" bind:value={confirmName} autocomplete="off" class="input" />
				</label>
				<button
					type="submit"
					class="btn btn-sm btn-red btn-block"
					disabled={confirmName.trim() !== data.household.name.trim()}
				>
					<Trash class="size-4" strokeWidth={3} />{m.settings_delete_button()}
				</button>
			</form>
		{/if}
	</section>
</div>

<style>
	/* same look as the leaderboard / stats period toggle */
	.segment {
		display: grid;
		place-items: center;
		min-height: 2.6rem;
		padding: 0.25rem 0.25rem;
		border-radius: 0.75rem;
		border: 3px solid transparent;
		color: var(--color-night-200);
		font-size: 0.8rem;
		font-weight: 900;
		line-height: 1.1;
		text-align: center;
		cursor: pointer;
		transition:
			color 0.15s,
			background 0.15s;
	}
	.segment:hover {
		color: white;
	}
	.segment:has(input:focus-visible) {
		outline: 3px solid var(--color-gold-300);
		outline-offset: 1px;
	}
	.segment:has(input:checked) {
		border-color: var(--color-night-950);
		background: linear-gradient(180deg, var(--color-gold-300), var(--color-gold-500));
		color: var(--color-gold-900);
		box-shadow:
			inset 0 2px 0 rgb(255 255 255 / 0.5),
			inset 0 -3px 0 var(--color-gold-600);
	}
	fieldset:disabled .segment {
		cursor: default;
	}
</style>
