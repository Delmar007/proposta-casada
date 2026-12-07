'use client';

export interface PlateBox {
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
}

export interface PlateCheckVehicleResult {
  checkedCount: number;
  platesFoundCount: number;
  photosWithPlates: number[];
  maskedPhotos: string[];
  error?: string;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Falha ao carregar imagem para cobertura de placa.'));
    img.src = src;
  });
}

/**
 * Pinta uma tarja preta sólida sobre todas as placas detectadas na imagem
 * (mesma lógica de privacidade do projeto delmar-vendeseucarro).
 */
export async function paintPlatesOnImage(imageSrc: string, boxes: PlateBox[]): Promise<string> {
  if (!boxes || boxes.length === 0) return imageSrc;

  const img = await loadImageElement(imageSrc);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageSrc;

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  boxes.forEach((box) => {
    const padX = Math.max(4, Math.round((box.xmax - box.xmin) * 0.06));
    const padY = Math.max(4, Math.round((box.ymax - box.ymin) * 0.1));
    const x = Math.max(0, box.xmin - padX);
    const y = Math.max(0, box.ymin - padY);
    const w = Math.min(canvas.width - x, box.xmax - box.xmin + padX * 2);
    const h = Math.min(canvas.height - y, box.ymax - box.ymin + padY * 2);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.96)';
    ctx.fillRect(x, y, w, h);
  });

  return canvas.toDataURL('image/jpeg', 0.9);
}

/**
 * Verifica todas as fotos de um anúncio via API Plate Recognizer e pinta
 * automaticamente todas as placas aparentes encontradas.
 */
export async function verifyAndMaskVehiclePhotos(
  photos: string[],
  onProgress?: (current: number, total: number) => void
): Promise<PlateCheckVehicleResult> {
  const maskedPhotos: string[] = [...photos];
  const photosWithPlates: number[] = [];
  let platesFoundCount = 0;

  for (let i = 0; i < photos.length; i++) {
    const photoUrl = photos[i];
    onProgress?.(i + 1, photos.length);
    if (!photoUrl) continue;

    const res = await fetch('/api/admin/plate-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageUrl: photoUrl }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `Erro ao analisar a foto ${i + 1}.`);
    }

    const boxes: PlateBox[] = Array.isArray(data.boxes) ? data.boxes : [];
    if (boxes.length > 0) {
      platesFoundCount += boxes.length;
      photosWithPlates.push(i);
      const sourceForCanvas =
        typeof data.imageDataUrl === 'string' && data.imageDataUrl ? data.imageDataUrl : photoUrl;
      maskedPhotos[i] = await paintPlatesOnImage(sourceForCanvas, boxes);
    }
  }

  return {
    checkedCount: photos.length,
    platesFoundCount,
    photosWithPlates,
    maskedPhotos,
  };
}
