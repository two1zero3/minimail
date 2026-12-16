<script lang="ts">
	import Button from '../../lib/components/ui/Button.svelte';
	import Field from '../../lib/components/ui/Field.svelte';
	import Input from '../../lib/components/ui/Input.svelte';
	import Notice from '../../lib/components/ui/Notice.svelte';

	let { form }: { form?: { message?: string } } = $props();
</script>

<svelte:head><title>Sign in · plentynights mail</title></svelte:head>

<div class="grid min-h-screen place-items-center bg-admin px-4 py-12">
	<div class="w-full max-w-[340px]">
		<div class="mb-6 text-center">
			<p class="m-0 text-xl leading-none font-semibold tracking-tight text-ink">plentynights</p>
			<p class="tabular m-0 mt-1.5 text-[11px] tracking-wider text-muted uppercase">mail</p>
		</div>
		<form method="POST" class="grid gap-4 border border-line/15 bg-paper p-6">
			{#if form?.message}<Notice message={form.message} />{/if}
			<Field label="Password" for="password">
				<Input
					id="password"
					name="password"
					type="password"
					required
					autocomplete="current-password"
					autofocus
					placeholder="••••••••"
				/>
			</Field>
			<Button variant="primary" class="w-full">Sign in</Button>
		</form>
	</div>
</div>
