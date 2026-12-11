import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useFeedback } from "./ui/Feedback";
import { ValidatedForm } from "./ui/validation";
import { MemoryLoader } from "./ui/MemoryLoader";
import { Brand, Field, MainButton } from "./ui/controls";
import { Icon } from "./ui/Icon";
import { Dialog } from "./ui/Dialog";
import { WorkspaceTabs, type WorkspaceTab } from "./ui/WorkspaceTabs";
import { Dashboard } from "./features/mementos/Dashboard";
import { Landing } from "./features/access/Landing";
import { AuthScreen } from "./features/access/AuthScreen";
import { useAuth } from "./auth/AuthProvider";
import { useWorkspace } from "./hooks/useWorkspace";
import { useWorkspaces } from "./hooks/useWorkspaces";
import { currentJob } from "./lib/workspace-sections";
import { api, type Asset, type Deliverable, type DriveStatus, type Invitation, type Member, type StoryMoment, type StoryPlan, type Workspace } from "./lib/api";

type Screen = "landing" | "auth" | "home" | "create" | "workspace" | "profile";


const toneOptions: Array<{ value: Workspace["tone"]; label: string }> = [
  { value: "warm", label: "Emotivo" },
  { value: "funny", label: "Divertido" },
  { value: "nostalgic", label: "Nostálgico" },
  { value: "epic", label: "Épico" },
  { value: "minimal", label: "Minimalista" },
];

function formatDate(value?: string | null) {
  if (!value) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(parsed);
}

function formatBytes(value?: number | null) {
  if (!value) return "";
  return value < 1024 * 1024 ? Math.ceil(value / 1024) + " KB" : (value / 1024 / 1024).toFixed(1) + " MB";
}

function roleLabel(role?: string | null) {
  return ({ owner: "Propietario", editor: "Editor", contributor: "Colaborador", viewer: "Invitado" } as Record<string, string>)[role ?? ""] ?? "Miembro";
}

function statusLabel(status: Workspace["status"]) {
  return ({ draft: "Borrador", collecting: "Recibiendo recuerdos", processing: "En proceso", ready: "Listo", archived: "Aportes cerrados" })[status];
}

function processLabel(status: string) {
  return ({ draft: "Borrador", approved: "Aprobada", rendering: "En generación", completed: "Terminada", superseded: "Reemplazada", queued: "En espera", running: "En proceso", succeeded: "Completado", failed: "Requiere atención", cancelled: "Cancelado" } as Record<string, string>)[status] ?? "En proceso";
}

function latestDeliverable(items: Deliverable[], kind: Deliverable["kind"]) {
  return items.filter((item) => item.kind === kind).sort((a, b) => b.version - a.version)[0] ?? null;
}

function AssetFilePicker({ live, busy, onFiles, children }: {
  live: boolean;
  busy: boolean;
  onFiles: (files: FileList | null) => Promise<void>;
  children: ReactNode;
}) {
  const accept = live
    ? "image/jpeg,image/png,image/webp"
    : "image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,audio/mpeg,audio/mp4,audio/wav,audio/webm,audio/ogg";

  return <label className="functional-button functional-button-primary functional-file-button">
    {children}
    <input type="file" accept={accept} capture={live ? "environment" : undefined} multiple disabled={busy}
      onChange={(event) => { const files = event.currentTarget.files; void onFiles(files); event.currentTarget.value = ""; }} />
  </label>;
}

