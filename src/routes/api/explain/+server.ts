import { json } from '@sveltejs/kit';
import { fullyTranslated, localizeUnits, normalize } from '#lib/server/explanation.ts';
import { chat, parseJson, LLMError } from '#lib/server/llm.ts';
import { explainSystemPrompt, EXPLANATION_SCHEMA } from '#lib/server/prompts.ts';
import { fail, failFrom, isMode } from '#lib/server/respond.ts';
import { rewrite } from '#lib/server/rewrite.ts';
import type { Mode } from '#lib/types.ts';
import type { RequestHandler } from './$types';

// 브라우저가 사진을 줄여서 보내므로 보통 1MB 이하입니다. 그보다 훨씬 큰 요청은 받지 않습니다.
// 배포 환경(Vercel)이 받는 요청 크기 한도 4.5MB보다 작게 잡습니다.
const MAX_IMAGE_CHARS = 4_000_000;
const IMAGE_PREFIX = /^data:image\/(jpeg|png|webp);base64,/;

/**
 * 부탁하는 말은 결과를 받을 언어로 적습니다.
 * 한국어로만 부탁하면, 외국어를 골랐는데도 정리 전체가 한국어로 오는 일이 있었습니다(시험에서 확인).
 */
const REQUEST: Record<Mode, string> = {
	'easy-ko': '이 안내문을 읽고 정리해 주세요.',
	en: 'Read this Korean notice and explain it. Copy source_text exactly as printed, in Korean. Write every other field (title, summary, todos, facts, consequence, glossary meaning, contact, unreadable, scam_signs reason, problem) in English. Korean may appear only inside parentheses after the English, and as the glossary term.',
	zh: '请阅读这份韩文通知单并整理。source_text 按文件原样用韩文抄写。其余所有字段(title、summary、todos、facts、consequence、glossary 的 meaning、contact、unreadable、scam_signs 的 reason、problem)都必须用简体中文书写。韩文只能出现在中文后面的括号里,以及 glossary 的 term 中。',
	vi: 'Hãy đọc thông báo tiếng Hàn này và tóm tắt. Chép source_text đúng nguyên văn tiếng Hàn. Mọi trường còn lại (title, summary, todos, facts, consequence, meaning trong glossary, contact, unreadable, reason trong scam_signs, problem) đều phải viết bằng tiếng Việt. Tiếng Hàn chỉ được xuất hiện trong ngoặc sau tiếng Việt và ở term của glossary.'
};

/**
 * 안내문 사진 한 장을 받아 정리 결과를 돌려줍니다.
 * 사진은 AI에게 전달한 뒤 어디에도 저장하지 않습니다.
 */
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	const image = body?.image;
	const mode = body?.mode;

	if (typeof image !== 'string' || !IMAGE_PREFIX.test(image) || !isMode(mode)) {
		return fail('bad_image', 400);
	}
	if (image.length > MAX_IMAGE_CHARS) {
		return fail('bad_image', 413);
	}

	const messages: Parameters<typeof chat>[0] = [
		{ role: 'system', content: explainSystemPrompt(mode) },
		{
			role: 'user',
			content: [
				{ type: 'image_url', image_url: { url: image } },
				{ type: 'text', text: REQUEST[mode] }
			]
		}
	];

	try {
		// AI 답변이 가끔 비어 있거나 깨져서 옵니다. 그럴 때는 한 번만 다시 시도합니다.
		for (let attempt = 1; ; attempt++) {
			try {
				const answer = await chat(messages, {
					jsonSchema: { name: 'notice_explanation', schema: EXPLANATION_SCHEMA }
				});
				const result = normalize(parseJson(answer));
				// 외국어를 골랐는데 한국어로 정리해 왔다면, 그 정리를 고른 언어로 다시 쓰게 합니다.
				// (사진을 다시 읽히는 것보다 빠르고, 이미 읽은 내용이 바뀌지 않습니다.)
				if (mode !== 'easy-ko' && result.readable && !fullyTranslated(mode, result)) {
					console.warn(`[쉬운안내] 고른 언어(${mode})로 다시 씁니다: 번역되지 않은 한국어가 섞여 있습니다.`);
					return json({ result: await rewrite(result, mode) });
				}
				return json({ result: localizeUnits(mode, result) });
			} catch (cause) {
				if (attempt === 2 || !(cause instanceof LLMError) || cause.code !== 'failed') throw cause;
				console.warn(`[쉬운안내] 다시 시도합니다: ${cause.detail}`);
			}
		}
	} catch (cause) {
		return failFrom(cause);
	}
};
