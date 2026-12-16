<script lang="ts">
	import './layout.css';
	import { resolve } from '$app/paths';
	import type { Snippet } from 'svelte';

	let { data, children }: { data: { authenticated: boolean }; children: Snippet } = $props();
</script>

<svelte:head>
	<meta name="theme-color" content="#f4f4f4" />
	<meta name="description" content="plentynights mail" />
</svelte:head>

{#if data.authenticated}
	<div class="min-h-screen">
		<header class="border-b border-line/15 bg-paper">
			<div class="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
				<a href={resolve('/')} class="flex items-baseline gap-2">
					<span class="text-base leading-none font-semibold tracking-tight text-ink">plentynights</span>
					<span class="tabular text-[11px] tracking-wider text-muted uppercase">mail</span>
				</a>
				<form method="POST" action="/logout">
					<button type="submit" class="cursor-pointer border border-line/25 bg-paper px-3 py-1.5 text-xs text-muted hover:bg-wash hover:text-ink">
						Sign out
					</button>
				</form>
			</div>
		</header>
		<main class="mx-auto w-full max-w-5xl px-4 py-6">{@render children()}</main>
	</div>
{:else}
	{@render children()}
{/if}
