/**
 * Compresses an uploaded image file to a lightweight base64 data URL (max 360x360)
 * so local IndexedDB storage and menu.json exports remain fast to load.
 */
export function compressImageFile(file: File, maxDimension = 360): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          }
        } else {
          if (height > maxDimension) {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // Prefer compact WebP (preserves transparency); fall back to white-backed JPEG if WebP is unsupported
        const webpDataUrl = canvas.toDataURL('image/webp', 0.76);
        if (webpDataUrl.startsWith('data:image/webp')) {
          resolve(webpDataUrl);
          return;
        }

        const jpegCanvas = document.createElement('canvas');
        jpegCanvas.width = width;
        jpegCanvas.height = height;
        const jpegCtx = jpegCanvas.getContext('2d');
        if (jpegCtx) {
          jpegCtx.fillStyle = '#ffffff';
          jpegCtx.fillRect(0, 0, width, height);
          jpegCtx.drawImage(img, 0, 0, width, height);
          resolve(jpegCanvas.toDataURL('image/jpeg', 0.78));
          return;
        }

        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
