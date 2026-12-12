export interface PhotoAdjustments {
  brightness: number; // -25..35
  contrast: number;   // -15..30
  saturation: number; // -15..28
  warmth: number;     // -20..22
  shadows: number;    // 0..45
  note?: string;
}

export interface LiveSceneAnalysis {
  status: "optimal" | "low-light" | "backlit" | "soft";
  label: string;
  sharpness: number;
  luminance: number;
}

export const NEUTRAL_ADJUSTMENTS: PhotoAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  shadows: 0,
};

export const PRESET_ADJUSTMENTS: Record<"natural" | "warm" | "crisp", PhotoAdjustments> = {
  natural: { brightness: 5, contrast: 8, saturation: 6, warmth: 3, shadows: 14, note: "Balance natural de luz y color" },
  warm: { brightness: 7, contrast: 10, saturation: 10, warmth: 12, shadows: 18, note: "Luz cálida suave con sombras abiertas" },
  crisp: { brightness: 4, contrast: 16, saturation: 9, warmth: -2, shadows: 10, note: "Contraste definido y tonos limpios" },
};

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * Real-time lightweight viewfinder analyzer (runs in <1ms on a 96x72 sample).
 * Estimates focus sharpness (Laplacian energy) and lighting balance.
 */
export function analyzeLiveFrame(video: HTMLVideoElement, scratchCanvas: HTMLCanvasElement): LiveSceneAnalysis | null {
  if (video.videoWidth === 0 || video.videoHeight === 0) return null;
  const w = 96;
  const h = 72;
  if (scratchCanvas.width !== w) scratchCanvas.width = w;
  if (scratchCanvas.height !== h) scratchCanvas.height = h;
  const ctx = scratchCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Float32Array(w * h);

  let totalLum = 0;
  let centerLum = 0;
  let centerCount = 0;
  let borderLum = 0;
  let borderCount = 0;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = (y * w + x) * 4;
      const lum = 0.299 * data[idx]! + 0.587 * data[idx + 1]! + 0.114 * data[idx + 2]!;
      gray[y * w + x] = lum;
      totalLum += lum;
      const inCenter = x >= w * 0.25 && x <= w * 0.75 && y >= h * 0.2 && y <= h * 0.8;
      if (inCenter) {
        centerLum += lum;
        centerCount += 1;
      } else {
        borderLum += lum;
        borderCount += 1;
      }
    }
  }

  // Center Laplacian variance for focus/sharpness
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  for (let y = Math.floor(h * 0.2); y < Math.floor(h * 0.8); y += 1) {
    for (let x = Math.floor(w * 0.2); x < Math.floor(w * 0.8); x += 1) {
      const c = gray[y * w + x]!;
      const lap = gray[(y - 1) * w + x]! + gray[(y + 1) * w + x]! + gray[y * w + (x - 1)]! + gray[y * w + (x + 1)]! - 4 * c;
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount += 1;
    }
  }

  const meanLap = lapCount > 0 ? lapSum / lapCount : 0;
  const sharpness = lapCount > 0 ? lapSqSum / lapCount - meanLap * meanLap : 0;
  const avgLum = totalLum / (w * h);
  const avgCenter = centerCount > 0 ? centerLum / centerCount : avgLum;
  const avgBorder = borderCount > 0 ? borderLum / borderCount : avgLum;

  if (avgCenter < 72 && avgBorder - avgCenter > 42) {
    return { status: "backlit", label: "Contraluz · IA compensará rostro", sharpness, luminance: avgLum };
  }
  if (avgLum < 72) {
    return { status: "low-light", label: "Poca luz · Retoque IA listo", sharpness, luminance: avgLum };
  }
  if (sharpness < 140) {
    return { status: "soft", label: "Autoenfocando… mantén firme", sharpness, luminance: avgLum };
  }
  return { status: "optimal", label: "Enfoque nítido · Luz ideal", sharpness, luminance: avgLum };
}

/**
 * Instant smart histogram analyzer: computes gentle, natural auto-tone adjustments
 * for brightness, contrast, shadows, saturation, and white-balance warmth.
 */
