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
	pickSample: string;
	photoReady: string;
	changePhoto: string;
	explain: string;
	reading: string;
	readingHint: string;
	changeLanguage: string;
	switching: string;
	listen: string;
	stop: string;
	noVoice: string;
	what: string;
	todo: string;
	noTodo: string;
	deadline: string;
	/** 여러 방법 중 하나만 고르면 된다는 안내 */
	waysHint: string;
	addToCalendar: string;
	/** 달력에 넣기 전에 날짜를 확인하라는 안내 */
	calendarCheck: string;
	googleCalendar: string;
	calendarFile: string;
	pastDate: string;
	facts: string;
	moreFacts: string;
	accountCheck: string;
	share: string;
	shareCopied: string;
	shareFailed: string;
	/** 보내는 글 끝에 붙는 주의 문구 */
	shareNote: string;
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
	library: {
		heading: string;
		signIn: string;
		signOut: string;
		save: string;
		signInAndSave: string;
		saved: string;
		empty: string;
		loading: string;
		remove: string;
		confirmRemove: string;
		retry: string;
	};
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
		pickSample: '해 볼 안내문을 하나 골라 주세요',
		photoReady: '사진이 준비됐어요',
		changePhoto: '다른 사진으로 바꾸기',
		explain: '쉽게 알려주세요',
		reading: '안내문을 읽고 있어요',
		readingHint: '10초쯤 걸려요. 잠시만 기다려 주세요.',
		changeLanguage: '다른 말로 보기',
		switching: '다른 말로 바꾸고 있어요. 10초쯤 걸려요.',
		listen: '소리로 듣기',
		stop: '그만 듣기',
		noVoice: '이 기기에는 이 언어의 음성이 없어서 읽어드릴 수 없어요.',
		what: '이 종이는 무엇인가요?',
		todo: '해야 할 일',
		noTodo: '따로 해야 할 일은 없어요.',
		deadline: '언제까지',
		waysHint: '아래 방법 가운데 편한 것 하나만 하면 돼요.',
		addToCalendar: '달력에 넣기',
		calendarCheck: '날짜가 맞는지 안내문과 비교해 보고 넣어 주세요.',
		googleCalendar: '구글 캘린더에 넣기',
		calendarFile: '달력 파일 받기',
		pastDate: '이미 지난 날짜예요. 물어볼 곳에 확인해 보세요.',
		facts: '꼭 확인할 내용',
		moreFacts: '나머지 내용 더 보기',
		accountCheck: '계좌번호는 종이에 적힌 숫자와 한 자리씩 맞춰 보세요.',
		share: '가족에게 보내기',
		shareCopied: '내용을 복사했어요. 카카오톡이나 문자에 붙여 넣어 보내세요.',
		shareFailed: '보내지 못했어요. 다시 눌러 주세요.',
		shareNote: 'AI가 정리한 내용이에요. 중요한 내용은 물어볼 곳에 꼭 확인하세요.',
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
		library: {
			heading: '내 안내문', signIn: 'Google로 로그인', signOut: '로그아웃',
			save: '내 안내문에 요약 저장', signInAndSave: 'Google로 로그인하고 요약 저장',
			saved: '요약을 저장했어요', empty: '아직 저장한 안내문이 없어요.',
			loading: '불러오는 중…', remove: '삭제', confirmRemove: '이 요약을 삭제할까요?',
			retry: '다시 불러오기'
		},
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
		pickSample: 'Choose a notice to try',
		photoReady: 'Your photo is ready',
		changePhoto: 'Use a different photo',
		explain: 'Explain it to me',
		reading: 'Reading your notice',
		readingHint: 'This takes about 10 seconds.',
		changeLanguage: 'Read in another language',
		switching: 'Changing the language. This takes about 10 seconds.',
		listen: 'Listen',
		stop: 'Stop',
		noVoice: 'This device has no voice for this language, so it cannot be read aloud.',
		what: 'What is this paper?',
		todo: 'What you need to do',
		noTodo: 'There is nothing you need to do.',
		deadline: 'By',
		waysHint: 'Choose just one of these ways.',
		addToCalendar: 'Add to calendar',
		calendarCheck: 'Check that the date matches your notice before adding it.',
		googleCalendar: 'Add to Google Calendar',
		calendarFile: 'Download calendar file',
		pastDate: 'This date has already passed. Please check with the contact listed.',
		facts: 'Key details',
		moreFacts: 'Show more details',
		accountCheck: 'Check the account number against the paper, digit by digit.',
		share: 'Send to someone',
		shareCopied: 'Copied. Paste it into a message to send it.',
		shareFailed: 'Could not send. Please try again.',
		shareNote: 'This summary was written by AI. Confirm important details with the contact listed.',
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
		library: {
			heading: 'My notices', signIn: 'Sign in with Google', signOut: 'Sign out',
			save: 'Save summary to my notices', signInAndSave: 'Sign in with Google and save summary',
			saved: 'Summary saved', empty: 'You have no saved notices yet.',
			loading: 'Loading…', remove: 'Delete', confirmRemove: 'Delete this summary?',
			retry: 'Try again'
		},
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
		pickSample: '请选择一张要试的通知单',
		photoReady: '照片已准备好',
		changePhoto: '换一张照片',
		explain: '请为我说明',
		reading: '正在阅读通知单',
		readingHint: '大约需要10秒,请稍候。',
		changeLanguage: '用其他语言查看',
		switching: '正在切换语言,大约需要10秒。',
		listen: '朗读',
		stop: '停止朗读',
		noVoice: '此设备没有该语言的语音,无法朗读。',
		what: '这是什么文件?',
		todo: '需要做的事',
		noTodo: '没有需要您办理的事项。',
		deadline: '期限',
		waysHint: '以下方法任选一种即可。',
		addToCalendar: '添加到日历',
		calendarCheck: '添加前请对照通知单确认日期是否正确。',
		googleCalendar: '添加到 Google 日历',
		calendarFile: '下载日历文件',
		pastDate: '这个日期已经过了,请向咨询处确认。',
		facts: '重要信息',
		moreFacts: '查看其余信息',
		accountCheck: '请对照纸上的数字,逐位核对账号。',
		share: '发送给家人',
		shareCopied: '内容已复制,请粘贴到聊天或短信中发送。',
		shareFailed: '发送失败,请再试一次。',
		shareNote: '以上内容由 AI 整理。重要内容请务必向咨询处确认。',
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
		library: {
			heading: '我的通知单', signIn: '使用 Google 登录', signOut: '退出登录',
			save: '将摘要保存到我的通知单', signInAndSave: '使用 Google 登录并保存摘要',
			saved: '摘要已保存', empty: '您还没有保存通知单。',
			loading: '正在加载…', remove: '删除', confirmRemove: '要删除这份摘要吗？',
			retry: '重试'
		},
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
		pickSample: 'Hãy chọn một thông báo để thử',
		photoReady: 'Ảnh đã sẵn sàng',
		changePhoto: 'Đổi ảnh khác',
		explain: 'Giải thích giúp tôi',
		reading: 'Đang đọc thông báo',
		readingHint: 'Mất khoảng 10 giây. Vui lòng chờ một chút.',
		changeLanguage: 'Xem bằng ngôn ngữ khác',
		switching: 'Đang đổi ngôn ngữ. Mất khoảng 10 giây.',
		listen: 'Nghe đọc',
		stop: 'Dừng đọc',
		noVoice: 'Thiết bị này không có giọng đọc cho ngôn ngữ này nên không thể đọc thành tiếng.',
		what: 'Giấy này là gì?',
		todo: 'Việc bạn cần làm',
		noTodo: 'Bạn không cần làm gì thêm.',
		deadline: 'Hạn',
		waysHint: 'Chỉ cần chọn một trong các cách dưới đây.',
		addToCalendar: 'Thêm vào lịch',
		calendarCheck: 'Hãy so với thông báo để chắc chắn ngày đúng trước khi thêm.',
		googleCalendar: 'Thêm vào Google Calendar',
		calendarFile: 'Tải tệp lịch',
		pastDate: 'Ngày này đã qua. Hãy hỏi lại nơi liên hệ.',
		facts: 'Thông tin quan trọng',
		moreFacts: 'Xem thêm thông tin',
		accountCheck: 'Hãy so từng chữ số của số tài khoản với tờ giấy.',
		share: 'Gửi cho người thân',
		shareCopied: 'Đã sao chép. Hãy dán vào tin nhắn để gửi.',
		shareFailed: 'Không gửi được. Vui lòng thử lại.',
		shareNote: 'Nội dung này do AI tóm tắt. Hãy xác nhận thông tin quan trọng với nơi liên hệ.',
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
		library: {
			heading: 'Thông báo của tôi', signIn: 'Đăng nhập bằng Google', signOut: 'Đăng xuất',
			save: 'Lưu bản tóm tắt', signInAndSave: 'Đăng nhập bằng Google và lưu bản tóm tắt',
			saved: 'Đã lưu bản tóm tắt', empty: 'Bạn chưa lưu thông báo nào.',
			loading: 'Đang tải…', remove: 'Xóa', confirmRemove: 'Xóa bản tóm tắt này?',
			retry: 'Thử lại'
		},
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
