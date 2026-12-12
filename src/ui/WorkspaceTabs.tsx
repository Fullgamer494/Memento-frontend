import { useRef } from "react";
import { Icon, type IconName } from "./Icon";

export type WorkspaceTab = "memories" | "curation" | "outputs" | "activity";

export function WorkspaceTabs({ active, onChange, canCurate, count }: { active: WorkspaceTab; onChange: (tab: WorkspaceTab) => void; canCurate: boolean; count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const items: Array<{ id: WorkspaceTab; label: string; icon: IconName }> = [
    { id: "memories", label: "Recuerdos", icon: "images" },
    ...(canCurate ? [{ id: "curation" as const, label: "Revisión", icon: "sparkles" as const }] : []),
    { id: "outputs", label: "Historia final", icon: "film" },
    ...(canCurate ? [{ id: "activity" as const, label: "Proceso", icon: "settings" as const }] : []),
  ];
  const select = (next: WorkspaceTab) => {
    const stuck = (ref.current?.getBoundingClientRect().top ?? 1) <= 1;
    onChange(next);
    if (stuck) requestAnimationFrame(() => {
      const panel = document.getElementById(`panel-${next}`);
      if (panel) window.scrollTo({ top: window.scrollY + panel.getBoundingClientRect().top - (ref.current?.offsetHeight ?? 0) - 24, behavior: "instant" });
    });
  };
  return <div ref={ref} className="functional-workspace-tabs" role="tablist" aria-label="Secciones del Memento" onKeyDown={(event) => {
    const index = items.findIndex((item) => item.id === active);
    const next = event.key === "ArrowRight" ? (index + 1) % items.length : event.key === "ArrowLeft" ? (index - 1 + items.length) % items.length : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    select(items[next]!.id);
    ref.current?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
  }}>{items.map((item) => <button key={item.id} id={`tab-${item.id}`} role="tab" aria-selected={active === item.id} aria-controls={`panel-${item.id}`} tabIndex={active === item.id ? 0 : -1} className={active === item.id ? "is-active" : ""} onClick={() => select(item.id)}><Icon name={item.icon} />{item.label}{item.id === "memories" && <span className="tab-count">{count}</span>}</button>)}</div>;
}
