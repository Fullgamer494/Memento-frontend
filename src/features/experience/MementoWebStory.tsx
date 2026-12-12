import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { ArtDirectionData, Deliverable, Workspace } from "../../lib/api";
import { Icon } from "../../ui/Icon";
import { storySound } from "./sound-fx";

interface Props {
  deliverable: Deliverable;
  workspace: Pick<Workspace, "id" | "name" | "description" | "tone" | "status">;
  onClose: () => void;
  publicMode?: boolean;
  shareUrl?: string | null;
  canShare?: boolean;
  onShare?: () => Promise<string | null>;
}

const FALLBACK_ART: Record<Workspace["tone"], ArtDirectionData> = {
  warm: {
    style: "scrapbook",
    displayFont: "Fraunces",
    handFont: "Caveat",
    monoFont: "Space Mono",
    bodyFont: "Plus Jakarta Sans",
    canvasColor: "#FFF8F1",
    inkColor: "#0C090D",
    primaryAccent: "#F15946",
    secondaryAccent: "#F9C22E",
    tertiaryAccent: "#E01A4F",
    albumSubtitle: "CRÓNICA DE UN RECUERDO COMPARTIDO",
    moodTags: ["Cálido", "Editorial", "Cercano"],
    stickerSet: [
      {
        id: "sun",
        name: "Destello cálido",
        label: "Brillo",
        accentColor: "#F15946",
        svgMarkup:
          '<g stroke="#F15946" stroke-width="3.2" stroke-linecap="round" fill="none"><circle cx="40" cy="40" r="13" fill="#F9C22E" stroke="#0C090D" stroke-width="2.5"/><path d="M40 10V20M40 60V70M10 40H20M60 40H70M19 19L26 26M54 54L61 61M61 19L54 26M26 54L19 61"/></g>',
      },
      {
        id: "spark",
        name: "Chispas",
        label: "Instante",
        accentColor: "#F9C22E",
        svgMarkup:
          '<g fill="#F9C22E" stroke="#0C090D" stroke-width="2" stroke-linejoin="round"><path d="M38 12L43 32L63 37L43 42L38 62L33 42L13 37L33 32Z"/><path d="M62 12L64 19L71 21L64 23L62 30L60 23L53 21L60 19Z" fill="#53B3CB"/></g>',
      },
    ],
    momentNotes: {},
    captionHighlights: {},
  },
  funny: {
    style: "scrapbook",
    displayFont: "Bricolage Grotesque",
    handFont: "Caveat",
    monoFont: "Space Mono",
    bodyFont: "Plus Jakarta Sans",
    canvasColor: "#FFF9E8",
    inkColor: "#0C090D",
    primaryAccent: "#E01A4F",
    secondaryAccent: "#F9C22E",
    tertiaryAccent: "#53B3CB",
    albumSubtitle: "EDICIÓN ESPECIAL · RISAS Y CAOS BUENO",
    moodTags: ["Divertido", "Pop", "Espontáneo"],
    stickerSet: [
      {
        id: "star",
        name: "Estrella pop",
        label: "¡Boom!",
        accentColor: "#F9C22E",
        svgMarkup:
          '<path d="M40 8L48 27L69 25L54 40L64 59L43 52L30 69L29 48L10 40L29 31Z" fill="#F9C22E" stroke="#0C090D" stroke-width="2.8" stroke-linejoin="round"/>',
      },
      {
        id: "bolt",
        name: "Rayo",
        label: "Energía",
        accentColor: "#E01A4F",
        svgMarkup:
          '<path d="M45 10L20 44H38L33 70L60 35H42Z" fill="#E01A4F" stroke="#0C090D" stroke-width="2.8" stroke-linejoin="round"/>',
      },
    ],
    momentNotes: {},
    captionHighlights: {},
  },
  nostalgic: {
    style: "film35mm",
    displayFont: "Instrument Serif",
    handFont: "Caveat",
    monoFont: "Space Mono",
    bodyFont: "Plus Jakarta Sans",
    canvasColor: "#120F14",
    inkColor: "#F6EFE6",
    primaryAccent: "#F15946",
    secondaryAccent: "#F9C22E",
    tertiaryAccent: "#53B3CB",
    albumSubtitle: "CARRETE 35MM · MEMORIA ARCHIVADA",
    moodTags: ["Nostálgico", "35mm", "Atardecer"],
    stickerSet: [
      {
        id: "cam",
        name: "Cámara 35mm",
        label: "35mm",
        accentColor: "#F9C22E",
        svgMarkup:
          '<g><rect x="12" y="24" width="56" height="38" rx="7" fill="#0C090D"/><rect x="26" y="16" width="18" height="8" rx="3" fill="#F9C22E"/><circle cx="40" cy="43" r="12" fill="#F6EFE6" stroke="#F9C22E" stroke-width="3"/><circle cx="40" cy="43" r="5" fill="#0C090D"/></g>',
      },
    ],
    momentNotes: {},
    captionHighlights: {},
  },
  epic: {
    style: "poster",
    displayFont: "Unbounded",
    handFont: "Syne",
    monoFont: "Space Mono",
    bodyFont: "Plus Jakarta Sans",
    canvasColor: "#FFF5F7",
    inkColor: "#0C090D",
    primaryAccent: "#E01A4F",
    secondaryAccent: "#F9C22E",
    tertiaryAccent: "#53B3CB",
    albumSubtitle: "ESTRENO EXCLUSIVO · EDICIÓN DE COLECCIÓN",
    moodTags: ["Épico", "Aventura", "Vibrante"],
    stickerSet: [
      {
        id: "crown",
        name: "Corona",
        label: "Legendario",
        accentColor: "#F9C22E",
        svgMarkup:
          '<path d="M14 56L10 24L28 38L40 16L52 38L70 24L66 56Z" fill="#F9C22E" stroke="#0C090D" stroke-width="2.8" stroke-linejoin="round"/>',
      },
    ],
    momentNotes: {},
    captionHighlights: {},
  },
  minimal: {
    style: "minimal-grid",
    displayFont: "Syne",
    handFont: "Instrument Serif",
    monoFont: "Space Mono",
    bodyFont: "Plus Jakarta Sans",
    canvasColor: "#F7F7F8",
    inkColor: "#0C090D",
    primaryAccent: "#0C090D",
    secondaryAccent: "#53B3CB",
    tertiaryAccent: "#F15946",
    albumSubtitle: "ARCHIVO VISUAL · SERIE LIMITADA",
    moodTags: ["Minimalista", "Limpio", "Atemporal"],
    stickerSet: [
      {
        id: "ast",
        name: "Asterisco editorial",
        label: "Serie",
        accentColor: "#53B3CB",
        svgMarkup:
          '<g stroke="#53B3CB" stroke-width="4" stroke-linecap="round"><line x1="40" y1="14" x2="40" y2="66"/><line x1="17" y1="27" x2="63" y2="53"/><line x1="63" y1="27" x2="17" y2="53"/></g>',
      },
    ],
    momentNotes: {},
    captionHighlights: {},
  },
};

