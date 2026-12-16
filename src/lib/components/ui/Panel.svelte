<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		description,
		actions,
		children
	}: {
		title?: string;
		description?: string;
		actions?: Snippet;
		children?: Snippet;
	} = $props();
</script>

<!-- A bordered paper surface. The header is separated by a hairline rather than
     a shadow, because the house style has no shadows and a shadow here would be
     the only one in the app. -->
<section class="border border-line/15 bg-paper">
	{#if title || actions}
		<header class="flex flex-wrap items-center justify-between gap-3 border-b border-line/15 px-4 py-3">
			<div class="grid gap-0.5">
				{#if title}<h2 class="m-0 text-sm font-semibold text-ink">{title}</h2>{/if}
				{#if description}<p class="m-0 text-xs text-muted">{description}</p>{/if}
			</div>
			{#if actions}<div class="flex flex-wrap items-center gap-2">{@render actions()}</div>{/if}
		</header>
	{/if}
	<div class="p-4">
		{@render children?.()}
	</div>
</section>
