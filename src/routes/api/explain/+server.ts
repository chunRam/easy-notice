import { json } from '@sveltejs/kit';
import { chat, parseJson, LLMError } from '#lib/server/llm.ts';
import { explainSystemPrompt, EXPLANATION_SCHEMA } from '#lib/server/prompts.ts';
import { fail, failFrom, isMode } from '#lib/server/respond.ts';
import type { Explanation, Todo } from '#lib/types.ts';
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

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** 항목 두 개짜리 목록을 읽되, 둘 다 빈 줄은 버립니다. */
function pairs<A extends string, B extends string>(value: unknown, first: A, second: B) {
	if (!Array.isArray(value)) return [];
	return value
		.map((item) => ({ [first]: text(item?.[first]), [second]: text(item?.[second]) }) as Record<A | B, string>)
		.filter((item) => item[first] || item[second]);
}

/** 해야 할 일 목록을 읽습니다. 날짜는 YYYY-MM-DD 모양일 때만 남깁니다. */
function todos(value: unknown): Todo[] {
	if (!Array.isArray(value)) return [];
	return value
		.map((item) => {
			const date = text(item?.date);
			return {
				what: text(item?.what),
				ways: Array.isArray(item?.ways) ? item.ways.map(text).filter(Boolean) : [],
				// 화면이 "언제까지"라는 머리말을 붙이므로, AI가 덧붙인 "까지"나 "By"는 뗍니다.
				when: text(item?.when)
					.replace(/\s*까지\.?(?=\s*\(|$)/, '')
					.replace(/^by\s+/i, ''),
				date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ''
			};
		})
		.filter((todo) => todo.what);
}

/**
 * 문의처에 적힌 한글 낱말이 모두 원문에 있는지 확인합니다.
 * AI가 기관 이름을 원문과 다르게 적었다면(예: 상수도사업소 → 상하수도사업소),
 * 같은 전화번호가 적힌 원문 줄을 그대로 가져와 바꿉니다.
 */
function verifiedContact(contact: string, sourceText: string): string {
	const squeezed = sourceText.replace(/\s+/g, '');
	// "전화번호는 보이지 않습니다"처럼 AI가 덧붙인 설명은 문의처가 아니므로 뗍니다.
	contact = contact
		.replace(/\s*\([^)]*(않습니다|없습니다)[^)]*\)/g, '')
		.replace(/[^.\n]*(않습니다|없습니다)\.?/g, '')
		.trim();
	const words = contact.match(/[가-힣]+/g) ?? [];
	if (words.every((word) => squeezed.includes(word))) return contact;

	const phones = contact.match(/\d{2,4}-\d{3,4}-\d{4}|1\d{3}-\d{4}/g) ?? [];
	const lines = sourceText.split('\n').filter((line) => phones.some((phone) => line.includes(phone)));
	if (lines.length === 0) return contact;
	return lines.map((line) => line.replace(/^\s*(문의처?|연락처)\s*[:：]\s*/, '').replace(/[☎☏]\s*/g, '').trim()).join('\n');
}

/**
 * '조심하세요'에 보여 줄 글을 만듭니다.
 * 못 읽은 부분은 그대로 쓰고, 사기 신호는 근거로 든 문장이 실제로 원문에 있을 때만 씁니다.
 * 근거 없는 경고는 정상 고지서를 의심하게 만들기 때문입니다.
 */
function caution(data: any, sourceText: string): string {
	const squeezed = sourceText.replace(/\s+/g, '');
	const signs = pairs(data.scam_signs, 'quote', 'reason')
		.filter((sign) => {
			const quote = sign.quote.replace(/\s+/g, '');
			return sign.reason && quote.length >= 4 && squeezed.includes(quote);
		})
		.map((sign) => sign.reason);
	return [text(data.unreadable), ...signs].filter(Boolean).join('\n');
}

/** AI 답변에 빠진 항목이 있어도 화면이 깨지지 않도록 모양을 맞춥니다. */
function normalize(data: any): Explanation {
	if (!data || typeof data !== 'object') {
		throw new LLMError('failed', 'LLM 답변에 정리 결과가 없습니다.', 502);
	}
	const result: Explanation = {
		readable: data.readable !== false,
		problem: text(data.problem),
		title: text(data.title),
		summary: text(data.summary),
		todos: todos(data.todos),
		facts: pairs(data.facts, 'label', 'value').filter((fact) => fact.value),
		consequence: text(data.consequence),
		glossary: pairs(data.glossary, 'term', 'meaning').filter((entry) => entry.term && entry.meaning),
		contact: verifiedContact(text(data.contact), text(data.source_text)),
		caution: caution(data, text(data.source_text)),
		source_text: text(data.source_text)
	};
	if (result.readable && !result.title && !result.summary) {
		throw new LLMError('failed', 'LLM 답변에 제목과 요약이 모두 비어 있습니다.', 502);
	}
	return result;
}