function renderHighlightedNarration(text: string, phrase?: string | null) {
  if (!phrase?.trim()) return text;
  const idx = text.toLowerCase().indexOf(phrase.toLowerCase());
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="ws-highlight-mark">{text.slice(idx, idx + phrase.length)}</mark>
      {text.slice(idx + phrase.length)}
    </>
  );
}

function formatStoryDate(value?: string | null): string {
  if (!value) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? ""
    : new Intl.DateTimeFormat("es-MX", { dateStyle: "long" }).format(parsed);
}

export function MementoWebStory({
  deliverable,
  workspace,
  onClose,
  publicMode = false,
  shareUrl = null,
  canShare = false,
  onShare,
}: Props) {
  const data = deliverable.timelineData;
  const tone = (data?.tone ?? workspace.tone ?? "warm") as Workspace["tone"];
  const art = useMemo<ArtDirectionData>(() => {
    const base = FALLBACK_ART[tone] ?? FALLBACK_ART.warm;
    if (!data?.artDirection) return base;
    return {
      ...base,
      ...data.artDirection,
      stickerSet: data.artDirection.stickerSet?.length ? data.artDirection.stickerSet : base.stickerSet,
      moodTags: data.artDirection.moodTags?.length ? data.artDirection.moodTags : base.moodTags,
    };
  }, [data?.artDirection, tone]);

  const moments = data?.moments ?? [];
  const mediaList = deliverable.media ?? [];
  const mediaById = useMemo(() => new Map(mediaList.map((m) => [m.id, m])), [mediaList]);
  const audioCapsules = useMemo(() => mediaList.filter((m) => m.kind === "audio"), [mediaList]);
  const notes = data?.notes ?? [];
  const coverPhoto = useMemo(() => {
    const coverId = (data?.design as { coverMediaId?: string } | undefined)?.coverMediaId;
    const found = coverId ? mediaById.get(coverId) : undefined;
    if (found && found.kind === "photo") return found;
    return mediaList.find((m) => m.kind === "photo") ?? null;
  }, [data?.design, mediaById, mediaList]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const chaptersRef = useRef<HTMLElement | null>(null);
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const voiceRef = useRef<HTMLAudioElement | null>(null);

  const [mode, setMode] = useState<"parallax" | "cine">("parallax");
  const [scrollPct, setScrollPct] = useState(0);
  const [scrollY, setScrollY] = useState(0);
  const [visibleChapters, setVisibleChapters] = useState<Record<string, boolean>>({});
  const [poppedSticker, setPoppedSticker] = useState<string | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [shareCopied, setShareCopied] = useState(false);
  const [sharingBusy, setSharingBusy] = useState(false);
  const [speakingMomentId, setSpeakingMomentId] = useState<string | null>(null);
  const [cineIndex, setCineIndex] = useState(0);
  const [cineAutoPlay, setCineAutoPlay] = useState(true);
  const [lightbox, setLightbox] = useState<{
    url: string;
    kind: string;
    caption: string;
    note?: string | null;
    authorName?: string | null;
  } | null>(null);

  useEffect(() => {
    storySound.enabled = sfxEnabled;
  }, [sfxEnabled]);

  // Smooth scroll progress & parallax coordinates
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = Math.max(1, el.scrollHeight - el.clientHeight);
        setScrollY(el.scrollTop);
        setScrollPct(Math.min(100, Math.max(0, (el.scrollTop / max) * 100)));
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("scroll", onScroll);
    };
  }, [mode]);

  // IntersectionObserver for animated chapter entrance
  useEffect(() => {
    if (mode !== "parallax" || !rootRef.current) return;
    const nodes = rootRef.current.querySelectorAll<HTMLElement>("[data-chapter-id]");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute("data-chapter-id");
            if (id) {
              setVisibleChapters((prev) => {
                if (prev[id]) return prev;
                return { ...prev, [id]: true };
              });
            }
          }
        }
      },
      { root: rootRef.current, threshold: 0.16 },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [mode, moments.length]);

  // Keyboard shortcuts (Esc to close, arrows in Cine mode)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (lightbox) setLightbox(null);
        else onClose();
      } else if (mode === "cine" && moments.length > 0) {
        if (event.key === "ArrowRight") {
          storySound.playPageTurn();
          setCineIndex((i) => (i + 1) % moments.length);
        } else if (event.key === "ArrowLeft") {
          storySound.playPageTurn();
          setCineIndex((i) => (i - 1 + moments.length) % moments.length);
        } else if (event.key === " ") {
          event.preventDefault();
          setCineAutoPlay((v) => !v);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, mode, moments.length, onClose]);

  // Auto-advance in Modo Cine / Wrapped
  useEffect(() => {
    if (mode !== "cine" || !cineAutoPlay || moments.length <= 1) return;
    const timer = window.setInterval(() => {
      storySound.playPageTurn();
      setCineIndex((i) => (i + 1) % moments.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [mode, cineAutoPlay, moments.length]);

  // Clean up audio on unmount
  useEffect(() => {
    const music = musicRef.current;
    const voice = voiceRef.current;
    return () => {
      music?.pause();
      voice?.pause();
    };
  }, []);

  function toggleMusic() {
    const audio = musicRef.current;
    if (!audio || !deliverable.musicUrl) return;
    if (musicPlaying) {
      audio.pause();
      setMusicPlaying(false);
    } else {
      audio.volume = speakingMomentId ? 0.18 : 0.45;
      void audio.play().then(() => setMusicPlaying(true)).catch(() => undefined);
    }
  }

  function startExperience() {
    storySound.playSparkle(1);
    if (deliverable.musicUrl && musicRef.current && !musicPlaying) {
      musicRef.current.volume = 0.45;
      void musicRef.current.play().then(() => setMusicPlaying(true)).catch(() => undefined);
    }
    chaptersRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  function playChapterVoiceover(momentId: string) {
    const url = deliverable.voiceoverUrls?.[momentId];
    const voice = voiceRef.current;
    if (!url || !voice) return;

    if (speakingMomentId === momentId) {
      voice.pause();
      setSpeakingMomentId(null);
      if (musicRef.current) musicRef.current.volume = 0.45;
      return;
    }

    voice.src = url;
    if (musicRef.current) musicRef.current.volume = 0.16; // Smooth auto-ducking!
    setSpeakingMomentId(momentId);
    void voice.play().catch(() => {
      setSpeakingMomentId(null);
      if (musicRef.current) musicRef.current.volume = 0.45;
    });
  }

  function tapSticker(id: string, idx: number) {
    storySound.playSparkle(1 + idx * 0.12);
    setPoppedSticker(id);
    window.setTimeout(() => setPoppedSticker((cur) => (cur === id ? null : cur)), 650);
  }

  async function handleShareClick() {
    if (sharingBusy) return;
    setSharingBusy(true);
    try {
      let url = shareUrl;
      if (!url && onShare) {
        url = await onShare();
      }
      if (!url) return;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      storySound.playSparkle(1.1);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2600);
    } catch {
      /* Parent handles toast errors */
    } finally {
      setSharingBusy(false);
    }
  }

  async function exportStandaloneHtml() {
    storySound.playSparkle(1.15);
    const title = data?.title || workspace.name;
    let brandLogoSrc = `${window.location.origin}/assets/brand/memento-mark.png`;
    try {
      const response = await fetch("/assets/brand/memento-mark.png");
      if (response.ok) {
        const blob = await response.blob();
        brandLogoSrc = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : brandLogoSrc);
          reader.onerror = () => resolve(brandLogoSrc);
          reader.readAsDataURL(blob);
        });
      }
    } catch {
      /* Keep absolute URL fallback */
    }
    const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <link rel="icon" type="image/png" href="${brandLogoSrc}" />
  <title>${title.replace(/</g, "&lt;")} · Memento</title>
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=Caveat:wght@700&family=Fraunces:wght@700;800&family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@400;600;700&family=Space+Mono:wght@400;700&family=Syne:wght@700;800&family=Unbounded:wght@700;800&display=swap" rel="stylesheet"/>
  <style>
    body{margin:0;background:${art.canvasColor};color:${art.inkColor};font-family:"${art.bodyFont}",system-ui,sans-serif;line-height:1.65}
    header{min-height:82vh;display:grid;place-items:center;text-align:center;padding:64px 24px;background:#0C090D;color:#fff}
    .brand-lockup{display:inline-flex;align-items:center;gap:10px;margin-bottom:24px;font-family:"Plus Jakarta Sans",sans-serif;font-weight:700;font-size:20px;letter-spacing:-0.03em;color:#fff}
    .brand-lockup img{width:34px;height:22px;object-fit:contain;display:block}
    h1{font-family:"${art.displayFont}",serif;font-size:clamp(2.6rem,7vw,5.4rem);margin:14px 0}
    main{max-width:980px;margin:0 auto;padding:64px 24px;display:grid;gap:72px}
    section{display:grid;gap:18px;padding:32px;border-radius:24px;background:#fff;color:#0C090D;box-shadow:0 20px 44px rgba(12,9,13,.12)}
    section h2{font-family:"${art.displayFont}",serif;font-size:2.1rem;margin:0}
    .note{font-family:"${art.handFont}",cursive;font-size:1.6rem;color:${art.primaryAccent}}
    .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
    .grid figure{margin:0;display:grid;gap:6px}
    .grid figcaption{font-family:"${art.monoFont}",monospace;font-size:11px;font-weight:700;opacity:.72}
    .grid img{width:100%;height:260px;object-fit:cover;border-radius:14px}
    footer{display:grid;justify-items:center;gap:12px;text-align:center;padding:48px 24px;background:#0C090D;color:#fff;font-family:"${art.monoFont}",monospace;font-size:13px}
  </style>
</head>
<body>
  <header>
    <div>
      <div class="brand-lockup"><img src="${brandLogoSrc}" alt="Memento" width="34" height="22" /><span>memento</span></div>
      <div style="font-family:'${art.monoFont}',monospace;letter-spacing:.15em;color:${art.secondaryAccent}">${art.albumSubtitle.replace(/</g, "&lt;")}</div>
      <h1>${title.replace(/</g, "&lt;")}</h1>
      <p style="max-width:560px;margin:0 auto;opacity:.82">${(workspace.description ?? "").replace(/</g, "&lt;")}</p>
    </div>
  </header>
  <main>
    ${moments
      .map((m, idx) => {
        const imgs = (m.mediaIds ?? [])
          .map((id) => mediaById.get(id))
          .filter((a) => a && a.kind === "photo")
          .map((a) => {
            const imgTag = `<img src="${a!.url}" alt="${(m.title ?? "").replace(/"/g, "&quot;")}" />`;
            return a!.authorName
              ? `<figure>${imgTag}<figcaption>Foto de ${a!.authorName.replace(/</g, "&lt;")}</figcaption></figure>`
              : imgTag;
          })
          .join("");
        return `<section>
          <div style="font-family:'${art.monoFont}',monospace;font-size:12px;color:${art.primaryAccent};font-weight:700">CAPÍTULO ${String(idx + 1).padStart(2, "0")}</div>
          <h2>${(m.title ?? "").replace(/</g, "&lt;")}</h2>
          <div class="note">${(m.handwrittenNote || m.headline || "").replace(/</g, "&lt;")}</div>
          <p>${(m.narration ?? "").replace(/</g, "&lt;")}</p>
          <div class="grid">${imgs}</div>
        </section>`;
      })
      .join("")}
  </main>
  <footer>
    <div class="brand-lockup" style="margin-bottom:0"><img src="${brandLogoSrc}" alt="Memento" width="30" height="19" /><span>memento</span></div>
    <div>HECHO CON MEMENTO · ${moments.length} CAPÍTULOS</div>
  </footer>
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(title || "memento").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-historia.html`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  const themeVars = {
    "--ws-canvas": art.style === "film35mm" ? "#120F14" : art.canvasColor,
    "--ws-ink": art.style === "film35mm" ? "#F6EFE6" : art.inkColor,
    "--ws-primary": art.primaryAccent,
    "--ws-secondary": art.secondaryAccent,
    "--ws-tertiary": art.tertiaryAccent,
    "--ws-display": `"${art.displayFont}", Georgia, serif`,
    "--ws-hand": `"${art.handFont}", "Caveat", cursive`,
    "--ws-mono": `"${art.monoFont}", monospace`,
    "--ws-body": `"${art.bodyFont}", system-ui, sans-serif`,
  } as CSSProperties;

  const activeCineMoment = moments[cineIndex] ?? moments[0];
  const activeCineVisual = activeCineMoment?.mediaIds
    ?.map((id) => mediaById.get(id))
    .find((item) => item && (item.kind === "photo" || item.kind === "video"));

  return (
    <div
      ref={rootRef}
      className={`ws-root style-${art.style}`}
      style={themeVars}
      role="dialog"
      aria-modal="true"
      aria-label={`Experiencia interactiva de ${data?.title ?? workspace.name}`}
    >
      <div className="ws-grain" aria-hidden="true" />
      {mode === "parallax" && (
        <div className="ws-scroll-progress" aria-hidden="true">
          <i style={{ width: `${scrollPct}%` }} />
        </div>
      )}

      {/* Hidden Audio Elements for Soundtrack & Per-Chapter Voiceover */}
      {deliverable.musicUrl && (
        <audio
          ref={musicRef}
          src={deliverable.musicUrl}
          loop
          preload="metadata"
          onEnded={() => setMusicPlaying(false)}
        />
      )}
      <audio
        ref={voiceRef}
        onEnded={() => {
          setSpeakingMomentId(null);
          if (musicRef.current) musicRef.current.volume = 0.45;
        }}
      />

      {/* Floating Glass Control Bar */}
      <nav className="ws-topbar" aria-label="Controles de la experiencia">
        <div className="ws-topbar-left">
          <button
            className="ws-pill-btn"
            onClick={() => {
              musicRef.current?.pause();
              voiceRef.current?.pause();
              onClose();
            }}
          >
            {!publicMode && <Icon name="chevron-left" />}
            <img
              className="ws-brand-mark"
              src="/assets/brand/memento-mark.png"
              width={24}
              height={15}
              alt="Memento"
            />
            {publicMode ? "Crear mi Memento" : "Volver a Memento"}
          </button>
        </div>

        <div className="ws-mode-switch" role="tablist" aria-label="Modo de recorrido">
          <button
            role="tab"
            aria-selected={mode === "parallax"}
            className={mode === "parallax" ? "is-active" : ""}
            onClick={() => {
              storySound.playPageTurn();
              setMode("parallax");
            }}
          >
            Revista Parallax
          </button>
          <button
            role="tab"
            aria-selected={mode === "cine"}
            className={mode === "cine" ? "is-active" : ""}
            onClick={() => {
              storySound.playPageTurn();
              setMode("cine");
            }}
          >
            Modo Wrapped
          </button>
        </div>

        <div className="ws-topbar-right">
          {deliverable.musicUrl && (
            <button
              className={`ws-pill-btn ${musicPlaying ? "is-active" : ""}`}
              onClick={toggleMusic}
              aria-pressed={musicPlaying}
            >
              <span className={`ws-eq ${musicPlaying ? "is-playing" : ""}`} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              {musicPlaying ? "Pausar música" : "Banda sonora"}
            </button>
          )}
          {(shareUrl || canShare) && (
            <button
              className={`ws-pill-btn ${shareCopied ? "is-active" : ""}`}
              disabled={sharingBusy}
              onClick={() => void handleShareClick()}
              title="Copiar enlace público para ver sin iniciar sesión"
            >
              <Icon name={shareCopied ? "check" : "link"} />
              {shareCopied ? "Enlace copiado" : sharingBusy ? "Preparando…" : "Compartir"}
            </button>
          )}
          <button
            className={`ws-pill-btn ${sfxEnabled ? "is-active" : ""}`}
            onClick={() => setSfxEnabled((v) => !v)}
            aria-pressed={sfxEnabled}
            title="Activar o desactivar sonidos interactivos"
          >
            {sfxEnabled ? "SFX On" : "SFX Off"}
          </button>
        </div>
      </nav>

      {mode === "parallax" ? (
        <>
          {/* HERO COVER WITH TRUE DEPTH PARALLAX */}
          <header className="ws-hero">
            {coverPhoto?.url && (
              <div
                className="ws-hero-bg"
                style={{
                  backgroundImage: `url(${coverPhoto.url})`,
                  transform: `translate3d(0, ${Math.min(180, scrollY * 0.28)}px, 0) scale(${1.05 + Math.min(0.12, scrollY * 0.00018)})`,
                }}
                aria-hidden="true"
              />
            )}
            <div className="ws-hero-scrim" aria-hidden="true" />

            {/* Floating Interactive AI Stickers around Hero */}
            {art.stickerSet.slice(0, 4).map((sticker, idx) => {
              const positions = [
                { top: "18%", left: "7%", depth: -0.18, rot: -12 },
                { top: "22%", right: "8%", depth: 0.22, rot: 14 },
                { bottom: "16%", left: "10%", depth: 0.16, rot: 9 },
                { bottom: "14%", right: "9%", depth: -0.2, rot: -11 },
              ][idx]!;
              return (
                <button
                  key={sticker.id}
                  type="button"
                  className={`ws-sticker-btn ${poppedSticker === sticker.id ? "is-popped" : ""}`}
                  style={{
                    top: positions.top,
                    bottom: positions.bottom,
                    left: positions.left,
                    right: positions.right,
                    transform: `translate3d(0, ${(scrollY * positions.depth).toFixed(1)}px, 0) rotate(${positions.rot}deg)`,
                  }}
                  onClick={() => tapSticker(sticker.id, idx)}
                  aria-label={`Sticker ${sticker.name}`}
                >
                  <svg viewBox="0 0 80 80" dangerouslySetInnerHTML={{ __html: sticker.svgMarkup }} />
                  <span className="ws-sticker-tip">{sticker.label}</span>
                </button>
              );
            })}

            <div className="ws-hero-content">
              <span className="ws-brand-lockup" aria-label="Memento">
                <img src="/assets/brand/memento-mark.png" width={36} height={23} alt="Memento" />
                <span>memento</span>
              </span>
              <span className="ws-hero-kicker">
                <Icon name="sparkles" /> {art.albumSubtitle}
              </span>
              <h1 className="ws-hero-title">{data?.title || workspace.name}</h1>
              {workspace.description && <p className="ws-hero-desc">{workspace.description}</p>}

              <div className="ws-hero-tags">
                {art.moodTags.map((tag) => (
                  <span className="ws-mood-pill" key={tag}>
                    {tag}
                  </span>
                ))}
                <span className="ws-mood-pill">{moments.length} capítulos</span>
                {data?.music?.brief?.bpm && <span className="ws-mood-pill">{data.music.brief.bpm} BPM</span>}
              </div>

              {data?.visualCritique && (
                <div className="ws-critic-chip">
                  ✦ Dirección curada y verificada por Crítico Visual · {data.visualCritique.score}/100
                </div>
              )}

              <button type="button" className="ws-hero-cta" onClick={startExperience}>
                Comenzar recorrido interactivo <Icon name="chevron-down" />
              </button>
            </div>
          </header>

          {/* PARALLAX CHAPTERS */}
          <main ref={chaptersRef} className="ws-chapters">
            {moments.map((moment, idx) => {
              const items = (moment.mediaIds ?? [])
                .map((id) => mediaById.get(id))
                .filter((a): a is NonNullable<typeof a> => Boolean(a));
              const reversed = idx % 2 === 1;
              const isVisible = Boolean(visibleChapters[moment.id]);
              const countClass = items.length <= 1 ? "count-1" : items.length === 2 ? "count-2" : "count-many";
              const voiceUrl = deliverable.voiceoverUrls?.[moment.id];
              const isSpeaking = speakingMomentId === moment.id;
              const note = moment.handwrittenNote || art.momentNotes?.[moment.id] || moment.headline || moment.title;
              const dateLabel = formatStoryDate(moment.startsAt);
              const ghostShift = Math.max(-55, Math.min(55, (scrollY - (idx + 1) * 680) * 0.08));

              return (
                <article
                  key={moment.id}
                  data-chapter-id={moment.id}
                  className={`ws-chapter ${reversed ? "is-reversed" : ""} ${isVisible ? "is-visible" : ""}`}
                >
                  <span
                    className="ws-chapter-ghost-num"
                    style={{ transform: `translate3d(0, ${ghostShift.toFixed(1)}px, 0)` }}
                    aria-hidden="true"
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </span>

                  <div className="ws-chapter-copy">
                    <span className="ws-chapter-eyebrow">
                      <b>{String(idx + 1).padStart(2, "0")}</b>
                      {dateLabel ? dateLabel : `CAPÍTULO ${idx + 1} DE ${moments.length}`}
                    </span>

                    {moment.headline && <span className="ws-chapter-headline">{moment.headline}</span>}

                    <h2 className="ws-chapter-title">{moment.title}</h2>
                    <p className="ws-chapter-narration">
                      {renderHighlightedNarration(
                        moment.narration,
                        moment.highlightPhrase ?? art.captionHighlights?.[moment.id],
                      )}
                    </p>

                    <div className="ws-chapter-actions">
                      {voiceUrl && (
                        <button
                          type="button"
                          className={`ws-voice-btn ${isSpeaking ? "is-speaking" : ""}`}
                          onClick={() => playChapterVoiceover(moment.id)}
                        >
                          <Icon name="mic" />
                          {isSpeaking ? "Detener narración" : "Escuchar capítulo"}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className={`ws-chapter-media ${countClass}`}>
                    {items.map((asset, aIdx) => {
                      const rot = [-2.2, 1.8, -1.4, 2.1][(idx + aIdx) % 4]!;
                      return (
                        <button
                          type="button"
                          key={asset.id}
                          className="ws-polaroid"
                          style={{ "--rot": `${rot}deg` } as CSSProperties}
                          onClick={() => {
                            storySound.playShutter();
                            setLightbox({
                              url: asset.url,
                              kind: asset.kind,
                              caption: note,
                              note: asset.contextNote,
                              authorName: asset.authorName ?? null,
                            });
                          }}
                        >
                          <span className="ws-washi" aria-hidden="true" />
                          <div className="ws-polaroid-frame">
                            {asset.kind === "photo" ? (
                              <img src={asset.url} alt={asset.originalName ?? moment.title} loading="lazy" />
                            ) : asset.kind === "video" ? (
                              <video src={asset.url} muted playsInline loop autoPlay />
                            ) : null}
                            {asset.authorName && (
                              <span className="ws-polaroid-author">Foto · {asset.authorName}</span>
                            )}
                          </div>
                          <div className="ws-polaroid-caption">
                            <span>{aIdx === 0 ? note : asset.contextNote || moment.title}</span>
                            <small>#{String(idx + 1).padStart(2, "0")}</small>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </main>

          {/* VOICE CAPSULES & GROUP NOTES BOARD */}
          {(audioCapsules.length > 0 || notes.length > 0) && (
            <section className="ws-extras" aria-label="Voces y notas del grupo">
              <div className="ws-extras-heading">
                <h2>Voces y notas del grupo</h2>
                <span style={{ fontFamily: "var(--ws-mono)", fontSize: 12 }}>ARCHIVO COLABORATIVO</span>
              </div>

              {audioCapsules.map((clip) => (
                <div className="ws-audio-capsule" key={clip.id}>
                  <Icon name="mic" />
                  <div>
                    <strong>{clip.originalName || "Nota de voz del grupo"}</strong>
                    {clip.contextNote && <div style={{ fontSize: 12, opacity: 0.72 }}>{clip.contextNote}</div>}
                  </div>
                  <audio
                    controls
                    src={clip.url}
                    onPlay={() => {
                      if (musicRef.current) musicRef.current.volume = 0.14;
                    }}
                    onPause={() => {
                      if (musicRef.current) musicRef.current.volume = 0.45;
                    }}
                    onEnded={() => {
                      if (musicRef.current) musicRef.current.volume = 0.45;
                    }}
                  />
                </div>
              ))}

              {notes.length > 0 && (
                <div className="ws-notes-grid">
                  {notes.map((n, idx) => (
                    <blockquote
                      key={n.id}
                      className="ws-sticky-note"
                      style={{ "--rot": `${[-2.2, 1.5, -1.2, 2.4][idx % 4]}deg` } as CSSProperties}
                    >
                      “{n.text}”
                    </blockquote>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* VINYL SOUNDTRACK FINALE & FULL DELIVERABLE KIT */}
          <footer className="ws-finale">
            <div className="ws-finale-inner">
              <div className="ws-vinyl-stage">
                <div className={`ws-vinyl-disc ${musicPlaying ? "is-spinning" : ""}`} aria-hidden="true" />
                <div className="ws-vinyl-sleeve">
                  {deliverable.relatedDeliverables?.cover?.url ? (
                    <img src={deliverable.relatedDeliverables.cover.url} alt="Portada del álbum" />
                  ) : coverPhoto?.url ? (
                    <img src={coverPhoto.url} alt="Portada del recuerdo" />
                  ) : null}
                </div>
              </div>

              <div className="ws-finale-copy">
                <span className="ws-brand-lockup ws-brand-lockup-inline" aria-label="Memento">
                  <img src="/assets/brand/memento-mark.png" width={30} height={19} alt="Memento" />
                  <span>memento</span>
                </span>
                <span style={{ fontFamily: "var(--ws-mono)", fontSize: 12, color: "var(--ws-secondary)", letterSpacing: "0.14em" }}>
                  SOUNDTRACK ORIGINAL & KIT COMPLETO
                </span>
                <h2>{data?.title || workspace.name}</h2>
                <p>
                  {data?.music?.brief?.genre
                    ? `Banda sonora compuesta por IA en estilo ${data.music.brief.genre} a ${data.music.brief.bpm ?? 100} BPM. `
                    : ""}
                  Todos los entregables de esta historia fueron curados, escritos, diseñados y verificados por el equipo de agentes de Memento.
                </p>

                <div className="ws-kit-actions">
                  {deliverable.musicUrl && (
                    <button type="button" className="ws-kit-link is-primary" onClick={toggleMusic}>
                      {musicPlaying ? "Pausar vinilo" : "Reproducir vinilo"}
                    </button>
                  )}
                  {deliverable.relatedDeliverables?.video?.downloadUrl && (
                    <a className="ws-kit-link" href={deliverable.relatedDeliverables.video.downloadUrl}>
                      Descargar Video MP4
                    </a>
                  )}
                  {deliverable.relatedDeliverables?.collage?.downloadUrl && (
                    <a className="ws-kit-link" href={deliverable.relatedDeliverables.collage.downloadUrl}>
                      Descargar Póster SVG
                    </a>
                  )}
                  {deliverable.relatedDeliverables?.cover?.downloadUrl && (
                    <a className="ws-kit-link" href={deliverable.relatedDeliverables.cover.downloadUrl}>
                      Descargar Portada LP
                    </a>
                  )}
                  {(shareUrl || canShare) && (
                    <button type="button" className="ws-kit-link" disabled={sharingBusy} onClick={() => void handleShareClick()}>
                      {shareCopied ? "Enlace público copiado" : "Compartir enlace público"}
                    </button>
                  )}
                  <button type="button" className="ws-kit-link" onClick={() => void exportStandaloneHtml()}>
                    Exportar esta web (.html)
                  </button>
                </div>
              </div>
            </div>
          </footer>
        </>
      ) : (
        /* MODO WRAPPED / CINE (Interactive Slide-by-Slide Story) */
        <section className="ws-cine" aria-label="Presentación interactiva paso a paso">
          {activeCineVisual?.kind === "photo" && (
            <div className="ws-cine-bg" style={{ backgroundImage: `url(${activeCineVisual.url})` }} aria-hidden="true" />
          )}

          <div className="ws-cine-bars">
            {moments.map((m, idx) => (
              <button
                key={m.id}
                type="button"
                className="ws-cine-bar"
                aria-label={`Ir al capítulo ${idx + 1}`}
                onClick={() => {
                  storySound.playPageTurn();
                  setCineIndex(idx);
                }}
              >
                <i style={{ width: idx < cineIndex ? "100%" : idx === cineIndex ? "100%" : "0%" }} />
              </button>
            ))}
          </div>

          {activeCineMoment && (
            <div className="ws-cine-stage" key={activeCineMoment.id}>
              <div className="ws-cine-frame">
                {activeCineVisual?.kind === "photo" ? (
                  <img src={activeCineVisual.url} alt={activeCineMoment.title} />
                ) : activeCineVisual?.kind === "video" ? (
                  <video src={activeCineVisual.url} controls playsInline autoPlay muted loop />
                ) : null}
                {activeCineVisual?.authorName && (
                  <span className="ws-cine-author">Foto · {activeCineVisual.authorName}</span>
                )}
                <div className="ws-polaroid-caption">
                  <span>{activeCineMoment.handwrittenNote || activeCineMoment.headline || activeCineMoment.title}</span>
                  <small>
                    {String(cineIndex + 1).padStart(2, "0")}/{String(moments.length).padStart(2, "0")}
                  </small>
                </div>
              </div>

              <div className="ws-chapter-copy">
                <span className="ws-chapter-eyebrow" style={{ color: "var(--ws-secondary)" }}>
                  <b>{String(cineIndex + 1).padStart(2, "0")}</b>
                  CAPÍTULO {cineIndex + 1} DE {moments.length}
                </span>
                {activeCineMoment.headline && <span className="ws-chapter-headline">{activeCineMoment.headline}</span>}
                <h2 className="ws-chapter-title">{activeCineMoment.title}</h2>
                <p className="ws-chapter-narration">
                  {renderHighlightedNarration(
                    activeCineMoment.narration,
                    activeCineMoment.highlightPhrase ?? art.captionHighlights?.[activeCineMoment.id],
                  )}
                </p>
                {deliverable.voiceoverUrls?.[activeCineMoment.id] && (
                  <div className="ws-chapter-actions">
                    <button
                      type="button"
                      className={`ws-voice-btn ${speakingMomentId === activeCineMoment.id ? "is-speaking" : ""}`}
                      onClick={() => playChapterVoiceover(activeCineMoment.id)}
                    >
                      <Icon name="mic" />
                      {speakingMomentId === activeCineMoment.id ? "Detener voz" : "Escuchar narración"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="ws-cine-controls">
            <button
              type="button"
              className="ws-pill-btn"
              onClick={() => {
                storySound.playPageTurn();
                setCineIndex((i) => (i - 1 + moments.length) % Math.max(1, moments.length));
              }}
            >
              <Icon name="chevron-left" /> Anterior
            </button>
            <button
              type="button"
              className={`ws-pill-btn ${cineAutoPlay ? "is-active" : ""}`}
              onClick={() => setCineAutoPlay((v) => !v)}
            >
              {cineAutoPlay ? "Pausar auto-avance" : "Reanudar auto-avance"}
            </button>
            <button
              type="button"
              className="ws-pill-btn"
              onClick={() => {
                storySound.playPageTurn();
                setCineIndex((i) => (i + 1) % Math.max(1, moments.length));
              }}
            >
              Siguiente <Icon name="chevron-right" />
            </button>
          </div>
        </section>
      )}

      {/* LIGHTBOX */}
      {lightbox && (
        <div
          className="ws-lightbox"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
        >
          <div className="ws-lightbox-card" onClick={(e) => e.stopPropagation()}>
            {lightbox.kind === "photo" ? (
              <img src={lightbox.url} alt={lightbox.caption} />
            ) : (
              <video src={lightbox.url} controls autoPlay playsInline />
            )}
            <div className="ws-lightbox-meta">
              <div>
                <h4>{lightbox.caption}</h4>
                {lightbox.authorName && <span className="ws-lightbox-author">Foto de {lightbox.authorName}</span>}
                {lightbox.note && <p>{lightbox.note}</p>}
              </div>
              <button
                type="button"
                className="ws-pill-btn"
                style={{ background: "#0C090D" }}
                onClick={() => setLightbox(null)}
              >
                <Icon name="close" /> Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
