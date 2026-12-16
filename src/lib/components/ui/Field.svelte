<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		label,
		for: htmlFor,
		hint,
		children
	}: {
		label: string;
		for?: string;
		hint?: string;
		children?: Snippet;
	} = $props();
</script>

<!-- Label above the control, hint below. The hint is always rendered (with an
     empty string when absent) so a column of fields keeps one rhythm instead of
     collapsing rows of different heights. -->
<div class="grid gap-1">
	<label for={htmlFor} class="text-xs font-medium text-muted">{label}</label>
	{@render children?.()}
	{#if hint}<p class="m-0 text-xs text-muted/80">{hint}</p>{/if}
</div>
