import type { Asset, Member } from "../../lib/api";
import { formatAssetDisplayName } from "../../lib/media-metadata";
import { Icon } from "../../ui/Icon";

const kinds = { photo: "Foto", video: "Video", audio: "Audio", note: "Nota" };
const roleNames: Record<Member["role"], string> = {
  owner: "Propietario",
  editor: "Editor",
  contributor: "Colaborador",
  viewer: "Invitado",
};
const accents = ["cyan", "yellow", "coral"] as const;
const bytes = (value: number) =>
  value < 1024 * 1024 ? `${Math.ceil(value / 1024)} KB` : `${(value / 1024 / 1024).toFixed(1)} MB`;

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "M";
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
}

interface PersonGroup {
  personId: string;
  name: string;
  role?: Member["role"];
  assets: Asset[];
}

export function AssetGallery({
  assets,
  workspaceName,
  showDates,
  showLocations,
  canManage,
  userId,
  currentUserName,
  members = [],
  isLive = false,
  maxPhotosPerMember = null,
  busy,
  onEdit,
  onDelete,
}: {
  assets: Asset[];
  workspaceName: string;
  showDates: boolean;
  showLocations: boolean;
  canManage: boolean;
  userId?: string;
  currentUserName?: string;
  members?: Member[];
  isLive?: boolean;
  maxPhotosPerMember?: number | null;
  busy: boolean;
  onEdit: (asset: Asset) => void;
  onDelete: (asset: Asset) => void;
}) {
  const groupsMap = new Map<string, PersonGroup>();

  for (const member of members) {
    const fallbackName =
      member.displayName?.trim() ||
      (member.userId === userId ? currentUserName?.trim() : "") ||
      "Participante";
    groupsMap.set(member.userId, {
      personId: member.userId,
      name: fallbackName,
      role: member.role,
      assets: [],
    });
  }

  for (const asset of assets) {
    const personId = asset.uploaded_by || "unknown";
    const existing = groupsMap.get(personId);
    if (existing) {
      if (existing.name === "Participante" && asset.authorName?.trim()) {
        existing.name = asset.authorName.trim();
      }
      existing.assets.push(asset);
    } else {
      const resolvedName =
        asset.authorName?.trim() ||
        (personId === userId ? currentUserName?.trim() : "") ||
        "Participante";
      groupsMap.set(personId, {
        personId,
        name: resolvedName,
        assets: [asset],
      });
    }
  }

  const groups = Array.from(groupsMap.values()).sort((a, b) => {
    const aHas = a.assets.length > 0 ? 1 : 0;
    const bHas = b.assets.length > 0 ? 1 : 0;
    if (aHas !== bHas) return bHas - aHas;
    if (a.personId === userId && b.personId !== userId) return -1;
    if (b.personId === userId && a.personId !== userId) return 1;
    if (b.assets.length !== a.assets.length) return b.assets.length - a.assets.length;
    return a.name.localeCompare(b.name, "es");
  });

  return (
    <div className="asset-person-sections">
      {groups.map((group, sectionIndex) => {
        const isSelf = Boolean(userId && group.personId === userId);
        const photoCount = group.assets.filter((item) => item.kind === "photo").length;
        const quotaReached = Boolean(isLive && maxPhotosPerMember && photoCount >= maxPhotosPerMember);
        const accentOffset = sectionIndex % accents.length;

        return (
          <section
            className="asset-person-section"
            key={group.personId}
            aria-label={`Recuerdos de ${group.name}`}
          >
            <header className="asset-person-header">
              <div className="asset-person-identity">
                <span className="asset-person-avatar" aria-hidden="true">
                  {initialsOf(group.name)}
                </span>
                <div className="asset-person-titles">
                  <h3>
                    {group.name}
                    {isSelf && <span className="asset-self-tag">Tú</span>}
                  </h3>
                  {group.role && <small>{roleNames[group.role]}</small>}
                </div>
              </div>

              <div className="asset-person-quota">
                {isLive && maxPhotosPerMember ? (
                  <span
                    className={`asset-quota-pill ${
                      quotaReached ? "is-complete" : photoCount > 0 ? "is-progress" : "is-optional"
                    }`}
                  >
                    {quotaReached && <Icon name="check" />}
                    {quotaReached
                      ? `Cuota completa (${photoCount}/${maxPhotosPerMember})`
                      : `${photoCount} de ${maxPhotosPerMember} fotos · Opcional`}
                  </span>
                ) : (
                  <span
                    className={`asset-quota-pill ${
                      group.assets.length > 0 ? "is-progress" : "is-optional"
                    }`}
                  >
                    {group.assets.length > 0
                      ? `${group.assets.length} ${group.assets.length === 1 ? "aporte" : "aportes"}`
                      : "Sin aportes · Opcional"}
                  </span>
                )}
              </div>
            </header>

            {group.assets.length === 0 ? (
              <p className="asset-person-empty">
                Aún no ha subido recuerdos. Participar es opcional: bastan 2 fotos en total en todo el evento.
              </p>
            ) : (
              <div className="functional-asset-list">
                {group.assets.map((asset, index) => {
                  const title = formatAssetDisplayName(asset.original_name, asset.kind, workspaceName, index);
                  const metaParts: string[] = [];
                  if (showDates) {
                    metaParts.push(
                      asset.captured_at
                        ? new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(
                            new Date(asset.captured_at),
                          )
                        : "Fecha sin indicar",
                    );
                  }
                  if (showLocations && asset.location) {
                    metaParts.push(asset.location);
                  }
                  return (
                    <article
                      className="functional-asset-card"
                      data-accent={accents[(index + accentOffset) % accents.length]}
                      key={asset.id}
                    >
                      {asset.url && asset.kind === "photo" ? (
                        <img
                          className="functional-asset-preview"
                          src={asset.url}
                          width={600}
                          height={450}
                          alt={title}
                          loading="lazy"
                        />
                      ) : asset.url && asset.kind === "video" ? (
                        <video
                          className="functional-asset-preview"
                          src={asset.url}
                          controls
                          playsInline
                          preload="metadata"
                          aria-label={title}
                        />
                      ) : asset.url && asset.kind === "audio" ? (
                        <div className="functional-audio-preview">
                          <audio src={asset.url} controls preload="metadata" aria-label={title} />
                        </div>
                      ) : (
                        <div className="functional-asset-placeholder">
                          <Icon name={asset.kind === "audio" ? "mic" : asset.kind === "video" ? "film" : "images"} />
                        </div>
                      )}
                      <div className="functional-asset-body">
                        <div className="functional-asset-meta">
                          <span>
                            {kinds[asset.kind]}
                            {asset.size_bytes > 0 ? ` · ${bytes(asset.size_bytes)}` : ""}
                          </span>
                          {!["ready", "uploaded"].includes(asset.status) && (
                            <span>{asset.status === "failed" ? "No se pudo preparar" : "En preparación"}</span>
                          )}
                        </div>
                        <h4>{title}</h4>
                        {asset.context_note && <p>{asset.context_note}</p>}
                        {metaParts.length > 0 && <small>{metaParts.join(" · ")}</small>}
                        <div className="functional-asset-actions">
                          <button type="button" disabled={busy} onClick={() => onEdit(asset)}>
                            Editar contexto <Icon name="chevron-right" />
                          </button>
                          {(canManage || asset.uploaded_by === userId) && (
                            <button type="button" disabled={busy} onClick={() => onDelete(asset)}>
                              <Icon name="trash" />
                              Quitar
                            </button>
                          )}
                        </div>
                        {asset.drive_backup_status && asset.drive_backup_status !== "not_requested" && (
                          <small className="asset-backup-note">
                            {asset.drive_backup_status === "succeeded"
                              ? "Copia guardada en Drive"
                              : asset.drive_backup_status === "pending"
                                ? "Copia en Drive pendiente"
                                : "No se pudo guardar la copia en Drive"}
                          </small>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
