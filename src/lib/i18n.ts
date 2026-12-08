import type { ErrorCode, Mode } from './types.ts';

/** 설명 방식 선택 버튼에 쓰는 정보. speech는 음성으로 읽을 때의 언어 코드입니다. */
export const MODES: { id: Mode; label: string; hint: string; speech: string; htmlLang: string }[] = [
	{ id: 'easy-ko', label: '쉬운 한국어', hint: '어려운 말을 쉽게', speech: 'ko-KR', htmlLang: 'ko' },
	{ id: 'en', label: 'English', hint: 'Explain in English', speech: 'en-US', htmlLang: 'en' },
	{ id: 'zh', label: '中文', hint: '用中文说明', speech: 'zh-CN', htmlLang: 'zh-Hans' },
	{ id: 'vi', label: 'Tiếng Việt', hint: 'Giải thích bằng tiếng Việt', speech: 'vi-VN', htmlLang: 'vi' }
];

export interface Strings {
	tagline: string;
	stepMode: string;
	stepPhoto: string;
	takePhoto: string;
	pickPhoto: string;
	trySample: string;
	photoReady: string;
	changePhoto: string;
	explain: string;
	reading: string;
	readingHint: string;
	listen: string;
	stop: string;
	noVoice: string;
	what: string;
	todo: string;
	noTodo: string;
	deadline: string;
	facts: string;
	consequence: string;
	glossary: string;
	contact: string;
	caution: string;
	original: string;
	askTitle: string;
	askHint: string;
	askPlaceholder: string;
	send: string;
	answering: string;
	suggestions: string[];
	another: string;
	textSize: string;
	privacy: string;
	disclaimer: string;
	unreadable: string;
	errors: Record<ErrorCode, string>;
}

