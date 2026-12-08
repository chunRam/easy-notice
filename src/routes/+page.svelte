<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Icon from '#lib/Icon.svelte';
	import { MODES, STRINGS } from '#lib/i18n.ts';
	import { toJpegDataUrl } from '#lib/image.ts';
	import { hasVoice, speak, speechSupported, stopSpeaking } from '#lib/speech.ts';
	import type { ErrorCode, Explanation, Mode, QA } from '#lib/types.ts';

	// ── 화면 상태 ─────────────────────────────────────────────
	let mode = $state<Mode>('easy-ko');
	let largeText = $state(false);
	/** 줄여서 준비해 둔 사진 (없으면 null) */
	let image = $state<string | null>(null);
	let view = $state<'home' | 'loading' | 'result'>('home');
	let error = $state<ErrorCode | null>(null);
	let result = $state<Explanation | null>(null);

	let canSpeak = $state(false);
	let speaking = $state(false);
	let voiceMissing = $state(false);

	let question = $state('');
	let asking = $state(false);
	let askError = $state<ErrorCode | null>(null);
	let answers = $state<QA[]>([]);

	let resultHeading = $state<HTMLElement>();

	const t = $derived(STRINGS[mode]);
	const modeInfo = $derived(MODES.find((item) => item.id === mode) ?? MODES[0]);

	onMount(() => {
		canSpeak = speechSupported();
		largeText = localStorage.getItem('largeText') === '1';
		const saved = localStorage.getItem('mode');
		if (MODES.some((item) => item.id === saved)) mode = saved as Mode;
		// 화면을 떠나면 읽던 소리를 멈춥니다.
		return () => stopSpeaking();
	});

	// 글씨 크기와 언어 설정을 문서 전체에 반영합니다.
	$effect(() => {
		document.documentElement.classList.toggle('large', largeText);
		document.documentElement.lang = modeInfo.htmlLang;
	});

	function toggleLargeText() {
		largeText = !largeText;
		localStorage.setItem('largeText', largeText ? '1' : '0');
	}

	function chooseMode(next: Mode) {
		mode = next;
		localStorage.setItem('mode', next);
	}

	// ── 사진 준비 ─────────────────────────────────────────────
	async function onFileChosen(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = ''; // 같은 사진을 다시 골라도 반응하도록 비웁니다.
		if (file) await prepareImage(file);
	}

	async function prepareImage(source: Blob | string) {
		error = null;
		try {
			image = await toJpegDataUrl(source);
		} catch {
			image = null;
			error = 'bad_image';
		}
	}

	// ── 안내문 설명 요청 ───────────────────────────────────────
	async function explain() {
		if (!image) return;
		error = null;
		view = 'loading';
		try {
			const response = await fetch('/api/explain', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ image, mode })
			});
			const data = await response.json().catch(() => ({}));
			if (!response.ok || !data.result) {
				throw new RequestError(data.error);
			}
			result = data.result as Explanation;
			answers = [];
			question = '';
			askError = null;
			view = 'result';
			await tick();
			window.scrollTo({ top: 0 });
			resultHeading?.focus();
		} catch (cause) {
			error = cause instanceof RequestError ? cause.code : 'busy';
			view = 'home';
		}
	}

	class RequestError extends Error {
		code: ErrorCode;
		constructor(code: unknown) {
			super('request failed');
			this.code = code === 'setup' || code === 'busy' || code === 'bad_image' ? code : 'failed';
		}
	}

	function startOver() {
		stopSpeaking();
		speaking = false;
		voiceMissing = false;
		result = null;
		image = null;
		answers = [];
		error = null;
		view = 'home';
		window.scrollTo({ top: 0 });
	}

	// ── 소리로 듣기 ───────────────────────────────────────────
	function toggleSpeech() {
		if (speaking) {
			stopSpeaking();
			speaking = false;
			return;
		}
		if (!result) return;
		if (!hasVoice(modeInfo.speech)) {
			voiceMissing = true;
			return;
		}
		voiceMissing = false;
		speaking = true;
		// 쉬운 한국어는 조금 천천히 읽습니다.
		speak(readAloudText(result), modeInfo.speech, mode === 'easy-ko' ? 0.9 : 1, () => {
			speaking = false;
		});
	}

	/** 화면에 보이는 순서대로 읽을 글을 만듭니다. */
	function readAloudText(data: Explanation): string[] {
		const lines = [data.title, data.summary];
		if (data.todos.length > 0) {
			lines.push(t.todo);
			data.todos.forEach((todo, index) => {
				lines.push(`${index + 1}. ${todo.what}${todo.when ? ` ${t.deadline}: ${todo.when}` : ''}`);
			});
		}
		if (data.facts.length > 0) {
			lines.push(t.facts);
			data.facts.forEach((fact) => lines.push(`${fact.label}: ${fact.value}`));
		}
		if (data.consequence) lines.push(t.consequence, data.consequence);
		if (data.contact) lines.push(t.contact, data.contact);
		if (data.caution) lines.push(t.caution, data.caution);
		return lines;
	}

	// ── 더 물어보기 ───────────────────────────────────────────
	async function ask(text: string) {
		const asked = text.trim();
		if (!asked || asking || !result) return;
		asking = true;
		askError = null;
		try {
			const response = await fetch('/api/ask', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					mode,
					source_text: result.source_text,
					question: asked,
					history: answers
				})
			});
			const data = await response.json().catch(() => ({}));
			if (!response.ok || !data.answer) {
				throw new RequestError(data.error);
			}
			answers.push({ q: asked, a: data.answer });
			// 답을 기다리는 동안 새로 적은 글은 지우지 않습니다.
			if (question.trim() === asked) question = '';
		} catch (cause) {
			askError = cause instanceof RequestError ? cause.code : 'busy';
		} finally {
			asking = false;
		}
	}

	/** 글 속의 전화번호를 찾아, 누르면 바로 전화를 걸 수 있는 조각으로 나눕니다. */
	function splitPhones(text: string): { text: string; phone: boolean }[] {
		return text
			.split(/(\d{2,4}-\d{3,4}-\d{4}|1\d{3}-\d{4})/)
			.map((part, index) => ({ text: part, phone: index % 2 === 1 }))
			.filter((part) => part.text);
	}

	function onAskSubmit(event: SubmitEvent) {
		event.preventDefault();
		ask(question);
	}
