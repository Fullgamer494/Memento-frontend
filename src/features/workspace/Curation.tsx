import type { Asset, StoryMoment, StoryPlan } from "../../lib/api";
import { Icon } from "../../ui/Icon";
import { Field, MainButton } from "../../ui/controls";
import { ValidatedForm } from "../../ui/validation";

interface Props {
  plan: StoryPlan; assets: Asset[]; busy: boolean; isOwner: boolean; selectedVisualCount: number;
  onTitle: (title: string) => void; onUpdate: (index: number, update: Partial<StoryMoment>) => void;
  onMove: (index: number, direction: -1 | 1) => void; onSave: () => void; onApprove: () => void;
}

export function Curation({ plan, assets, busy, isOwner, selectedVisualCount, onTitle, onUpdate, onMove, onSave, onApprove }: Props) {
  const editable = plan.status === "draft";
  const chapters = <div className="functional-moment-list">{plan.moments.map((moment, index) => {
    const media = (moment.mediaIds ?? []).map(id => assets.find(asset => asset.id === id)).filter((asset): asset is Asset => Boolean(asset));
    return <article className={`functional-moment-card${moment.excluded ? " is-excluded" : ""}`} key={moment.id}>
      <header><span>Capítulo {String(index + 1).padStart(2, "0")}</span>{editable && <div><button type="button" aria-label="Mover capítulo arriba" disabled={busy || index === 0} onClick={() => onMove(index, -1)}><Icon name="chevron-up" /></button><button type="button" aria-label="Mover capítulo abajo" disabled={busy || index === plan.moments.length - 1} onClick={() => onMove(index, 1)}><Icon name="chevron-down" /></button></div>}</header>
      <div className="review-chapter-content">
        <div className="functional-moment-media">{media.length ? media.map(asset => asset.kind === "photo" && asset.url ? <img key={asset.id} src={asset.url} alt={asset.original_name ?? "Foto del capítulo"} loading="lazy" /> : asset.kind === "video" && asset.url ? <video key={asset.id} src={asset.url} controls playsInline preload="metadata" aria-label={asset.original_name ?? "Video del capítulo"} /> : asset.kind === "audio" && asset.url ? <audio key={asset.id} src={asset.url} controls preload="metadata" aria-label={asset.original_name ?? "Audio del capítulo"} /> : <span key={asset.id}><Icon name={asset.kind === "video" ? "film" : asset.kind === "audio" ? "mic" : "images"} />{asset.kind === "video" ? "Video" : asset.kind === "audio" ? "Audio" : "Nota"}</span>) : <span className="review-no-media"><Icon name="images" />Sin recuerdos vinculados</span>}</div>
        <div className="review-chapter-text">{editable ? <><Field label="Título"><input required value={moment.title} maxLength={200} disabled={busy} onChange={event => onUpdate(index, { title: event.target.value })} /></Field><Field label="Narración"><textarea rows={4} value={moment.narration} maxLength={1000} disabled={busy} onChange={event => onUpdate(index, { narration: event.target.value })} /></Field></> : <><h3>{moment.title}</h3><p>{moment.narration || "Este capítulo no tiene narración."}</p></>}</div>
      </div>
      <footer className="functional-moment-bottom"><span>{media.length} {media.length === 1 ? "recuerdo vinculado" : "recuerdos vinculados"}{moment.uncertainFields?.length ? ". Hay datos por confirmar." : ""}</span>{editable ? <label><input type="checkbox" checked={!moment.excluded} disabled={busy} onChange={event => onUpdate(index, { excluded: !event.target.checked })} /> Incluir en la historia</label> : <strong>{moment.excluded ? "Fuera del montaje" : "Incluido en la historia"}</strong>}</footer>
    </article>;
  })}</div>;
  return <div className={`functional-curation${editable ? "" : " is-readonly"}`}>
    <div className="functional-section-heading workspace-section-heading"><div><h2>{editable ? "Dale forma a la historia" : plan.title}</h2><p>{editable ? "Revisa los capítulos y elige los recuerdos que quieres incluir." : "La historia que preparaste con los recuerdos del grupo."}</p></div><span>{plan.moments.length} {plan.moments.length === 1 ? "capítulo" : "capítulos"}</span></div>
    {editable ? <ValidatedForm onSubmit={event => { event.preventDefault(); const submitter = (event.nativeEvent as SubmitEvent).submitter; if (submitter?.getAttribute("data-action") === "approve") onApprove(); else onSave(); }} aria-busy={busy}>
      <Field label="Título de la historia"><input required value={plan.title} maxLength={200} disabled={busy} onChange={event => onTitle(event.target.value)} /></Field>
      {chapters}
      <div className="functional-curation-actions">{selectedVisualCount < 2 && <p className="functional-error">Incluye al menos 2 fotos o videos disponibles en la historia.</p>}<button type="submit" className="functional-button functional-button-light" disabled={busy}>Guardar revisión</button>{isOwner && <MainButton type="submit" data-action="approve" disabled={busy || plan.moments.every(moment => moment.excluded) || selectedVisualCount < 2}>Aprobar y generar</MainButton>}</div>
    </ValidatedForm> : <><div className="review-locked-note"><Icon name="lock" /><p>{plan.status === "superseded" ? "Esta propuesta fue reemplazada. Su edición está cerrada." : "Esta historia ya fue aprobada. Su edición está cerrada."}</p></div>{chapters}</>}
  </div>;
}
