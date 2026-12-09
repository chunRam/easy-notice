import { json } from '@sveltejs/kit';
import { priorExplanation } from '#lib/server/explanation.ts';
import { rewrite } from '#lib/server/rewrite.ts';
import { fail, failFrom, isMode } from '#lib/server/respond.ts';
import type { RequestHandler } from './$types';

const MAX_SOURCE_CHARS = 30_000;
const MAX_EXPLANATION_CHARS = 30_000;

/**
 * 이미 받은 정리 결과를 다른 언어로 다시 씁니다. (결과 화면에서 언어를 바꿀 때)
 * 실제로 다시 쓰는 일은 lib/server/rewrite.ts가 합니다.
 */
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	const mode = body?.mode;
	const prior = priorExplanation(body?.result);

	if (!isMode(mode) || !prior) {
		return fail('failed', 400);
	}
	const { source_text: sourceText, ...explanation } = prior;
	if (sourceText.length > MAX_SOURCE_CHARS || JSON.stringify(explanation).length > MAX_EXPLANATION_CHARS) {
		return fail('failed', 413);
	}

	try {
		return json({ result: await rewrite(prior, mode) });
	} catch (cause) {
		return failFrom(cause);
	}
};
