/** 긴 변을 이 크기로 줄여서 보냅니다. 작은 글씨도 읽히면서 전송량과 비용이 줄어드는 크기입니다. */
const MAX_EDGE = 2000;

/**
 * 사진 파일(또는 이미지 주소)을 줄여서 JPEG 데이터로 바꿉니다.
 * 휴대폰 사진은 그대로 보내기에는 너무 커서, 브라우저에서 먼저 줄입니다.
 */
export async function toJpegDataUrl(source: Blob | string): Promise<string> {
	const url = typeof source === 'string' ? source : URL.createObjectURL(source);
	try {
		const image = await loadImage(url);
		// SVG처럼 고유 크기가 없는 이미지는 0으로 나올 수 있어 기본값을 둡니다.
		const width = image.naturalWidth || 1200;
		const height = image.naturalHeight || 1600;
		const scale = Math.min(1, MAX_EDGE / Math.max(width, height));

		const canvas = document.createElement('canvas');
		canvas.width = Math.round(width * scale);
		canvas.height = Math.round(height * scale);
		const context = canvas.getContext('2d');
		if (!context) throw new Error('canvas를 쓸 수 없습니다');
		// 투명한 배경이 검게 변하지 않도록 흰색을 먼저 칠합니다.
		context.fillStyle = '#ffffff';
		context.fillRect(0, 0, canvas.width, canvas.height);
		context.drawImage(image, 0, 0, canvas.width, canvas.height);
		return canvas.toDataURL('image/jpeg', 0.85);
	} finally {
		if (typeof source !== 'string') URL.revokeObjectURL(url);
	}
}

function loadImage(url: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const image = new Image();
		image.onload = () => resolve(image);
		image.onerror = () => reject(new Error('이미지를 열 수 없습니다'));
		image.src = url;
	});
}
