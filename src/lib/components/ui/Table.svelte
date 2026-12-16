<script lang="ts">
	import type { Snippet } from 'svelte';

	type Column = { label: string; align?: 'left' | 'right' };

	let { head, caption, children }: { head: Column[]; caption?: string; children?: Snippet } = $props();

	/**
	 * Dense table shell. Header cells are the only uppercase text in the app: a
	 * column label is a label, and the case change is what separates the header
	 * from the data without a fill or a second rule weight.
	 *
	 * Rows are the caller's (`ROW` from `./control`) because a row's markup
	 * differs per page; the shell exists so the table, the header and the column
	 * alignment are decided once.
	 */
	const ALIGN: Record<'left' | 'right', string> = { left: 'text-left', right: 'text-right' };
</script>

<div class="overflow-x-auto">
	<table class="w-full border-collapse">
		{#if caption}<caption class="sr-only">{caption}</caption>{/if}
		<thead>
			<tr class="border-b border-line/20">
				<!-- Keyed by index: `head` is a fixed, ordered column list, and two
				     columns may legitimately share a label (two "Total" columns for two
				     currencies), which a label key would turn into a runtime crash. -->
				{#each head as column, i (i)}
					<th
						scope="col"
						class="px-3 py-2 text-xs font-medium tracking-wider text-muted uppercase {ALIGN[
							column.align ?? 'left'
						]}"
					>
						{column.label}
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{@render children?.()}
		</tbody>
	</table>
</div>
