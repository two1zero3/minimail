<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { CONTROL } from './control';

	let { class: className = '', ...rest }: HTMLInputAttributes = $props();
</script>

<input class="{CONTROL} {className}" {...rest} />
