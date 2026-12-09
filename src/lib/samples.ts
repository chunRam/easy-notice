import type { Mode } from './types.ts';

/**
 * "예시 안내문으로 해보기"에서 고를 수 있는 안내문 목록.
 * 첫 번째는 체험용으로 만든 가상의 안내문이고, 나머지는 기관이 웹에 공개한 실제 안내문입니다.
 * (출처는 README의 "예시 안내문 출처"에 적어 두었습니다.)
 * src는 AI에게 읽힐 그림, thumb은 고르는 화면에 보여 주는 작은 그림입니다.
 */
export const SAMPLES: { id: string; src: string; thumb: string; label: Record<Mode, string> }[] = [
	{
		id: 'water-bill',
		src: '/sample-notice.svg',
		thumb: '/sample-notice.svg',
		label: {
			'easy-ko': '수도요금 안내문',
			en: 'Water bill',
			zh: '水费通知单',
			vi: 'Hóa đơn tiền nước'
		}
	},
	{
		id: 'electricity',
		src: '/samples/electricity.jpg',
		thumb: '/samples/thumb/electricity.jpg',
		label: {
			'easy-ko': '전기요금 청구서',
			en: 'Electricity bill',
			zh: '电费账单',
			vi: 'Hóa đơn tiền điện'
		}
	},
	{
		id: 'gas',
		src: '/samples/gas.jpg',
		thumb: '/samples/thumb/gas.jpg',
		label: {
			'easy-ko': '도시가스 고지서',
			en: 'City gas bill',
			zh: '燃气费账单',
			vi: 'Hóa đơn tiền gas'
		}
	},
	{
		id: 'school-letter',
		src: '/samples/school-letter.png',
		thumb: '/samples/thumb/school-letter.jpg',
		label: {
			'easy-ko': '학교 가정통신문',
			en: 'School letter to parents',
			zh: '学校家长通知书',
			vi: 'Thông báo của trường'
		}
	},
	{
		id: 'water-outage',
		src: '/samples/water-outage.jpg',
		thumb: '/samples/thumb/water-outage.jpg',
		label: {
			'easy-ko': '단수 안내문',
			en: 'Water outage notice',
			zh: '停水通知',
			vi: 'Thông báo cúp nước'
		}
	},
	{
		id: 'stay-extension',
		src: '/samples/stay-extension.jpg',
		thumb: '/samples/thumb/stay-extension.jpg',
		label: {
			'easy-ko': '체류기간 연장 안내',
			en: 'Visa extension guide',
			zh: '延长居留期限指南',
			vi: 'Hướng dẫn gia hạn lưu trú'
		}
	},
	{
		id: 'health-checkup',
		src: '/samples/health-checkup.jpg',
		thumb: '/samples/thumb/health-checkup.jpg',
		label: {
			'easy-ko': '건강검진표',
			en: 'Health checkup form',
			zh: '健康体检表',
			vi: 'Phiếu khám sức khỏe'
		}
	},
	{
		id: 'local-tax',
		src: '/samples/local-tax.jpg',
		thumb: '/samples/thumb/local-tax.jpg',
		label: {
			'easy-ko': '지방세 안내',
			en: 'Local tax guide',
			zh: '地方税指南',
			vi: 'Hướng dẫn thuế địa phương'
		}
	}
];
