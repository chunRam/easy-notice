import { json } from '@sveltejs/kit';
import { chat, type ChatMessage } from '#lib/server/llm.ts';
import { askSystemPrompt } from '#lib/server/prompts.ts';
import { fail, failFrom, isMode } from '#lib/server/respond.ts';
import type { RequestHandler } from './$types';

const MAX_SOURCE_CHARS = 30_000;
const MAX_QUESTION_CHARS = 500;
const MAX_HISTORY = 6;

/**
 * 방금 읽은 안내문에 대한 추가 질문에 답합니다.
 * 사진을 다시 보내지 않고, 처음에 옮겨 적은 원문 글만 보고 답합니다.
 */
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	const mode = body?.mode;
	const sourceText = typeof body?.source_text === 'string' ? body.source_text.trim() : '';
	const question = typeof body?.question === 'string' ? body.question.trim() : '';

	if (!isMode(mode) || !sourceText || !question) {
		return fail('failed', 400);
	}
	if (sourceText.length > MAX_SOURCE_CHARS || question.length > MAX_QUESTION_CHARS) {
		return fail('failed', 413);
	}

	const messages: ChatMessage[] = [{ role: 'system', content: askSystemPrompt(mode, sourceText) }];
	const history = Array.isArray(body?.history) ? body.history.slice(-MAX_HISTORY) : [];
	for (const turn of history) {
		if (typeof turn?.q === 'string' && typeof turn?.a === 'string') {
			messages.push({ role: 'user', content: turn.q.slice(0, MAX_QUESTION_CHARS) });
			messages.push({ role: 'assistant', content: turn.a.slice(0, 2000) });
		}
	}
	messages.push({ role: 'user', content: question });

	try {
		const answer = await chat(messages, { maxTokens: 4000 });
		return json({ answer: answer.trim() });
	} catch (cause) {
		return failFrom(cause);
	}
};