export const STRINGS: Record<Mode, Strings> = {
	'easy-ko': {
		tagline: '안내문을 사진으로 찍으면 쉬운 말로 알려드려요',
		stepMode: '어떤 말로 알려드릴까요?',
		stepPhoto: '안내문 사진을 올려 주세요',
		takePhoto: '사진 찍기',
		pickPhoto: '사진 고르기',
		trySample: '예시 안내문으로 해보기',
		photoReady: '사진이 준비됐어요',
		changePhoto: '다른 사진으로 바꾸기',
		explain: '쉽게 알려주세요',
		reading: '안내문을 읽고 있어요',
		readingHint: '10초쯤 걸려요. 잠시만 기다려 주세요.',
		listen: '소리로 듣기',
		stop: '그만 듣기',
		noVoice: '이 기기에는 이 언어의 음성이 없어서 읽어드릴 수 없어요.',
		what: '이 종이는 무엇인가요?',
		todo: '해야 할 일',
		noTodo: '따로 해야 할 일은 없어요.',
		deadline: '언제까지',
		facts: '꼭 확인할 내용',
		consequence: '하지 않으면 어떻게 되나요?',
		glossary: '어려운 말 풀이',
		contact: '물어볼 곳',
		caution: '조심하세요',
		original: '안내문에 적힌 글 보기',
		askTitle: '더 물어보기',
		askHint: '이 안내문에 대해 궁금한 것을 물어보세요.',
		askPlaceholder: '궁금한 것을 적어 주세요',
		send: '물어보기',
		answering: '답을 찾고 있어요',
		suggestions: ['안 하면 어떻게 되나요?', '무엇을 준비해야 하나요?', '어디에 물어보면 되나요?'],
		another: '다른 안내문 보기',
		textSize: '글씨 크게',
		privacy: '올린 사진은 저장하지 않아요.',
		disclaimer: 'AI가 틀릴 수 있어요. 돈이나 날짜처럼 중요한 내용은 물어볼 곳에 꼭 확인하세요.',
		unreadable: '안내문을 읽지 못했어요',
		errors: {
			setup: '서비스 설정에 문제가 있어요. 관리자에게 알려 주세요.',
			busy: '지금 이용하는 사람이 많아요. 잠시 뒤에 다시 눌러 주세요.',
			bad_image: '이 사진은 읽을 수 없어요. 다른 사진으로 다시 해 주세요.',
			failed: '문제가 생겼어요. 다시 한 번 눌러 주세요.'
		}
	},
	en: {
		tagline: 'Take a photo of a Korean notice and get a plain explanation',
		stepMode: 'Which language should we use?',
		stepPhoto: 'Add a photo of the notice',
		takePhoto: 'Take a photo',
		pickPhoto: 'Choose a photo',
		trySample: 'Try with a sample notice',
		photoReady: 'Your photo is ready',
		changePhoto: 'Use a different photo',
		explain: 'Explain it to me',
		reading: 'Reading your notice',
		readingHint: 'This takes about 10 seconds.',
		listen: 'Listen',
		stop: 'Stop',
		noVoice: 'This device has no voice for this language, so it cannot be read aloud.',
		what: 'What is this paper?',
		todo: 'What you need to do',
		noTodo: 'There is nothing you need to do.',
		deadline: 'By',
		facts: 'Key details',
		consequence: 'What happens if you do nothing?',
		glossary: 'Korean words explained',
		contact: 'Where to ask',
		caution: 'Be careful',
		original: 'Show the original Korean text',
		askTitle: 'Ask more',
		askHint: 'Ask anything about this notice.',
		askPlaceholder: 'Type your question',
		send: 'Ask',
		answering: 'Looking for the answer',
		suggestions: ['What happens if I do nothing?', 'What do I need to bring?', 'Who can I ask?'],
		another: 'Read another notice',
		textSize: 'Larger text',
		privacy: 'Your photo is not stored.',
		disclaimer: 'AI can make mistakes. Confirm important details such as money and dates with the contact listed.',
		unreadable: 'We could not read this notice',
		errors: {
			setup: 'The service is not set up correctly. Please tell the administrator.',
			busy: 'The service is busy right now. Please try again in a moment.',
			bad_image: 'This photo cannot be read. Please try a different photo.',
			failed: 'Something went wrong. Please try again.'
		}
	},
	zh: {
		tagline: '拍下韩文通知单,用简单的话为您说明',
		stepMode: '用哪种语言为您说明?',
		stepPhoto: '请上传通知单的照片',
		takePhoto: '拍照',
		pickPhoto: '选择照片',
		trySample: '用示例通知单试一试',
		photoReady: '照片已准备好',
		changePhoto: '换一张照片',
		explain: '请为我说明',
		reading: '正在阅读通知单',
		readingHint: '大约需要10秒,请稍候。',
		listen: '朗读',
		stop: '停止朗读',
		noVoice: '此设备没有该语言的语音,无法朗读。',
		what: '这是什么文件?',
		todo: '需要做的事',
		noTodo: '没有需要您办理的事项。',
		deadline: '期限',
		facts: '重要信息',
		consequence: '不办理会怎样?',
		glossary: '韩语词语解释',
		contact: '咨询方式',
		caution: '请注意',
		original: '查看韩文原文',
		askTitle: '继续提问',
		askHint: '关于这份通知单,有什么想问的都可以问。',
		askPlaceholder: '请输入您的问题',
		send: '提问',
		answering: '正在查找答案',
		suggestions: ['不办理会怎样?', '需要准备什么?', '可以向哪里咨询?'],
		another: '查看其他通知单',
		textSize: '放大文字',
		privacy: '上传的照片不会被保存。',
		disclaimer: 'AI 可能出错。金额、日期等重要内容,请务必向咨询处确认。',
		unreadable: '无法读取这份通知单',
		errors: {
			setup: '服务设置有问题,请告知管理员。',
			busy: '现在使用的人较多,请稍后再试。',
			bad_image: '无法读取这张照片,请换一张照片再试。',
			failed: '出现了问题,请再试一次。'
		}
	},
	vi: {
		tagline: 'Chụp ảnh thông báo tiếng Hàn để được giải thích dễ hiểu',
		stepMode: 'Bạn muốn giải thích bằng ngôn ngữ nào?',
		stepPhoto: 'Hãy tải ảnh thông báo lên',
		takePhoto: 'Chụp ảnh',
		pickPhoto: 'Chọn ảnh',
		trySample: 'Thử với thông báo mẫu',
		photoReady: 'Ảnh đã sẵn sàng',
		changePhoto: 'Đổi ảnh khác',
		explain: 'Giải thích giúp tôi',
		reading: 'Đang đọc thông báo',
		readingHint: 'Mất khoảng 10 giây. Vui lòng chờ một chút.',
		listen: 'Nghe đọc',
		stop: 'Dừng đọc',
		noVoice: 'Thiết bị này không có giọng đọc cho ngôn ngữ này nên không thể đọc thành tiếng.',
		what: 'Giấy này là gì?',
		todo: 'Việc bạn cần làm',
		noTodo: 'Bạn không cần làm gì thêm.',
		deadline: 'Hạn',
		facts: 'Thông tin quan trọng',
		consequence: 'Nếu không làm thì sao?',
		glossary: 'Giải thích từ tiếng Hàn',
		contact: 'Nơi liên hệ',
		caution: 'Hãy cẩn thận',
		original: 'Xem nguyên văn tiếng Hàn',
		askTitle: 'Hỏi thêm',
		askHint: 'Bạn có thể hỏi bất cứ điều gì về thông báo này.',
		askPlaceholder: 'Nhập câu hỏi của bạn',
		send: 'Hỏi',
		answering: 'Đang tìm câu trả lời',
		suggestions: ['Nếu không làm thì sao?', 'Tôi cần chuẩn bị gì?', 'Tôi có thể hỏi ở đâu?'],
		another: 'Xem thông báo khác',
		textSize: 'Chữ to hơn',
		privacy: 'Ảnh bạn tải lên không được lưu lại.',
		disclaimer: 'AI có thể sai. Hãy xác nhận những thông tin quan trọng như số tiền và ngày tháng với nơi liên hệ.',
		unreadable: 'Không đọc được thông báo này',
		errors: {
			setup: 'Dịch vụ chưa được cài đặt đúng. Vui lòng báo cho quản trị viên.',
			busy: 'Hiện có nhiều người đang dùng. Vui lòng thử lại sau ít phút.',
			bad_image: 'Không đọc được ảnh này. Vui lòng thử ảnh khác.',
			failed: 'Đã xảy ra lỗi. Vui lòng thử lại.'
		}
	}
};
