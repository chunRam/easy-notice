<script lang="ts">
	import { onMount } from 'svelte';
	import type { User } from 'firebase/auth';
	import { MODES, STRINGS } from './i18n.ts';
	import type { Explanation, Mode } from './types.ts';

	let { result, mode }: { result: Explanation | null; mode: Mode } = $props();
	const t = $derived(STRINGS[mode].library);
	const locale = $derived(MODES.find((item) => item.id === mode)?.htmlLang);
	const configured = import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_AUTH_DOMAIN
		&& import.meta.env.VITE_FIREBASE_PROJECT_ID && import.meta.env.VITE_FIREBASE_APP_ID;
	let api = $state.raw<typeof import('./notice-library.ts')>();
	let user = $state.raw<User | null>(null);
	let ready = $state(false);
	let opened = $state(false);
	let busy = $state(false);
	let failed = $state(false);
	let refresh = $state(0);
	let draft: { result: Explanation; id: string } | null = null;
	let saved = $state.raw<{ uid: string; id: string; result: Explanation } | null>(null);
	const alreadySaved = $derived(saved !== null && saved.uid === user?.uid && saved.result === result);
	const history = $derived.by(() => {
		refresh;
		if (opened && api && user) return api.listNotices(user.uid);
	});

	onMount(() => {
		if (!configured) return;
		let mounted = true;
		let unsubscribe: (() => void) | undefined;
		import('./notice-library.ts').then((client) => {
			if (!mounted) return;
			api = client;
			unsubscribe = client.watchAccount((account) => {
				user = account;
				ready = true;
			});
		}).catch(() => { failed = true; });
		return () => {
			mounted = false;
			unsubscribe?.();
		};
	});

	async function perform(action: () => Promise<void>) {
		if (busy) return;
		busy = true;
		failed = false;
		try {
			await action();
		} catch (cause) {
			failed = !(cause && typeof cause === 'object' && 'code' in cause && cause.code === 'auth/popup-closed-by-user');
		} finally {
			busy = false;
		}
	}

	async function save() {
		if (!api || !result?.readable || alreadySaved) return;
		const current = result;
		const language = mode;
		if (draft?.result !== current) draft = { result: current, id: crypto.randomUUID() };
		const id = draft.id;
		const account = user ?? await api.signIn();
		await api.saveNotice(account.uid, id, current, language);
		saved = { uid: account.uid, id, result: current };
		refresh++;
	}

	async function remove(id: string) {
		if (!api || !user || !window.confirm(t.confirmRemove)) return;
		const uid = user.uid;
		await api.removeNotice(uid, id);
		if (saved?.uid === uid && saved.id === id) saved = null;
		refresh++;
	}
</script>

{#if configured}
	<section class="library" aria-label={t.heading}>
		{#if result?.readable && ready}
			<button type="button" class="btn" disabled={busy || alreadySaved} onclick={() => perform(save)}>
				{alreadySaved ? t.saved : user ? t.save : t.signInAndSave}
			</button>
		{/if}
		<details bind:open={opened}>
			<summary>{t.heading}</summary>
			{#if !ready}
				{#if !failed}<p role="status">{t.loading}</p>{/if}
			{:else if user}
				<div class="account">
					<span>{user.displayName || user.email}</span>
					<button type="button" class="btn quiet" disabled={busy} onclick={() => perform(async () => { await api?.logOut(); })}>{t.signOut}</button>
				</div>
				{#key user.uid}
					{#if history}
						{#await history}
							<p role="status">{t.loading}</p>
						{:then entries}
							{#if entries.length}
								<ul>
									{#each entries as entry (entry.id)}
										<li>
											<!-- 저장한 글은 저장할 때의 언어 그대로이므로, 어떤 언어로 저장했는지 함께 보여 줍니다. -->
											<p class="when">
												<time datetime={entry.createdAt.toISOString()}>{entry.createdAt.toLocaleDateString(locale)}</time>
												<span lang={MODES.find((item) => item.id === entry.mode)?.htmlLang}>· {MODES.find((item) => item.id === entry.mode)?.label ?? entry.mode}</span>
											</p>
											<div lang={entry.mode === 'easy-ko' ? 'ko' : entry.mode}>
												<strong>{entry.title}</strong>
												<p>{entry.summary}</p>
											</div>
											<button type="button" class="btn quiet" disabled={busy} onclick={() => perform(() => remove(entry.id))}>{t.remove}</button>
										</li>
									{/each}
								</ul>
							{:else}
								<p>{t.empty}</p>
							{/if}
						{:catch}
							<p role="alert">{STRINGS[mode].errors.failed}</p>
							<button type="button" class="btn" onclick={() => refresh++}>{t.retry}</button>
						{/await}
					{/if}
				{/key}
			{:else}
				<button type="button" class="btn" disabled={busy} onclick={() => perform(async () => { await api?.signIn(); })}>{t.signIn}</button>
			{/if}
		</details>
		{#if failed}<p role="alert">{STRINGS[mode].errors.failed}</p>{/if}
	</section>
{/if}

<style>
	.library { display: grid; gap: 0.7rem; }
	details { padding: 0.85rem 1.1rem; border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); }
	summary { color: var(--primary); font-weight: 700; cursor: pointer; }
	details[open] summary { margin-bottom: 0.8rem; }
	.account { display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between; }
	li { padding: 0.75rem 0; border-top: 1px solid var(--line); }
	.when { color: var(--muted); font-size: 0.85rem; }
	li .btn { padding-inline: 0; }
</style>
