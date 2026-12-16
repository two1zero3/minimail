<script lang="ts">
	import { resolve } from '$app/paths';
	import Button from '../../../lib/components/ui/Button.svelte';
	import Field from '../../../lib/components/ui/Field.svelte';
	import Input from '../../../lib/components/ui/Input.svelte';
	import Notice from '../../../lib/components/ui/Notice.svelte';
	import PageHeader from '../../../lib/components/ui/PageHeader.svelte';
	import Panel from '../../../lib/components/ui/Panel.svelte';
	import Textarea from '../../../lib/components/ui/Textarea.svelte';
	import type { MailInboundMessage, MailThread } from '../../../lib/server/inbox.ts';

	type ThreadView = {
		thread: MailThread | null;
		messages: MailInboundMessage[];
		replyTo: string;
		subject: string;
		configured: boolean;
		mailConfigured: boolean;
	};

	let { data, form }: { data: ThreadView; form?: { message?: string; success?: boolean } } = $props();

	function shortDate(value: string): string {
		return typeof value === 'string' ? value.slice(0, 16).replace('T', ' ') : '';
	}
</script>

<svelte:head><title>{data.thread?.subject ?? 'Thread'} · plentynights mail</title></svelte:head>

<PageHeader title={data.thread?.subject ?? 'Thread not found'} description="Messages are rendered as text. Inbound HTML is never executed.">
	<a href={resolve('/')} class="border border-line/25 bg-paper px-3 py-1.5 text-xs text-muted hover:bg-wash hover:text-ink">← Inbox</a>
</PageHeader>

{#if form?.message}
	<Notice message={form.message} success={form.success} />
{/if}

{#if !data.thread}
	<Notice message="This thread does not exist, or the mail database is not configured." />
{:else}
	<div class="grid gap-4">
		{#each data.messages as message (message.id)}
			<Panel
				title={message.fromName ? `${message.fromName} <${message.fromAddress}>` : message.fromAddress}
				description={`To ${message.toAddress} · ${shortDate(message.receivedAt)}${message.readAt ? '' : ' · unread'}`}
			>
				<div class="grid gap-3">
					<!-- Svelte escapes this interpolation: inbound bodies are TEXT, never markup. -->
					<pre class="m-0 border border-line/10 bg-wash/40 p-3 text-ink">{message.textBody ?? message.htmlBody ?? '(empty body)'}</pre>
					{#if message.textBody === null && message.htmlBody}
						<p class="m-0 text-xs text-muted">HTML source shown as text (no plain-text part was supplied).</p>
					{/if}
					<div class="flex flex-wrap gap-3 text-xs text-muted">
						<a href={resolve('/thread/[id]/raw', { id: message.id })} class="text-ink underline underline-offset-2 hover:text-accent">
							Original message
						</a>
						{#each message.attachments as attachment, index (`${message.id}:${index}:${attachment.r2Key}`)}
							<a
								href={resolve('/thread/[id]/attachment/[n]', { id: message.id, n: String(index) })}
								class="text-ink underline underline-offset-2 hover:text-accent"
							>
								{attachment.filename}
							</a>
						{/each}
					</div>
				</div>
			</Panel>
		{/each}

		<Panel title="Reply" description="Sent through the mail worker with the API key held only by this Worker.">
			{#if !data.mailConfigured}
				<Notice message="Mail sending is not configured: configure the mail API URL and key on the Worker." />
			{/if}
			<form method="POST" action="?/reply" class="grid gap-3">
				<input type="hidden" name="id" value={data.thread.id} />
				<div class="grid gap-3 sm:grid-cols-2">
					<Field label="To" for="reply-to">
						<Input id="reply-to" name="to" type="email" required value={data.replyTo} />
					</Field>
					<Field label="Subject" for="reply-subject">
						<Input id="reply-subject" name="subject" required value={data.subject} />
					</Field>
				</div>
				<Field label="Message" for="reply-body">
					<Textarea id="reply-body" name="body" rows={8} required />
				</Field>
				<div>
					<Button variant="primary" disabled={!data.mailConfigured}>Send reply</Button>
				</div>
			</form>
		</Panel>
	</div>
{/if}