export default function App() {
  const auth = useAuth();
  const { session, user, profile, loading: authLoading } = auth;
  const { workspaces, loading: workspacesLoading, error: workspacesError, refresh: refreshWorkspaces, create: createWorkspace, acceptInvitation } = useWorkspaces(session);
  const [screen, setScreen] = useState<Screen>("landing");
  const [tab, setTab] = useState<WorkspaceTab>("memories");
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const workspaceData = useWorkspace(session, workspaceId);
  const workspace = workspaceData.workspace ?? workspaces.find((item) => item.id === workspaceId) ?? null;
  const { notify, confirmAction } = useFeedback();
  const setToast = useCallback((message: string) => notify(message, "success"), [notify]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [magicSent, setMagicSent] = useState(false);
  const [inviteToken, setInviteToken] = useState(() => new URLSearchParams(window.location.search).get("token") ?? window.sessionStorage.getItem("memento-invite-token") ?? "");
  const inviteConsumed = useRef(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceDescription, setWorkspaceDescription] = useState("");
  const [workspaceTone, setWorkspaceTone] = useState<Workspace["tone"]>("warm");
  const [mode, setMode] = useState<"open" | "live">("open");
  const [eventStartsAt, setEventStartsAt] = useState("");
  const [eventEndsAt, setEventEndsAt] = useState("");
  const [photoLimit, setPhotoLimit] = useState(5);
  const [showDates, setShowDates] = useState(false);
  const [showLocations, setShowLocations] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [assetNote, setAssetNote] = useState("");
  const [editingContextNote, setEditingContextNote] = useState("");
  const [assetSearch, setAssetSearch] = useState("");
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [editingDate, setEditingDate] = useState("");
  const [modal, setModal] = useState<"invite" | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Invitation["role"]>("contributor");
  const [createdInviteUrl, setCreatedInviteUrl] = useState("");
  const [driveStatus, setDriveStatus] = useState<DriveStatus | null>(null);
  const [planDraft, setPlanDraft] = useState<StoryPlan | null>(null);
  const [activeDeliverable, setActiveDeliverable] = useState<Deliverable | null>(null);
  const [profileName, setProfileName] = useState("");
  const [profileAvatar, setProfileAvatar] = useState("");

  const canCurate = workspace?.role === "owner" || workspace?.role === "editor";
  const isOwner = workspace?.role === "owner";
  const canContribute = ["owner", "editor", "contributor"].includes(workspace?.role ?? "");
  const visualMemoryCount = workspaceData.assets.filter((asset) =>
    (asset.kind === "photo" || asset.kind === "video") && ["uploaded", "analyzing", "ready"].includes(asset.status),
  ).length;
  const availableVisualIds = new Set(workspaceData.assets.filter((asset) => (asset.kind === "photo" || asset.kind === "video") && ["uploaded", "analyzing", "ready"].includes(asset.status)).map((asset) => asset.id));
  const selectedVisualMemoryCount = new Set((planDraft?.moments ?? []).filter((moment) => !moment.excluded).flatMap((moment) => moment.mediaIds ?? []).filter((id) => availableVisualIds.has(id))).size;
  const observedJobs = useRef<{ workspace: string | null; states: Map<string, string> }>({ workspace: null, states: new Map() });
  useEffect(() => {
    if (observedJobs.current.workspace !== workspaceId) observedJobs.current = { workspace: workspaceId, states: new Map() };
    const states = observedJobs.current.states;
    for (const job of workspaceData.jobs) {
      const previous = states.get(job.id); states.set(job.id, job.status);
      if ((previous !== "queued" && previous !== "running") || !["succeeded", "failed"].includes(job.status)) continue;
      const key = "memento-job-notice:" + job.id + ":" + job.status;
      try { if (sessionStorage.getItem(key)) continue; sessionStorage.setItem(key, "shown"); } catch { /* Current-session transition still prevents repeated polling cues. */ }
      if (job.status === "failed") notify(job.error || "El proceso necesita atención. Revisa la pestaña Proceso.", "error");
      else notify((job.stage === "render" || job.stage === "delivery") ? "Tu historia ya está lista." : job.stage === "storyboard" ? "La propuesta está lista para revisión." : job.stage === "drive_backup" ? "El respaldo terminó." : "El análisis de recuerdos terminó.", "success", "complete");
    }
  }, [workspaceId, workspaceData.jobs, notify]);
  const latestJob = currentJob(workspaceData.jobs);
  const isJobActive = workspaceData.hasActiveJobs;

  const filteredAssets = useMemo(() => {
    const query = assetSearch.trim().toLowerCase();
    if (!query) return workspaceData.assets;
    return workspaceData.assets.filter((asset) => ((asset.original_name ?? "") + " " + (asset.context_note ?? "")).toLowerCase().includes(query));
  }, [workspaceData.assets, assetSearch]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    const driveWorkspace = params.get("workspaceId");
    const driveResult = params.get("drive");
    if (token) {
      setInviteToken(token);
      window.sessionStorage.setItem("memento-invite-token", token);
      setScreen("auth");
    }
    if (driveWorkspace) {
      setWorkspaceId(driveWorkspace);
      setScreen("workspace");
      setTab("memories");
    }
    if (driveResult === "connected") setToast("Google Drive está conectado. El respaldo inicial ya comenzó.");
    if (driveResult === "error") setToast("No se pudo conectar Google Drive. Revisa los ajustes e inténtalo otra vez.");
    if (token || driveWorkspace || driveResult) window.history.replaceState({}, "", window.location.pathname);
  }, []);

  useEffect(() => {
    if (session && screen === "landing") setScreen("home");
  }, [session, screen]);

  useEffect(() => {
    if (!session || !inviteToken || inviteConsumed.current) return;
    inviteConsumed.current = true;
    setBusy(true);
    void acceptInvitation(inviteToken).then((acceptedWorkspaceId) => {
      setWorkspaceId(acceptedWorkspaceId);
      setScreen("workspace");
      setTab("memories");
      setInviteToken("");
      window.sessionStorage.removeItem("memento-invite-token");
      setToast("Te uniste al Memento.");
      window.history.replaceState({}, "", window.location.pathname);
    }).catch((cause: unknown) => {
      inviteConsumed.current = false;
      setError(cause instanceof Error ? cause.message : "No se pudo aceptar la invitación.");
    }).finally(() => setBusy(false));
  }, [session, inviteToken, acceptInvitation]);

  useEffect(() => {
    if (session && !workspaceId && workspaces.length > 0) setWorkspaceId(workspaces[0]!.id);
  }, [session, workspaceId, workspaces]);

  useEffect(() => {
    if (workspaceData.plan) setPlanDraft(workspaceData.plan);
  }, [workspaceData.plan]);

  useEffect(() => {
    if (planDraft?.status === "draft" && canCurate) setTab("curation");
  }, [planDraft?.version, planDraft?.status, canCurate]);

  useEffect(() => {
    if (!session || !workspaceId || !isOwner) {
      setDriveStatus(null);
      return;
    }
    let mounted = true;
    void api.driveStatus(session, workspaceId).then((value) => { if (mounted) setDriveStatus(value); }).catch(() => { if (mounted) setDriveStatus(null); });
    const timer = window.setInterval(() => {
      void api.driveStatus(session, workspaceId).then((value) => { if (mounted) setDriveStatus(value); }).catch(() => undefined);
    }, 8000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, [session, workspaceId, isOwner]);

  useEffect(() => {
    if (!session || !workspaceId || !activeDeliverable?.id) return;
    let mounted = true;
    void api.deliverable(session, workspaceId, activeDeliverable.id)
      .then((value) => { if (mounted) setActiveDeliverable(value.deliverable); })
      .catch((cause: unknown) => { if (mounted) setError(cause instanceof Error ? cause.message : "No se pudo cargar el entregable."); });
    return () => { mounted = false; };
  }, [session, workspaceId, activeDeliverable?.id]);

  useEffect(() => {
    if (profile) {
      setProfileName(profile.display_name ?? "");
      setProfileAvatar(profile.avatar_url ?? "");
    }
  }, [profile]);

  useEffect(() => { if (error) notify(error, "error"); }, [error, notify]);

  async function perform(action: () => Promise<unknown>, success?: string) {
    setBusy(true);
    setError("");
    try {
      await action();
      if (success) setToast(success);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "La operación no se pudo completar.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function openWorkspace(item: Workspace) {
    setWorkspaceId(item.id);
    setScreen("workspace");
    setTab(item.status === "ready" ? "outputs" : "memories");
    setError("");
  }

  async function submitAuth(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (authMode === "signup") {
        const hasSession = await auth.signUp(authEmail, authPassword, authName);
        if (!hasSession) {
          setMagicSent(true);
          setToast("Revisa tu correo para confirmar la cuenta.");
        } else {
          setScreen("home");
          setToast("Tu cuenta ya está lista.");
        }
      } else {
        await auth.signIn(authEmail, authPassword);
        setScreen("home");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo completar el acceso.");
    } finally {
      setBusy(false);
    }
  }

  async function submitCreateWorkspace(event: FormEvent) {
    event.preventDefault();
    if (!workspaceName.trim()) return;
    const settings: Workspace["settings"] = {
      mode,
      showDates,
      showLocations,
      ...(mode === "live" ? {
        eventStartsAt: new Date(eventStartsAt).toISOString(),
        eventEndsAt: new Date(eventEndsAt).toISOString(),
        maxPhotosPerMember: photoLimit,
      } : {}),
    };
    const created = await perform(async () => {
      const result = await createWorkspace({
        name: workspaceName.trim(),
        description: workspaceDescription.trim() || undefined,
        tone: workspaceTone,
        settings,
      });
      setWorkspaceId(result.id);
      setScreen("workspace");
      setTab("memories");
    }, "Espacio creado.");
    if (created) {
      setWorkspaceName("");
      setWorkspaceDescription("");
    }
  }

  async function uploadFiles(files: FileList | null) {
    if (!files || !session || !workspaceId) return;
    const chosen = Array.from(files);
    const contextNote = workspace?.settings.mode === "live" ? undefined : assetNote.trim() || undefined;
    await perform(async () => {
      for (const file of chosen) await workspaceData.uploadAsset(file, contextNote);
      setAssetNote("");
      setToast(chosen.length === 1 ? "Recuerdo agregado." : chosen.length + " recuerdos agregados.");
    });
  }

  async function submitNote(event: FormEvent) {
    event.preventDefault();
    if (!noteText.trim()) return;
    await perform(async () => {
      await workspaceData.createNote(noteText.trim());
      setNoteText("");
      setToast("Nota agregada.");
    });
  }

  async function startAnalysis() {
    if (!workspace || visualMemoryCount < 2) return;
    const done = await perform(async () => {
      await api.updateWorkspace(session!, workspace.id, { status: "archived" });
      try {
        await workspaceData.startJob("analysis");
      } catch (cause) {
        await api.updateWorkspace(session!, workspace.id, { status: "collecting" }).catch(() => undefined);
        throw cause;
      }
      await workspaceData.refresh(true);
      setToast("El análisis empezó. La propuesta aparecerá aquí cuando esté lista.");
    });
    if (done) setTab("activity");
  }

  async function reopenContributions() {
    if (!workspace) return;
    await perform(async () => {
      await api.updateWorkspace(session!, workspace.id, { status: "collecting" });
      await workspaceData.refresh();
      setToast("Se reabrieron los aportes.");
    });
  }

  async function loadInviteData() {
    if (!session || !workspaceId) return;
    const [memberResult, invitationResult] = await Promise.all([
      api.members(session, workspaceId),
      api.invitations(session, workspaceId),
    ]);
    setMembers(memberResult.members);
    setInvitations(invitationResult.invitations);
  }

  async function createInvite(event: FormEvent) {
    event.preventDefault();
    if (!session || !workspaceId) return;
    await perform(async () => {
      const result = await api.createInvitation(session, workspaceId, {
        email: inviteEmail.trim() || undefined,
        role: inviteRole,
      });
      setCreatedInviteUrl(result.inviteUrl);
      setInviteEmail("");
      await loadInviteData();
    }, "Invitación creada.");
  }

  async function copyInvite() {
    if (!createdInviteUrl) return;
    await perform(async () => {
      if (!navigator.clipboard?.writeText) throw new Error("Tu navegador no permite copiar el enlace desde esta página.");
      await navigator.clipboard.writeText(createdInviteUrl);
    }, "Enlace copiado.");
  }

  async function openDrive() {
    if (!session || !workspaceId) return;
    await perform(async () => {
      const result = await api.startDriveConnection(session, workspaceId);
      window.location.assign(result.authorizationUrl);
    });
  }

  async function savePlan() {
    if (!planDraft) return;
    const moments = planDraft.moments.map((moment) => ({
      id: moment.id,
      title: moment.title,
      narration: moment.narration,
      excluded: Boolean(moment.excluded),
    }));
    await perform(async () => {
      const saved = await workspaceData.saveStoryPlan({ title: planDraft.title, moments });
      setPlanDraft(saved);
      setToast("La propuesta quedó guardada.");
    });
  }

  async function approvePlan() {
    await perform(async () => {
      if (planDraft) {
        const saved = await workspaceData.saveStoryPlan({
          title: planDraft.title,
          moments: planDraft.moments.map((moment) => ({
            id: moment.id,
            title: moment.title,
            narration: moment.narration,
            excluded: Boolean(moment.excluded),
          })),
        });
        setPlanDraft(saved);
      }
      await workspaceData.approveStoryPlan();
      setTab("activity");
      setToast("Historia aprobada. Se están generando los entregables.");
    });
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!session) return;
    await perform(async () => {
      await api.updateProfile(session, { displayName: profileName.trim(), avatarUrl: profileAvatar.trim() || null });
      await auth.refreshProfile();
    }, "Perfil actualizado.");
  }

  function updateMoment(index: number, update: Partial<StoryMoment>) {
    setPlanDraft((current) => current ? {
      ...current,
      moments: current.moments.map((moment, itemIndex) => itemIndex === index ? { ...moment, ...update } : moment),
    } : current);
  }

  function moveMoment(index: number, direction: -1 | 1) {
    setPlanDraft((current) => {
      if (!current) return current;
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.moments.length) return current;
      const moments = [...current.moments];
      [moments[index], moments[nextIndex]] = [moments[nextIndex]!, moments[index]!];
      return { ...current, moments };
    });
  }

  const protectedScreen = screen === "home" || screen === "create" || screen === "workspace" || screen === "profile";
  if (authLoading) return <main className="functional-loading"><Brand /><MemoryLoader /><p>Preparando tu espacio…</p></main>;

  if (!auth.configured) return <main className="functional-config"><Brand /><h1>Conecta Memento</h1><p>Configura la URL y la clave pública de Supabase, y la URL de la API en el entorno del frontend para iniciar sesión.</p></main>;

  if (screen === "landing" && !session) return <Landing onLogin={() => { setAuthMode("login"); setScreen("auth"); }} onRegister={() => { setAuthMode("signup"); setScreen("auth"); }} />;

  if (screen === "auth" || (!session && protectedScreen)) return <AuthScreen mode={authMode} busy={busy} magicSent={magicSent} invited={Boolean(inviteToken)} error={error} name={authName} email={authEmail} password={authPassword} onMode={(next) => { setAuthMode(next); setError(""); setMagicSent(false); }} onName={setAuthName} onEmail={setAuthEmail} onPassword={setAuthPassword} onBack={() => { setScreen("landing"); setError(""); setMagicSent(false); }} onSubmit={submitAuth} onGoogle={() => void perform(() => auth.signInWithGoogle())} onMagicLink={() => void perform(async () => { await auth.sendMagicLink(authEmail); setMagicSent(true); }, "Enlace de acceso enviado.")} onReturn={() => setMagicSent(false)} />;

  if (!session && !protectedScreen) return null;

  const fullName = profile?.display_name || user?.email?.split("@")[0] || "Tu cuenta";
  const initials = fullName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
  const latestVideo = latestDeliverable(workspaceData.deliverables, "video");
  const latestCollage = latestDeliverable(workspaceData.deliverables, "collage");
  const latestTimeline = latestDeliverable(workspaceData.deliverables, "timeline");
  const showNav = session && protectedScreen;

  const nav = <aside className="functional-sidebar">
    <button className="functional-sidebar-brand" onClick={() => setScreen("home")}><Brand /></button>
    <nav aria-label="Navegación principal">
      <button className={screen === "home" ? "is-active" : ""} aria-current={screen === "home" ? "page" : undefined} onClick={() => setScreen("home")}><Icon name="images" />Mis Mementos</button>
      {workspace && <button className={screen === "workspace" ? "is-active" : ""} aria-current={screen === "workspace" ? "page" : undefined} onClick={() => setScreen("workspace")}><Icon name="images" />Espacio actual</button>}
      <button className={screen === "profile" ? "is-active" : ""} aria-current={screen === "profile" ? "page" : undefined} onClick={() => setScreen("profile")}><Icon name="users" />Mi perfil</button>
    </nav>
    <button className="functional-button functional-button-primary functional-sidebar-create" onClick={() => setScreen("create")} aria-label="Crear Memento"><Icon name="image-plus" /><span>Crear Memento</span></button>
    <button className="functional-sidebar-user" onClick={() => setScreen("profile")}><span className="functional-avatar">{initials}</span><span><b>{fullName}</b><small>{user?.email}</small></span></button>
  </aside>;

  let content: ReactNode = null;
  if (screen === "home") content = <Dashboard workspaces={workspaces} loading={workspacesLoading} error={workspacesError} name={fullName.split(" ")[0]!} initials={initials} onCreate={() => setScreen("create")} onOpen={openWorkspace} onProfile={() => setScreen("profile")} onRetry={() => void refreshWorkspaces()} />;

  if (screen === "create") content = <section className="functional-content">
    <button className="functional-back" onClick={() => setScreen("home")}><Icon name="chevron-left" /> Mis Mementos</button>
    <div className="functional-page-heading functional-create-heading"><div><p className="functional-kicker">UN ESPACIO PARA TU GRUPO</p><h1>Nuevo Memento</h1><p>Elige cómo van a reunirse y compartir los recuerdos.</p></div></div>
    <ValidatedForm className="functional-create-layout" onSubmit={submitCreateWorkspace}>
      <div className="functional-form-panel">
        <Field label="Nombre del evento o viaje"><input name="workspaceName" required maxLength={120} value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} placeholder="Por ejemplo, Viaje a Oaxaca" /></Field>
        <Field label="Descripción (opcional)"><textarea rows={3} maxLength={2000} value={workspaceDescription} onChange={(event) => setWorkspaceDescription(event.target.value)} placeholder="Cuéntale al grupo qué van a recordar." /></Field>
        <div className="functional-label">Modalidad</div>
        <div className="functional-mode-picker">
          <button type="button" aria-pressed={mode === "open"} className={mode === "open" ? "is-selected" : ""} onClick={() => setMode("open")}><b><Icon name="images" /> Carpeta abierta</b><span>Aporta fotos, videos y notas cuando quieras.</span></button>
          <button type="button" aria-pressed={mode === "live"} className={mode === "live" ? "is-selected" : ""} onClick={() => setMode("live")}><b><Icon name="camera" /> Evento en vivo</b><span>Recibe fotos del grupo dentro de un horario definido.</span></button>
        </div>
        {mode === "live" && <div className="functional-date-grid"><Field label="Abre aportes"><input name="eventStartsAt" type="datetime-local" required value={eventStartsAt} onChange={(event) => setEventStartsAt(event.target.value)} /></Field><Field label="Cierra aportes"><input name="eventEndsAt" type="datetime-local" required value={eventEndsAt} onChange={(event) => setEventEndsAt(event.target.value)} /></Field><Field label="Límite de fotos por persona"><input name="photoLimit" type="number" required min={1} max={20} value={photoLimit} onChange={(event) => setPhotoLimit(Number(event.target.value))} /></Field><p>Solo se podrán aportar fotos durante este horario, hasta el límite por persona.</p></div>}
        <Field label="Tono narrativo"><select value={workspaceTone} onChange={(event) => setWorkspaceTone(event.target.value as Workspace["tone"])}>{toneOptions.map((tone) => <option key={tone.value} value={tone.value}>{tone.label}</option>)}</select></Field>
        <div className="functional-privacy"><p>Privacidad de la historia final</p><label><input type="checkbox" checked={showDates} onChange={(event) => setShowDates(event.target.checked)} /> Mostrar fechas exactas</label><label><input type="checkbox" checked={showLocations} onChange={(event) => setShowLocations(event.target.checked)} /> Mostrar ubicaciones confirmadas</label><small>Fechas y ubicaciones quedan ocultas si no activas estas opciones.</small></div>
      </div>
      <aside className="functional-summary"><p className="functional-kicker">RESUMEN</p><h2>{workspaceName || "Tu Memento"}</h2><dl><div><dt>Tipo</dt><dd>{mode === "live" ? "Evento en vivo" : "Carpeta abierta"}</dd></div><div><dt>Tono</dt><dd>{toneOptions.find((tone) => tone.value === workspaceTone)?.label}</dd></div><div><dt>Participantes</dt><dd>Invita después de crear</dd></div></dl><MainButton type="submit" disabled={busy || !workspaceName.trim()}>{busy ? "Creando…" : "Crear Memento"}</MainButton><small>Después podrás invitar a tu grupo y aportar recuerdos.</small></aside>
    </ValidatedForm>
  </section>;

  if (screen === "workspace") content = !workspaceId ? <section className="functional-content"><p>Selecciona un Memento.</p></section> : <section className="functional-content">
    {workspaceData.loading && !workspace ? <div className="loading-state"><MemoryLoader /><p>Cargando tu Memento…</p></div> : workspace ? <>
      <header className="functional-workspace-heading">
        <div><button className="functional-back" onClick={() => setScreen("home")}><Icon name="chevron-left" /> Todos los Mementos</button><p className="functional-kicker">{workspace.settings.mode === "live" ? "EVENTO EN VIVO" : "CARPETA ABIERTA"} · {roleLabel(workspace.role).toUpperCase()}</p><h1>{workspace.name}</h1><p>{workspace.description || "Los recuerdos reunidos por tu grupo."}</p><span className={"functional-status status-" + workspace.status}>{statusLabel(workspace.status)}</span></div>
        <div className="functional-heading-actions">{isOwner && <><button className="functional-button functional-button-light" onClick={() => { setModal("invite"); void loadInviteData().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "No se pudo leer el grupo.")); }}>Invitar al grupo</button><button className="functional-button functional-button-light" onClick={() => setTab("activity")}>Google Drive</button></>}{canContribute && workspace.status === "collecting" && <AssetFilePicker live={workspace.settings.mode === "live"} busy={busy} onFiles={uploadFiles}>+ Agregar recuerdos</AssetFilePicker>}</div>
      </header>
      {error && <div className="functional-error-box" role="alert">{error}</div>}
      {workspaceData.error && <div className="functional-error-box" role="alert">{workspaceData.error}</div>}
      <WorkspaceTabs active={tab} onChange={setTab} canCurate={canCurate} count={workspaceData.assets.length} />
      {isJobActive && latestJob && <div className="functional-job-banner" role="status"><MemoryLoader compact /><div><b>{latestJob.status === "queued" ? latestJob.attempt > 0 ? "Preparando otro intento" : "Esperando turno para comenzar" : latestJob.stage === "drive_backup" ? "Respaldando en Google Drive" : latestJob.stage === "render" ? "Generando el video" : latestJob.stage === "delivery" ? "Guardando los entregables" : latestJob.stage === "storyboard" ? "Preparando la propuesta para revisión" : "Analizando los recuerdos"}</b><small>{latestJob.status === "queued" ? latestJob.attempt > 0 ? `Intento ${Math.min(latestJob.attempt + 1, latestJob.max_attempts)} de ${latestJob.max_attempts}. Consulta Proceso para ver el motivo del reintento.` : "La tarea está en cola; el análisis todavía no ha comenzado." : `${latestJob.progress}% · ${workspaceData.events.at(-1)?.message ?? "El estado se actualiza automáticamente."}`}</small><button className="functional-text-button" onClick={() => setTab("activity")}>Ver proceso</button></div></div>}

      {tab === "memories" && <div className="functional-tab-content" id="panel-memories" role="tabpanel" aria-labelledby="tab-memories" tabIndex={0}>
        <div className="functional-section-heading"><div><p className="functional-kicker">APORTES DEL GRUPO</p><h2>Recuerdos</h2></div><span>{workspaceData.assets.length} aportes</span></div>
        {canContribute && workspace.status === "collecting" && <div className="functional-upload-panel">
          {workspace.settings.mode !== "live" && <label className="field"><span>Contexto opcional para tus próximos archivos</span><input value={assetNote} onChange={(event) => setAssetNote(event.target.value)} maxLength={1000} placeholder="¿Qué estaba pasando en este momento?" /></label>}
          <AssetFilePicker live={workspace.settings.mode === "live"} busy={busy} onFiles={uploadFiles}>{workspace.settings.mode === "live" ? "Tomar o elegir fotos" : "Seleccionar fotos, videos o audios desde mi dispositivo"}</AssetFilePicker>
          {workspace.settings.mode !== "live" && <ValidatedForm className="functional-note-form" onSubmit={submitNote}><textarea aria-label="Nota para el grupo" required rows={2} maxLength={10000} value={noteText} onChange={(event) => setNoteText(event.target.value)} placeholder="Escribe una nota para que no se pierda la historia." /><button className="functional-button functional-button-light" disabled={busy || !noteText.trim()}>Agregar nota</button></ValidatedForm>}
          <small>{workspace.settings.mode === "live" ? "Evento en vivo: solo fotos durante el horario configurado. JPG, PNG o WebP; máximo 25 MB por foto." : "Fotos JPG, PNG o WebP (máx. 25 MB); videos MP4, MOV o WebM (máx. 500 MB). También puedes agregar audios y notas."}</small>
        </div>}
        {workspaceData.assets.length > 0 && <label className="functional-search"><Icon name="images" /><input value={assetSearch} onChange={(event) => setAssetSearch(event.target.value)} aria-label="Buscar recuerdos por nombre o contexto" placeholder="Buscar recuerdos por nombre o contexto…" /></label>}
        {filteredAssets.length === 0 ? <div className="functional-empty-card"><Icon name="images" /><h3>{workspaceData.assets.length ? "No encontramos recuerdos" : "Todavía no hay recuerdos"}</h3><p>{workspaceData.assets.length ? "Prueba con otra búsqueda." : canContribute && workspace.status === "collecting" ? "Selecciona fotos o videos desde tu dispositivo para iniciar la historia del grupo." : "Los recuerdos aparecerán aquí cuando alguien los aporte."}</p>{!workspaceData.assets.length && canContribute && workspace.status === "collecting" && <AssetFilePicker live={workspace.settings.mode === "live"} busy={busy} onFiles={uploadFiles}>{workspace.settings.mode === "live" ? "Tomar o elegir fotos" : "Elegir archivos"}</AssetFilePicker>}</div> :
          <div className="functional-asset-list">{filteredAssets.map((asset) => <article className="functional-asset-card" key={asset.id}>
            {asset.url && asset.kind === "photo" ? <img className="functional-asset-preview" src={asset.url} width={360} height={240} alt={asset.original_name ?? "Foto compartida"} loading="lazy" />
              : asset.url && asset.kind === "video" ? <video className="functional-asset-preview" src={asset.url} controls playsInline preload="metadata" aria-label={asset.original_name ?? "Video compartido"} />
                : asset.url && asset.kind === "audio" ? <div className="functional-audio-preview"><audio src={asset.url} controls preload="metadata" aria-label={asset.original_name ?? "Audio compartido"} /></div>
                  : <div className={"functional-asset-placeholder asset-" + asset.kind}><Icon name={asset.kind === "audio" ? "mic" : asset.kind === "video" ? "film" : "images"} /></div>}
            <div className="functional-asset-body"><div className="functional-asset-meta"><span>{asset.kind.toUpperCase()} · {formatBytes(asset.size_bytes)}</span><span>{asset.status === "ready" || asset.status === "uploaded" ? "Disponible" : asset.status === "failed" ? "Falló" : "Procesando"}</span></div><h3>{asset.original_name || (asset.kind === "note" ? "Nota del grupo" : "Recuerdo")}</h3>{asset.context_note && <p>{asset.context_note}</p>}<small>{workspace.settings.showDates ? asset.captured_at ? formatDate(asset.captured_at) : "Fecha sin indicar" : "Fecha oculta por privacidad"}</small><div className="functional-asset-actions"><button onClick={() => { setEditingAsset(asset); setEditingContextNote(asset.context_note ?? ""); setEditingDate(asset.captured_at ? new Date(asset.captured_at).toISOString().slice(0, 10) : ""); }}>Editar contexto</button>{(isOwner || workspace.role === "editor" || asset.uploaded_by === user?.id) && <button onClick={() => { void confirmAction({ title: "¿Quitar este recuerdo?", message: "Se quitará del espacio. Si solo quieres dejarlo fuera del montaje, puedes excluirlo desde Revisión.", action: "Quitar recuerdo" }).then((accepted) => { if (accepted) void perform(() => workspaceData.deleteAsset(asset.id), "Recuerdo eliminado."); }); }}>Quitar</button>}<span className={"functional-backup backup-" + (asset.drive_backup_status ?? "not_requested")}>{asset.drive_backup_status === "succeeded" ? "Drive · respaldado" : asset.drive_backup_status === "pending" ? "Drive · pendiente" : asset.drive_backup_status === "failed" ? "Drive · requiere reintento" : ""}</span></div></div>
          </article>)}</div>}
        {isOwner && workspace.status === "collecting" && <div className="functional-close-collection"><div><b>¿Ya están todos los aportes?</b><p>{visualMemoryCount < 2 ? `Agrega al menos 2 fotos o videos para preparar una historia y un collage (${visualMemoryCount}/2).` : "Cerrar la recolección inicia el análisis. Después podrás revisar la propuesta antes de aprobarla."}</p></div><button className="functional-button functional-button-primary" disabled={busy || visualMemoryCount < 2 || isJobActive} onClick={() => void startAnalysis()}>Cerrar aportes y analizar</button></div>}
        {canContribute && workspace.status !== "collecting" && <div className="functional-notice"><b>Los aportes están cerrados.</b><p>El propietario puede reabrir la carpeta si faltan recuerdos.</p>{isOwner && workspace.status === "archived" && !isJobActive && <button className="functional-button functional-button-light" onClick={() => void reopenContributions()}>Reabrir aportes</button>}</div>}
      </div>}

      {tab === "curation" && <div className="functional-tab-content" id="panel-curation" role="tabpanel" aria-labelledby="tab-curation" tabIndex={0}>
        {!canCurate ? <div className="functional-empty-card"><h3>La revisión es privada</h3><p>Solo el propietario y los editores pueden revisar la propuesta.</p></div> : !planDraft ? <div className="functional-empty-card">{isJobActive ? <MemoryLoader compact /> : <Icon name="images" />}<h3>{isJobActive ? "Estamos preparando la propuesta" : workspace.status === "collecting" ? "Primero, los recuerdos del grupo" : "Todavía no hay una propuesta"}</h3><p>{isJobActive ? "Aparecerá aquí al terminar. Puedes seguir el avance en Proceso." : workspace.status === "collecting" ? "Al cerrar los aportes, se analizarán los recuerdos para preparar una historia que puedas revisar." : "Consulta Proceso para revisar el análisis y sus posibles errores."}</p></div> : <div className="functional-curation">
          <div className="functional-section-heading"><div><p className="functional-kicker">REVISIÓN PRIVADA · {processLabel(planDraft.status)}</p><h2>Ajusta la historia antes de aprobarla</h2></div><span>{planDraft.moments.length} capítulos</span></div>
          <Field label="Título de la historia"><input value={planDraft.title} maxLength={200} onChange={(event) => setPlanDraft((current) => current ? { ...current, title: event.target.value } : current)} disabled={planDraft.status !== "draft"} /></Field>
        <div className="functional-moment-list">{planDraft.moments.map((moment, index) => <article className={"functional-moment-card " + (moment.excluded ? "is-excluded" : "")} key={moment.id}>
            <header><span>CAPÍTULO {String(index + 1).padStart(2, "0")}</span><div><button aria-label="Mover capítulo arriba" disabled={index === 0 || planDraft.status !== "draft"} onClick={() => moveMoment(index, -1)}><Icon name="chevron-up" /></button><button aria-label="Mover capítulo abajo" disabled={index === planDraft.moments.length - 1 || planDraft.status !== "draft"} onClick={() => moveMoment(index, 1)}><Icon name="chevron-down" /></button></div></header>
            <div className="functional-moment-media">{(moment.mediaIds ?? []).map((id) => workspaceData.assets.find((asset) => asset.id === id)).filter((asset): asset is Asset => Boolean(asset)).map((asset) => asset.kind === "photo" && asset.url ? <img key={asset.id} src={asset.url} alt={asset.original_name ?? "Foto del capítulo"} loading="lazy" /> : <span key={asset.id} className={"asset-" + asset.kind}>{asset.kind === "video" ? "▶ Video" : asset.kind === "audio" ? "♫ Audio" : "Nota"}</span>)}</div>
            <Field label="Título"><input value={moment.title} maxLength={200} disabled={planDraft.status !== "draft"} onChange={(event) => updateMoment(index, { title: event.target.value })} /></Field>
            <Field label="Narración"><textarea rows={3} value={moment.narration} maxLength={1000} disabled={planDraft.status !== "draft"} onChange={(event) => updateMoment(index, { narration: event.target.value })} /></Field>
            <div className="functional-moment-bottom"><span>{moment.mediaIds?.length ?? 0} recuerdos vinculados{moment.uncertainFields?.length ? " · Datos por confirmar" : ""}</span><label><input type="checkbox" checked={!moment.excluded} disabled={planDraft.status !== "draft"} onChange={(event) => updateMoment(index, { excluded: !event.target.checked })} /> Incluir en la historia</label></div>
          </article>)}</div>
          <div className="functional-curation-actions">{planDraft.status === "draft" && selectedVisualMemoryCount < 2 && <p className="functional-error">Incluye al menos 2 fotos o videos disponibles en la historia.</p>}{planDraft.status === "draft" ? <><button className="functional-button functional-button-light" disabled={busy} onClick={() => void savePlan()}>Guardar revisión</button>{isOwner && <button className="functional-button functional-button-primary" disabled={busy || planDraft.moments.every((moment) => moment.excluded) || selectedVisualMemoryCount < 2} onClick={() => void approvePlan()}>Aprobar y generar</button>}</> : <div className="functional-notice"><b>{planDraft.status === "superseded" ? "Esta propuesta fue reemplazada." : "Esta historia ya fue aprobada."}</b><p>La edición se cerró para proteger la versión enviada a render.</p></div>}</div>
        </div>}
      </div>}

      {tab === "outputs" && <div className="functional-tab-content" id="panel-outputs" role="tabpanel" aria-labelledby="tab-outputs" tabIndex={0}>
        <div className="functional-section-heading"><div><p className="functional-kicker">LA HISTORIA DEL GRUPO</p><h2>Entregables</h2></div><span>{workspace.status === "ready" ? "Listos para ver" : "Aparecerán después de la aprobación"}</span></div>
        {[latestTimeline, latestCollage, latestVideo].every((item) => !item) ? <div className="functional-empty-card"><Icon name="sparkles" /><h3>Tu historia final aparecerá aquí</h3><p>Al aprobar la propuesta, Memento generará la Timeline, el collage y el video.</p>{planDraft?.status === "draft" && canCurate && <button className="functional-button functional-button-primary" onClick={() => setTab("curation")}>Ir a revisión</button>}</div> : <>
          <div className="functional-output-grid">{([
            ["timeline", "Timeline interactiva", latestTimeline],
            ["collage", "Collage", latestCollage],
            ["video", "Video MP4", latestVideo],
          ] as Array<[string, string, Deliverable | null]>).map(([key, label, item]) => <article className="functional-output-card" key={key}><span className="functional-output-symbol"><Icon name={key === "timeline" ? "images" : key === "collage" ? "image-plus" : "film"} /></span><small>{item ? "VERSIÓN " + item.version : "PENDIENTE"}</small><h3>{label}</h3><p>{item?.status === "ready" ? "Listo para visualizar y descargar." : item ? "Se está preparando." : "Se generará con los demás entregables."}</p>{item?.status === "ready" && <button className="functional-button functional-button-light" onClick={() => { setActiveDeliverable(item); setTab("outputs"); }}>Ver {key === "video" ? "video" : key === "collage" ? "collage" : "timeline"} <Icon name="chevron-right" /></button>}{item?.drive_backup_status && <span className={"functional-backup backup-" + item.drive_backup_status}>Drive · {item.drive_backup_status === "succeeded" ? "respaldado" : item.drive_backup_status === "pending" ? "pendiente" : item.drive_backup_status === "failed" ? "falló" : "sin respaldo"}</span>}</article>)}</div>
          {activeDeliverable?.kind === "video" && <section className="functional-preview-card"><div className="functional-preview-heading"><div><p className="functional-kicker">REPRODUCCIÓN</p><h3>Video MP4</h3></div><button className="functional-icon-button" onClick={() => setActiveDeliverable(null)} aria-label="Cerrar vista previa"><Icon name="close" /></button></div>{activeDeliverable.url && <video className="functional-video" src={activeDeliverable.url} controls playsInline />}{activeDeliverable.downloadUrl && <a className="functional-download" href={activeDeliverable.downloadUrl}>Descargar video MP4 <Icon name="chevron-down" /></a>}</section>}
          {activeDeliverable?.kind === "collage" && <section className="functional-preview-card"><div className="functional-preview-heading"><div><p className="functional-kicker">COMPOSICIÓN DEL GRUPO</p><h3>Collage · SVG de alta resolución</h3></div><button className="functional-icon-button" onClick={() => setActiveDeliverable(null)} aria-label="Cerrar vista previa"><Icon name="close" /></button></div>{activeDeliverable.url && <img className="functional-collage" src={activeDeliverable.url} alt={"Collage de " + workspace.name} />}{activeDeliverable.downloadUrl && <a className="functional-download" href={activeDeliverable.downloadUrl}>Descargar collage SVG <Icon name="chevron-down" /></a>}</section>}
          {activeDeliverable?.kind === "timeline" && <section className="functional-preview-card"><div className="functional-preview-heading"><div><p className="functional-kicker">HISTORIA INTERACTIVA</p><h3>{activeDeliverable.timelineData?.title ?? "Timeline"}</h3></div><div><a className="functional-download" href={activeDeliverable.downloadUrl ?? activeDeliverable.url ?? undefined}>Descargar JSON <Icon name="chevron-down" /></a><button className="functional-icon-button" onClick={() => setActiveDeliverable(null)} aria-label="Cerrar vista previa"><Icon name="close" /></button></div></div>{activeDeliverable.timelineData?.moments?.length ? <div className="functional-timeline">{activeDeliverable.timelineData.moments.map((moment, index) => <article key={moment.id}><span className="functional-timeline-index">{String(index + 1).padStart(2, "0")}</span><div><small>{moment.startsAt ? formatDate(moment.startsAt) : "CAPÍTULO"}</small><h4>{moment.title}</h4><p>{moment.narration}</p><div className="functional-media-strip">{(moment.mediaIds ?? []).map((id) => activeDeliverable.media?.find((asset) => asset.id === id)).filter((asset): asset is NonNullable<typeof asset> => Boolean(asset)).map((asset) => asset.kind === "photo" ? <img key={asset.id} src={asset.url} alt={asset.originalName ?? ""} loading="lazy" /> : asset.kind === "video" ? <video key={asset.id} src={asset.url} controls /> : asset.kind === "audio" ? <audio key={asset.id} src={asset.url} controls /> : <span key={asset.id}>{asset.originalName}</span>)}</div></div></article>)}</div> : <p className="functional-notice">No se pudo cargar el contenido de la Timeline. Descarga el archivo JSON para consultar la historia.</p>}</section>}
        </>}
      </div>}

      {tab === "activity" && <div className="functional-tab-content" id="panel-activity" role="tabpanel" aria-labelledby="tab-activity" tabIndex={0}>
        <div className="functional-section-heading"><div><p className="functional-kicker">ESTADO EN TIEMPO REAL</p><h2>Actividad y procesos</h2></div>{latestJob && <span>{processLabel(latestJob.status)}</span>}</div>
        {latestJob ? <article className="functional-job-card"><div className="functional-job-row"><b>{latestJob.stage === "analysis" ? "Análisis de recuerdos" : latestJob.stage === "storyboard" ? "Propuesta de historia" : latestJob.stage === "render" ? "Generación de entregables" : latestJob.stage === "drive_backup" ? "Respaldo en Drive" : "Proceso"}</b><span>{processLabel(latestJob.status)} · {latestJob.progress}%</span></div><div className="functional-progress"><i style={{ width: Math.max(0, Math.min(100, latestJob.progress)) + "%" }} /></div>{latestJob.error && <p className="functional-error">{latestJob.error}</p>}{workspaceData.events.length > 0 && <ol className="functional-event-list">{workspaceData.events.map((event) => <li key={event.id}><span>{formatDate(event.created_at)}</span><b>{event.agent}</b><p>{event.message}</p></li>)}</ol>}</article> : <div className="functional-empty-card"><h3>Aún no hay procesos</h3><p>El análisis comenzará cuando el propietario cierre los aportes.</p></div>}
        {latestJob?.status === "failed" && isOwner && <button className="functional-button functional-button-light" onClick={() => latestJob.stage === "drive_backup" ? void perform(() => api.startDriveBackup(session!, workspace.id), "Reintento de Drive en cola.") : (latestJob.stage === "render" || latestJob.stage === "delivery") && planDraft?.status === "approved" ? void perform(() => workspaceData.startJob("render"), "Nuevo intento de generación en cola.") : void perform(() => workspaceData.startJob("analysis"), "Nuevo análisis en cola.")}>{latestJob.stage === "drive_backup" ? "Reintentar respaldo Drive" : latestJob.stage === "render" || latestJob.stage === "delivery" ? "Reintentar generación" : "Reintentar análisis"}</button>}
        {isOwner && <section className="functional-drive-panel"><div><p className="functional-kicker">COPIA DE SEGURIDAD</p><h3>Google Drive</h3><p>{driveStatus?.connected ? "Conectado a " + (driveStatus.accountEmail ?? "tu cuenta") : driveStatus?.configured ? "Guarda una copia de los recuerdos y entregables." : "El respaldo en Google Drive todavía no está disponible."}</p>{driveStatus?.connected && driveStatus.folderUrl && <a href={driveStatus.folderUrl} target="_blank" rel="noreferrer">Abrir carpeta de Drive <Icon name="chevron-right" /></a>}{driveStatus?.connected && <small>{driveStatus.backup.succeeded} respaldados · {driveStatus.backup.pending} pendientes · {driveStatus.backup.failed} con error</small>}</div><div className="functional-drive-actions">{driveStatus?.connected ? <><button className="functional-button functional-button-light" disabled={busy || isJobActive} onClick={() => void perform(async () => { await api.startDriveBackup(session!, workspace.id); await workspaceData.refresh(true); }, "Respaldo de Drive en cola.")}>Respaldar ahora</button><button className="functional-text-button" disabled={busy} onClick={() => void perform(async () => { await api.disconnectDrive(session!, workspace.id); setDriveStatus(null); }, "Drive desconectado.")}>Desconectar</button></> : <button className="functional-button functional-button-primary" disabled={busy || driveStatus?.configured === false} onClick={() => void openDrive()}>Conectar Google Drive</button>}</div></section>}
      </div>}
    </> : <div className="functional-empty-card"><h3>No se pudo abrir el espacio</h3><p>{workspaceData.error ?? "Puede que ya no tengas acceso a este Memento."}</p><button className="functional-button functional-button-light" onClick={() => { setWorkspaceId(null); setScreen("home"); void refreshWorkspaces(); }}>Volver a mis Mementos</button></div>}
  </section>;

  if (screen === "profile") content = <section className="functional-content functional-profile">
    <header className="functional-page-heading"><div><p className="functional-kicker">TU CUENTA</p><h1>Perfil</h1><p>Administra los datos asociados a tu cuenta.</p></div></header>
    <ValidatedForm className="functional-profile-card" onSubmit={saveProfile}><span className="functional-avatar functional-avatar-large">{initials}</span><Field label="Nombre visible"><input name="displayName" required value={profileName} onChange={(event) => setProfileName(event.target.value)} maxLength={100} /></Field><Field label="Correo electrónico"><input value={user?.email ?? ""} readOnly /></Field><Field label="URL de imagen de perfil (opcional)"><input name="avatarUrl" type="url" value={profileAvatar} onChange={(event) => setProfileAvatar(event.target.value)} placeholder="https://" /></Field><MainButton type="submit" disabled={busy}>Guardar perfil</MainButton></ValidatedForm>
    <button className="functional-button functional-button-light functional-signout" disabled={busy} onClick={() => void perform(async () => { await auth.signOut(); setWorkspaceId(null); setScreen("landing"); }, "Sesión cerrada.")}>Cerrar sesión</button>
  </section>;

  return <div className="functional-app"><a className="skip-link" href="#main-content">Saltar al contenido</a>{showNav && nav}<main id="main-content" tabIndex={-1} className={"functional-main " + (showNav ? "has-sidebar" : "")}>
    {content}
  </main>
    {modal === "invite" && <Dialog title="invite-title" onClose={() => setModal(null)}><button className="functional-icon-button functional-modal-close" onClick={() => setModal(null)} aria-label="Cerrar"><Icon name="close" /></button><p className="functional-kicker">EL GRUPO</p><h2 id="invite-title">Invita a tu Memento</h2><p>Genera un enlace para que la persona entre con el rol elegido.</p>
      <ValidatedForm className="functional-invite-form" onSubmit={createInvite}><Field label="Correo (opcional)"><input name="inviteEmail" type="email" maxLength={254} value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="persona@correo.com" /></Field><Field label="Permisos"><select value={inviteRole} onChange={(event) => setInviteRole(event.target.value as Invitation["role"])}><option value="contributor">Colaborador · aporta recuerdos</option><option value="viewer">Invitado · ve la historia</option><option value="editor">Editor · revisa la propuesta</option></select></Field><button className="functional-button functional-button-primary" disabled={busy}>Crear enlace de invitación</button></ValidatedForm>
      {createdInviteUrl && <div className="functional-created-link"><span>{createdInviteUrl}</span><button className="functional-button functional-button-light" onClick={() => void copyInvite()}>Copiar enlace</button></div>}
      <div className="functional-modal-section"><h3>Miembros</h3>{members.map((member) => <div className="functional-member-row" key={member.userId}><span className="functional-avatar">{(member.displayName ?? "M").slice(0, 1).toUpperCase()}</span><span><b>{member.displayName ?? "Miembro"}</b><small>{roleLabel(member.role)}</small></span>{member.role !== "owner" && <button onClick={() => void confirmAction({ title: "¿Quitar a esta persona?", message: "Perderá el acceso a los recuerdos y a la historia de este Memento.", action: "Quitar miembro" }).then((yes) => { if (yes) void perform(async () => { await api.removeMember(session!, workspaceId!, member.userId); await loadInviteData(); }, "Miembro eliminado."); })}>Quitar</button>}</div>)}</div>
      <div className="functional-modal-section"><h3>Invitaciones</h3>{invitations.filter((invitation) => invitation.status === "pending").length === 0 ? <p>No hay invitaciones pendientes.</p> : invitations.filter((invitation) => invitation.status === "pending").map((invitation) => <div className="functional-invitation-row" key={invitation.id}><span><b>{invitation.email ?? "Enlace abierto"}</b><small>{roleLabel(invitation.role)} · vence {formatDate(invitation.expires_at)}</small></span><button onClick={() => void confirmAction({ title: "¿Revocar esta invitación?", message: "Este enlace dejará de permitir el acceso al Memento.", action: "Revocar enlace" }).then((yes) => { if (yes) void perform(async () => { await api.revokeInvitation(session!, invitation.id); await loadInviteData(); }, "Invitación revocada."); })}>Revocar</button></div>)}</div>
    {error && <p className="functional-error" role="alert">{error}</p>}</Dialog>}
    {editingAsset && <Dialog title="asset-edit-title" onClose={() => setEditingAsset(null)}><button className="functional-icon-button functional-modal-close" onClick={() => setEditingAsset(null)} aria-label="Cerrar"><Icon name="close" /></button><p className="functional-kicker">CONTEXTO DEL RECUERDO</p><h2 id="asset-edit-title">Completa este momento</h2><ValidatedForm className="functional-form" onSubmit={(event) => { event.preventDefault(); if (!editingAsset) return; void perform(async () => { await api.updateAsset(session!, workspaceId!, editingAsset.id, { ...(workspace?.settings.mode === "live" ? {} : { contextNote: editingContextNote.trim() || null }), capturedAt: editingDate ? new Date(editingDate + "T12:00:00").toISOString() : null }); await workspaceData.refresh(true); setEditingAsset(null); }, "Contexto guardado."); }}>{workspace?.settings.mode !== "live" ? <Field label="Nota o descripción"><textarea rows={4} maxLength={1000} value={editingContextNote} onChange={(event) => setEditingContextNote(event.target.value)} placeholder="¿Quién aparece? ¿Qué pasó?" /></Field> : <p className="functional-notice">En un evento en vivo no se agregan notas de texto.</p>}<Field label="Fecha aproximada"><input type="date" value={editingDate} onChange={(event) => setEditingDate(event.target.value)} /></Field><button className="functional-button functional-button-primary" disabled={busy}>Guardar contexto</button></ValidatedForm>{error && <p className="functional-error" role="alert">{error}</p>}</Dialog>}

  </div>;
}
