<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PathnameWithSearchOrHash } from '$app/types';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import Badge from '../lib/components/ui/Badge.svelte';
	import EmptyState from '../lib/components/ui/EmptyState.svelte';
	import Notice from '../lib/components/ui/Notice.svelte';
	import PageHeader from '../lib/components/ui/PageHeader.svelte';
	import Panel from '../lib/components/ui/Panel.svelte';
	import Table from '../lib/components/ui/Table.svelte';
	import { CELL, ROW } from '../lib/components/ui/control.ts';
	import type { MailThread } from '../lib/server/inbox.ts';

	type InboxView = {
		threads: MailThread[];
		mailboxes: string[];
		mailbox: string;
		archived: boolean;
		nextCursor: string | null;
		configured: boolean;
	};

	let { data }: { data: InboxView } = $props();

	const HEAD = [
		{ label: 'State' },
		{ label: 'Subject' },
		{ label: 'From' },
		{ label: 'Messages', align: 'right' as const },
		{ label: 'Updated' }
	];

	function query(overrides: Record<string, string | null>): PathnameWithSearchOrHash {
		const params = new SvelteURLSearchParams();
		if (data.mailbox) params.set('mailbox', data.mailbox);
		if (data.archived) params.set('archived', 'archived');
		for (const [key, value] of Object.entries(overrides)) {
			if (value === null) params.delete(key);
			else params.set(key, value);
		}
		const search = params.toString();
		return (search ? `/?${search}` : '/') as PathnameWithSearchOrHash;
	}

	function shortDate(value: string): string {
		return typeof value === 'string' ? value.slice(0, 16).replace('T', ' ') : '';
	}
</script>

<svelte:head><title>Inbox · plentynights mail</title></svelte:head>

<PageHeader title="Inbox" description="Threads from the mail worker. Newest first.">
	<a
		href={resolve(query({ archived: data.archived ? null : 'archived', cursor: null }))}
		class="border border-line/25 bg-paper px-3 py-1.5 text-xs text-muted hover:bg-wash hover:text-ink"
	>
		{data.archived ? 'Back to inbox' : 'View archive'}
	</a>
</PageHeader>

{#if !data.configured}
	<Notice message="Mail database is not configured on this Worker." />
{/if}

<Panel title="Filters" description="Mailbox and archive filters are applied by the D1 query, not in the browser.">
	<form method="GET" class="flex flex-wrap items-end gap-3">
		<div class="grid gap-1">
			<label for="mailbox" class="text-xs font-medium text-muted">Mailbox</label>
			<select
				id="mailbox"
				name="mailbox"
				class="w-56 border border-line/25 bg-paper px-2 py-1.5 text-sm text-ink"
			>
				<option value="">All mailboxes</option>
				{#each data.mailboxes as mailbox (mailbox)}
					<option value={mailbox} selected={mailbox === data.mailbox}>{mailbox}</option>
				{/each}
			</select>
		</div>
		{#if data.archived}<input type="hidden" name="archived" value="archived" />{/if}
		<button type="submit" class="cursor-pointer border border-ink bg-ink px-3 py-1.5 text-sm text-paper">Apply</button>
	</form>
</Panel>

<div class="mt-4">
	{#if data.threads.length === 0}
		<EmptyState
			title={data.archived ? 'Archive is empty' : 'No threads yet'}
			description="Threads appear here once the inbound mail worker receives a message."
		/>
	{:else}
		<Panel>
			<Table head={HEAD} caption="Mail threads">
				{#each data.threads as thread (thread.id)}
					<tr class={ROW}>
						<td class={CELL}>
							{#if thread.unreadCount > 0}
								<Badge tone="warn">{thread.unreadCount} new</Badge>
							{:else}
								<span class="text-xs text-muted">read</span>
							{/if}
						</td>
						<td class={CELL}>
							<a href={resolve('/thread/[id]', { id: thread.id })} class="font-medium text-ink hover:text-accent">
								{thread.subject ?? '(no subject)'}
							</a>
							<span class="tabular mt-0.5 block text-[11px] text-muted">{thread.mailbox}</span>
						</td>
						<td class={CELL}>{thread.counterParty}</td>
						<td class="tabular {CELL}">{thread.messageCount}</td>
						<td class="tabular {CELL}">{shortDate(thread.lastMessageAt)}</td>
					</tr>
				{/each}
			</Table>
			{#if data.nextCursor}
				<div class="border-t border-line/10 px-3 py-3 text-right">
					<a
						href={resolve(query({ cursor: data.nextCursor }))}
						class="border border-line/25 bg-paper px-3 py-1.5 text-xs text-muted hover:bg-wash hover:text-ink"
					>
						Older threads →
					</a>
				</div>
			{/if}
		</Panel>
	{/if}
</div>
