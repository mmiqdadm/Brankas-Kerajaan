/**
 * Utility for resizing and compressing images on the client-side
 * before saving to state, localStorage, or sending over sync.
 */

export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0.1 to 1.0
  mimeType?: string; // e.g. 'image/jpeg'
}

export async function compressImageFile(
  file: File,
  options: CompressOptions = {}
): Promise<{ dataUrl: string; base64: string; sizeKB: number }> {
  const {
    maxWidth = 1024,
    maxHeight = 1024,
    quality = 0.75,
    mimeType = 'image/jpeg',
  } = options;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format file gambar tidak valid'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Calculate scaled aspect ratio
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return reject(new Error('Canvas 2D context tidak didukung'));
        }

        // Draw image onto canvas
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Export as compressed data URL
        const dataUrl = canvas.toDataURL(mimeType, quality);
        const base64 = dataUrl.split(',')[1] || '';
        const sizeKB = Math.round((dataUrl.length * 3) / 4 / 1024);

        resolve({ dataUrl, base64, sizeKB });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export async function compressBase64Image(
  base64OrDataUrl: string,
  options: CompressOptions = {}
): Promise<{ dataUrl: string; base64: string; sizeKB: number }> {
  const {
    maxWidth = 1024,
    maxHeight = 1024,
    quality = 0.75,
    mimeType = 'image/jpeg',
  } = options;

  const src = base64OrDataUrl.startsWith('data:')
    ? base64OrDataUrl
    : `data:image/jpeg;base64,${base64OrDataUrl}`;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Format data gambar tidak valid'));
    img.onload = () => {
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas 2D context tidak didukung'));

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const dataUrl = canvas.toDataURL(mimeType, quality);
      const base64 = dataUrl.split(',')[1] || '';
      const sizeKB = Math.round((dataUrl.length * 3) / 4 / 1024);

      resolve({ dataUrl, base64, sizeKB });
    };
    img.src = src;
  });
}
