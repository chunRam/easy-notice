import { LLM_API_KEY, LLM_BASE_URL, LLM_MODEL } from '$app/env/private';
import type { ErrorCode } from '#lib/types.ts';

/** 사용자에게 보여줄 오류 종류와, 개발자가 원인을 찾을 때 볼 설명을 함께 담습니다. */
export class LLMError extends Error {
	constructor(
		public code: ErrorCode,
		public detail: string,
		public status = 500
	) {
		super(detail);
	}
}

type ContentPart =
	| { type: 'text'; text: string }
	| { type: 'image_url'; image_url: { url: string } };

export interface ChatMessage {
	role: 'system' | 'user' | 'assistant';
	content: string | ContentPart[];
}

interface ChatOptions {
	/** 지정하면 이 JSON 구조에 맞춘 답만 받습니다. */
	jsonSchema?: { name: string; schema: Record<string, unknown> };
	maxTokens?: number;
}

/**
 * LLM API(OpenAI 호환 형식)를 한 번 호출하고 답변 글을 돌려줍니다.
 * OpenRouter를 기본으로 쓰지만, 같은 형식을 쓰는 다른 서비스도 주소와 키만 바꾸면 됩니다.
 */
export async function chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
	if (!LLM_API_KEY) {
		throw new LLMError('setup', 'LLM_API_KEY가 설정되지 않았습니다. .env 파일을 확인하세요.', 503);
	}

	const body: Record<string, unknown> = {
		model: LLM_MODEL,
		messages,
		max_tokens: options.maxTokens ?? 8000
	};
	// 모델이 답하기 전에 '속으로 생각'하는 기능을 끕니다. 글자가 빽빽한 문서에서 생각에 답변 분량을 다 써서
	// 정리 결과가 중간에 잘리는 일이 있었고(시험에서 확인), 끄면 답도 2~3배 빨리 옵니다.
	// OpenRouter 전용 설정이라 다른 서비스에는 보내지 않습니다.
	if (LLM_BASE_URL.includes('openrouter.ai')) body.reasoning = { enabled: false };
	if (options.jsonSchema) {
		body.response_format = {
			type: 'json_schema',
			json_schema: { name: options.jsonSchema.name, strict: true, schema: options.jsonSchema.schema }
		};
	}

	let response: Response;
	try {
		response = await fetch(`${LLM_BASE_URL}/chat/completions`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${LLM_API_KEY}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(90_000)
		});
	} catch (cause) {
		throw new LLMError('busy', `LLM API에 연결하지 못했습니다: ${String(cause)}`, 504);
	}

	const raw = await response.text();
	let data: any;
	try {
		data = JSON.parse(raw);
	} catch {
		throw new LLMError('failed', `LLM API가 알 수 없는 응답을 보냈습니다 (HTTP ${response.status}).`, 502);
	}

	// 일부 서비스는 HTTP 200으로 오류 내용을 보내기도 해서 두 경우를 함께 봅니다.
	if (!response.ok || data?.error) {
		const status = response.ok ? Number(data?.error?.code) || 500 : response.status;
		const message = data?.error?.message ?? raw.slice(0, 300);
		if (status === 401 || status === 403) {
			throw new LLMError('setup', `API 키가 올바르지 않습니다: ${message}`, 503);
		}
		if (status === 402) {
			throw new LLMError('setup', `API 잔액이 부족합니다: ${message}`, 503);
		}
		if (status === 429 || status >= 500) {
			throw new LLMError('busy', `LLM API가 지금 요청을 받지 못합니다 (${status}): ${message}`, 503);
		}
		throw new LLMError('failed', `LLM API 오류 (${status}): ${message}`, 502);
	}

	if (data?.choices?.[0]?.finish_reason === 'length') {
		throw new LLMError('failed', 'LLM 답변이 분량 한도에 걸려 중간에 잘렸습니다.', 502);
	}
	const content = data?.choices?.[0]?.message?.content;
	const text =
		typeof content === 'string'
			? content
			: Array.isArray(content)
				? content.map((part: any) => part?.text ?? '').join('')
				: '';
	if (!text.trim()) {
		throw new LLMError('failed', 'LLM API가 빈 답변을 보냈습니다.', 502);
	}
	return text;
}

/** 답변이 ```json 코드 블록으로 감싸여 와도 JSON만 꺼내 읽습니다. */
export function parseJson(text: string): unknown {
	const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
	const start = trimmed.indexOf('{');
	const end = trimmed.lastIndexOf('}');
	try {
		return JSON.parse(start >= 0 && end > start ? trimmed.slice(start, end + 1) : trimmed);
	} catch {
		throw new LLMError('failed', 'LLM 답변을 정해진 형식으로 읽지 못했습니다.', 502);
	}
}
