import { del, get, keys, set } from 'idb-keyval';

const PHOTO_PREFIX = 'sbd:v1:photo:';

export async function savePhotoDataUrl(id: string, dataUrl: string): Promise<void> {
  await set(`${PHOTO_PREFIX}${id}`, dataUrl);
}

export async function getPhotoDataUrl(id: string): Promise<string | undefined> {
  return get<string>(`${PHOTO_PREFIX}${id}`);
}

export async function deletePhotoDataUrl(id: string): Promise<void> {
  await del(`${PHOTO_PREFIX}${id}`);
}

export async function clearAllPhotos(): Promise<void> {
  const allKeys = await keys();
  await Promise.all(
    allKeys
      .filter((k) => typeof k === 'string' && k.startsWith(PHOTO_PREFIX))
      .map((k) => del(k)),
  );
}

/**
 * Compress image file to max 1024 px width JPEG in browser canvas.
 */
export async function compressImageFile(file: File, maxWidth = 1024): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file foto'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Gagal memuat gambar'));
    image.src = dataUrl;
  });

  const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
  const w = Math.max(1, Math.round(img.width * ratio));
  const h = Math.max(1, Math.round(img.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.78);
}

/**
 * Generate a realistic sample field photo (data URL JPEG) for seeded / scripted demo tasks.
 */
export function generateSampleFieldPhoto(label: string, subtitle: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Sky / overcast rain scene
  const sky = ctx.createLinearGradient(0, 0, 0, 220);
  sky.addColorStop(0, '#5a738c');
  sky.addColorStop(1, '#9fb3c4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 640, 220);

  // River / puddle water
  const water = ctx.createLinearGradient(0, 220, 0, 400);
  water.addColorStop(0, '#6b6550');
  water.addColorStop(1, '#474336');
  ctx.fillStyle = water;
  ctx.fillRect(0, 220, 640, 180);

  // Embankment wall & greenery
  ctx.fillStyle = '#3f6143';
  ctx.fillRect(0, 170, 640, 52);
  ctx.fillStyle = '#8b9296';
  ctx.fillRect(0, 212, 640, 24);

  // Water ripples
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(30 + i * 70, 260 + (i % 3) * 28);
    ctx.lineTo(120 + i * 70, 260 + (i % 3) * 28);
    ctx.stroke();
  }

  // Stamp bar
  ctx.fillStyle = 'rgba(14, 34, 51, 0.84)';
  ctx.fillRect(16, 332, 608, 52);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(label, 28, 355);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '14px sans-serif';
  ctx.fillText(`${subtitle} • Foto simulasi lapangan`, 28, 376);

  return canvas.toDataURL('image/jpeg', 0.8);
}
