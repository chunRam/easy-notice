/** 달력에 넣을 일정 하나. 하루 종일 일정으로 만듭니다. */
export interface CalendarEvent {
	title: string;
	details: string;
	/** YYYY-MM-DD */
	date: string;
}

interface Day {
	year: number;
	month: number;
	day: number;
}

/** 'YYYY-MM-DD'를 읽습니다. 달력에 없는 날짜(2월 30일 등)는 받지 않습니다. */
function parseDay(value: string): Day | null {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	if (!match) return null;
	const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
	const check = new Date(year, month - 1, day);
	if (check.getFullYear() !== year || check.getMonth() !== month - 1 || check.getDate() !== day) {
		return null;
	}
	return { year, month, day };
}

/**
 * AI가 적은 날짜를 달력 버튼에 써도 되는지 확인합니다.
 * 안내문 원문에 그 월·일이 날짜 모양("12. 31.", "12월 31일", "12/31" 등)으로 적혀 있고
 * 연도도 적혀 있을 때만 받습니다. AI가 원문에 없는 날짜를 지어냈다면 여기서 걸러집니다.
 */
export function confirmedDate(date: string, sourceText: string): string | null {
	const day = parseDay(date);
	if (!day) return null;

	// 옛 브라우저에서도 동작하도록 뒤돌아보기(lookbehind) 없이, 앞 글자가 숫자가 아닌지만 확인합니다.
	const monthDay = /(^|\D)(\d{1,2})\s*(?:월|[./-])\s*(\d{1,2})(?!\d)/g;
	let dayWritten = false;
	for (let match = monthDay.exec(sourceText); match; match = monthDay.exec(sourceText)) {
		if (Number(match[2]) === day.month && Number(match[3]) === day.day) {
			dayWritten = true;
			break;
		}
		// "26.12.31"처럼 숫자가 이어진 경우도 놓치지 않도록 한 글자씩만 건너뜁니다.
		monthDay.lastIndex = match.index + 1;
	}

	const year = new RegExp(`(^|\\D)(${day.year}|${String(day.year % 100).padStart(2, '0')})(?!\\d)`);
	return dayWritten && year.test(sourceText) ? date : null;
}

/** 오늘보다 앞선 날짜인지 (오늘은 지난 날짜가 아닙니다) */
export function isPast(date: string, today = new Date()): boolean {
	const day = parseDay(date);
	if (!day) return false;
	const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
	return new Date(day.year, day.month - 1, day.day) < start;
}

/** 화면에 보여줄 날짜 글. 예: 2026년 12월 31일 목요일 */
export function formatDate(date: string, locale: string): string {
	const day = parseDay(date);
	if (!day) return date;
	return new Date(day.year, day.month - 1, day.day).toLocaleDateString(locale, {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
		weekday: 'long'
	});
}

const pad = (value: number, length = 2) => String(value).padStart(length, '0');
const compact = (day: Day) => `${pad(day.year, 4)}${pad(day.month)}${pad(day.day)}`;

/** 하루 종일 일정의 시작일과 끝나는 날(다음 날)을 YYYYMMDD로 돌려줍니다. */
function span(date: string): [string, string] | null {
	const day = parseDay(date);
	if (!day) return null;
	const next = new Date(day.year, day.month - 1, day.day + 1);
	return [
		compact(day),
		compact({ year: next.getFullYear(), month: next.getMonth() + 1, day: next.getDate() })
	];
}

/** 구글 캘린더의 "일정 만들기" 화면을 여는 주소 */
export function googleCalendarUrl(event: CalendarEvent): string {
	const dates = span(event.date);
	if (!dates) return '';
	const params = new URLSearchParams({
		action: 'TEMPLATE',
		text: event.title,
		dates: dates.join('/'),
		details: event.details
	});
	return `https://calendar.google.com/calendar/render?${params}`;
}

/** 달력 파일(.ics)에서 특별한 뜻을 가진 글자를 풀어 씁니다. */
const escapeText = (value: string) =>
	value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** 달력 파일은 한 줄이 75바이트를 넘으면 안 되므로, 긴 줄은 접어서 씁니다. */
function fold(line: string): string {
	const encoder = new TextEncoder();
	const lines: string[] = [];
	let current = '';
	let size = 0;
	for (const char of line) {
		const bytes = encoder.encode(char).length;
		// 접힌 줄은 맨 앞에 빈칸 한 칸이 붙으므로 73바이트까지만 채웁니다.
		if (size + bytes > 73) {
			lines.push(current);
			current = ' ';
			size = 1;
		}
		current += char;
		size += bytes;
	}
	lines.push(current);
	return lines.join('\r\n');
}

/** 달력 파일(.ics) 내용을 만듭니다. 전날 아침 9시에 알림이 울리게 합니다. */
export function icsFile(event: CalendarEvent, now = new Date()): string {
	const dates = span(event.date);
	if (!dates) return '';
	const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
	const uid = `${stamp}-${Math.random().toString(36).slice(2, 10)}@easy-notice`;
	return [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//easy-notice//KO',
		'CALSCALE:GREGORIAN',
		'METHOD:PUBLISH',
		'BEGIN:VEVENT',
		`UID:${uid}`,
		`DTSTAMP:${stamp}`,
		`DTSTART;VALUE=DATE:${dates[0]}`,
		`DTEND;VALUE=DATE:${dates[1]}`,
		`SUMMARY:${escapeText(event.title)}`,
		`DESCRIPTION:${escapeText(event.details)}`,
		'TRANSP:TRANSPARENT',
		'BEGIN:VALARM',
		'ACTION:DISPLAY',
		`DESCRIPTION:${escapeText(event.title)}`,
		// 하루 종일 일정은 0시에 시작하므로, 15시간 전이면 전날 아침 9시입니다.
		'TRIGGER:-PT15H',
		'END:VALARM',
		'END:VEVENT',
		'END:VCALENDAR'
	]
		.map(fold)
		.join('\r\n');
}

/** 달력 파일을 내려받게 합니다. 휴대폰에서는 받은 파일을 열면 달력 앱이 일정을 추가합니다. */
export function downloadIcs(event: CalendarEvent, fileName: string) {
	const blob = new Blob([icsFile(event)], { type: 'text/calendar;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = fileName;
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
