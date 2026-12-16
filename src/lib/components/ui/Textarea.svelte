<script lang="ts">
	import type { HTMLTextareaAttributes } from 'svelte/elements';
	import { CONTROL } from './control';

	let { class: className = '', rows = 4, ...rest }: HTMLTextareaAttributes = $props();
</script>

<textarea {rows} class="{CONTROL} {className}" {...rest}></textarea>
