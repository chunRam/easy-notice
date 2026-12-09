<script lang="ts">
	// 버튼 옆에 붙는 작은 그림들. 글자를 읽기 어려운 사람도 그림으로 알아볼 수 있게 합니다.
	type Name =
		| 'camera'
		| 'photo'
		| 'speaker'
		| 'stop'
		| 'text'
		| 'send'
		| 'alert'
		| 'check'
		| 'calendar'
		| 'share';

	let { name }: { name: Name } = $props();

	const PATHS: Record<Name, string> = {
		camera:
			'M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Zm8 2.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
		photo: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm0 12 5-5 3.5 3.5L15 13l5 4M8.5 9.5h.01',
		speaker: 'M4 10v4h3l5 4V6l-5 4H4Zm11.5-1.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12',
		stop: 'M7 7h10v10H7z',
		text: 'M4 18 9 6l5 12M5.7 14h6.6M15.5 18l3-7 3 7M16.4 16h4.2',
		send: 'M4 12h14m-6-6 6 6-6 6',
		alert: 'M12 4 2.5 20h19L12 4Zm0 6v5m0 2.5h.01',
		check: 'm5 12.5 4.5 4.5L19 7.5',
		calendar: 'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Zm-1 5h16M8 4v4m8-4v4',
		share: 'M12 15V4m0 0L8 8m4-4 4 4M5 12v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6'
	};
</script>

<svg
	viewBox="0 0 24 24"
	width="1.4em"
	height="1.4em"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	<path d={PATHS[name]} />
</svg>

<style>
	svg {
		flex: none;
	}
</style>
