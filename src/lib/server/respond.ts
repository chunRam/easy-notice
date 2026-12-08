import { json } from '@sveltejs/kit';
import { LLMError } from './llm.ts';
import type { ErrorCode, Mode } from '#lib/types.ts';

const MODES: Mode[] = ['easy-ko', 'en', 'zh', 'vi'];

export function isMode(value: unknown): value is Mode {
	return MODES.includes(value as Mode);
}

/** 실패를 브라우저가 이해하는 형식으로 돌려줍니다. 자세한 원인은 서버 기록에만 남깁니다. */
export function fail(code: ErrorCode, status: number) {
	return json({ error: code }, { status });
}

export function failFrom(cause: unknown) {
	if (cause instanceof LLMError) {
		console.error(`[쉬운안내] ${cause.detail}`);
		return fail(cause.code, cause.status);
	}
	console.error('[쉬운안내] 예상하지 못한 오류', cause);
	return fail('failed', 500);
}
