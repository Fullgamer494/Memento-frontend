import { useCallback, useEffect, useRef, useState } from "react";
import { buildLivePhotoName, captureDeviceLocation } from "../../lib/media-metadata";
import { Icon } from "../../ui/Icon";
import { storySound } from "../experience/sound-fx";

export interface LiveCapturePayload {
  file: File;
  originalName: string;
  capturedAt: string;
  latitude?: number;
  longitude?: number;
}

interface LiveCameraCaptureProps {
  workspaceName: string;
  nextPhotoNumber: number;
  captureLocation: boolean;
  remainingPhotos: number | null;
  maxPhotos: number | null;
  busy: boolean;
  onUpload: (payload: LiveCapturePayload) => Promise<boolean>;
  onClose: () => void;
}

const MAX_CAPTURE_EDGE = 2048;

export function LiveCameraCapture({
  workspaceName,
  nextPhotoNumber,
  captureLocation,
  remainingPhotos,
  maxPhotos,
  busy,
  onUpload,
  onClose,
}: LiveCameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedPayload, setCapturedPayload] = useState<LiveCapturePayload | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [flash, setFlash] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!captureLocation) return;
    let active = true;
    void captureDeviceLocation().then((loc) => {
      if (active && loc) setCoords(loc);
    });
    return () => {
      active = false;
    };
  }, [captureLocation]);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      stopStream();
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "Tu navegador no permite abrir la cámara en directo aquí. Abre Memento en HTTPS desde un dispositivo con cámara; los eventos en vivo no permiten subir fotos desde la galería.",
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: mode }, width: { ideal: 1920 }, height: { ideal: 1440 } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => undefined);
        }
        setCameraReady(true);
      } catch (cause) {
        const errName = cause instanceof DOMException ? cause.name : "";
        if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
          setCameraError(
            "Permiso de cámara bloqueado. Activa el acceso a la cámara en tu navegador para capturar fotos en vivo; no está permitido subir archivos desde la galería.",
          );
        } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
          setCameraError(
            "No detectamos ninguna cámara conectada en este dispositivo. En eventos en vivo solo se aceptan fotos tomadas al momento.",
          );
        } else {
          setCameraError("No pudimos iniciar la cámara. Cierra otras apps que la estén usando e inténtalo de nuevo.");
        }
      }
    },
    [stopStream],
  );

  useEffect(() => {
    if (capturedPayload) return;
    void startCamera(facingMode);
    return () => {
      stopStream();
    };
  }, [facingMode, capturedPayload, startCamera, stopStream]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      stopStream();
    };
  }, [previewUrl, stopStream]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        stopStream();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, stopStream, submitting]);

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || !cameraReady || video.videoWidth === 0 || video.videoHeight === 0) return;

    const scale = Math.min(1, MAX_CAPTURE_EDGE / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (facingMode === "user") {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);

    storySound.playShutter();
    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const humanTitle = buildLivePhotoName(workspaceName, nextPhotoNumber);
        const safeSlug = humanTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "foto-en-vivo";
        const file = new File([blob], `${safeSlug}.jpg`, { type: "image/jpeg" });
        const url = URL.createObjectURL(blob);
        stopStream();
        setCapturedPayload({
          file,
          originalName: humanTitle,
          capturedAt: new Date().toISOString(),
          ...(coords ? { latitude: coords.latitude, longitude: coords.longitude } : {}),
        });
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
      },
      "image/jpeg",
      0.92,
    );
  }

  function retake() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setCapturedPayload(null);
  }

  async function confirmUpload() {
    if (!capturedPayload || submitting || busy) return;
    setSubmitting(true);
    try {
      const ok = await onUpload(capturedPayload);
      if (ok) {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
        setCapturedPayload(null);
        if (remainingPhotos !== null && remainingPhotos <= 1) {
          onClose();
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  const quotaReached = remainingPhotos !== null && remainingPhotos <= 0;

  return (
    <div className="live-camera-overlay" role="dialog" aria-modal="true" aria-label={`Cámara en vivo de ${workspaceName}`}>
      <div className="live-camera-shell">
        <header className="live-camera-top">
          <div className="live-camera-badge">
            <span className="live-camera-dot" aria-hidden="true" />
            <span>EN VIVO · SOLO CÁMARA</span>
          </div>
          {maxPhotos !== null && remainingPhotos !== null && (
            <span className="live-camera-quota">
              {remainingPhotos > 0
                ? `${remainingPhotos} de ${maxPhotos} disponibles`
                : `Límite alcanzado (${maxPhotos}/${maxPhotos})`}
            </span>
          )}
          <button
            type="button"
            className="live-camera-close"
            aria-label="Cerrar cámara"
            disabled={submitting}
            onClick={() => {
              stopStream();
              onClose();
            }}
          >
            <Icon name="close" />
          </button>
        </header>

        <div className={`live-camera-stage ${flash ? "is-flashing" : ""}`}>
          {quotaReached ? (
            <div className="live-camera-message">
              <Icon name="check" />
              <h3>Ya completaste tus fotos</h3>
              <p>Alcanzaste el límite de {maxPhotos} fotos para este evento en vivo.</p>
              <button type="button" className="functional-button functional-button-primary" onClick={onClose}>
                Volver al evento
              </button>
            </div>
          ) : previewUrl ? (
            <img className="live-camera-preview" src={previewUrl} alt="Vista previa de la foto capturada" />
          ) : cameraError ? (
            <div className="live-camera-message">
              <Icon name="camera" />
              <h3>Cámara no disponible</h3>
              <p>{cameraError}</p>
              <button type="button" className="functional-button functional-button-primary" onClick={() => void startCamera(facingMode)}>
                Reintentar cámara
              </button>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                className={`live-camera-video ${facingMode === "user" ? "is-mirrored" : ""}`}
                autoPlay
                playsInline
                muted
              />
              {!cameraReady && <div className="live-camera-loading">Iniciando cámara…</div>}
              <div className="live-camera-frame" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </div>
            </>
          )}
        </div>

        <footer className="live-camera-controls">
          {quotaReached ? null : previewUrl ? (
            <div className="live-camera-review-actions">
              <button type="button" className="live-camera-secondary" disabled={submitting} onClick={retake}>
                Tomar otra
              </button>
              <button
                type="button"
                className="live-camera-primary"
                disabled={submitting || busy}
                onClick={() => void confirmUpload()}
              >
                <Icon name="check" />
                {submitting || busy ? "Subiendo foto…" : "Subir al Memento"}
              </button>
            </div>
          ) : (
            <div className="live-camera-capture-bar">
              <span className="live-camera-hint">
                {captureLocation && coords ? "Fecha y ubicación listas" : "Fecha automática · sin galería"}
              </span>
              <button
                type="button"
                className="live-camera-shutter"
                aria-label="Tomar foto"
                disabled={!cameraReady || Boolean(cameraError)}
                onClick={capturePhoto}
              >
                <span />
              </button>
              <button
                type="button"
                className="live-camera-flip"
                disabled={!cameraReady || Boolean(cameraError)}
                onClick={() => setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))}
              >
                <Icon name="camera" />
                <span>{facingMode === "environment" ? "Frontal" : "Trasera"}</span>
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
