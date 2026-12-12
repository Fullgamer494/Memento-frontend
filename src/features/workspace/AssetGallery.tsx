import type { Asset } from "../../lib/api";
import { Icon } from "../../ui/Icon";

const kinds = { photo: "Foto", video: "Video", audio: "Audio", note: "Nota" };
const bytes = (value: number) => value < 1024 * 1024 ? `${Math.ceil(value / 1024)} KB` : `${(value / 1024 / 1024).toFixed(1)} MB`;
export function AssetGallery({ assets, showDates, canManage, userId, busy, onEdit, onDelete }: { assets: Asset[]; showDates: boolean; canManage: boolean; userId?: string; busy: boolean; onEdit: (asset: Asset) => void; onDelete: (asset: Asset) => void }) {
  return <div className="functional-asset-list">{assets.map((asset, index) => <article className="functional-asset-card" data-accent={["cyan", "yellow", "coral"][index % 3]} key={asset.id}>
    {asset.url && asset.kind === "photo" ? <img className="functional-asset-preview" src={asset.url} width={600} height={450} alt={asset.original_name ?? "Foto compartida"} loading="lazy" /> : asset.url && asset.kind === "video" ? <video className="functional-asset-preview" src={asset.url} controls playsInline preload="metadata" aria-label={asset.original_name ?? "Video compartido"} /> : asset.url && asset.kind === "audio" ? <div className="functional-audio-preview"><audio src={asset.url} controls preload="metadata" aria-label={asset.original_name ?? "Audio compartido"} /></div> : <div className="functional-asset-placeholder"><Icon name={asset.kind === "audio" ? "mic" : asset.kind === "video" ? "film" : "images"} /></div>}
    <div className="functional-asset-body"><div className="functional-asset-meta"><span>{kinds[asset.kind]}{asset.size_bytes > 0 ? ` · ${bytes(asset.size_bytes)}` : ""}</span>{!["ready", "uploaded"].includes(asset.status) && <span>{asset.status === "failed" ? "No se pudo preparar" : "En preparación"}</span>}</div><h3>{asset.original_name || (asset.kind === "note" ? "Nota del grupo" : "Recuerdo")}</h3>{asset.context_note && <p>{asset.context_note}</p>}{showDates && <small>{asset.captured_at ? new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(new Date(asset.captured_at)) : "Fecha sin indicar"}</small>}
      <div className="functional-asset-actions"><button type="button" disabled={busy} onClick={() => onEdit(asset)}>Editar contexto <Icon name="chevron-right" /></button>{(canManage || asset.uploaded_by === userId) && <button type="button" disabled={busy} onClick={() => onDelete(asset)}><Icon name="trash" />Quitar</button>}</div>
      {asset.drive_backup_status && asset.drive_backup_status !== "not_requested" && <small className="asset-backup-note">{asset.drive_backup_status === "succeeded" ? "Copia guardada en Drive" : asset.drive_backup_status === "pending" ? "Copia en Drive pendiente" : "No se pudo guardar la copia en Drive"}</small>}
    </div>
  </article>)}</div>;
}
