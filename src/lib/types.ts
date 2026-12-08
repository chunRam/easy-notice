/** 설명 방식. 'easy-ko'는 쉬운 한국어, 나머지는 해당 언어로 번역·설명합니다. */
export type Mode = 'easy-ko' | 'en' | 'zh' | 'vi';

/** AI가 안내문을 읽고 돌려주는 정리 결과 */
export interface Explanation {
	/** 안내문으로 읽을 수 있었는지 */
	readable: boolean;
	/** 읽지 못했을 때의 이유 (읽었다면 빈 문자열) */
	problem: string;
	/** 이 종이가 무엇인지 한 문장 */
	title: string;
	/** 누가 왜 보냈는지 2~3문장 */
	summary: string;
	/** 해야 할 일 목록 */
	todos: { what: string; when: string }[];
	/** 금액·기한·장소·준비물 같은 핵심 정보 */
	facts: { label: string; value: string }[];
	/** 하지 않으면 생기는 일 (문서에 적힌 경우만) */
	consequence: string;
	/** 어려운 말 풀이 */
	glossary: { term: string; meaning: string }[];
	/** 문의처 */
	contact: string;
	/** 주의할 점 (사기 의심, 잘려서 안 보이는 부분 등) */
	caution: string;
	/** 문서에 적힌 글을 그대로 옮긴 것. 추가 질문에 답할 때 씁니다. */
	source_text: string;
}

/** 추가 질문 한 쌍 */
export interface QA {
	q: string;
	a: string;
}

/** 서버가 실패했을 때 돌려주는 오류 종류 */
export type ErrorCode = 'setup' | 'busy' | 'bad_image' | 'failed';
