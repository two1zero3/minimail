<script lang="ts">
	import type { Snippet } from 'svelte';

	type Tone = 'neutral' | 'ok' | 'warn' | 'bad';

	let { tone = 'neutral', children }: { tone?: Tone; children?: Snippet } = $props();

	/**
	 * State is carried by `--ok` / `--warn` / `--bad` and never by the accent, so
	 * a status stays distinguishable in greyscale and does not compete with the
	 * one accent on the page. A dot plus a word, not a filled pill: at this size a
	 * solid background reads as a button.
	 */
	const TONES: Record<Tone, { dot: string; text: string }> = {
		neutral: { dot: 'bg-muted', text: 'text-muted' },
		ok: { dot: 'bg-ok', text: 'text-ok' },
		warn: { dot: 'bg-warn', text: 'text-warn' },
		bad: { dot: 'bg-bad', text: 'text-bad' }
	};
</script>

<span class="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap {TONES[tone].text}">
	<span class="size-1.5 shrink-0 {TONES[tone].dot}" aria-hidden="true"></span>
	{@render children?.()}
</span>
