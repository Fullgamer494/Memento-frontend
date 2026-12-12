export interface ExtractedMediaMetadata {
  capturedAt?: string;
  latitude?: number;
  longitude?: number;
}

function parseExifDate(raw: string): string | undefined {
  // EXIF format: "YYYY:MM:DD HH:MM:SS"
  const match = raw.trim().match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
  if (!match) return undefined;
  const [, y, m, d, hh, mm, ss] = match;
  const parsed = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss));
  if (Number.isNaN(parsed.getTime()) || parsed.getFullYear() < 1990) return undefined;
  return parsed.toISOString();
}

function readAscii(view: DataView, offset: number, length: number): string {
  const end = Math.min(view.byteLength, offset + length);
  let out = "";
  for (let i = offset; i < end; i += 1) {
    const code = view.getUint8(i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number | null {
  if (offset + 8 > view.byteLength) return null;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  if (den === 0) return null;
  return num / den;
}

function readGpsCoordinate(view: DataView, offset: number, littleEndian: boolean, ref: string): number | null {
  const deg = readRational(view, offset, littleEndian);
  const min = readRational(view, offset + 8, littleEndian);
  const sec = readRational(view, offset + 16, littleEndian);
  if (deg === null || min === null || sec === null) return null;
  const value = deg + min / 60 + sec / 3600;
  if (!Number.isFinite(value)) return null;
  return ref === "S" || ref === "W" ? -value : value;
}

function parseJpegExif(buffer: ArrayBuffer): ExtractedMediaMetadata {
  const view = new DataView(buffer);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) return {};

  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    if (view.getUint8(offset) !== 0xff) break;
    const marker = view.getUint8(offset + 1);
    if (marker === 0xda || marker === 0xd9) break;
    const size = view.getUint16(offset + 2, false);
    if (size < 2 || offset + 2 + size > view.byteLength) break;

    if (marker === 0xe1 && readAscii(view, offset + 4, 6) === "Exif") {
      const tiffStart = offset + 10;
      if (tiffStart + 8 > view.byteLength) return {};
      const endian = readAscii(view, tiffStart, 2);
      const little = endian === "II";
      if (!little && endian !== "MM") return {};
      const firstIfdOffset = view.getUint32(tiffStart + 4, little);
      const ifd0 = tiffStart + firstIfdOffset;
      if (ifd0 + 2 > view.byteLength) return {};

      let exifIfdOffset: number | null = null;
      let gpsIfdOffset: number | null = null;
      let fallbackDate: string | undefined;

      const entries0 = view.getUint16(ifd0, little);
      for (let i = 0; i < entries0; i += 1) {
        const entry = ifd0 + 2 + i * 12;
        if (entry + 12 > view.byteLength) break;
        const tag = view.getUint16(entry, little);
        const count = view.getUint32(entry + 4, little);
        const valueOffset = view.getUint32(entry + 8, little);
        if (tag === 0x8769) exifIfdOffset = tiffStart + valueOffset;
        if (tag === 0x8825) gpsIfdOffset = tiffStart + valueOffset;
        if (tag === 0x0132 && count >= 19) {
          fallbackDate = parseExifDate(readAscii(view, tiffStart + valueOffset, count));
        }
      }

      let capturedAt = fallbackDate;
      if (exifIfdOffset && exifIfdOffset + 2 <= view.byteLength) {
        const countExif = view.getUint16(exifIfdOffset, little);
        for (let i = 0; i < countExif; i += 1) {
          const entry = exifIfdOffset + 2 + i * 12;
          if (entry + 12 > view.byteLength) break;
          const tag = view.getUint16(entry, little);
          const count = view.getUint32(entry + 4, little);
          const valueOffset = view.getUint32(entry + 8, little);
          if ((tag === 0x9003 || tag === 0x9004) && count >= 19) {
            const dt = parseExifDate(readAscii(view, tiffStart + valueOffset, count));
            if (dt) {
              capturedAt = dt;
              if (tag === 0x9003) break;
            }
          }
        }
      }

      let latitude: number | undefined;
      let longitude: number | undefined;
      if (gpsIfdOffset && gpsIfdOffset + 2 <= view.byteLength) {
        const countGps = view.getUint16(gpsIfdOffset, little);
        let latRef = "N";
        let lonRef = "E";
        let latOffset: number | null = null;
        let lonOffset: number | null = null;
        for (let i = 0; i < countGps; i += 1) {
          const entry = gpsIfdOffset + 2 + i * 12;
          if (entry + 12 > view.byteLength) break;
          const tag = view.getUint16(entry, little);
          const valueOffset = view.getUint32(entry + 8, little);
          if (tag === 0x0001) latRef = readAscii(view, entry + 8, 2);
          if (tag === 0x0002) latOffset = tiffStart + valueOffset;
          if (tag === 0x0003) lonRef = readAscii(view, entry + 8, 2);
          if (tag === 0x0004) lonOffset = tiffStart + valueOffset;
        }
        if (latOffset !== null && lonOffset !== null) {
          const lat = readGpsCoordinate(view, latOffset, little, latRef);
          const lon = readGpsCoordinate(view, lonOffset, little, lonRef);
          if (lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
            latitude = lat;
            longitude = lon;
          }
        }
      }

      return { capturedAt, latitude, longitude };
    }

    offset += 2 + size;
  }
  return {};
}

export async function extractMediaMetadata(file: File, includeLocation: boolean): Promise<ExtractedMediaMetadata> {
  let result: ExtractedMediaMetadata = {};
  if (file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name)) {
    try {
      const slice = await file.slice(0, 131_072).arrayBuffer();
      result = parseJpegExif(slice);
    } catch {
      result = {};
    }
  }
  if (!result.capturedAt && Number.isFinite(file.lastModified) && file.lastModified > 0) {
    const dt = new Date(file.lastModified);
    if (!Number.isNaN(dt.getTime()) && dt.getFullYear() >= 2000) {
      result.capturedAt = dt.toISOString();
    }
  }
  if (!includeLocation) {
    delete result.latitude;
    delete result.longitude;
  }
  return result;
}

