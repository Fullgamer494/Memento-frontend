import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useFeedback } from "./ui/Feedback";
import { ValidatedForm } from "./ui/validation";
import { MemoryLoader } from "./ui/MemoryLoader";
import { Brand, Field, MainButton } from "./ui/controls";
import { Icon } from "./ui/Icon";
import { Dialog } from "./ui/Dialog";
import { DateTimePicker, formatLocalDateTimeValue } from "./ui/DateTimePicker";
import { WorkspaceTabs, type WorkspaceTab } from "./ui/WorkspaceTabs";
import { Dashboard } from "./features/mementos/Dashboard";
import { DeliverableCards } from "./features/workspace/DeliverableCards";
import { Curation } from "./features/workspace/Curation";
import { AssetGallery } from "./features/workspace/AssetGallery";
import { ActivityPanel } from "./features/workspace/ActivityPanel";
import { LiveCameraCapture, type LiveCapturePayload } from "./features/workspace/LiveCameraCapture";
import { MementoWebStory } from "./features/experience/MementoWebStory";
import { extractMediaMetadata } from "./lib/media-metadata";
import { Landing } from "./features/access/Landing";
import { AuthScreen } from "./features/access/AuthScreen";
import { useAuth } from "./auth/AuthProvider";
import { useWorkspace } from "./hooks/useWorkspace";
import { useWorkspaces } from "./hooks/useWorkspaces";
import { currentJob } from "./lib/workspace-sections";
import { api, type Asset, type Deliverable, type DriveStatus, type Invitation, type Member, type PublicStoryResponse, type ShareStatus, type StoryMoment, type StoryPlan, type Workspace } from "./lib/api";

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

function formatEventWindow(startIso?: string | null, endIso?: string | null) {
  if (!startIso || !endIso) return "";
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "";
  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();
  const timeFmt = new Intl.DateTimeFormat("es-MX", { hour: "numeric", minute: "2-digit" });
  const dayFmt = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short" });
  if (sameDay) {
    return `${dayFmt.format(start)} · ${timeFmt.format(start)} – ${timeFmt.format(end)}`;
  }
  return `${dayFmt.format(start)}, ${timeFmt.format(start)} – ${dayFmt.format(end)}, ${timeFmt.format(end)}`;
}

function roleLabel(role?: string | null) {
  return ({ owner: "Propietario", editor: "Editor", contributor: "Colaborador", viewer: "Invitado" } as Record<string, string>)[role ?? ""] ?? "Miembro";
}

function statusLabel(status: Workspace["status"]) {
  return ({ draft: "Borrador", collecting: "Recibiendo recuerdos", processing: "En proceso", ready: "Listo", archived: "Aportes cerrados" })[status];
}

function latestDeliverable(items: Deliverable[], kind: Deliverable["kind"]) {
  return items.filter((item) => item.kind === kind).sort((a, b) => b.version - a.version)[0] ?? null;
}

function AssetFilePicker({ busy, onFiles, children }: {
  busy: boolean;
  onFiles: (files: FileList | null) => Promise<void>;
  children: ReactNode;
}) {
  const accept =
    "image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,audio/mpeg,audio/mp4,audio/wav,audio/webm,audio/ogg";

  return <label className="functional-button functional-button-primary functional-file-button">
    {children}
    <input type="file" accept={accept} multiple disabled={busy}
      onChange={(event) => { const files = event.currentTarget.files; void onFiles(files); event.currentTarget.value = ""; }} />
  </label>;
}

