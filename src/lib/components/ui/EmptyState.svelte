<script lang="ts">
	import type { Snippet } from 'svelte';

	let { title, description, children }: { title: string; description?: string; children?: Snippet } = $props();
</script>

<!-- Empty is a state, not an accident: it says what would be here and offers the
     one action that would fill it. The old pages rendered nothing at all, which
     reads as a broken page rather than an empty one. -->
<div class="grid place-items-center gap-2 border border-dashed border-line/25 px-6 py-12 text-center">
	<p class="m-0 text-sm font-medium text-ink">{title}</p>
	{#if description}<p class="m-0 max-w-[40ch] text-xs text-muted">{description}</p>{/if}
	{#if children}<div class="mt-2">{@render children()}</div>{/if}
</div>
