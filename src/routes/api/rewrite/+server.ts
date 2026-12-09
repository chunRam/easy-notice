import { json } from '@sveltejs/kit';
import { keepsKoreanNames, normalizeRewrite, priorExplanation } from '#lib/server/explanation.ts';
import { chat, parseJson, LLMError } from '#lib/server/llm.ts';
import { rewriteSystemPrompt, REWRITE_SCHEMA } from '#lib/server/prompts.ts';
import { fail, failFrom, isMode } from '#lib/server/respond.ts';
import type { Mode } from '#lib/types.ts';
import type { RequestHandler } from './$types';

/** 마지막 부탁은 바꿀 언어로 직접 적습니다. 한국어로만 부탁하면 답도 한국어로 오는 일이 있었습니다. */
const REQUEST: Record<Mode, string> = {
	'easy-ko': '이 정리를 쉬운 한국어로 다시 써 주세요. 모든 항목을 한국어로 씁니다.',
	en: 'Rewrite this explanation in plain English. Every field must be written in English. After the name of an office, bank or school, add the Korean original from the document in parentheses, starting from the first place the name appears (usually the summary), e.g. "Hanbit Bank (한빛은행)".',
	zh: '请把这份整理结果用简体中文重新写出来。所有字段都必须用中文书写。机构、银行、学校等名称后面,从第一次出现的地方(通常是 summary)起,必须用括号写出文件上的韩文原文,例如"韩光银行(한빛은행)"。',
	vi: 'Hãy viết lại bản tóm tắt này bằng tiếng Việt đơn giản. Mọi trường đều phải viết bằng tiếng Việt. Sau tên cơ quan, ngân hàng, trường học, hãy ghi tên tiếng Hàn gốc trong giấy tờ vào ngoặc ngay từ chỗ tên đó xuất hiện lần đầu (thường là summary), ví dụ "Ngân hàng Hanbit (한빛은행)".'
};

const MAX_SOURCE_CHARS = 30_000;
const MAX_EXPLANATION_CHARS = 30_000;

/**
 * 이미 받은 정리 결과를 다른 언어로 다시 씁니다. (결과 화면에서 언어를 바꿀 때)
 * 사진을 다시 읽지 않고, 처음에 옮겨 적은 원문과 정리 결과만 보고 씁니다.
 * 그래서 언어가 달라도 할 일과 금액·날짜가 같게 나옵니다.
 */
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	const mode = body?.mode;
	const prior = priorExplanation(body?.result);

	if (!isMode(mode) || !prior) {
		return fail('failed', 400);
	}
	const { source_text: sourceText, readable, problem, ...explanation } = prior;
	const explanationJson = JSON.stringify(explanation, null, 1);
	if (sourceText.length > MAX_SOURCE_CHARS || explanationJson.length > MAX_EXPLANATION_CHARS) {
		return fail('failed', 413);
	}

	const messages: Parameters<typeof chat>[0] = [
		{ role: 'system', content: rewriteSystemPrompt(mode) },
		{
			role: 'user',
			content: `<document>\n${sourceText}\n</document>\n\n<explanation>\n${explanationJson}\n</explanation>\n\n${REQUEST[mode]}`
		}
	];

	try {
		// AI 답변이 가끔 비어 있거나 깨져서 옵니다. 그럴 때는 한 번만 다시 시도합니다.
		for (let attempt = 1; ; attempt++) {
			try {
				const answer = await chat(messages, {
					jsonSchema: { name: 'notice_rewrite', schema: REWRITE_SCHEMA }
				});
				const result = normalizeRewrite(parseJson(answer), prior, mode);
				// 외국어 결과에 한국어 이름이 하나도 남지 않았다면 한 번 다시 받아 봅니다. (두 번째 답은 그대로 씁니다.)
				if (attempt === 1 && mode !== 'easy-ko' && !keepsKoreanNames(result)) {
					console.warn('[쉬운안내] 다시 시도합니다: 한국어 원문 이름이 빠졌습니다.');
					continue;
				}
				return json({ result });
			} catch (cause) {
				if (attempt === 2 || !(cause instanceof LLMError) || cause.code !== 'failed') throw cause;
				console.warn(`[쉬운안내] 다시 시도합니다: ${cause.detail}`);
			}
		}
	} catch (cause) {
		return failFrom(cause);
	}
};