export default function App() {
  const publicStoryToken = useMemo(() => {
    const match = window.location.pathname.match(/^\/s\/([A-Za-z0-9_-]{16,80})\/?$/);
    return match?.[1] ?? null;
  }, []);
  const [publicStory, setPublicStory] = useState<PublicStoryResponse | null>(null);
  const [publicStoryLoading, setPublicStoryLoading] = useState(Boolean(publicStoryToken));
  const [publicStoryError, setPublicStoryError] = useState<string | null>(null);

  useEffect(() => {
    if (!publicStoryToken) return;
    let active = true;
    setPublicStoryLoading(true);
    setPublicStoryError(null);
    void api
      .publicStory(publicStoryToken)
      .then((res) => {
        if (!active) return;
        setPublicStory(res);
      })
      .catch((cause) => {
        if (!active) return;
        setPublicStoryError(cause instanceof Error ? cause.message : "No se pudo abrir esta historia compartida.");
      })
      .finally(() => {
        if (active) setPublicStoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [publicStoryToken]);

  const auth = useAuth();
  const { session, user, profile, loading: authLoading } = auth;
  const { workspaces, loading: workspacesLoading, error: workspacesError, refresh: refreshWorkspaces, create: createWorkspace, remove: removeWorkspace, acceptInvitation } = useWorkspaces(session);
  const [screen, setScreen] = useState<Screen>("landing");
  const [tab, setTab] = useState<WorkspaceTab>("memories");
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const selectedWorkspace = useRef(workspaceId);
  useEffect(() => { selectedWorkspace.current = workspaceId; }, [workspaceId]);
  const [deletingWorkspaceId, setDeletingWorkspaceId] = useState<string | null>(null);
  const deletionPending = useRef(false);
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
  const [showAuthors, setShowAuthors] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [assetNote, setAssetNote] = useState("");
  const [editingContextNote, setEditingContextNote] = useState("");
  const [assetSearch, setAssetSearch] = useState("");
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [editingDate, setEditingDate] = useState("");
  const [editingLocation, setEditingLocation] = useState("");
  const [modal, setModal] = useState<"invite" | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Invitation["role"]>("contributor");
  const [createdInviteUrl, setCreatedInviteUrl] = useState("");
  const [driveStatus, setDriveStatus] = useState<DriveStatus | null>(null);
  const [shareStatus, setShareStatus] = useState<ShareStatus | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [planDraft, setPlanDraft] = useState<StoryPlan | null>(null);
  const [activeDeliverable, setActiveDeliverable] = useState<Deliverable | null>(null);
  const [webStoryOpen, setWebStoryOpen] = useState(false);
  const [loadingWebStory, setLoadingWebStory] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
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
    return workspaceData.assets.filter((asset) =>
      ((asset.original_name ?? "") + " " + (asset.context_note ?? "") + " " + (asset.authorName ?? ""))
        .toLowerCase()
        .includes(query),
    );
  }, [workspaceData.assets, assetSearch]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    const driveWorkspace = params.get("workspaceId");
    const requestedTab = params.get("tab");
    const driveResult = params.get("drive");
    if (token) {
      setInviteToken(token);
      window.sessionStorage.setItem("memento-invite-token", token);
      setScreen("auth");
    }
    if (driveWorkspace) {
      setWorkspaceId(driveWorkspace);
      setScreen("workspace");
      const validTab: WorkspaceTab =
        requestedTab === "curation" || requestedTab === "outputs" || requestedTab === "activity"
          ? requestedTab
          : "memories";
      setTab(validTab);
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
    if (!session || !workspaceId || !isOwner) {
      setMembers([]);
      return;
    }
    let mounted = true;
    void api.members(session, workspaceId)
      .then((value) => { if (mounted) setMembers(value.members); })
      .catch(() => undefined);
    return () => { mounted = false; };
  }, [session, workspaceId, isOwner]);

  useEffect(() => {
    setActiveDeliverable(null);
    setWebStoryOpen(false);
    setPlanDraft(null);
    setMembers([]);
    setCreatedInviteUrl("");
    setEditingAsset(null);
    setCameraOpen(false);
    setError("");
  }, [workspaceId]);

  useEffect(() => {
    if (!session || !workspaceId || !activeDeliverable?.id) return;
    if (!workspaceData.deliverables.some((item) => item.id === activeDeliverable.id)) return;
    let mounted = true;
    void api.deliverable(session, workspaceId, activeDeliverable.id)
      .then((value) => { if (mounted) setActiveDeliverable(value.deliverable); })
      .catch((cause: unknown) => { if (mounted) setError(cause instanceof Error ? cause.message : "No se pudo cargar el entregable."); });
    return () => { mounted = false; };
  }, [session, workspaceId, activeDeliverable?.id, workspaceData.deliverables]);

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
    setActiveDeliverable(null);
    setWebStoryOpen(false);
    setPlanDraft(null);
    setCameraOpen(false);
    setWorkspaceId(item.id);
    setScreen("workspace");
    setTab(item.status === "ready" ? "outputs" : "memories");
    setError("");
  }

  async function deleteMemento(item: Workspace) {
    if (item.role !== "owner" || deletionPending.current) return;
    deletionPending.current = true;
    try {
      const accepted = await confirmAction({
        title: `¿Eliminar «${item.name}»?`,
        message: "Se eliminarán este Memento, sus recuerdos y su historia para todo el grupo. Esta acción no se puede deshacer.",
        action: "Eliminar Memento",
      });
      if (!accepted) return;
      setDeletingWorkspaceId(item.id);
      setError("");
      await removeWorkspace(item.id);
      if (selectedWorkspace.current === item.id) {
        setWorkspaceId(null);
        setActiveDeliverable(null);
        setPlanDraft(null);
        setTab("memories");
        setScreen("home");
      }
      notify(`«${item.name}» se eliminó.`, "success");
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "No se pudo eliminar el Memento. Inténtalo otra vez.", "error");
    } finally {
      setDeletingWorkspaceId(null);
      deletionPending.current = false;
    }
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
    if (mode === "live") {
      if (!eventStartsAt || !eventEndsAt) {
        setError("Elige la fecha y hora de inicio y cierre del evento en vivo.");
        return;
      }
      if (new Date(eventEndsAt).getTime() <= new Date(eventStartsAt).getTime()) {
        setError("La hora de cierre debe ser posterior a la hora de inicio.");
        return;
      }
    }
    const settings: Workspace["settings"] = {
      mode,
      showDates,
      showLocations,
      showAuthors,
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
      setActiveDeliverable(null);
      setWebStoryOpen(false);
      setPlanDraft(null);
      setCameraOpen(false);
      setWorkspaceId(result.id);
      setScreen("workspace");
      setTab("memories");
    }, "Espacio creado.");
    if (created) {
      setWorkspaceName("");
      setWorkspaceDescription("");
    }
  }

  function selectCreateMode(nextMode: "open" | "live") {
    setMode(nextMode);
    if (nextMode === "live" && (!eventStartsAt || !eventEndsAt)) {
      const start = new Date();
      start.setSeconds(0, 0);
      start.setMinutes(Math.floor(start.getMinutes() / 5) * 5);
      const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
      if (!eventStartsAt) setEventStartsAt(formatLocalDateTimeValue(start));
      if (!eventEndsAt) setEventEndsAt(formatLocalDateTimeValue(end));
    }
  }

  async function uploadLivePhoto(payload: LiveCapturePayload): Promise<boolean> {
    if (!session || !workspaceId) return false;
    return perform(async () => {
      await workspaceData.uploadAsset(payload.file, undefined, {
        originalName: payload.originalName,
        capturedAt: payload.capturedAt,
        latitude: payload.latitude,
        longitude: payload.longitude,
      });
      setToast("Foto en vivo agregada al Memento.");
    });
  }

  async function uploadFiles(files: FileList | null) {
    if (!files || !session || !workspaceId) return;
    const chosen = Array.from(files);
    const contextNote = workspace?.settings.mode === "live" ? undefined : assetNote.trim() || undefined;
    const includeLocation = Boolean(workspace?.settings.showLocations);
    await perform(async () => {
      for (const file of chosen) {
        const meta = await extractMediaMetadata(file, includeLocation);
        await workspaceData.uploadAsset(file, contextNote, meta);
      }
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
      setToast(result.emailSent ? "Invitación creada y enviada por correo." : "Invitación creada.");
    });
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

  const latestTimelineId = latestDeliverable(workspaceData.deliverables, "timeline")?.id ?? null;
  useEffect(() => {
    if (!session || !workspaceId || !latestTimelineId) {
      setShareStatus(null);
      return;
    }
    let active = true;
    void api
      .shareStatus(session, workspaceId)
      .then((status) => {
        if (active) setShareStatus(status);
      })
      .catch(() => {
        if (active) setShareStatus(null);
      });
    return () => {
      active = false;
    };
  }, [session, workspaceId, latestTimelineId]);

  const protectedScreen = screen === "home" || screen === "create" || screen === "workspace" || screen === "profile";
  if (publicStoryToken) {
    if (publicStoryLoading) {
      return <main className="functional-loading"><Brand /><MemoryLoader /><p>Abriendo esta historia de Memento…</p></main>;
    }
    if (publicStoryError || !publicStory) {
      return (
        <main className="functional-config">
          <Brand />
          <h1>Historia no disponible</h1>
          <p>{publicStoryError ?? "Este enlace compartido ya no está activo o fue desactivado por el propietario."}</p>
          <button className="functional-button functional-button-primary" onClick={() => window.location.assign("/")}>
            Ir a Memento
          </button>
        </main>
      );
    }
    return (
      <MementoWebStory
        deliverable={publicStory.deliverable}
        workspace={publicStory.workspace}
        publicMode
        shareUrl={window.location.href}
        onClose={() => window.location.assign("/")}
      />
    );
  }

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
  const latestCover = latestDeliverable(workspaceData.deliverables, "cover");
  const showNav = session && protectedScreen;

  async function openInteractiveWebStory(item: Deliverable) {
    if (!session || !workspaceId) return;
    setLoadingWebStory(true);
    try {
      const full = await api.deliverable(session, workspaceId, item.id);
      setActiveDeliverable(full.deliverable);
      setWebStoryOpen(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo abrir la experiencia interactiva.");
    } finally {
      setLoadingWebStory(false);
    }
  }

  async function shareWebStory(): Promise<string | null> {
    if (!session || !workspaceId) return null;
    setShareBusy(true);
    setError("");
    try {
      let url = shareStatus?.enabled ? shareStatus.shareUrl : null;
      if (!url) {
        if (!isOwner) return null;
        const result = await api.enablePublicShare(session, workspaceId);
        setShareStatus(result);
        url = result.shareUrl;
      }
      if (url && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setToast("Enlace público copiado. Cualquiera puede verlo sin iniciar sesión.");
      } else if (url) {
        setToast("Enlace público activado.");
      }
      return url;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "No se pudo crear el enlace público.";
      setError(message);
      notify(message, "error");
      return null;
    } finally {
      setShareBusy(false);
    }
  }

  async function disableWebStoryShare() {
    if (!session || !workspaceId || !isOwner) return;
    const accepted = await confirmAction({
      title: "¿Desactivar el enlace público?",
      message: "Las personas que tenían el enlace dejarán de poder ver esta historia sin iniciar sesión.",
      action: "Desactivar enlace",
    });
    if (!accepted) return;
    setShareBusy(true);
    try {
      const result = await api.disablePublicShare(session, workspaceId);
      setShareStatus(result);
      setToast("Enlace público desactivado.");
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "No se pudo desactivar el enlace público.", "error");
    } finally {
      setShareBusy(false);
    }
  }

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
  if (screen === "home") content = <Dashboard workspaces={workspaces} loading={workspacesLoading} error={workspacesError} name={fullName.split(" ")[0]!} initials={initials} deletingId={deletingWorkspaceId} onCreate={() => setScreen("create")} onOpen={openWorkspace} onDelete={(item) => void deleteMemento(item)} onProfile={() => setScreen("profile")} onRetry={() => void refreshWorkspaces()} />;

  if (screen === "create") content = <section className="functional-content">
    <button className="functional-back" onClick={() => setScreen("home")}><Icon name="chevron-left" /> Mis Mementos</button>
    <div className="functional-page-heading functional-create-heading"><div><p className="functional-kicker">UN ESPACIO PARA TU GRUPO</p><h1>Nuevo Memento</h1><p>Elige cómo van a reunirse y compartir los recuerdos.</p></div></div>
    <ValidatedForm className="functional-create-layout" onSubmit={submitCreateWorkspace}>
      <div className="functional-form-panel">
        <Field label="Nombre del evento o viaje"><input name="workspaceName" required maxLength={120} value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} placeholder="Por ejemplo, Viaje a Oaxaca" /></Field>
        <Field label="Descripción (opcional)"><textarea rows={3} maxLength={2000} value={workspaceDescription} onChange={(event) => setWorkspaceDescription(event.target.value)} placeholder="Cuéntale al grupo qué van a recordar." /></Field>
        <div className="functional-label">Modalidad</div>
        <div className="functional-mode-picker">
          <button type="button" aria-pressed={mode === "open"} className={mode === "open" ? "is-selected" : ""} onClick={() => selectCreateMode("open")}><b><Icon name="images" /> Carpeta abierta</b><span>Aporta fotos, videos y notas cuando quieras.</span></button>
          <button type="button" aria-pressed={mode === "live"} className={mode === "live" ? "is-selected" : ""} onClick={() => selectCreateMode("live")}><b><Icon name="camera" /> Evento en vivo</b><span>Solo fotos tomadas al momento con la cámara durante el horario configurado.</span></button>
        </div>
        {mode === "live" && <div className="functional-date-grid">
          <DateTimePicker
            label="Abre aportes"
            name="eventStartsAt"
            value={eventStartsAt}
            onChange={setEventStartsAt}
            required
            quickPresets={[
              { label: "Ahora", offsetMinutes: 0 },
              { label: "En 1 h", offsetMinutes: 60 },
              { label: "En 3 h", offsetMinutes: 180 },
              { label: "Mañana", offsetMinutes: 24 * 60 },
            ]}
          />
          <DateTimePicker
            label="Cierra aportes"
            name="eventEndsAt"
            value={eventEndsAt}
            onChange={setEventEndsAt}
            min={eventStartsAt}
            required
            quickPresets={[
              { label: "+2 h", offsetMinutes: 120 },
              { label: "+4 h", offsetMinutes: 240 },
              { label: "+8 h", offsetMinutes: 480 },
              { label: "+24 h", offsetMinutes: 24 * 60 },
            ]}
          />
          <Field label="Límite de fotos por persona"><input name="photoLimit" type="number" required min={1} max={20} value={photoLimit} onChange={(event) => setPhotoLimit(Number(event.target.value))} /></Field>
          <p>En un evento en vivo solo se pueden tomar fotos al momento desde la cámara (sin galería), dentro de este horario.</p>
        </div>}
        <Field label="Tono narrativo"><select value={workspaceTone} onChange={(event) => setWorkspaceTone(event.target.value as Workspace["tone"])}>{toneOptions.map((tone) => <option key={tone.value} value={tone.value}>{tone.label}</option>)}</select></Field>
        <div className="functional-privacy"><p>Privacidad de la historia final</p><label><input type="checkbox" checked={showDates} onChange={(event) => setShowDates(event.target.checked)} /> Mostrar fechas exactas</label><label><input type="checkbox" checked={showLocations} onChange={(event) => setShowLocations(event.target.checked)} /> Mostrar ubicaciones confirmadas</label><label><input type="checkbox" checked={showAuthors} onChange={(event) => setShowAuthors(event.target.checked)} /> Mostrar quién tomó cada foto en los entregables finales</label><small>Fechas, ubicaciones y autores quedan ocultos por defecto si no activas estas opciones.</small></div>
      </div>
      <aside className="functional-summary"><p className="functional-kicker">RESUMEN</p><h2>{workspaceName || "Tu Memento"}</h2><dl><div><dt>Tipo</dt><dd>{mode === "live" ? "Evento en vivo" : "Carpeta abierta"}</dd></div><div><dt>Tono</dt><dd>{toneOptions.find((tone) => tone.value === workspaceTone)?.label}</dd></div><div><dt>Participantes</dt><dd>Invita después de crear</dd></div></dl><MainButton type="submit" disabled={busy || !workspaceName.trim()}>{busy ? "Creando…" : "Crear Memento"}</MainButton><small>Después podrás invitar a tu grupo y aportar recuerdos.</small></aside>
    </ValidatedForm>
  </section>;

  const isLiveWorkspace = workspace?.settings.mode === "live";
  const maxLivePhotos = isLiveWorkspace ? (workspace?.settings.maxPhotosPerMember ?? 5) : null;
  const userLivePhotoCount = isLiveWorkspace && user?.id
    ? workspaceData.assets.filter((asset) => asset.uploaded_by === user.id && asset.kind === "photo").length
    : 0;
  const remainingLivePhotos = maxLivePhotos !== null ? Math.max(0, maxLivePhotos - userLivePhotoCount) : null;
  const nowMs = Date.now();
  const liveStartsMs = workspace?.settings.eventStartsAt ? Date.parse(workspace.settings.eventStartsAt) : null;
  const liveEndsMs = workspace?.settings.eventEndsAt ? Date.parse(workspace.settings.eventEndsAt) : null;
  const liveWindowState: "before" | "open" | "after" =
    !isLiveWorkspace
      ? "open"
      : liveStartsMs && nowMs < liveStartsMs
        ? "before"
        : liveEndsMs && nowMs > liveEndsMs
          ? "after"
          : "open";
  const liveCameraDisabled = busy || liveWindowState !== "open" || (remainingLivePhotos !== null && remainingLivePhotos <= 0);

  if (screen === "workspace") content = !workspaceId ? <section className="functional-content"><p>Selecciona un Memento.</p></section> : <section className="functional-content">
    {workspaceData.loading && !workspace ? <div className="loading-state"><MemoryLoader /><p>Cargando tu Memento…</p></div> : workspace ? <>
      <header className="functional-workspace-heading">
        <div><button className="functional-back" onClick={() => setScreen("home")}><Icon name="chevron-left" /> Todos los Mementos</button><p className="functional-kicker">{isLiveWorkspace ? "Evento en vivo · Solo cámara" : "Carpeta abierta"} · {roleLabel(workspace.role)}</p><h1>{workspace.name}</h1><p>{workspace.description || "Los recuerdos reunidos por tu grupo."}</p><span className={"functional-status status-" + workspace.status}>{statusLabel(workspace.status)}</span></div>
        <div className="functional-heading-actions">{isOwner && <><button className="functional-button functional-button-light" onClick={() => { setModal("invite"); void loadInviteData().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "No se pudo leer el grupo.")); }}>Invitar al grupo</button><button className="functional-button functional-button-light" onClick={() => setTab("activity")}>Google Drive</button></>}{canContribute && workspace.status === "collecting" && (isLiveWorkspace ? <button type="button" className="functional-button functional-button-primary" disabled={liveCameraDisabled} onClick={() => setCameraOpen(true)}><Icon name="camera" /> Tomar foto</button> : <AssetFilePicker busy={busy} onFiles={uploadFiles}>+ Agregar recuerdos</AssetFilePicker>)}</div>
      </header>
      {error && <div className="functional-error-box" role="alert">{error}</div>}
      {workspaceData.error && <div className="functional-error-box" role="alert">{workspaceData.error}</div>}
      <WorkspaceTabs active={tab} onChange={setTab} canCurate={canCurate} count={workspaceData.assets.length} />
      {isJobActive && latestJob && <div className="functional-job-banner" role="status"><MemoryLoader compact /><div><b>{latestJob.status === "queued" ? latestJob.attempt > 0 ? "Preparando otro intento" : "Esperando turno para comenzar" : latestJob.stage === "drive_backup" ? "Respaldando en Google Drive" : latestJob.stage === "render" ? "Generando el video" : latestJob.stage === "delivery" ? "Guardando los entregables" : latestJob.stage === "storyboard" ? "Preparando la propuesta para revisión" : "Analizando los recuerdos"}</b><small>{latestJob.status === "queued" ? latestJob.attempt > 0 ? `Intento ${Math.min(latestJob.attempt + 1, latestJob.max_attempts)} de ${latestJob.max_attempts}. Consulta Proceso para ver el motivo del reintento.` : "La tarea está en cola; el análisis todavía no ha comenzado." : `${latestJob.progress}% · ${workspaceData.events.at(-1)?.message ?? "El estado se actualiza automáticamente."}`}</small><button className="functional-text-button" onClick={() => setTab("activity")}>Ver proceso</button></div></div>}

      {tab === "memories" && <div className="functional-tab-content" id="panel-memories" role="tabpanel" aria-labelledby="tab-memories" tabIndex={0}>
        <div className="functional-section-heading workspace-section-heading"><div><h2>Los recuerdos del grupo</h2><p>{isLiveWorkspace ? "Solo fotos tomadas en vivo desde la cámara durante el evento." : "Fotos, videos, voces y notas compartidas."}{!workspace.settings.showDates && " Las fechas se mantienen privadas."}</p></div><span>{workspaceData.assets.length} {workspaceData.assets.length === 1 ? "aporte" : "aportes"}</span></div>
        {canContribute && workspace.status === "collecting" && <div className={`functional-upload-panel ${isLiveWorkspace ? "is-live-panel" : ""}`}>
          {!isLiveWorkspace && <label className="field"><span>Contexto opcional para tus próximos archivos</span><input value={assetNote} onChange={(event) => setAssetNote(event.target.value)} maxLength={1000} placeholder="¿Qué estaba pasando en este momento?" /></label>}
          {isLiveWorkspace ? (
            <div className="live-event-panel">
              <div className="live-event-meta">
                <span className={`live-status-chip is-${liveWindowState}`}>
                  <i aria-hidden="true" />
                  {liveWindowState === "before" ? "Programado" : liveWindowState === "after" ? "Horario finalizado" : "En vivo ahora"}
                </span>
                {workspace.settings.eventStartsAt && workspace.settings.eventEndsAt && (
                  <span className="live-meta-pill">
                    <Icon name="calendar" />
                    {formatEventWindow(workspace.settings.eventStartsAt, workspace.settings.eventEndsAt)}
                  </span>
                )}
                {maxLivePhotos !== null && remainingLivePhotos !== null && (
                  <span className="live-meta-pill">
                    <Icon name="camera" />
                    {remainingLivePhotos} de {maxLivePhotos} fotos disponibles
                  </span>
                )}
              </div>
              <div className="live-event-body">
                <div>
                  <h3>Captura recuerdos al instante</h3>
                  <p>Solo fotos tomadas con tu cámara (sin galería), con autoenfoque, filtros y retoque asistido por IA. Subir fotos es opcional: el evento solo necesita 2 fotos en total.</p>
                </div>
                <button type="button" className="functional-button functional-button-primary live-open-camera-btn" disabled={liveCameraDisabled} onClick={() => setCameraOpen(true)}>
                  <Icon name="camera" />
                  {liveWindowState === "before"
                    ? "Aún no inicia"
                    : liveWindowState === "after"
                      ? "Ventana cerrada"
                      : remainingLivePhotos === 0
                        ? "Límite completado"
                        : "Abrir cámara en vivo"}
                </button>
              </div>
            </div>
          ) : (
            <>
              <AssetFilePicker busy={busy} onFiles={uploadFiles}>Seleccionar fotos, videos o audios desde mi dispositivo</AssetFilePicker>
              <ValidatedForm className="functional-note-form" onSubmit={submitNote}><textarea aria-label="Nota para el grupo" required rows={2} maxLength={10000} value={noteText} onChange={(event) => setNoteText(event.target.value)} placeholder="Escribe una nota para que no se pierda la historia." /><button className="functional-button functional-button-light" disabled={busy || !noteText.trim()}>Agregar nota</button></ValidatedForm>
              <small>Fotos JPG, PNG o WebP (máx. 25 MB); videos MP4, MOV o WebM (máx. 500 MB). También puedes agregar audios y notas.</small>
            </>
          )}
        </div>}
        {workspaceData.assets.length > 0 && <label className="functional-search"><Icon name="images" /><input value={assetSearch} onChange={(event) => setAssetSearch(event.target.value)} aria-label="Buscar recuerdos por nombre o contexto" placeholder="Buscar recuerdos por nombre o contexto…" /></label>}
        {filteredAssets.length === 0 ? <>
          <div className={`functional-empty-card ${isLiveWorkspace ? "is-live-empty" : ""}`}><span className={isLiveWorkspace ? "live-empty-badge" : "empty-default-icon"}><Icon name={isLiveWorkspace ? "camera" : "images"} /></span><h3>{workspaceData.assets.length ? "No encontramos recuerdos" : "Todavía no hay recuerdos"}</h3><p>{workspaceData.assets.length ? "Prueba con otra búsqueda." : canContribute && workspace.status === "collecting" ? (isLiveWorkspace ? "Abre la cámara en vivo para capturar la primera foto de este evento." : "Selecciona fotos o videos desde tu dispositivo para iniciar la historia del grupo.") : "Los recuerdos aparecerán aquí cuando alguien los aporte."}</p>{!workspaceData.assets.length && canContribute && workspace.status === "collecting" && (isLiveWorkspace ? <button type="button" className="functional-button functional-button-primary live-open-camera-btn" disabled={liveCameraDisabled} onClick={() => setCameraOpen(true)}><Icon name="camera" /> Abrir cámara en vivo</button> : <AssetFilePicker busy={busy} onFiles={uploadFiles}>Elegir archivos</AssetFilePicker>)}</div>
          {!workspaceData.assets.length && isOwner && !assetSearch.trim() && members.length > 1 && <AssetGallery assets={[]} workspaceName={workspace.name} showDates={Boolean(workspace.settings.showDates)} showLocations={Boolean(workspace.settings.showLocations)} canManage={isOwner || workspace.role === "editor"} userId={user?.id} currentUserName={fullName} members={members} isLive={isLiveWorkspace} maxPhotosPerMember={maxLivePhotos} busy={busy} onEdit={() => undefined} onDelete={() => undefined} />}
        </> :
          <AssetGallery assets={filteredAssets} workspaceName={workspace.name} showDates={Boolean(workspace.settings.showDates)} showLocations={Boolean(workspace.settings.showLocations)} canManage={isOwner || workspace.role === "editor"} userId={user?.id} currentUserName={fullName} members={isOwner && !assetSearch.trim() ? members : []} isLive={isLiveWorkspace} maxPhotosPerMember={maxLivePhotos} busy={busy} onEdit={(asset) => { setEditingAsset(asset); setEditingContextNote(asset.context_note ?? ""); setEditingDate(asset.captured_at ? new Date(asset.captured_at).toISOString().slice(0, 10) : ""); setEditingLocation(asset.location ?? ""); }} onDelete={(asset) => { void confirmAction({ title: "¿Quitar este recuerdo?", message: "Se quitará del espacio. Si solo quieres dejarlo fuera del montaje, puedes excluirlo desde Revisión.", action: "Quitar recuerdo" }).then((accepted) => { if (accepted) void perform(() => workspaceData.deleteAsset(asset.id), "Recuerdo eliminado."); }); }} />}
        {isOwner && workspace.status === "collecting" && <div className="functional-close-collection"><div><b>¿Ya están todos los aportes?</b><p>{visualMemoryCount < 2 ? `Agrega al menos 2 fotos o videos en total en el evento (no por persona; cada participante decide si sube) (${visualMemoryCount}/2).` : "Cerrar la recolección inicia el análisis. Después podrás revisar la propuesta antes de aprobarla."}</p></div><button className="functional-button functional-button-primary" disabled={busy || visualMemoryCount < 2 || isJobActive} onClick={() => void startAnalysis()}>Cerrar aportes y analizar</button></div>}
        {canContribute && workspace.status !== "collecting" && <div className="functional-notice"><b>Los aportes están cerrados.</b><p>El propietario puede reabrir la carpeta si faltan recuerdos.</p>{isOwner && workspace.status === "archived" && !isJobActive && <button className="functional-button functional-button-light" onClick={() => void reopenContributions()}>Reabrir aportes</button>}</div>}
      </div>}

      {tab === "curation" && <div className="functional-tab-content" id="panel-curation" role="tabpanel" aria-labelledby="tab-curation" tabIndex={0}>
        {!canCurate ? <div className="functional-empty-card"><h3>La revisión es privada</h3><p>Solo el propietario y los editores pueden revisar la propuesta.</p></div> : !planDraft ? <div className="functional-empty-card">{isJobActive ? <MemoryLoader compact /> : <Icon name="images" />}<h3>{isJobActive ? "Estamos preparando la propuesta" : workspace.status === "collecting" ? "Primero, los recuerdos del grupo" : "Todavía no hay una propuesta"}</h3><p>{isJobActive ? "Aparecerá aquí al terminar. Puedes seguir el avance en Proceso." : workspace.status === "collecting" ? "Al cerrar los aportes, se analizarán los recuerdos para preparar una historia que puedas revisar." : "Consulta Proceso para revisar el análisis y sus posibles errores."}</p></div> : <Curation plan={planDraft} assets={workspaceData.assets} busy={busy} isOwner={isOwner} selectedVisualCount={selectedVisualMemoryCount} onTitle={(title) => setPlanDraft((current) => current ? { ...current, title } : current)} onUpdate={updateMoment} onMove={moveMoment} onSave={() => void savePlan()} onApprove={() => void approvePlan()} />}
      </div>}

      {tab === "outputs" && <div className="functional-tab-content" id="panel-outputs" role="tabpanel" aria-labelledby="tab-outputs" tabIndex={0}>
        <div className="functional-section-heading deliverables-heading"><div><h2>Tu historia final</h2><p>Entra a la web interactiva, disfruta el video o descarga el póster y portada LP.</p></div><span>{workspace.status === "ready" ? "Kit completo listo" : "Los formatos aparecerán al terminar"}</span></div>
        {[latestTimeline, latestCollage, latestVideo, latestCover].every((item) => !item) ? <div className="functional-empty-card"><Icon name="sparkles" /><h3>Tu historia final aparecerá aquí</h3><p>Al aprobar la propuesta, los agentes crearán tu web interactiva con parallax y sonidos, el póster editorial, la portada LP y el video.</p>{planDraft?.status === "draft" && canCurate && <button className="functional-button functional-button-primary" onClick={() => setTab("curation")}>Ir a revisión</button>}</div> : <>
          {latestTimeline?.status === "ready" && (
            <>
              <section className="functional-web-hero-banner">
                <div>
                  <p className="functional-kicker">WEB INTERACTIVA GENERADA POR IA</p>
                  <h3>Recorre esta historia con parallax, música original, sonidos y stickers</h3>
                  <p>Entra al micrositio propio de este Memento con modo Revista Parallax, modo Wrapped, narración en voz y vinilo interactivo.</p>
                </div>
                <div className="functional-web-hero-actions">
                  <button
                    type="button"
                    className="functional-button functional-button-primary"
                    disabled={loadingWebStory}
                    onClick={() => void openInteractiveWebStory(latestTimeline)}
                  >
                    <Icon name="sparkles" />
                    {loadingWebStory ? "Abriendo experiencia…" : "Entrar a la web interactiva"}
                  </button>
                  {(isOwner || shareStatus?.enabled) && (
                    <button
                      type="button"
                      className="functional-button functional-button-ghost"
                      disabled={shareBusy}
                      onClick={() => void shareWebStory()}
                    >
                      <Icon name="link" />
                      {shareBusy ? "Preparando enlace…" : shareStatus?.enabled ? "Copiar enlace público" : "Compartir sin iniciar sesión"}
                    </button>
                  )}
                </div>
              </section>
              {shareStatus?.enabled && shareStatus.shareUrl && (
                <div className="functional-public-share-bar">
                  <div className="functional-public-share-info">
                    <b>Enlace público activo (visible sin iniciar sesión)</b>
                    <a href={shareStatus.shareUrl} target="_blank" rel="noopener noreferrer">{shareStatus.shareUrl}</a>
                  </div>
                  <div className="functional-public-share-actions">
                    <button type="button" className="functional-button functional-button-light" disabled={shareBusy} onClick={() => void shareWebStory()}>
                      <Icon name="link" /> Copiar
                    </button>
                    {isOwner && (
                      <button type="button" className="functional-text-button" disabled={shareBusy} onClick={() => void disableWebStoryShare()}>
                        Desactivar enlace
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
          <DeliverableCards items={{ timeline: latestTimeline, video: latestVideo, collage: latestCollage, cover: latestCover }} activeId={activeDeliverable?.id} onOpen={(item) => { if (item.kind === "timeline") { void openInteractiveWebStory(item); } else { setActiveDeliverable(item); setTab("outputs"); } }} />
          {activeDeliverable?.kind === "video" && !webStoryOpen && <section className="functional-preview-card" id="deliverable-preview"><div className="functional-preview-heading"><div><p className="functional-kicker">VIDEO EDITORIAL SIN MARCA DE AGUA</p><h3>Tu video MP4</h3></div><button className="functional-icon-button" onClick={() => setActiveDeliverable(null)} aria-label="Cerrar vista previa"><Icon name="close" /></button></div>{activeDeliverable.url && <video className="functional-video" src={activeDeliverable.url} controls playsInline />}{activeDeliverable.downloadUrl && <a className="functional-download" href={activeDeliverable.downloadUrl}>Descargar video MP4 <Icon name="chevron-down" /></a>}</section>}
          {activeDeliverable?.kind === "collage" && !webStoryOpen && <section className="functional-preview-card" id="deliverable-preview"><div className="functional-preview-heading"><div><p className="functional-kicker">PÓSTER EDITORIAL · VERIFICADO POR CRÍTICO VISUAL</p><h3>Tu póster collage</h3></div><button className="functional-icon-button" onClick={() => setActiveDeliverable(null)} aria-label="Cerrar vista previa"><Icon name="close" /></button></div>{activeDeliverable.url && <img className="functional-collage functional-collage-light" src={activeDeliverable.url} alt={"Collage de " + workspace.name} />}{activeDeliverable.downloadUrl && <a className="functional-download" href={activeDeliverable.downloadUrl}>Descargar póster SVG <Icon name="chevron-down" /></a>}</section>}
          {activeDeliverable?.kind === "cover" && !webStoryOpen && <section className="functional-preview-card" id="deliverable-preview"><div className="functional-preview-heading"><div><p className="functional-kicker">ARTE DE COLECCIÓN · SOUNDTRACK ORIGINAL</p><h3>Portada de álbum LP</h3></div><button className="functional-icon-button" onClick={() => setActiveDeliverable(null)} aria-label="Cerrar vista previa"><Icon name="close" /></button></div>{activeDeliverable.url && <img className="functional-collage" src={activeDeliverable.url} alt={"Portada LP de " + workspace.name} />}{activeDeliverable.downloadUrl && <a className="functional-download" href={activeDeliverable.downloadUrl}>Descargar portada LP SVG <Icon name="chevron-down" /></a>}</section>}
        </>}
      </div>}

      {tab === "activity" && <div className="functional-tab-content" id="panel-activity" role="tabpanel" aria-labelledby="tab-activity" tabIndex={0}>
        <ActivityPanel job={latestJob} events={workspaceData.events} drive={driveStatus} isOwner={isOwner} busy={busy} isJobActive={isJobActive} onConnect={() => void openDrive()} onBackup={() => void perform(async () => { await api.startDriveBackup(session!, workspace.id); await workspaceData.refresh(true); }, "Respaldo de Drive en cola.")} onDisconnect={() => void perform(async () => { await api.disconnectDrive(session!, workspace.id); setDriveStatus(null); }, "Drive desconectado.")} onRetry={() => { if (!latestJob) return; if (latestJob.stage === "drive_backup") void perform(() => api.startDriveBackup(session!, workspace.id), "Reintento de Drive en cola."); else if ((latestJob.stage === "render" || latestJob.stage === "delivery") && planDraft?.status === "approved") void perform(() => workspaceData.startJob("render"), "Nuevo intento de generación en cola."); else void perform(() => workspaceData.startJob("analysis"), "Nuevo análisis en cola."); }} />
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
    {editingAsset && <Dialog title="asset-edit-title" onClose={() => setEditingAsset(null)}><button className="functional-icon-button functional-modal-close" onClick={() => setEditingAsset(null)} aria-label="Cerrar"><Icon name="close" /></button><p className="functional-kicker">CONTEXTO DEL RECUERDO</p><h2 id="asset-edit-title">Completa este momento</h2><ValidatedForm className="functional-form" onSubmit={(event) => { event.preventDefault(); if (!editingAsset) return; void perform(async () => { await api.updateAsset(session!, workspaceId!, editingAsset.id, { ...(workspace?.settings.mode === "live" ? {} : { contextNote: editingContextNote.trim() || null }), capturedAt: editingDate ? new Date(editingDate + "T12:00:00").toISOString() : null, ...(workspace?.settings.showLocations ? { location: editingLocation.trim() || null } : {}) }); await workspaceData.refresh(true); setEditingAsset(null); }, "Contexto guardado."); }}>{workspace?.settings.mode !== "live" ? <Field label="Nota o descripción"><textarea rows={4} maxLength={1000} value={editingContextNote} onChange={(event) => setEditingContextNote(event.target.value)} placeholder="¿Quién aparece? ¿Qué pasó?" /></Field> : <p className="functional-notice">En un evento en vivo no se agregan notas de texto.</p>}<DateTimePicker label="Fecha aproximada" name="editingDate" mode="date" value={editingDate} onChange={setEditingDate} />{workspace?.settings.showLocations && <Field label="Ubicación (opcional)"><input maxLength={120} value={editingLocation} onChange={(event) => setEditingLocation(event.target.value)} placeholder="Por ejemplo, Guadalajara, Jalisco" /></Field>}<button className="functional-button functional-button-primary" disabled={busy}>Guardar contexto</button></ValidatedForm>{error && <p className="functional-error" role="alert">{error}</p>}</Dialog>}
    {cameraOpen && workspace && isLiveWorkspace && (
      <LiveCameraCapture
        workspaceName={workspace.name}
        nextPhotoNumber={workspaceData.assets.filter((asset) => asset.kind === "photo").length + 1}
        captureLocation={Boolean(workspace.settings.showLocations)}
        remainingPhotos={remainingLivePhotos}
        maxPhotos={maxLivePhotos}
        busy={busy}
        onRequestAiEnhance={
          session && workspaceId
            ? async (thumb) => {
                const res = await api.enhancePhotoHint(session, workspaceId, thumb);
                return res.adjustments;
              }
            : undefined
        }
        onUpload={uploadLivePhoto}
        onClose={() => setCameraOpen(false)}
      />
    )}
    {webStoryOpen && activeDeliverable?.kind === "timeline" && workspace && (
      <MementoWebStory
        deliverable={activeDeliverable}
        workspace={workspace}
        shareUrl={shareStatus?.enabled ? shareStatus.shareUrl : null}
        canShare={isOwner}
        onShare={shareWebStory}
        onClose={() => setWebStoryOpen(false)}
      />
    )}

  </div>;
}
