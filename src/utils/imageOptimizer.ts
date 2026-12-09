export type ClientImagePreset = 'book-cover' | 'collection-cover';

const CLIENT_PRESETS: Record<
  ClientImagePreset,
  { maxWidth: number; maxHeight: number; quality: number }
> = {
  'book-cover': { maxWidth: 380, maxHeight: 570, quality: 0.78 },
  'collection-cover': { maxWidth: 640, maxHeight: 360, quality: 0.78 },
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

export async function optimizeImageDataUrl(
  rawDataUrl: string,
  preset: ClientImagePreset
): Promise<string> {
  const cfg = CLIENT_PRESETS[preset];
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const origW = img.naturalWidth;
      const origH = img.naturalHeight;
      if (!origW || !origH) {
        resolve(rawDataUrl);
        return;
      }
      const scale = Math.min(1, cfg.maxWidth / origW, cfg.maxHeight / origH);
      const targetW = Math.max(1, Math.round(origW * scale));
      const targetH = Math.max(1, Math.round(origH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const webpDataUrl = canvas.toDataURL('image/webp', cfg.quality);
      if (webpDataUrl.startsWith('data:image/webp')) {
        resolve(webpDataUrl);
        return;
      }
      const jpegDataUrl = canvas.toDataURL('image/jpeg', cfg.quality);
      resolve(jpegDataUrl.startsWith('data:image/') ? jpegDataUrl : rawDataUrl);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export async function optimizeImageFile(
  file: File,
  preset: ClientImagePreset
): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  return optimizeImageDataUrl(rawDataUrl, preset);
}
