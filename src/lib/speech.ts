/**
 * 브라우저에 내장된 음성 읽기 기능을 씁니다.
 * 별도 서비스나 비용 없이 기기에 설치된 음성으로 읽어 줍니다.
 */

/** 읽기를 새로 시작하거나 멈출 때마다 바뀌는 번호. 이전 읽기의 끝남 신호를 구별하는 데 씁니다. */
let session = 0;

export function speechSupported(): boolean {
	return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/** 기기에 해당 언어(예: 'vi-VN')의 음성이 있는지 확인합니다. 목록을 아직 못 받았으면 있다고 봅니다. */
export function hasVoice(lang: string): boolean {
	const voices = speechSynthesis.getVoices();
	if (voices.length === 0) return true;
	return voices.some((voice) => sameLanguage(voice.lang, lang));
}

/**
 * 여러 문단을 차례로 읽습니다. 한 번에 긴 글을 넘기면 중간에 끊기는 브라우저가 있어 문단별로 나눠 읽습니다.
 * 끝까지 읽었거나 오류로 멈추면 onEnd가 불립니다. stopSpeaking으로 멈춘 경우에는 불리지 않습니다.
 */
export function speak(paragraphs: string[], lang: string, rate: number, onEnd: () => void): void {
	stopSpeaking();
	const mine = ++session;
	const finish = () => {
		if (mine === session) onEnd();
	};

	const voice = speechSynthesis.getVoices().find((candidate) => sameLanguage(candidate.lang, lang));
	const queue = paragraphs.map((paragraph) => paragraph.trim()).filter(Boolean);
	if (queue.length === 0) {
		finish();
		return;
	}

	queue.forEach((paragraph, index) => {
		const utterance = new SpeechSynthesisUtterance(paragraph);
		utterance.lang = lang;
		utterance.rate = rate;
		if (voice) utterance.voice = voice;
		if (index === queue.length - 1) utterance.onend = finish;
		utterance.onerror = finish;
		speechSynthesis.speak(utterance);
	});
}

export function stopSpeaking(): void {
	session++;
	if (speechSupported()) speechSynthesis.cancel();
}

/** 'ko-KR'과 'ko_KR', 'ko'를 같은 언어로 봅니다. */
function sameLanguage(a: string, b: string): boolean {
	const primary = (code: string) => code.toLowerCase().split(/[-_]/)[0];
	return primary(a) === primary(b);
}