export function captureDeviceLocation(timeoutMs = 4_500): Promise<{ latitude: number; longitude: number } | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: { latitude: number; longitude: number } | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs + 500);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        window.clearTimeout(timer);
        finish({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      },
      () => {
        window.clearTimeout(timer);
        finish(null);
      },
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 5 * 60_000 },
    );
  });
}

export function buildLivePhotoName(workspaceName: string, photoNumber: number): string {
  const cleanEvent = workspaceName.replace(/\s+/g, " ").trim().slice(0, 48) || "Evento en vivo";
  return `${cleanEvent} · Foto ${photoNumber}`;
}

export function formatAssetDisplayName(
  rawName: string | null | undefined,
  kind: "photo" | "video" | "audio" | "note",
  workspaceName: string,
  index: number,
): string {
  if (kind === "note") return "Nota del grupo";
  const cleanEvent = workspaceName.replace(/\s+/g, " ").trim().slice(0, 48) || "Memento";
  const trimmed = (rawName ?? "").trim();
  if (!trimmed) {
    return kind === "photo" ? `${cleanEvent} · Foto ${index + 1}` : kind === "video" ? `${cleanEvent} · Video ${index + 1}` : `${cleanEvent} · Audio ${index + 1}`;
  }
  // Prettify legacy technical filenames (e.g. memento-vivo-2026-12-12T14-08-49.jpg, IMG_20261212_120000.jpg, PXL_...)
  if (/^(memento-vivo-|IMG[_-]?\d|PXL[_-]?\d|DSC[_-]?\d|Screenshot|WhatsApp Image)/i.test(trimmed)) {
    return kind === "photo" ? `${cleanEvent} · Foto ${index + 1}` : `${cleanEvent} · Recuerdo ${index + 1}`;
  }
  return trimmed.replace(/\.(jpe?g|png|webp|heic|mp4|mov|webm|mp3|m4a|wav|ogg)$/i, "");
}
