<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Icon from '#lib/Icon.svelte';
	import NoticeLibrary from '#lib/NoticeLibrary.svelte';
	import {
		confirmedDate,
		downloadIcs,
		formatDate,
		googleCalendarUrl,
		isPast,
		type CalendarEvent
	} from '#lib/calendar.ts';
	import { MODES, STRINGS } from '#lib/i18n.ts';
	import { toJpegDataUrl } from '#lib/image.ts';
	import { SAMPLES } from '#lib/samples.ts';
	import { hasVoice, speak, speechSupported, stopSpeaking } from '#lib/speech.ts';
	import type { ErrorCode, Explanation, Mode, QA, Todo } from '#lib/types.ts';

	// ── 화면 상태 ─────────────────────────────────────────────
	let mode = $state<Mode>('easy-ko');
	let largeText = $state(false);
	/** 줄여서 준비해 둔 사진 (없으면 null) */
	let image = $state<string | null>(null);
	/** 예시 안내문 고르는 목록을 펼쳤는지 */
	let showSamples = $state(false);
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

	let shareStatus = $state<'copied' | 'failed' | null>(null);

	let resultHeading = $state<HTMLElement>();

	/** "꼭 확인할 내용"에서 먼저 보여주는 개수. 나머지는 "더 보기"를 눌러야 보입니다. */
	const KEY_FACTS = 5;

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
		showSamples = false;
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
			versions = { [mode]: result };
			firstResult = result;
			switching = null;
			switchError = null;
			answers = [];
			question = '';
			askError = null;
			shareStatus = null;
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
		versions = {};
		firstResult = null;
		switching = null;
		switchError = null;
		image = null;
		answers = [];
		error = null;
		view = 'home';
		window.scrollTo({ top: 0 });
	}

	// ── 결과를 다른 언어로 보기 ────────────────────────────────
	/**
	 * 지금 보는 안내문에서 이미 받아 둔 언어별 정리.
	 * 같은 언어를 다시 누르면 AI를 부르지 않고 여기 있는 것을 보여 줍니다.
	 */
	let versions: Partial<Record<Mode, Explanation>> = {};
	/** 사진을 읽고 처음 받은 정리. 다른 언어는 항상 이것을 보고 다시 씁니다. (번역한 것을 또 번역하면 뜻이 조금씩 달라집니다.) */
	let firstResult: Explanation | null = null;
	/** 지금 바꾸는 중인 언어 (바꾸는 중이 아니면 null) */
	let switching = $state<Mode | null>(null);
	let switchError = $state<ErrorCode | null>(null);

	async function switchLanguage(next: Mode) {
		if (!result || next === mode || switching) return;
		switchError = null;
		if (!versions[next]) {
			const current = result;
			switching = next;
			try {
				const response = await fetch('/api/rewrite', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ mode: next, result: firstResult ?? current })
				});
				const data = await response.json().catch(() => ({}));
				if (!response.ok || !data.result) {
					throw new RequestError(data.error);
				}
				// 기다리는 동안 다른 안내문으로 넘어갔다면 받은 답을 버립니다.
				if (result !== current) return;
				versions[next] = data.result as Explanation;
			} catch (cause) {
				if (result === current) switchError = cause instanceof RequestError ? cause.code : 'busy';
				return;
			} finally {
				if (result === current) switching = null;
			}
		}
		// 읽던 소리는 이전 언어이므로 멈춥니다.
		stopSpeaking();
		speaking = false;
		voiceMissing = false;
		shareStatus = null;
		chooseMode(next);
		result = versions[next] ?? result;
		// 화면이 쓰는 값(result)을 그대로 기억해 둡니다. 보관함이 "이미 저장한 결과"인지를 이 값으로 구별합니다.
		versions[next] = result;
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
				if (todo.ways.length > 0) lines.push(t.waysHint, ...todo.ways);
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

	// ── 계좌번호 확인 안내 ─────────────────────────────────────
	// 작은 글씨로 적힌 긴 숫자는 AI가 한 자리를 틀리게 읽을 수 있습니다(시험에서 확인).
	// 계좌번호가 들어간 항목에는 종이와 맞춰 보라는 안내를 붙입니다.
	const BANK_WORD = /계좌|은행|농협|우체국|account|bank|账户|账号|银行|tài khoản|ngân hàng/i;
	const ACCOUNT_NUMBER = /\d{3,6}-\d{2,8}-[\d-]{2,}|\d{10,14}/;
	const hasAccount = (...texts: string[]) => {
		const joined = texts.join(' ');
		return BANK_WORD.test(joined) && ACCOUNT_NUMBER.test(joined);
	};

	// ── 달력에 넣기 ───────────────────────────────────────────
	/** 달력 버튼을 보여줄 날짜. 원문에서 확인되지 않는 날짜면 null입니다. */
	function calendarDate(todo: Todo): string | null {
		return result ? confirmedDate(todo.date, result.source_text) : null;
	}

	function calendarEvent(todo: Todo, date: string): CalendarEvent {
		const details = [todo.what, todo.ways.join('\n'), result?.contact, t.shareNote];
		// 달력에는 제목이 짧게 보이므로 첫 문장만 제목으로 쓰고, 전체 내용은 설명에 넣습니다.
		const firstSentence = /^.*?[.!?。](?=\s|$)/.exec(todo.what)?.[0] ?? todo.what;
		return { title: firstSentence, details: details.filter(Boolean).join('\n\n'), date };
	}

	// ── 가족에게 보내기 ───────────────────────────────────────
	/** 메신저로 보낼 짧은 글을 만듭니다. */
	function shareText(data: Explanation): string {
		const lines = [`[쉬운안내] ${data.title}`];
		// 사기 의심 같은 주의는 확인해 줄 가족이 가장 먼저 봐야 합니다.
		if (data.caution) lines.push('', `⚠ ${t.caution}: ${data.caution}`);
		// 할 일이 없는 안내문은 제목만으로 내용을 알 수 없어 요약을 넣습니다.
		if (data.todos.length === 0 && data.summary) lines.push('', data.summary);
		if (data.todos.length > 0) {
			lines.push('', t.todo);
			data.todos.forEach((todo, index) => {
				lines.push(`${index + 1}. ${todo.what}${todo.when ? ` (${t.deadline}: ${todo.when})` : ''}`);
			});
		}
		if (data.consequence) lines.push('', `${t.consequence} ${data.consequence}`);
		if (data.contact) lines.push('', `${t.contact}: ${data.contact}`);
		lines.push('', `※ ${t.shareNote}`);
		return lines.join('\n');
	}

	async function share() {
		if (!result) return;
		const text = shareText(result);
		shareStatus = null;
		if (navigator.share) {
			try {
				// 휴대폰에서는 카카오톡, 문자 등을 고르는 창이 열립니다.
				await navigator.share({ text });
				return;
			} catch (cause) {
				// 공유 창을 그냥 닫았거나(AbortError), 창이 이미 떠 있는데 한 번 더 누른 것(InvalidStateError)은 실패가 아닙니다.
				const name = cause instanceof DOMException ? cause.name : '';
				if (name === 'AbortError' || name === 'InvalidStateError') return;
				// 공유 창을 열지 못하는 브라우저에서는 아래에서 대신 복사합니다.
			}
		}
		try {
			await navigator.clipboard.writeText(text);
			shareStatus = 'copied';
		} catch {
			shareStatus = 'failed';
		}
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
					<button
						class="btn quiet block"
						type="button"
						aria-expanded={showSamples}
						aria-controls="sample-list"
						onclick={() => (showSamples = !showSamples)}
					>
						{t.trySample}
					</button>
					{#if showSamples}
						<div class="samples" id="sample-list">
							<p class="muted">{t.pickSample}</p>
							<ul>
								{#each SAMPLES as sample (sample.id)}
									<li>
										<button class="btn sample" type="button" onclick={() => prepareImage(sample.src)}>
											<img src={sample.thumb} alt="" width="360" height="270" loading="lazy" />
											<span>{sample.label[mode]}</span>
										</button>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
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
				<div class="languages" role="group" aria-label={t.changeLanguage}>
					{#each MODES as item (item.id)}
						<button
							class="btn language"
							type="button"
							lang={item.htmlLang}
							aria-pressed={mode === item.id}
							disabled={switching !== null}
							onclick={() => switchLanguage(item.id)}
						>
							{item.label}
						</button>
					{/each}
				</div>
				{#if switching}
					<p class="notice ok switching" role="status">
						<span class="spinner small" aria-hidden="true"></span>
						<span>{t.switching}</span>
					</p>
				{:else if switchError}
					<p class="notice danger" role="alert">
						<Icon name="alert" />
						<span>{t.errors[switchError]}</span>
					</p>
				{/if}

				<div class="actions">
					{#if canSpeak}
						<button class="btn listen" type="button" aria-pressed={speaking} onclick={toggleSpeech}>
							<Icon name={speaking ? 'stop' : 'speaker'} />
							<span>{speaking ? t.stop : t.listen}</span>
						</button>
					{/if}
					<button class="btn listen" type="button" onclick={share}>
						<Icon name="share" />
						<span>{t.share}</span>
					</button>
				</div>
				{#if voiceMissing}
					<p class="notice warn" role="alert">
						<Icon name="alert" />
						<span>{t.noVoice}</span>
					</p>
				{/if}
				{#if shareStatus === 'copied'}
					<p class="notice ok" role="status">
						<Icon name="check" />
						<span>{t.shareCopied}</span>
					</p>
				{:else if shareStatus === 'failed'}
					<p class="notice danger" role="alert">
						<Icon name="alert" />
						<span>{t.shareFailed}</span>
					</p>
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
									<div class="todo-body">
										<p class="todo-what">{todo.what}</p>
										{#if todo.ways.length > 0}
											<div class="ways">
												<p class="muted">{t.waysHint}</p>
												<ul>
													{#each todo.ways as way, wayIndex (wayIndex)}
														<li>{way}</li>
													{/each}
												</ul>
											</div>
										{/if}
										{#if hasAccount(todo.what, ...todo.ways)}
											<p class="check-number">{t.accountCheck}</p>
										{/if}
										{#if todo.when}
											<p class="when"><span>{t.deadline}</span> {todo.when}</p>
										{/if}
										{#if calendarDate(todo)}
											{@const date = calendarDate(todo) ?? ''}
											{#if isPast(date)}
												<p class="past">{t.pastDate}</p>
											{:else}
												{@const event = calendarEvent(todo, date)}
												<details class="calendar">
													<summary><Icon name="calendar" /><span>{t.addToCalendar}</span></summary>
													<p class="calendar-date">{formatDate(date, modeInfo.htmlLang)}</p>
													<p class="muted">{t.calendarCheck}</p>
													<div class="calendar-choices">
														<a class="btn" href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer">
															{t.googleCalendar}
														</a>
														<button class="btn" type="button" onclick={() => downloadIcs(event, 'easy-notice.ics')}>
															{t.calendarFile}
														</button>
													</div>
												</details>
											{/if}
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
							{#each result.facts.slice(0, KEY_FACTS) as fact, index (index)}
								<div>
									<dt>{fact.label}</dt>
									<dd>{fact.value}</dd>
{#if hasAccount(fact.label, fact.value)}<dd class="check-number">{t.accountCheck}</dd>{/if}
								</div>
							{/each}
						</dl>
						{#if result.facts.length > KEY_FACTS}
							<details class="more-facts">
								<summary>{t.moreFacts}</summary>
								<dl class="facts">
									{#each result.facts.slice(KEY_FACTS) as fact, index (index)}
										<div>
											<dt>{fact.label}</dt>
											<dd>{fact.value}</dd>
{#if hasAccount(fact.label, fact.value)}<dd class="check-number">{t.accountCheck}</dd>{/if}
										</div>
									{/each}
								</dl>
							</details>
						{/if}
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
		<NoticeLibrary result={view === 'result' ? result : null} {mode} />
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

	/* 예시 안내문 고르기: 작은 그림과 이름이 붙은 버튼을 두 줄 이상으로 늘어놓습니다. */
	.samples {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.samples ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
		gap: 0.6rem;
	}
	.sample {
		flex-direction: column;
		justify-content: flex-start;
		width: 100%;
		height: 100%;
		padding: 0.45rem 0.45rem 0.6rem;
		font-size: 0.9rem;
	}
	.sample img {
		width: 100%;
		height: auto;
		aspect-ratio: 4 / 3;
		border: 1px solid var(--line);
		border-radius: 10px;
		background: #fff;
		object-fit: cover;
		object-position: top;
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
	/* 조심할 점이 여러 개면 한 줄에 하나씩 보여 줍니다. */
	.notice.warn p {
		white-space: pre-line;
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
	/* 결과를 다른 언어로 보는 버튼 네 개. 큰 글씨일 때는 두 줄로 나눕니다. */
	.languages {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.4rem;
	}
	:global(html.large) .languages {
		grid-template-columns: repeat(2, 1fr);
	}
	.language {
		min-height: 2.8rem;
		padding: 0.4rem 0.3rem;
		font-size: 0.85rem;
	}
	.language[aria-pressed='true'] {
		border-color: var(--primary);
		background: var(--primary-soft);
		color: var(--primary-dark);
	}
	.language[aria-pressed='true']:disabled {
		opacity: 1;
	}
	.switching {
		align-items: center;
	}
	.spinner.small {
		flex: none;
		width: 1.4rem;
		height: 1.4rem;
		margin-top: 0;
		border-width: 0.2rem;
	}

	.actions {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
		gap: 0.6rem;
	}
	.listen {
		border-color: var(--primary);
		color: var(--primary-dark);
		font-size: 1.1rem;
	}
	.notice.ok {
		background: var(--primary-soft);
		color: var(--primary-dark);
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
	.todos > li {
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
	.todo-body {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.45rem;
		min-width: 0;
	}
	.todo-body .when {
		margin-top: 0;
	}
	.ways {
		align-self: stretch;
		padding: 0.6rem 0.8rem;
		border-radius: 12px;
		background: var(--bg);
	}
	.ways p {
		font-size: 0.9rem;
	}
	.ways ul {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		margin-top: 0.3rem;
		padding-left: 1.2rem;
		list-style: disc;
	}
	.past {
		color: var(--danger-ink);
		font-size: 0.95rem;
		font-weight: 600;
	}
	.calendar {
		align-self: stretch;
	}
	.calendar summary {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.8rem;
		padding: 0.3rem 0.9rem;
		border: 1.5px solid var(--primary);
		border-radius: 999px;
		color: var(--primary-dark);
		font-weight: 700;
		list-style: none;
		cursor: pointer;
	}
	.calendar summary::-webkit-details-marker {
		display: none;
	}
	.calendar[open] summary {
		background: var(--primary-soft);
	}
	.calendar-date {
		margin-top: 0.6rem;
		font-size: 1.1rem;
		font-weight: 800;
	}
	.calendar .muted {
		font-size: 0.9rem;
	}
	.calendar-choices {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
		gap: 0.5rem;
		margin-top: 0.6rem;
	}
	.calendar-choices .btn {
		color: inherit;
		font-size: 1rem;
		text-decoration: none;
	}
	.more-facts {
		padding-top: 0.6rem;
		border-top: 1px solid var(--line);
	}
	.more-facts summary {
		color: var(--primary);
		font-weight: 700;
		cursor: pointer;
	}
	.more-facts[open] summary {
		margin-bottom: 0.6rem;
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
	.facts dd.check-number,
	.check-number {
		color: var(--danger-ink);
		font-size: 0.95rem;
		font-weight: 600;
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
