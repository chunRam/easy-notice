import { LLMError } from './llm.ts';
import type { Explanation, Mode, Todo } from '#lib/types.ts';

/**
 * AI가 보낸 답을 화면이 쓰는 정리 결과 모양으로 다듬는 곳입니다.
 * 사진을 처음 읽을 때(normalize)와 다른 언어로 다시 쓸 때(normalizeRewrite) 함께 씁니다.
 */

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** 항목 두 개짜리 목록을 읽되, 둘 다 빈 줄은 버립니다. */
function pairs<A extends string, B extends string>(value: unknown, first: A, second: B) {
	if (!Array.isArray(value)) return [];
	return value
		.map((item) => ({ [first]: text(item?.[first]), [second]: text(item?.[second]) }) as Record<A | B, string>)
		.filter((item) => item[first] || item[second]);
}

const NOT_A_WAY = /(문서|안내문|고지서)에[^.]*(않습니다|없습니다)/;

/** 해야 할 일 목록을 읽습니다. 날짜는 YYYY-MM-DD 모양일 때만 남깁니다. */
function todos(value: unknown): Todo[] {
	if (!Array.isArray(value)) return [];
	return value
		.map((item) => {
			const date = text(item?.date);
			return {
				what: text(item?.what),
				// "앱으로 내는 방법은 문서에 적혀 있지 않습니다"처럼 방법이 아닌 설명은 뺍니다.
				ways: Array.isArray(item?.ways)
					? item.ways.map(text).filter((way: string) => way && !NOT_A_WAY.test(way))
					: [],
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
export function normalize(data: any): Explanation {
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

/**
 * 브라우저가 돌려보낸 "이미 받은 정리 결과"를 다시 읽습니다.
 * 밖에서 들어온 값이라 모양을 믿지 않고 항목별로 글자만 꺼냅니다.
 * 다른 언어로 다시 쓸 수 없는 것(읽지 못한 문서, 원문이 없는 결과)이면 null을 돌려줍니다.
 */
export function priorExplanation(value: any): Explanation | null {
	if (!value || typeof value !== 'object' || value.readable === false) return null;
	const prior: Explanation = {
		readable: true,
		problem: '',
		title: text(value.title),
		summary: text(value.summary),
		todos: todos(value.todos),
		facts: pairs(value.facts, 'label', 'value').filter((fact) => fact.value),
		consequence: text(value.consequence),
		glossary: pairs(value.glossary, 'term', 'meaning').filter((entry) => entry.term && entry.meaning),
		contact: text(value.contact),
		caution: text(value.caution),
		source_text: text(value.source_text)
	};
	return prior.source_text && (prior.title || prior.summary) ? prior : null;
}

/**
 * 날짜나 번호처럼 글자 없이 숫자와 기호만으로 된 값은 번역할 것이 없으므로 처음 값을 그대로 씁니다.
 * (다시 쓰면서 "2026. 12. 31."을 "31/12/2026"으로 바꿔 적는 일이 있었습니다. 종이와 모양이 같아야 맞춰 보기 쉽습니다.)
 */
function keepLiteral(before: string, after: string): string {
	return before && !/[A-Za-zÀ-ỹ가-힣\u4e00-\u9fff]/.test(before) ? before : after;
}

/** 외국어로 쓴 결과의 제목·요약에 한국어 원문 이름이 괄호로 남아 있는지 봅니다. */
export function keepsKoreanNames(result: Explanation): boolean {
	// 기관 이름은 대개 제목이나 요약에 처음 나옵니다. 거기에 한글이 없으면 읽는 사람이 그 기관을 찾을 수 없습니다.
	return /[(（][^)）]*[가-힣][^)）]*[)）]/.test(`${result.title} ${result.summary}`);
}

/**
 * 글이 정말 고른 언어로 쓰였는지 글자 종류를 세어 확인합니다.
 * 외국어 결과에는 한국어 이름을 괄호로 함께 적으므로, 괄호 안은 빼고 셉니다.
 */
function writtenIn(mode: Mode, sample: string): boolean {
	const body = sample.replace(/[(（][^)）]*[)）]/g, '');
	const count = (pattern: RegExp) => (body.match(pattern) ?? []).length;
	const hangul = count(/[가-힣]/g);
	const han = count(/[\u4e00-\u9fff]/g);
	const latin = count(/[A-Za-zÀ-ỹ]/g);
	if (mode === 'easy-ko') return hangul > latin && hangul > han;
	if (mode === 'zh') return han > hangul;
	return latin > hangul;
}

/**
 * 다른 언어로 다시 쓴 답을 다듬습니다. 언어만 바뀌고 내용은 그대로여야 하므로,
 * 바뀌면 안 되는 값(원문, 달력 날짜)은 AI의 답 대신 처음 결과에서 가져옵니다.
 */
export function normalizeRewrite(data: any, prior: Explanation, mode: Mode): Explanation {
	if (!data || typeof data !== 'object') {
		throw new LLMError('failed', 'LLM 답변에 정리 결과가 없습니다.', 502);
	}
	const rewritten = todos(data.todos);
	const sameTodos = rewritten.length === prior.todos.length;
	const knownDates = new Set(prior.todos.map((todo) => todo.date));
	const facts = pairs(data.facts, 'label', 'value').filter((fact) => fact.value);
	const sameFacts = facts.length === prior.facts.length;
	const contact = text(data.contact);
	const result: Explanation = {
		readable: true,
		problem: '',
		title: text(data.title),
		summary: text(data.summary),
		todos: rewritten.map((todo, index) => ({
			...todo,
			when: sameTodos ? keepLiteral(prior.todos[index].when, todo.when) : todo.when,
			// 할 일 개수가 같으면 같은 자리의 날짜를 그대로 씁니다. 개수가 달라졌다면 처음 결과에 있던 날짜만 남깁니다.
			date: sameTodos ? prior.todos[index].date : knownDates.has(todo.date) ? todo.date : ''
		})),
		facts: facts.map((fact, index) => ({
			...fact,
			value: sameFacts ? keepLiteral(prior.facts[index].value, fact.value) : fact.value
		})),
		// 처음 결과에서 비어 있던 칸은 다시 쓴 결과에서도 비워 둡니다.
		consequence: prior.consequence ? text(data.consequence) : '',
		glossary: pairs(data.glossary, 'term', 'meaning').filter((entry) => entry.term && entry.meaning),
		// 외국어로 옮긴 문의처에 한글 이름이 빠졌다면, 원문에서 같은 전화번호가 적힌 줄을 대신 보여 줍니다.
		// 번역된 이름만으로는 그 기관을 찾을 수 없기 때문입니다.
		contact: !prior.contact
			? ''
			: /[가-힣]/.test(contact)
				? verifiedContact(contact, prior.source_text)
				: verifiedContact(`원문 ${contact}`, prior.source_text).replace(/^원문 /, ''),
		caution: prior.caution ? text(data.caution) : '',
		source_text: prior.source_text
	};
	if (!result.title && !result.summary) {
		throw new LLMError('failed', 'LLM 답변에 제목과 요약이 모두 비어 있습니다.', 502);
	}
	// 시험에서 중국어로 바꿨는데 한국어로 답한 일이 있었습니다. 그런 답은 버리고 다시 받게 합니다.
	const sample = [result.title, result.summary, ...result.todos.map((todo) => todo.what)].join(' ');
	if (!writtenIn(mode, sample)) {
		throw new LLMError('failed', `LLM이 고른 언어(${mode})가 아닌 말로 답했습니다.`, 502);
	}
	return result;
}
