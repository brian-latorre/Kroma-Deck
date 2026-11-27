import { CustomSceneElement } from '../types/presentation';

const MAX_IMAGE_DIM = 1600;
const JPEG_QUALITY = 0.86;

function blobToRawDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Downscales & compresses local/pasted images onto an offscreen canvas so they stay crisp on 1920x1080
 * while remaining lightweight for localStorage persistence and live BroadcastChannel sync.
 */
export async function fileOrBlobToOptimizedDataUrl(blob: Blob): Promise<{
  dataUrl: string;
  width: number;
  height: number;
}> {
  // SVG files can be read directly without rasterizing
  if (blob.type === 'image/svg+xml') {
    const dataUrl = await blobToRawDataUrl(blob);
    return { dataUrl, width: 800, height: 520 };
  }

  const rawUrl = await blobToRawDataUrl(blob);
  if (!rawUrl) {
    throw new Error('Imagen vacía.');
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const natW = img.naturalWidth || 800;
        const natH = img.naturalHeight || 520;
        const ratio = Math.min(1, MAX_IMAGE_DIM / Math.max(natW, natH));
        const targetW = Math.max(1, Math.round(natW * ratio));
        const targetH = Math.max(1, Math.round(natH * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: rawUrl, width: natW, height: natH });
          return;
        }

        ctx.drawImage(img, 0, 0, targetW, targetH);

        // Keep PNG/WebP alpha transparency when source is PNG or WebP
        const isAlphaFormat = blob.type === 'image/png' || blob.type === 'image/webp';
        let optimized: string;
        if (isAlphaFormat) {
          optimized = canvas.toDataURL('image/webp', 0.9);
          if (!optimized.startsWith('data:image/webp')) {
            optimized = canvas.toDataURL('image/png');
          }
        } else {
          optimized = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
        }

        // Fallback to rawUrl if compression somehow grew larger
        resolve({
          dataUrl: optimized.length < rawUrl.length ? optimized : rawUrl,
          width: targetW,
          height: targetH,
        });
      } catch {
        resolve({ dataUrl: rawUrl, width: img.naturalWidth || 800, height: img.naturalHeight || 520 });
      }
    };
    img.onerror = () => {
      resolve({ dataUrl: rawUrl, width: 800, height: 520 });
    };
    img.src = rawUrl;
  });
}

/**
 * Builds a properly proportioned CustomSceneElement of type "image" centered on the 1920x1080 stage.
 */
export function createImageSceneElement(
  imageSrc: string,
  options?: {
    label?: string;
    naturalWidth?: number;
    naturalHeight?: number;
    x?: number;
    y?: number;
    maxW?: number;
    maxH?: number;
    zIndex?: number;
  }
): CustomSceneElement {
  const natW = options?.naturalWidth && options.naturalWidth > 0 ? options.naturalWidth : 960;
  const natH = options?.naturalHeight && options.naturalHeight > 0 ? options.naturalHeight : 600;
  const maxW = options?.maxW ?? 820;
  const maxH = options?.maxH ?? 560;
  const scale = Math.min(maxW / natW, maxH / natH, 1.4);
  const w = Math.max(180, Math.round(natW * scale));
  const h = Math.max(140, Math.round(natH * scale));
  const x = options?.x ?? Math.round((1920 - w) / 2);
  const y = options?.y ?? Math.round((1080 - h) / 2);

  return {
    id: `el-img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    type: 'image',
    label: options?.label || 'Imagen',
    x,
    y,
    w,
    h,
    rotation: 0,
    zIndex: options?.zIndex,
    imageSrc,
    imageAlt: options?.label || 'Imagen insertada',
    imageFit: 'cover',
    imageMask: 'rounded',
    crop: { top: 0, right: 0, bottom: 0, left: 0 },
    imageZoom: 1,
    imageOffsetX: 50,
    imageOffsetY: 50,
    containerStyle: 'open',
  };
}
