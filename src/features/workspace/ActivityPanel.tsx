import type { DriveStatus, Job, JobEvent } from "../../lib/api";
import { Icon } from "../../ui/Icon";
import { MainButton } from "../../ui/controls";

const stages = { analysis: "Análisis de recuerdos", storyboard: "Propuesta, música y dirección de arte", render: "Estudio de video y narración en voz", delivery: "Póster, Crítico Visual y Web interactiva", drive_backup: "Respaldo en Drive" };
const states = { queued: "En espera", running: "En proceso", succeeded: "Completado", failed: "Necesita atención", cancelled: "Cancelado" };
const agentRoster = [
  { key: "curator", title: "Curator", role: "Visión, calidad y foco" },
  { key: "narrator", title: "Narrator", role: "Guion y voz expresiva" },
  { key: "designer", title: "Art Director", role: "Música, fuentes y stickers" },
  { key: "reviewer", title: "Crítico Visual", role: "Fidelidad y QA visual" },
  { key: "editor", title: "Editor Studio", role: "Video, póster y portada" },
] as const;

export function ActivityPanel({ job, events, drive, isOwner, busy, isJobActive, onRetry, onConnect, onBackup, onDisconnect }: { job: Job | null; events: JobEvent[]; drive: DriveStatus | null; isOwner: boolean; busy: boolean; isJobActive: boolean; onRetry: () => void; onConnect: () => void; onBackup: () => void; onDisconnect: () => void }) {
  const progress = Math.max(0, Math.min(100, job?.progress ?? 0));
  const studio = agentRoster.map((agent) => {
    const matched = events.filter((ev) => ev.agent === agent.key);
    const last = matched.at(-1);
    return {
      ...agent,
      state: last ? last.status : "idle",
      message: last?.message ?? "Esperando su turno en el flujo",
    };
  });
  return <>
    <div className="functional-section-heading workspace-section-heading"><div><h2>Sala de producción multiagente</h2><p>Sigue en vivo cómo colaboran los agentes para crear tu historia.</p></div></div>
    <div className="functional-agent-studio" aria-label="Equipo de agentes de IA">
      {studio.map((agent) => (
        <article key={agent.key} className={`functional-agent-pill state-${agent.state}`}>
          <header>
            <strong>{agent.title}</strong>
            <span>{agent.state === "started" ? "Trabajando" : agent.state === "succeeded" ? "Listo" : agent.state === "failed" ? "Atención" : agent.state === "skipped" ? "Omitido" : "En espera"}</span>
          </header>
          <small>{agent.role}</small>
          <p>{agent.message}</p>
        </article>
      ))}
    </div>
    {job ? <article className="activity-job" data-state={job.status}>
      <header><div><span>{states[job.status]}</span><h3>{stages[job.stage]}</h3></div><strong>{progress}%</strong></header>
      <div className="activity-progress" role="progressbar" aria-label={stages[job.stage]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>
      {job.attempt > 0 && <p className="activity-attempt">Intento {Math.min(job.attempt + 1, job.max_attempts)} de {job.max_attempts}</p>}
      {job.error && <p className="activity-error" role="alert">{job.error}</p>}
      {job.status === "failed" && isOwner && <MainButton className="activity-retry" disabled={busy} onClick={onRetry}>{job.stage === "drive_backup" ? "Reintentar respaldo Drive" : job.stage === "render" || job.stage === "delivery" ? "Reintentar generación" : "Reintentar análisis"}</MainButton>}
    </article> : <div className="functional-empty-card"><Icon name="settings" /><h3>Aún no hay procesos</h3><p>El análisis comenzará cuando el propietario cierre los aportes.</p></div>}
    {events.length > 0 && <ol className="activity-events" aria-label="Pasos del proceso">{events.map(event => <li key={event.id}><time dateTime={event.created_at}>{new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.created_at))}</time><p><strong className="activity-agent-tag">{event.agent}</strong> {event.message}</p></li>)}</ol>}
    {isOwner && <section className="activity-drive"><div><Icon name="download" /><h3>Google Drive</h3><p>{drive?.connected ? `Las copias se guardan en ${drive.accountEmail ?? "tu cuenta"}.` : drive?.configured ? "Conecta tu cuenta para guardar una copia de los recuerdos y entregables." : "El respaldo en Google Drive todavía no está disponible."}</p>{drive?.connected && <p>{drive.backup.succeeded} guardados, {drive.backup.pending} pendientes y {drive.backup.failed} con error.</p>}{drive?.connected && drive.folderUrl && <a href={drive.folderUrl} target="_blank" rel="noreferrer">Abrir carpeta de Drive <Icon name="chevron-right" /></a>}</div><div className="activity-drive-actions">{drive?.connected ? <><MainButton disabled={busy || isJobActive} onClick={onBackup}>Respaldar ahora</MainButton><button type="button" className="functional-text-button" disabled={busy} onClick={onDisconnect}>Desconectar</button></> : <MainButton disabled={busy || drive?.configured === false} onClick={onConnect}>Conectar Google Drive</MainButton>}</div></section>}
  </>;
}
