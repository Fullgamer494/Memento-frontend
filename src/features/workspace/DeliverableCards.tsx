import type { Deliverable } from "../../lib/api";
import { Icon, type IconName } from "../../ui/Icon";
import { MainButton } from "../../ui/controls";

type Format = "timeline" | "video" | "collage" | "cover";
const formats: { kind: Format; title: string; icon: IconName; description: string; cta: string }[] = [
  { kind: "timeline", title: "Web interactiva", icon: "sparkles", description: "Micrositio propio con parallax, música, sonidos, stickers y modo Wrapped.", cta: "Entrar a la web" },
  { kind: "video", title: "Video editorial", icon: "film", description: "Montaje animado al beat con tipografía cinética y sin marcas de agua.", cta: "Ver video" },
  { kind: "collage", title: "Póster editorial", icon: "image-plus", description: "Collage con tipografías expresivas, notas y stickers creados por IA.", cta: "Ver póster" },
  { kind: "cover", title: "Portada de álbum LP", icon: "images", description: "Arte coleccionable estilo vinilo para la banda sonora original.", cta: "Ver portada" },
];
const backupLabels = { succeeded: "Copia guardada en Drive", pending: "Copia en Drive pendiente", failed: "No se pudo guardar la copia en Drive", not_requested: "Sin copia en Drive" };

export function DeliverableCards({ items, activeId, onOpen }: { items: Record<Format, Deliverable | null>; activeId?: string; onOpen: (item: Deliverable) => void }) {
  return <div className="functional-output-grid functional-output-grid-4">{formats.map(({ kind, title, icon, description, cta }) => {
    const item = items[kind];
    const ready = item?.status === "ready";
    const selected = Boolean(item && item.id === activeId);
    return <article className={`functional-output-card${selected ? " is-selected" : ""}`} data-format={kind} key={kind} aria-labelledby={`output-${kind}`}>
      <header className="output-card-top"><Icon name={icon} /><span>{item ? `Versión ${item.version}` : "Por preparar"}</span></header>
      <h3 id={`output-${kind}`}>{title}</h3>
      <p>{ready ? description : item?.status === "failed" ? "No pudimos preparar este formato." : item ? "Estamos preparando este formato." : "Se generará con la historia."}</p>
      {ready ? <MainButton aria-expanded={selected} aria-controls={selected ? "deliverable-preview" : undefined} onClick={() => onOpen(item)}>{cta}</MainButton> : <span className="output-card-state">{item?.status === "failed" ? "Necesita atención" : "Todavía no está disponible"}</span>}
      {item?.drive_backup_status && <small className="output-backup">{backupLabels[item.drive_backup_status]}</small>}
    </article>;
  })}</div>;
}
