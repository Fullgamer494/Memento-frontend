import { MemoryLoader } from "../../ui/MemoryLoader";
import type { Workspace } from "../../lib/api";
import { Icon } from "../../ui/Icon";
import { MemoryStack } from "../../ui/MemoryStack";

const statusLabels: Record<Workspace["status"], string> = { draft: "Borrador", collecting: "Recibiendo recuerdos", processing: "En proceso", ready: "Historia lista", archived: "Aportes cerrados" };
const roleLabels: Record<Workspace["role"], string> = { owner: "Propietario", editor: "Editor", contributor: "Colaborador", viewer: "Invitado" };

function WorkspaceCard({ workspace, accent, deletingId, onOpen, onDelete }: { workspace: Workspace; accent: string; deletingId: string | null; onOpen: (workspace: Workspace) => void; onDelete: (workspace: Workspace) => void }) {
  const live = workspace.settings.mode === "live";
  const date = new Date(workspace.updated_at);
  const deleting = deletingId === workspace.id;
  return <article className="functional-workspace-card" data-accent={accent} aria-labelledby={`memento-${workspace.id}`} aria-busy={deleting}>
    <header className="workspace-card-top"><span className="workspace-kind"><Icon name={live ? "camera" : "images"} />{live ? "Evento en vivo" : "Carpeta abierta"}</span>{workspace.role === "owner" && <button type="button" className="workspace-delete" aria-label={`Eliminar ${workspace.name}`} disabled={deletingId !== null} onClick={() => onDelete(workspace)}><Icon name="trash" /><span>{deleting ? "Eliminando…" : "Eliminar"}</span></button>}</header>
    <button type="button" className="workspace-card-open" aria-label={`Abrir ${workspace.name}`} disabled={deleting} onClick={() => onOpen(workspace)}>
      <h3 id={`memento-${workspace.id}`}>{workspace.name}</h3>
      <p className="workspace-description">{workspace.description || (live ? "Los recuerdos que tu grupo capturó en el evento." : "Las fotos, videos y voces de tu grupo.")}</p>
      <span className="functional-workspace-bottom"><span><strong>{statusLabels[workspace.status]}</strong><small>{roleLabels[workspace.role]}{!Number.isNaN(date.getTime()) && <> · {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(date)}</>}</small></span><span className="workspace-open-action">Abrir <Icon name="chevron-right" /></span></span>
    </button>
  </article>;
}

export function Dashboard({ workspaces, loading, error, name, initials, deletingId, onCreate, onOpen, onDelete, onProfile, onRetry }: {
  workspaces: Workspace[]; loading: boolean; error: string | null; name: string; initials: string;
  deletingId: string | null; onCreate: () => void; onOpen: (workspace: Workspace) => void; onDelete: (workspace: Workspace) => void; onProfile: () => void; onRetry: () => void;
}) {
  const groups = [
    { title: "Creados por mí", items: workspaces.filter((item) => item.role === "owner"), empty: "Los Mementos que crees aparecerán aquí." },
    { title: "Compartidos conmigo", items: workspaces.filter((item) => item.role !== "owner"), empty: "Cuando aceptes una invitación, encontrarás aquí el Memento de tu grupo." },
  ];
  return <section className="functional-content dashboard">
    <header className="functional-page-heading"><div><p className="dashboard-greeting">Hola, {name}</p><h1>Mis Mementos</h1><p>Recuerdos de todos. Historias para volver.</p></div><button className="functional-avatar functional-avatar-large" onClick={onProfile} aria-label="Abrir perfil">{initials}</button></header>
    <button className="functional-create-banner" onClick={onCreate}><span className="create-banner-copy"><span>Un nuevo espacio para tu grupo</span><strong>Hagamos espacio<br />para otra historia.</strong><span className="create-banner-action">Crear Memento <Icon name="chevron-right" /></span></span><MemoryStack className="create-banner-art" /></button>
    {error && <div className="functional-error-box" role="alert"><span>{error}</span><button className="functional-text-button" onClick={onRetry}>Volver a intentar</button></div>}
    {loading ? <div className="dashboard-loading" role="status"><MemoryLoader compact />Cargando tus Mementos…</div> : !error && workspaces.length === 0 ? <div className="functional-empty-card dashboard-first"><Icon name="image-plus" /><h2>Tu primera historia empieza aquí</h2><p>Crea un Memento e invita a tu grupo a reunir fotos, videos y voces en un mismo lugar.</p><button className="functional-button functional-button-primary" onClick={onCreate}>Crear mi primer Memento</button></div> : !error && groups.map((group) => <section className="workspace-group" key={group.title} aria-label={group.title}><header className="functional-section-heading"><h2>{group.title}</h2><span>{group.items.length} {group.items.length === 1 ? "Memento" : "Mementos"}</span></header>{group.items.length ? <div className="functional-workspace-grid">{group.items.map((item, index) => <WorkspaceCard key={item.id} workspace={item} accent={["cyan", "yellow", "coral", "pink"][index % 4]!} deletingId={deletingId} onOpen={onOpen} onDelete={onDelete} />)}</div> : <p className="workspace-group-empty">{group.empty}</p>}</section>)}
  </section>;
}
