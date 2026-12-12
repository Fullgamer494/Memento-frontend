import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useFoley, type CueName } from "@foleyjs/react";
import { Icon } from "./Icon";
import { Dialog } from "./Dialog";

type Kind = "success" | "error" | "info" | "warning";
interface Notice { id: string; message: string; kind: Kind }
interface Question { title: string; message: string; action?: string }
interface FeedbackValue { notify: (message: string, kind?: Kind, cue?: CueName) => void; confirmAction: (question: Question) => Promise<boolean> }
const Feedback = createContext<FeedbackValue | null>(null);
function readPreference(key: string, fallback: string) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } }

function ToastCard({ item, dismiss }: { item: Notice; dismiss: (id: string) => void }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => { if (paused) return; const timer = window.setTimeout(() => dismiss(item.id), 5500); return () => clearTimeout(timer); }, [item.id, paused, dismiss]);
  const title = { success: "Listo para seguir", error: "Algo necesita atención", info: "En tu Memento", warning: "Revisa este detalle" }[item.kind];
  return <article className={`toast-card toast-${item.kind}`} role="status" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)}><span className="toast-symbol"><Icon name={item.kind === "success" ? "check" : item.kind === "error" || item.kind === "warning" ? "alert" : "sparkles"} /></span><div><strong>{title}</strong><p>{item.message}</p></div><button type="button" aria-label="Cerrar mensaje" onClick={() => dismiss(item.id)}><Icon name="close" /></button></article>;
}

function ToastRegion({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<Element>(document.body);
  useEffect(() => {
    const sync = () => setHost([...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body);
    const observer = new MutationObserver(sync); observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] }); sync();
    return () => observer.disconnect();
  }, []);
  return createPortal(<aside className="toast-region" aria-label="Mensajes de Memento">{children}</aside>, host);
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(() => readPreference("memento-sound-pref", "on") !== "off");
  const [volume, setVolume] = useState(() => { const saved = Number(readPreference("memento-volume", ".2")); return Number.isFinite(saved) ? Math.max(0, Math.min(.6, saved)) : .2; });
  const foley = useFoley({ muted: !enabled, theme: "soft", volume, hover: false, space: .08 });
  const [notices, setNotices] = useState<Notice[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const answer = useRef<((value: boolean) => void) | null>(null);
  const play = useCallback((cue: CueName) => {
    if (foley.get().muted || foley.get().volume === 0 || document.hidden || [...document.querySelectorAll("audio,video")].some((node) => !(node as HTMLMediaElement).paused)) return;
    try { foley.play(cue); } catch { /* Audio never blocks the action. */ }
  }, [foley]);
  useEffect(() => {
    const sync = () => {
      const playing = [...document.querySelectorAll("audio,video")].some((node) => !(node as HTMLMediaElement).paused);
      foley.set({ muted: !enabled || document.hidden, volume, duck: playing ? 0 : 1 });
    };
    sync();
    try { localStorage.setItem("memento-volume", String(volume)); } catch { /* Storage is optional. */ }
    document.addEventListener("play", sync, true); document.addEventListener("pause", sync, true); document.addEventListener("ended", sync, true); document.addEventListener("visibilitychange", sync);
    return () => { document.removeEventListener("play", sync, true); document.removeEventListener("pause", sync, true); document.removeEventListener("ended", sync, true); document.removeEventListener("visibilitychange", sync); };
  }, [enabled, volume, foley]);
  useEffect(() => {
    const click = (event: MouseEvent) => {
      const target = event.target as Element;
      if (target.closest(".sound-control") || target.closest("[disabled]")) return;
      if (target.closest("button,a,[role=tab]")) play("tap");
    };
    const change = (event: Event) => { const input = event.target; if (input instanceof HTMLInputElement && input.type === "checkbox" && !input.closest(".sound-control")) play(input.checked ? "on" : "off"); };
    document.addEventListener("click", click); document.addEventListener("change", change);
    return () => { document.removeEventListener("click", click); document.removeEventListener("change", change); };
  }, [play]);
  const notify = useCallback((message: string, kind: Kind = "success", cue?: CueName) => {
    if (!message) return;
    setNotices((items) => [...items, { id: crypto.randomUUID(), message, kind }].slice(-3));
    play(cue ?? (kind === "success" ? "success" : kind === "error" ? "error" : kind === "warning" ? "warning" : "bubble"));
  }, [play]);
  const dismiss = useCallback((id: string) => setNotices((items) => items.filter((item) => item.id !== id)), []);
  const confirmAction = useCallback((next: Question) => new Promise<boolean>((resolve) => {
    answer.current?.(false); answer.current = resolve; setQuestion(next);
  }), []);
  const respond = (yes: boolean) => { answer.current?.(yes); answer.current = null; setQuestion(null); };
  useEffect(() => () => { answer.current?.(false); }, []);
  const value = useMemo(() => ({ notify, confirmAction }), [notify, confirmAction]);
  return <Feedback.Provider value={value}>{children}
    <details className="sound-control"><summary aria-label="Ajustes de sonido"><Icon name={enabled ? "volume" : "volume-off"} /><span>Sonidos</span></summary><div className="sound-settings"><label><span>Sonidos de interfaz</span><input type="checkbox" checked={enabled} onChange={(event) => { const next = event.target.checked; setEnabled(next); try { localStorage.setItem("memento-sound-pref", next ? "on" : "off"); } catch { /* Storage is optional. */ } }} /></label><label htmlFor="sound-volume">Volumen</label><input id="sound-volume" aria-label="Volumen de los sonidos de interfaz" type="range" min={0} max={.6} step={.05} value={volume} onChange={(event) => setVolume(Number(event.target.value))} /><small>Se silencian mientras reproduces un recuerdo.</small></div></details>
    <ToastRegion>{notices.map((item) => <ToastCard key={item.id} item={item} dismiss={dismiss} />)}</ToastRegion>
    {question && <Dialog title="confirm-title" onClose={() => respond(false)}><div className="confirm-symbol"><Icon name="images" /></div><h2 id="confirm-title">{question.title}</h2><p>{question.message}</p><div className="confirm-actions"><button type="button" className="functional-button functional-button-light" onClick={() => respond(false)}>Cancelar</button><button type="button" className="functional-button functional-button-primary" onClick={() => respond(true)}>{question.action ?? "Confirmar"}</button></div></Dialog>}
  </Feedback.Provider>;
}
export function useFeedback() { const value = useContext(Feedback); if (!value) throw new Error("FeedbackProvider es requerido."); return value; }
