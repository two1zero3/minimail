<script lang="ts">
	let { message, success }: { message?: string; success?: boolean } = $props();

	/**
	 * The form-action result banner. Every page used to render its own
	 * `<p class="mt-4 border border-slate-200 p-4">` and every one of them showed a
	 * failure and a success in the same grey, so "Saved" and "That slug is already
	 * in use" looked identical. The tone comes from the action's own `success`
	 * flag — `fail()` never sets it, so a failure is always `bad`.
	 */
	let tone = $derived(success ? 'border-ok/30 bg-ok/5 text-ok' : 'border-bad/30 bg-bad/5 text-bad');
</script>

{#if message}
	<p role={success ? 'status' : 'alert'} class="m-0 mb-4 border px-3 py-2 text-sm whitespace-pre-wrap {tone}">
		{message}
	</p>
{/if}
