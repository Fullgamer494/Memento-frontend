import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { buildLivePhotoName, captureDeviceLocation } from "../../lib/media-metadata";
import {
  CAMERA_FILTERS,
  NEUTRAL_ADJUSTMENTS,
  PRESET_ADJUSTMENTS,
  analyzeLiveFrame,
  computeAutoEnhance,
  createThumbnailBase64,
  getCameraFilter,
  renderEnhancedCanvas,
  type CameraFilterId,
  type LiveSceneAnalysis,
  type PhotoAdjustments,
} from "../../lib/photo-enhancer";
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
  onRequestAiEnhance?: (thumbnailBase64: string) => Promise<PhotoAdjustments | null>;
  onUpload: (payload: LiveCapturePayload) => Promise<boolean>;
  onClose: () => void;
}

const MAX_CAPTURE_EDGE = 2048;

type EnhanceMode = "ai" | "original" | "natural" | "warm" | "crisp" | "custom";

export function LiveCameraCapture({
  workspaceName,
  nextPhotoNumber,
  captureLocation,
  remainingPhotos,
  maxPhotos,
  busy,
  onRequestAiEnhance,
  onUpload,
  onClose,
}: LiveCameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [scene, setScene] = useState<LiveSceneAnalysis | null>(null);
  const [focusPoint, setFocusPoint] = useState<{ x: number; y: number; key: number } | null>(null);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [flash, setFlash] = useState(false);
  const [activeFilterId, setActiveFilterId] = useState<CameraFilterId>("none");
  const activeFilter = getCameraFilter(activeFilterId);

  // Captured review & AI enhancement state
  const [hasCapture, setHasCapture] = useState(false);
  const [capturedAtIso, setCapturedAtIso] = useState<string>("");
  const [enhanceMode, setEnhanceMode] = useState<EnhanceMode>("ai");
  const [aiAdjustments, setAiAdjustments] = useState<PhotoAdjustments | null>(null);
  const [activeAdjustments, setActiveAdjustments] = useState<PhotoAdjustments>(NEUTRAL_ADJUSTMENTS);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiSource, setAiSource] = useState<"gemini" | "local" | null>(null);
  const [showSliders, setShowSliders] = useState(false);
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

  const applyHardwareAutoFocus = useCallback(async (track: MediaStreamTrack, point?: { x: number; y: number }) => {
    try {
      const caps = (track.getCapabilities?.() ?? {}) as Record<string, unknown>;
      const advanced: Record<string, unknown> = {};
      const focusModes = Array.isArray(caps.focusMode) ? (caps.focusMode as string[]) : [];
      const exposureModes = Array.isArray(caps.exposureMode) ? (caps.exposureMode as string[]) : [];
      const wbModes = Array.isArray(caps.whiteBalanceMode) ? (caps.whiteBalanceMode as string[]) : [];

      if (point) {
        advanced.pointsOfInterest = [point];
        if (focusModes.includes("single-shot")) advanced.focusMode = "single-shot";
        else if (focusModes.includes("continuous")) advanced.focusMode = "continuous";
      } else {
        if (focusModes.includes("continuous")) advanced.focusMode = "continuous";
        if (exposureModes.includes("continuous")) advanced.exposureMode = "continuous";
        if (wbModes.includes("continuous")) advanced.whiteBalanceMode = "continuous";
      }

      if (Object.keys(advanced).length > 0) {
        await track.applyConstraints({ advanced: [advanced] } as MediaTrackConstraints);
      }
    } catch {
      /* Not every camera/browser exposes advanced focus constraints */
    }
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      stopStream();
      setCameraError(null);
      setScene(null);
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
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) void applyHardwareAutoFocus(videoTrack);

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
    [applyHardwareAutoFocus, stopStream],
  );

  useEffect(() => {
    if (hasCapture) return;
    void startCamera(facingMode);
    return () => {
      stopStream();
    };
  }, [facingMode, hasCapture, startCamera, stopStream]);

  // Real-time lightweight sharpness & lighting analyzer on the live viewfinder
  useEffect(() => {
    if (!cameraReady || hasCapture) return;
    if (!scratchCanvasRef.current) scratchCanvasRef.current = document.createElement("canvas");
    const timer = window.setInterval(() => {
      if (!videoRef.current || !scratchCanvasRef.current) return;
      const result = analyzeLiveFrame(videoRef.current, scratchCanvasRef.current);
      if (result) setScene(result);
    }, 750);
    return () => window.clearInterval(timer);
  }, [cameraReady, hasCapture]);

  // Render preview canvas whenever captured frame, filter, or adjustments change
  useEffect(() => {
    if (!hasCapture || !rawCanvasRef.current || !previewCanvasRef.current) return;
    const source = rawCanvasRef.current;
    const adj = enhanceMode === "original" ? NEUTRAL_ADJUSTMENTS : activeAdjustments;
    const appliedFilter: CameraFilterId = enhanceMode === "original" ? "none" : activeFilterId;
    const rendered =
      enhanceMode === "original" && appliedFilter === "none"
        ? source
        : renderEnhancedCanvas(source, adj, appliedFilter);
    const target = previewCanvasRef.current;
    target.width = rendered.width;
    target.height = rendered.height;
    const ctx = target.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(rendered, 0, 0);
    }
  }, [hasCapture, enhanceMode, activeAdjustments, activeFilterId]);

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

  function handleViewfinderTap(event: MouseEvent<HTMLDivElement>) {
    if (!cameraReady || hasCapture || cameraError) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = Math.max(0.05, Math.min(0.95, (event.clientX - rect.left) / rect.width));
    const relY = Math.max(0.05, Math.min(0.95, (event.clientY - rect.top) / rect.height));
    setFocusPoint({ x: relX * 100, y: relY * 100, key: Date.now() });
    const videoTrack = streamRef.current?.getVideoTracks()[0];
    if (videoTrack) {
      void applyHardwareAutoFocus(videoTrack, { x: relX, y: relY });
    }
    window.setTimeout(() => {
      setFocusPoint((current) => (current && Date.now() - current.key >= 1300 ? null : current));
    }, 1350);
  }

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

    stopStream();
    rawCanvasRef.current = canvas;
    setCapturedAtIso(new Date().toISOString());

    // Instant smart local auto-tone immediately (<30ms)
    const localAuto = computeAutoEnhance(canvas);
    setAiAdjustments(localAuto);
    setActiveAdjustments(localAuto);
    setEnhanceMode("ai");
    setAiSource("local");
    setShowSliders(false);
    setHasCapture(true);

    // Refine with Gemini Vision photo-grading advice asynchronously (non-blocking)
    if (onRequestAiEnhance) {
      const thumbB64 = createThumbnailBase64(canvas, 360);
      if (thumbB64) {
        setAiAnalyzing(true);
        void onRequestAiEnhance(thumbB64)
          .then((geminiAdj) => {
            if (!geminiAdj || rawCanvasRef.current !== canvas) return;
            setAiAdjustments(geminiAdj);
            setAiSource("gemini");
            setEnhanceMode((currentMode) => {
              if (currentMode === "ai") setActiveAdjustments(geminiAdj);
              return currentMode;
            });
          })
          .catch(() => undefined)
          .finally(() => {
            if (rawCanvasRef.current === canvas) setAiAnalyzing(false);
          });
      }
    }
  }

  function selectFilter(id: CameraFilterId) {
    if (id !== activeFilterId) {
      storySound.playPageTurn();
    }
    setActiveFilterId(id);
    if (hasCapture && enhanceMode === "original" && id !== "none") {
      setEnhanceMode("ai");
      setActiveAdjustments(aiAdjustments ?? PRESET_ADJUSTMENTS.natural);
    }
  }

  function selectEnhanceMode(next: EnhanceMode) {
    setEnhanceMode(next);
    if (next === "original") {
      setActiveAdjustments(NEUTRAL_ADJUSTMENTS);
    } else if (next === "ai") {
      setActiveAdjustments(aiAdjustments ?? PRESET_ADJUSTMENTS.natural);
    } else if (next === "natural" || next === "warm" || next === "crisp") {
      setActiveAdjustments(PRESET_ADJUSTMENTS[next]);
    }
  }

  function nudgeAdjustment(key: keyof Omit<PhotoAdjustments, "note">, value: number) {
    setEnhanceMode("custom");
    setActiveAdjustments((prev) => ({ ...prev, [key]: value, note: "Ajuste manual personalizado" }));
  }

  function retake() {
    rawCanvasRef.current = null;
    setHasCapture(false);
    setAiAnalyzing(false);
    setShowSliders(false);
  }

  async function confirmUpload() {
    if (!rawCanvasRef.current || submitting || busy) return;
    setSubmitting(true);
    try {
      const finalCanvas =
        enhanceMode === "original"
          ? rawCanvasRef.current
          : renderEnhancedCanvas(rawCanvasRef.current, activeAdjustments, activeFilterId);

      const blob = await new Promise<Blob | null>((resolve) => finalCanvas.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob) return;

      const humanTitle = buildLivePhotoName(workspaceName, nextPhotoNumber);
      const safeSlug = humanTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "foto-en-vivo";
      const file = new File([blob], `${safeSlug}.jpg`, { type: "image/jpeg" });

      const ok = await onUpload({
        file,
        originalName: humanTitle,
        capturedAt: capturedAtIso || new Date().toISOString(),
        ...(coords ? { latitude: coords.latitude, longitude: coords.longitude } : {}),
      });
      if (ok) {
        rawCanvasRef.current = null;
        setHasCapture(false);
        setShowSliders(false);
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
            <span>{hasCapture ? "RETOQUE IA" : "EN VIVO · SOLO CÁMARA"}</span>
          </div>
          <div className="live-camera-top-right">
            {maxPhotos !== null && remainingPhotos !== null && (
              <span className="live-camera-quota">
                {remainingPhotos > 0
                  ? `${remainingPhotos}/${maxPhotos} fotos`
                  : `Límite (${maxPhotos}/${maxPhotos})`}
              </span>
            )}
            {!hasCapture && cameraReady && (
              <button
                type="button"
                className={`live-camera-mini-btn ${showGrid ? "is-active" : ""}`}
                aria-label="Mostrar u ocultar cuadrícula"
                aria-pressed={showGrid}
                onClick={() => setShowGrid((v) => !v)}
              >
                3×3
              </button>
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
          </div>
        </header>

        <div
          className={`live-camera-stage ${flash ? "is-flashing" : ""} ${!hasCapture && cameraReady ? "is-tappable" : ""}`}
          onClick={handleViewfinderTap}
        >
          {quotaReached ? (
            <div className="live-camera-message">
              <Icon name="check" />
              <h3>Ya completaste tus fotos</h3>
              <p>Alcanzaste el límite de {maxPhotos} fotos para este evento en vivo.</p>
              <button type="button" className="functional-button functional-button-primary" onClick={onClose}>
                Volver al evento
              </button>
            </div>
          ) : hasCapture ? (
            <>
              <canvas ref={previewCanvasRef} className="live-camera-preview" />
              <div className="live-camera-ai-banner">
                <Icon name="sparkles" />
                <span>
                  {aiAnalyzing
                    ? "Analizando luz y tono con IA…"
                    : enhanceMode === "original"
                      ? "Vista original sin retoque"
                      : `${aiSource === "gemini" && enhanceMode === "ai" ? "IA · " : ""}${activeAdjustments.note ?? "Mejora natural aplicada"}`}
                </span>
              </div>
            </>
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
                style={{ filter: activeFilter.cssFilter }}
                autoPlay
                playsInline
                muted
              />
              {activeFilter.overlayClass && (
                <div className={`live-camera-filter-fx ${activeFilter.overlayClass}`} aria-hidden="true" />
              )}
              {!cameraReady && <div className="live-camera-loading">Iniciando cámara y autoenfoque…</div>}
              {cameraReady && scene && (
                <div className={`live-camera-scene-pill is-${scene.status}`}>
                  <Icon name="sparkles" />
                  <span>{activeFilterId !== "none" ? `${activeFilter.label} · ${scene.label}` : scene.label}</span>
                </div>
              )}
              {showGrid && cameraReady && (
                <div className="live-camera-thirds" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
              )}
              {focusPoint && (
                <div
                  key={focusPoint.key}
                  className="live-camera-reticle"
                  style={{ left: `${focusPoint.x}%`, top: `${focusPoint.y}%` }}
                  aria-hidden="true"
                >
                  <span>AF</span>
                </div>
              )}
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
          {quotaReached ? null : hasCapture ? (
            <div className="live-camera-enhance-panel">
              <div className="live-filter-carousel is-compact" role="radiogroup" aria-label="Filtros de foto">
                {CAMERA_FILTERS.map((item) => {
                  const selected = enhanceMode !== "original" && activeFilterId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`live-filter-bubble ${selected ? "is-active" : ""}`}
                      onClick={() => selectFilter(item.id)}
                    >
                      <span className="live-filter-orb" style={{ background: item.swatch }} aria-hidden="true" />
                      <small>{item.label}</small>
                    </button>
                  );
                })}
              </div>

              <div className="live-camera-presets" role="group" aria-label="Modos de retoque">
                <button type="button" className={enhanceMode === "ai" ? "is-active" : ""} onClick={() => selectEnhanceMode("ai")}>
                  <Icon name="sparkles" /> Auto IA
                </button>
                <button type="button" className={enhanceMode === "original" ? "is-active" : ""} onClick={() => selectEnhanceMode("original")}>
                  Original
                </button>
                <button type="button" className={enhanceMode === "natural" ? "is-active" : ""} onClick={() => selectEnhanceMode("natural")}>
                  Natural
                </button>
                <button type="button" className={enhanceMode === "warm" ? "is-active" : ""} onClick={() => selectEnhanceMode("warm")}>
                  Cálida
                </button>
                <button type="button" className={enhanceMode === "crisp" ? "is-active" : ""} onClick={() => selectEnhanceMode("crisp")}>
                  Nítida
                </button>
                <button type="button" className={`live-camera-tune-btn ${showSliders ? "is-active" : ""}`} onClick={() => setShowSliders((v) => !v)}>
                  Ajustar
                </button>
              </div>

              {showSliders && (
                <div className="live-camera-sliders">
                  <label>
                    <span>Brillo</span>
                    <input type="range" min={-20} max={30} value={activeAdjustments.brightness} onChange={(e) => nudgeAdjustment("brightness", Number(e.target.value))} />
                  </label>
                  <label>
                    <span>Contraste</span>
                    <input type="range" min={-15} max={28} value={activeAdjustments.contrast} onChange={(e) => nudgeAdjustment("contrast", Number(e.target.value))} />
                  </label>
                  <label>
                    <span>Iluminación</span>
                    <input type="range" min={0} max={45} value={activeAdjustments.shadows} onChange={(e) => nudgeAdjustment("shadows", Number(e.target.value))} />
                  </label>
                  <label>
                    <span>Calidez</span>
                    <input type="range" min={-18} max={20} value={activeAdjustments.warmth} onChange={(e) => nudgeAdjustment("warmth", Number(e.target.value))} />
                  </label>
                </div>
              )}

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
            </div>
          ) : (
            <div className="live-camera-live-footer">
              <div className="live-filter-carousel" role="radiogroup" aria-label="Filtros de cámara en vivo">
                {CAMERA_FILTERS.map((item) => {
                  const selected = activeFilterId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`live-filter-bubble ${selected ? "is-active" : ""}`}
                      onClick={() => selectFilter(item.id)}
                    >
                      <span className="live-filter-orb" style={{ background: item.swatch }} aria-hidden="true" />
                      <small>{item.label}</small>
                    </button>
                  );
                })}
              </div>

              <div className="live-camera-capture-bar">
                <span className="live-camera-hint">
                  {captureLocation && coords ? "Toca para enfocar · GPS y fecha listos" : "Toca la imagen para autoenfocar"}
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
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