export function computeAutoEnhance(sourceCanvas: HTMLCanvasElement): PhotoAdjustments {
  const sampleW = 160;
  const sampleH = Math.max(90, Math.round((sourceCanvas.height / Math.max(1, sourceCanvas.width)) * sampleW));
  const sample = document.createElement("canvas");
  sample.width = sampleW;
  sample.height = sampleH;
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { ...PRESET_ADJUSTMENTS.natural };

  ctx.drawImage(sourceCanvas, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);
  const hist = new Uint32Array(256);
  const pixels = sampleW * sampleH;

  let rSum = 0;
  let bSum = 0;
  let satSum = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    rSum += r;
    bSum += b;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    satSum += max === 0 ? 0 : (max - min) / max;
    const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    hist[lum] = (hist[lum] ?? 0) + 1;
  }

  const percentile = (p: number) => {
    const target = pixels * p;
    let acc = 0;
    for (let i = 0; i < 256; i += 1) {
      acc += hist[i]!;
      if (acc >= target) return i;
    }
    return 128;
  };

  const p05 = percentile(0.05);
  const p50 = percentile(0.5);
  const p95 = percentile(0.95);
  const dynamicRange = p95 - p05;

  const avgR = rSum / pixels;
  const avgB = bSum / pixels;
  const avgSat = satSum / pixels;

  // Target comfortable midtone luminance (~132), subtle shadow lift, clean dynamic range
  const brightness = Math.round(clamp((132 - p50) * 0.36, -12, 24));
  const shadows = Math.round(clamp(p05 < 55 ? (55 - p05) * 0.65 + 8 : 10, 6, 36));
  const contrast = Math.round(clamp(dynamicRange < 155 ? (165 - dynamicRange) * 0.22 : 7, 4, 20));
  const saturation = Math.round(clamp(avgSat < 0.36 ? (0.42 - avgSat) * 45 : 5, 3, 16));
  // Subtle white balance warmth correction (neutralize cool blue indoor cast)
  const coolBias = avgB - avgR;
  const warmth = Math.round(clamp(coolBias * 0.22 + 2, -10, 14));

  let note = "Brillo, contraste y color equilibrados";
  if (brightness >= 12) note = "Iluminación elevada y sombras suavizadas";
  else if (warmth >= 8) note = "Tono cálido equilibrado y luz natural";
  else if (contrast >= 14) note = "Contraste y claridad realzados con suavidad";

  return { brightness, contrast, saturation, warmth, shadows, note };
}

/**
 * Renders full-resolution enhanced photo onto a destination canvas with real per-pixel
 * shadow lift, warmth tint, brightness, contrast, and saturation (preserves highlights!).
 */
export function renderEnhancedCanvas(
  sourceCanvas: HTMLCanvasElement,
  adjustments: PhotoAdjustments,
): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = sourceCanvas.width;
  out.height = sourceCanvas.height;
  const ctx = out.getContext("2d", { willReadFrequently: true });
  if (!ctx) return sourceCanvas;

  const bFactor = 1 + adjustments.brightness / 100;
  const cFactor = 1 + adjustments.contrast / 100;
  const sFactor = 1 + adjustments.saturation / 100;
  ctx.filter = `brightness(${bFactor.toFixed(3)}) contrast(${cFactor.toFixed(3)}) saturate(${sFactor.toFixed(3)})`;
  ctx.drawImage(sourceCanvas, 0, 0);
  ctx.filter = "none";

  const shadowAmt = adjustments.shadows / 100;
  const warmthAmt = adjustments.warmth / 100;
  if (shadowAmt > 0.005 || Math.abs(warmthAmt) > 0.005) {
    const imgData = ctx.getImageData(0, 0, out.width, out.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i]!;
      let g = d[i + 1]!;
      let b = d[i + 2]!;

      // Shadow recovery: gently lifts darks while protecting highlights
      if (shadowAmt > 0.005) {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const lift = (1 - lum) * (1 - lum) * shadowAmt * 72;
        r += lift;
        g += lift;
        b += lift;
      }

      // Subtle color temperature shift
      if (Math.abs(warmthAmt) > 0.005) {
        r += warmthAmt * 26;
        g += warmthAmt * 6;
        b -= warmthAmt * 24;
      }

      d[i] = clamp(Math.round(r), 0, 255);
      d[i + 1] = clamp(Math.round(g), 0, 255);
      d[i + 2] = clamp(Math.round(b), 0, 255);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return out;
}

export function createThumbnailBase64(sourceCanvas: HTMLCanvasElement, maxWidth = 360): string {
  const scale = Math.min(1, maxWidth / Math.max(1, sourceCanvas.width));
  const w = Math.max(1, Math.round(sourceCanvas.width * scale));
  const h = Math.max(1, Math.round(sourceCanvas.height * scale));
  const thumb = document.createElement("canvas");
  thumb.width = w;
  thumb.height = h;
  const ctx = thumb.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(sourceCanvas, 0, 0, w, h);
  const dataUrl = thumb.toDataURL("image/jpeg", 0.72);
  return dataUrl.split(",")[1] ?? "";
}
