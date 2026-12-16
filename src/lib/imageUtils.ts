/**
 * Client-side canvas image compressor so uploaded hero illustrations and
 * child photos stay crisp while comfortably respecting Firestore document limits.
 */
export interface CompressedImage {
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileName: string;
}

export async function compressImageFile(
  file: File,
  options: { maxDimension: number; maxChars: number; initialQuality?: number },
): Promise<CompressedImage> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('INVALID_IMAGE_TYPE');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, options.maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

    ctx.drawImage(img, 0, 0, width, height);

    // Prefer WebP when supported, otherwise JPEG
    let mimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
    let quality = options.initialQuality ?? 0.82;
    let dataUrl = canvas.toDataURL(mimeType, quality);

    if (!dataUrl.startsWith('data:image/webp')) {
      mimeType = 'image/jpeg';
      dataUrl = canvas.toDataURL(mimeType, quality);
    }

    // Step down quality if payload exceeds maxChars
    while (dataUrl.length > options.maxChars && quality > 0.35) {
      quality = Math.max(0.35, quality - 0.1);
      dataUrl = canvas.toDataURL(mimeType, quality);
    }

    // Final downscale fallback if still too large
    if (dataUrl.length > options.maxChars) {
      const smaller = document.createElement('canvas');
      smaller.width = Math.max(1, Math.round(width * 0.7));
      smaller.height = Math.max(1, Math.round(height * 0.7));
      const sctx = smaller.getContext('2d');
      if (sctx) {
        sctx.drawImage(canvas, 0, 0, smaller.width, smaller.height);
        dataUrl = smaller.toDataURL('image/jpeg', 0.72);
        mimeType = 'image/jpeg';
      }
    }

    if (dataUrl.length > options.maxChars) {
      throw new Error('IMAGE_TOO_LARGE');
    }

    return {
      dataUrl,
      mimeType,
      fileName: file.name.slice(0, 180),
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function slugifyId(input: string, prefix: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 7);
  return cleaned ? `${cleaned}-${suffix}` : `${prefix}-${Date.now().toString(36)}-${suffix}`;
}
