<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Notice from '../lib/components/ui/Notice.svelte';
</script>

<svelte:head><title>{page.status} · plentynights mail</title></svelte:head>

<div class="mx-auto w-full max-w-xl px-4 py-12">
	<Notice message={page.error?.message ?? 'Request failed'} />
	<a href={resolve('/')} class="mt-4 inline-block text-sm text-ink underline underline-offset-2 hover:text-accent">Back to inbox</a>
</div>
