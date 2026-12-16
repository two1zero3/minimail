<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
	type Size = 'sm' | 'md';

	let {
		variant = 'secondary',
		size = 'md',
		type = 'submit',
		class: className = '',
		children,
		...rest
	}: HTMLButtonAttributes & {
		variant?: Variant;
		size?: Size;
		children?: Snippet;
	} = $props();

	/**
	 * Square, hairline, no shadow. `primary` is ink-filled because it is the one
	 * action on a screen; `danger` is the only place `--bad` is allowed to draw a
	 * border, and it never fills. The accent is absent on purpose — tokens.css
	 * reserves it for link hover, the active drop label, progress and the focus
	 * ring, so a button is not one of its jobs.
	 */
	const VARIANTS: Record<Variant, string> = {
		primary: 'border border-ink bg-ink text-paper hover:bg-ink/85',
		secondary: 'border border-line/25 bg-paper text-ink hover:bg-wash',
		ghost: 'border border-transparent text-muted hover:bg-wash hover:text-ink',
		danger: 'border border-bad/30 bg-paper text-bad hover:bg-bad/5'
	};

	const SIZES: Record<Size, string> = {
		sm: 'px-2 py-1 text-xs',
		md: 'px-3 py-1.5 text-sm'
	};
</script>

<button
	{type}
	class="inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap font-medium
		transition-colors duration-[var(--motion-fast)] disabled:cursor-not-allowed disabled:opacity-50
		{VARIANTS[variant]} {SIZES[size]} {className}"
	{...rest}
>
	{@render children?.()}
</button>
