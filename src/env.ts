import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * 서버에서만 쓰는 설정값입니다. 값은 `.env` 파일(내 컴퓨터) 또는 배포 서비스의 환경 변수에 적습니다.
 * 브라우저로는 전달되지 않으므로 API 키가 노출되지 않습니다.
 */
export const variables = defineEnvVars({
	LLM_API_KEY: {
		description: 'LLM API 키 (예: OpenRouter에서 발급한 키)',
		// 키가 없어도 앱은 켜지고, 설명을 요청할 때 안내 메시지를 보여줍니다.
		schema: (value) => value?.trim() || undefined
	},
	LLM_BASE_URL: {
		description: 'OpenAI 호환 API 주소. 다른 서비스로 바꿀 때 이 값만 고칩니다.',
		schema: (value) => (value?.trim() || 'https://openrouter.ai/api/v1').replace(/\/+$/, '')
	},
	LLM_MODEL: {
		description: '사용할 모델 이름. 사진(이미지)을 읽을 수 있는 모델이어야 합니다.',
		schema: (value) => value?.trim() || 'anthropic/claude-haiku-5.5'
	}
});
