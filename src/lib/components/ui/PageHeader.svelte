<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		description,
		actions,
		children
	}: {
		title: string;
		description?: string;
		actions?: Snippet;
		children?: Snippet;
	} = $props();
</script>

<!-- The one heading on a page. Fraunces is the voice face and appears in exactly
     two places in the admin: this word and the sidebar mark. Everything else is
     Inter (UI) or Plex Mono (data). -->
<div class="mb-6 flex flex-wrap items-end justify-between gap-4">
	<div class="grid gap-1">
		<h1 class="m-0 text-2xl leading-tight font-semibold tracking-tight text-ink">{title}</h1>
		{#if description}<p class="m-0 max-w-[var(--measure)] text-sm text-muted">{description}</p>{/if}
		{#if children}{@render children()}{/if}
	</div>
	{#if actions}<div class="flex flex-wrap items-center gap-2">{@render actions()}</div>{/if}
</div>
