import { json } from '@sveltejs/kit';
import { normalize } from '#lib/server/explanation.ts';
import { chat, parseJson, LLMError } from '#lib/server/llm.ts';
import { explainSystemPrompt, EXPLANATION_SCHEMA } from '#lib/server/prompts.ts';
import { fail, failFrom, isMode } from '#lib/server/respond.ts';
import type { RequestHandler } from './$types';

// 브라우저가 사진을 줄여서 보내므로 보통 1MB 이하입니다. 그보다 훨씬 큰 요청은 받지 않습니다.
// 배포 환경(Vercel)이 받는 요청 크기 한도 4.5MB보다 작게 잡습니다.
const MAX_IMAGE_CHARS = 4_000_000;
const IMAGE_PREFIX = /^data:image\/(jpeg|png|webp);base64,/;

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
				{ type: 'text', text: '이 안내문을 읽고 정리해 주세요.' }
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
				return json({ result: normalize(parseJson(answer)) });
			} catch (cause) {
				if (attempt === 2 || !(cause instanceof LLMError) || cause.code !== 'failed') throw cause;
				console.warn(`[쉬운안내] 다시 시도합니다: ${cause.detail}`);
			}
		}
	} catch (cause) {
		return failFrom(cause);
	}
};
