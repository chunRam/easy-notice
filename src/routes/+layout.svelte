<script lang="ts">
	import '../app.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<title>쉬운안내 · 안내문을 쉬운 말로</title>
	<meta
		name="description"
		content="안내문 사진을 올리면 무슨 내용이고 무엇을 해야 하는지 쉬운 한국어나 모국어로 알려주고 읽어줍니다."
	/>
</svelte:head>

{@render children()}