</script>

<div class="page">
	<header class="top">
		<div class="brand">
			<img src="/icon.svg" alt="" width="44" height="44" />
			<div>
				<p class="name" lang="ko">쉬운안내</p>
				<p class="tagline">{t.tagline}</p>
			</div>
		</div>
		<button class="btn size-toggle" type="button" aria-pressed={largeText} onclick={toggleLargeText}>
			<Icon name="text" />
			<span>{t.textSize}</span>
		</button>
	</header>

	<main>
		{#if view === 'home'}
			{#if error}
				<p class="notice danger" role="alert">
					<Icon name="alert" />
					<span>{t.errors[error]}</span>
				</p>
			{/if}

			<section class="step" aria-labelledby="step-mode">
				<h2 id="step-mode"><span class="num" aria-hidden="true">1</span>{t.stepMode}</h2>
				<div class="modes">
					{#each MODES as item (item.id)}
						<button
							class="btn mode"
							type="button"
							lang={item.htmlLang}
							aria-pressed={mode === item.id}
							onclick={() => chooseMode(item.id)}
						>
							<span>{item.label}</span>
							{#if mode === item.id}<span class="picked"><Icon name="check" /></span>{/if}
						</button>
					{/each}
				</div>
			</section>

			<section class="step" aria-labelledby="step-photo">
				<h2 id="step-photo"><span class="num" aria-hidden="true">2</span>{t.stepPhoto}</h2>

				{#if image}
					<figure class="preview">
						<img src={image} alt={t.photoReady} />
						<figcaption>
							<Icon name="check" />
							<span>{t.photoReady}</span>
						</figcaption>
					</figure>
					<button class="btn quiet block" type="button" onclick={() => (image = null)}>
						{t.changePhoto}
					</button>
				{:else}
					<div class="pickers">
						<label class="btn picker">
							<Icon name="camera" />
							<span>{t.takePhoto}</span>
							<input
								class="visually-hidden"
								type="file"
								accept="image/*"
								capture="environment"
								onchange={onFileChosen}
							/>
						</label>
						<label class="btn picker">
							<Icon name="photo" />
							<span>{t.pickPhoto}</span>
							<input class="visually-hidden" type="file" accept="image/*" onchange={onFileChosen} />
						</label>
					</div>
					<button class="btn quiet block" type="button" onclick={() => prepareImage('/sample-notice.svg')}>
						{t.trySample}
					</button>
				{/if}
			</section>

			<button class="btn primary block" type="button" disabled={!image} onclick={explain}>
				{t.explain}
			</button>
		{:else if view === 'loading'}
			<section class="loading" role="status" aria-live="polite">
				{#if image}<img src={image} alt="" />{/if}
				<div class="spinner" aria-hidden="true"></div>
				<p class="loading-title">{t.reading}</p>
				<p class="muted">{t.readingHint}</p>
			</section>
		{:else if result}
			{#if !result.readable}
				<section class="card">
					<h2 bind:this={resultHeading} tabindex="-1">{t.unreadable}</h2>
					<p>{result.problem}</p>
				</section>
			{:else}
				{#if canSpeak}
					<button class="btn listen block" type="button" aria-pressed={speaking} onclick={toggleSpeech}>
						<Icon name={speaking ? 'stop' : 'speaker'} />
						<span>{speaking ? t.stop : t.listen}</span>
					</button>
					{#if voiceMissing}
						<p class="notice warn" role="alert">
							<Icon name="alert" />
							<span>{t.noVoice}</span>
						</p>
					{/if}
				{/if}

				{#if result.caution}
					<section class="notice warn stacked" aria-labelledby="h-caution">
						<h2 id="h-caution"><Icon name="alert" />{t.caution}</h2>
						<p>{result.caution}</p>
					</section>
				{/if}

				<section class="card lead" aria-labelledby="h-what">
					<h2 id="h-what" class="label" bind:this={resultHeading} tabindex="-1">{t.what}</h2>
					<p class="title">{result.title}</p>
					{#if result.summary}<p>{result.summary}</p>{/if}
				</section>

				<section class="card" aria-labelledby="h-todo">
					<h2 id="h-todo">{t.todo}</h2>
					{#if result.todos.length > 0}
						<ol class="todos">
							{#each result.todos as todo, index (index)}
								<li>
									<span class="num" aria-hidden="true">{index + 1}</span>
									<div>
										<p class="todo-what">{todo.what}</p>
										{#if todo.when}
											<p class="when"><span>{t.deadline}</span> {todo.when}</p>
										{/if}
									</div>
								</li>
							{/each}
						</ol>
					{:else}
						<p>{t.noTodo}</p>
					{/if}
				</section>

				{#if result.facts.length > 0}
					<section class="card" aria-labelledby="h-facts">
						<h2 id="h-facts">{t.facts}</h2>
						<dl class="facts">
							{#each result.facts as fact, index (index)}
								<div>
									<dt>{fact.label}</dt>
									<dd>{fact.value}</dd>
								</div>
							{/each}
						</dl>
					</section>
				{/if}

				{#if result.consequence}
					<section class="card" aria-labelledby="h-consequence">
						<h2 id="h-consequence">{t.consequence}</h2>
						<p>{result.consequence}</p>
					</section>
				{/if}

				{#if result.glossary.length > 0}
					<section class="card" aria-labelledby="h-glossary">
						<h2 id="h-glossary">{t.glossary}</h2>
						<dl class="glossary">
							{#each result.glossary as entry, index (index)}
								<div>
									<dt lang="ko">{entry.term}</dt>
									<dd>{entry.meaning}</dd>
								</div>
							{/each}
						</dl>
					</section>
				{/if}

				{#if result.contact}
					<section class="card" aria-labelledby="h-contact">
						<h2 id="h-contact">{t.contact}</h2>
						<p class="contact">
							{#each splitPhones(result.contact) as part, index (index)}
								{#if part.phone}<a href="tel:{part.text}">{part.text}</a>{:else}{part.text}{/if}
							{/each}
						</p>
					</section>
				{/if}

				{#if result.source_text}
					<details class="card original">
						<summary>{t.original}</summary>
						<p lang="ko">{result.source_text}</p>
					</details>

					<section class="card ask" aria-labelledby="h-ask">
						<h2 id="h-ask">{t.askTitle}</h2>
						<p class="muted">{t.askHint}</p>

						{#if answers.length > 0}
							<ul class="answers" aria-live="polite">
								{#each answers as item, index (index)}
									<li>
										<p class="q">{item.q}</p>
										<p class="a">{item.a}</p>
									</li>
								{/each}
							</ul>
						{/if}

						<div class="suggestions">
							{#each t.suggestions as suggestion (suggestion)}
								<button class="chip" type="button" disabled={asking} onclick={() => ask(suggestion)}>
									{suggestion}
								</button>
							{/each}
						</div>

						<form onsubmit={onAskSubmit}>
							<label class="visually-hidden" for="question">{t.askPlaceholder}</label>
							<input
								id="question"
								type="text"
								maxlength="300"
								autocomplete="off"
								placeholder={t.askPlaceholder}
								bind:value={question}
							/>
							<button class="btn primary" type="submit" disabled={asking || !question.trim()}>
								<Icon name="send" />
								<span>{t.send}</span>
							</button>
						</form>

						{#if asking}
							<p class="muted" role="status">{t.answering}…</p>
						{/if}
						{#if askError}
							<p class="notice danger" role="alert">
								<Icon name="alert" />
								<span>{t.errors[askError]}</span>
							</p>
						{/if}
					</section>
				{/if}
			{/if}

			<button class="btn block" type="button" onclick={startOver}>{t.another}</button>
		{/if}
	</main>

	<footer>
		<p>{t.privacy}</p>
		<p>{t.disclaimer}</p>
	</footer>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
		max-width: 40rem;
		min-height: 100dvh;
		margin: 0 auto;
		padding: 1rem 1rem calc(1.5rem + env(safe-area-inset-bottom));
	}

	/* ── 머리말 ── */
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.brand {
		display: flex;
		flex: 1 1 14rem;
		align-items: center;
		gap: 0.75rem;
	}
	.brand img {
		flex: none;
		border-radius: 12px;
	}
	.name {
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1.2;
	}
	.tagline {
		color: var(--muted);
		font-size: 0.85rem;
		line-height: 1.35;
	}
	.size-toggle {
		min-height: 2.8rem;
		padding: 0.4rem 0.8rem;
		font-size: 0.85rem;
	}
	.size-toggle[aria-pressed='true'] {
		border-color: var(--primary);
		background: var(--primary-soft);
		color: var(--primary-dark);
	}

	main {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 1rem;
	}

	h2 {
		font-size: 1.15rem;
		line-height: 1.35;
	}
	.muted {
		color: var(--muted);
	}

	/* ── 첫 화면: 단계 ── */
	.step,
	.card {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 1.1rem;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: var(--shadow);
	}
	.step h2 {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.num {
		display: inline-grid;
		flex: none;
		place-items: center;
		width: 1.8rem;
		height: 1.8rem;
		border-radius: 50%;
		background: var(--primary);
		color: #fff;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1;
	}

	.modes {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr));
		gap: 0.6rem;
	}
	.mode {
		position: relative;
	}
	.mode[aria-pressed='true'] {
		border-color: var(--primary);
		background: var(--primary-soft);
		color: var(--primary-dark);
	}
	/* 고른 버튼의 오른쪽 위 모서리에 붙는 체크 표시 */
	.picked {
		position: absolute;
		top: -0.55rem;
		right: -0.45rem;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: var(--primary);
		color: #fff;
		font-size: 0.75rem;
	}

	.pickers {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr));
		gap: 0.6rem;
	}
	.picker {
		position: relative;
		flex-direction: column;
		min-height: 6.5rem;
		border-style: dashed;
		border-color: var(--primary);
		color: var(--primary-dark);
		font-size: 1.1rem;
	}
	.picker:focus-within {
		outline: 3px solid #1a73e8;
		outline-offset: 2px;
	}

	.preview {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		margin: 0;
	}
	.preview img {
		width: 100%;
		max-height: 22rem;
		border: 1px solid var(--line);
		border-radius: 12px;
		background: #fff;
		object-fit: contain;
	}
	.preview figcaption {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		color: var(--primary-dark);
		font-weight: 700;
	}

	/* ── 알림 띠 ── */
	.notice {
		display: flex;
		align-items: flex-start;
		gap: 0.6rem;
		padding: 0.9rem 1rem;
		border-radius: var(--radius);
		font-weight: 600;
	}
	.notice.danger {
		background: var(--danger-bg);
		color: var(--danger-ink);
	}
	.notice.warn {
		background: var(--warn-bg);
		color: var(--warn-ink);
	}
	.notice.stacked {
		flex-direction: column;
		gap: 0.3rem;
	}
	.notice h2 {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}

	/* ── 읽는 중 ── */
	.loading {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.6rem;
		padding: 2rem 1rem;
		text-align: center;
	}
	.loading img {
		width: 9rem;
		max-height: 12rem;
		border: 1px solid var(--line);
		border-radius: 12px;
		background: #fff;
		object-fit: cover;
		object-position: top;
		opacity: 0.8;
	}
	.loading-title {
		font-size: 1.3rem;
		font-weight: 800;
	}
	.spinner {
		width: 2.6rem;
		height: 2.6rem;
		margin-top: 0.6rem;
		border: 0.3rem solid var(--primary-soft);
		border-top-color: var(--primary);
		border-radius: 50%;
		animation: spin 0.9s linear infinite;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	/* ── 결과 ── */
	.listen {
		border-color: var(--primary);
		color: var(--primary-dark);
		font-size: 1.1rem;
	}
	.listen[aria-pressed='true'] {
		background: var(--primary-soft);
	}

	.card h2:focus {
		outline: none;
	}
	.card.lead {
		border-color: var(--primary);
		background: var(--primary-soft);
	}
	.label {
		color: var(--primary-dark);
		font-size: 0.95rem;
	}
	.title {
		font-size: 1.4rem;
		font-weight: 800;
		line-height: 1.4;
	}

	.todos {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
	}
	.todos li {
		display: flex;
		gap: 0.7rem;
	}
	.todos .num {
		margin-top: 0.15rem;
	}
	.todo-what {
		font-size: 1.1rem;
		font-weight: 700;
	}
	.when {
		display: inline-block;
		margin-top: 0.35rem;
		padding: 0.15rem 0.6rem;
		border-radius: 8px;
		background: var(--warn-bg);
		color: var(--warn-ink);
		font-weight: 700;
	}
	.when span {
		font-weight: 600;
	}

	.facts,
	.glossary {
		display: flex;
		flex-direction: column;
	}
	.facts div,
	.glossary div {
		padding: 0.6rem 0;
		border-top: 1px solid var(--line);
	}
	.facts div:first-child,
	.glossary div:first-child {
		padding-top: 0;
		border-top: 0;
	}
	.facts div:last-child,
	.glossary div:last-child {
		padding-bottom: 0;
	}
	.facts dt {
		color: var(--muted);
		font-size: 0.9rem;
	}
	.facts dd {
		font-size: 1.15rem;
		font-weight: 700;
	}
	.glossary dt {
		font-weight: 800;
	}

	.contact {
		font-size: 1.15rem;
		font-weight: 700;
	}
	.contact a {
		color: var(--primary);
		white-space: nowrap;
	}

	.original summary {
		color: var(--primary);
		font-weight: 700;
		cursor: pointer;
	}
	.original p {
		color: var(--muted);
		font-size: 0.9rem;
		white-space: pre-wrap;
	}

	/* ── 더 물어보기 ── */
	.answers {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
	}
	.answers li {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}
	.q {
		align-self: flex-end;
		max-width: 90%;
		padding: 0.5rem 0.8rem;
		border-radius: 14px 14px 4px 14px;
		background: var(--primary);
		color: #fff;
		font-weight: 600;
	}
	.a {
		align-self: flex-start;
		max-width: 95%;
		padding: 0.6rem 0.8rem;
		border-radius: 14px 14px 14px 4px;
		background: var(--bg);
		white-space: pre-wrap;
	}
	.suggestions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.chip {
		min-height: 2.6rem;
		padding: 0.4rem 0.9rem;
		border: 1.5px solid var(--primary);
		border-radius: 999px;
		background: var(--surface);
		color: var(--primary-dark);
		font-size: 0.95rem;
		font-weight: 600;
		cursor: pointer;
	}
	.chip:hover:not(:disabled) {
		background: var(--primary-soft);
	}
	.chip:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.ask form {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.ask input {
		flex: 1 1 12rem;
		min-width: 0;
		min-height: 3.4rem;
		padding: 0.6rem 0.9rem;
		border: 2px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.ask input:focus-visible {
		border-color: var(--primary);
	}
	.ask form .btn {
		flex: 0 1 auto;
		font-size: 1rem;
	}

	footer {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding-top: 0.5rem;
		color: var(--muted);
		font-size: 0.85rem;
		text-align: center;
	}
</style>
