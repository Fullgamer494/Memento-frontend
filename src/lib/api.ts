import type { Session } from "@supabase/supabase-js";

const configuredApiBaseUrl = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "");
const apiBaseUrl = configuredApiBaseUrl === "__SAME_ORIGIN__" ? window.location.origin : configuredApiBaseUrl;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface Workspace {
  id: string;
  name: string;
  description: string | null;
  tone: "warm" | "funny" | "nostalgic" | "epic" | "minimal";
  status: "draft" | "collecting" | "processing" | "ready" | "archived";
  settings: {
    mode?: "open" | "live";
    eventStartsAt?: string;
    eventEndsAt?: string;
    maxPhotosPerMember?: number;
    showDates?: boolean;
    showLocations?: boolean;
    showAuthors?: boolean;
    orientation?: "vertical" | "horizontal" | "square";
    maxDurationSeconds?: number;
    music?: "auto" | "off";
    musicPrompt?: string;
  };
  max_assets: number;
  max_renders: number;
  role: "owner" | "editor" | "contributor" | "viewer";
  created_at: string;
  updated_at: string;
}

export interface Asset {
  id: string;
  workspace_id: string;
  uploaded_by: string;
  kind: "photo" | "video" | "audio" | "note";
  mime_type: string;
  original_name: string | null;
  size_bytes: number;
  status: "pending" | "uploaded" | "analyzing" | "ready" | "failed";
  captured_at: string | null;
  location?: string | null;
  context_note: string | null;
  drive_backup_status?: "not_requested" | "pending" | "succeeded" | "failed";
  drive_backup_error?: string | null;
  created_at: string;
  url?: string | null;
  authorName?: string | null;
}

export interface Job {
  id: string;
  workspace_id: string;
  stage: "analysis" | "storyboard" | "render" | "delivery" | "drive_backup";
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  progress: number;
  error: string | null;
  attempt: number;
  max_attempts: number;
  scheduled_at: string;
  started_at: string | null;
  locked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface JobEvent {
  id: number;
  job_id: string;
  agent: string;
  status: "started" | "succeeded" | "failed" | "skipped";
  message: string;
  created_at: string;
}

export interface StoryMoment {
  id: string;
  title: string;
  narration: string;
  excluded?: boolean;
  mediaIds?: string[];
  startsAt?: string | null;
  uncertainFields?: string[];
  [key: string]: unknown;
}

export interface StoryPlan {
  version: number;
  status: "draft" | "approved" | "superseded";
  title: string;
  moments: StoryMoment[];
  [key: string]: unknown;
}

export interface BespokeSticker {
  id: string;
  name: string;
  label: string;
  svgMarkup: string;
  accentColor: string;
}

export interface ArtDirectionData {
  style: "scrapbook" | "editorial" | "film35mm" | "poster" | "minimal-grid";
  displayFont: string;
  handFont: string;
  monoFont: string;
  bodyFont: string;
  canvasColor: string;
  inkColor: string;
  primaryAccent: string;
  secondaryAccent: string;
  tertiaryAccent: string;
  albumSubtitle: string;
  moodTags: string[];
  stickerSet: BespokeSticker[];
  momentNotes: Record<string, string>;
  captionHighlights: Record<string, string>;
}

export interface VisualCritiqueData {
  passed: boolean;
  score: number;
  summary: string;
  highlights: string[];
  issues: string[];
  refined: boolean;
}

export interface TimelineDeliverableData {
  title: string;
  tone: Workspace["tone"];
  workspaceName?: string;
  workspaceDescription?: string | null;
  artDirection?: ArtDirectionData | null;
  visualCritique?: VisualCritiqueData | null;
  music?: {
    r2Key?: string | null;
    durationSeconds?: number | null;
    brief?: {
      genre?: string;
      mood?: string;
      bpm?: number;
      instruments?: string[];
    };
  } | null;
  notes?: Array<{ id: string; text: string }>;
  moments: Array<
    StoryMoment & {
      headline?: string | null;
      handwrittenNote?: string | null;
      highlightPhrase?: string | null;
    }
  >;
  design: Record<string, unknown>;
}

export interface Deliverable {
  id: string;
  kind: "video" | "collage" | "timeline" | "cover";
  status: "pending" | "ready" | "failed";
  version: number;
  size_bytes: number | null;
  created_at: string;
  url: string | null;
  metadata?: Record<string, unknown>;
  drive_backup_status?: "not_requested" | "pending" | "succeeded" | "failed";
  drive_backup_error?: string | null;
  downloadUrl?: string | null;
  timelineData?: TimelineDeliverableData | null;
  media?: Array<{
    id: string;
    kind: string;
    mimeType: string;
    originalName: string | null;
    contextNote?: string | null;
    authorName?: string | null;
    url: string;
  }>;
  musicUrl?: string | null;
  voiceoverUrls?: Record<string, string>;
  relatedDeliverables?: Record<string, { url: string | null; downloadUrl: string | null }>;
}

export interface Member {
  userId: string;
  role: "owner" | "editor" | "contributor" | "viewer";
  joinedAt: string;
  displayName: string | null;
  avatarUrl: string | null;
}

export interface Invitation {
  id: string;
  email: string | null;
  role: "editor" | "contributor" | "viewer";
  status: "pending" | "accepted" | "revoked" | "expired";
  expires_at: string;
  created_at: string;
}

export interface DriveStatus {
  configured: boolean;
  connected: boolean;
  accountEmail: string | null;
  folderUrl: string | null;
  backup: { total: number; succeeded: number; pending: number; failed: number };
}

export interface ShareStatus {
  enabled: boolean;
  shareUrl: string | null;
}

export interface PublicStoryResponse {
  workspace: Pick<Workspace, "id" | "name" | "description" | "tone" | "status">;
  deliverable: Deliverable;
}

export interface Profile {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  preferences: Record<string, unknown>;
  created_at: string;
}

interface ApiOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  session?: Session | null;
}

async function request<T>(path: string, { body, session, headers, ...init }: ApiOptions = {}): Promise<T> {
  if (!apiBaseUrl) throw new Error("Falta configurar VITE_API_URL en el archivo .env.");

  const requestHeaders = new Headers(headers);
  if (session?.access_token) requestHeaders.set("Authorization", `Bearer ${session.access_token}`);
  if (body !== undefined) requestHeaders.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api${path}`, {
      ...init,
      signal: init.signal ?? AbortSignal.timeout(30_000),
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (cause) {
    if (cause instanceof Error && cause.name === "TimeoutError") {
      throw new Error("Memento tardó demasiado en responder. El proceso puede seguir activo; consulta Proceso antes de volver a iniciarlo.");
    }
    throw new Error("No se pudo conectar con Memento. Revisa que la API esté iniciada.");
  }

  if (response.status === 204) return undefined as T;
  const payload = (await response.json().catch(() => null)) as
    | { error?: string; message?: string }
    | T
    | null;
  if (!response.ok) {
    const errorPayload = payload as { error?: string; message?: string } | null;
    throw new ApiError(
      errorPayload?.message ?? "Ocurrió un error al comunicarse con Memento.",
      response.status,
      errorPayload?.error ?? "request_failed",
    );
  }
  return payload as T;
}

export const api = {
  me: (session: Session) => request<{ profile: Profile; email: string | null }>("/auth/me", { session }),
  updateProfile: (
    session: Session,
    body: { displayName?: string; avatarUrl?: string | null; preferences?: Record<string, unknown> },
  ) => request<{ profile: Profile }>("/auth/me", { method: "PATCH", session, body }),
  workspaces: (session: Session) => request<{ workspaces: Workspace[] }>("/workspaces", { session }),
  createWorkspace: (
    session: Session,
    body: { name: string; description?: string; tone?: Workspace["tone"]; settings?: Workspace["settings"] },
  ) => request<{ workspace: Workspace }>("/workspaces", { method: "POST", session, body }),
  getWorkspace: (session: Session, workspaceId: string) =>
    request<{ workspace: Workspace }>(`/workspaces/${workspaceId}`, { session }),
  updateWorkspace: (
    session: Session,
    workspaceId: string,
    body: Partial<Pick<Workspace, "name" | "description" | "tone" | "settings" | "status">>,
  ) => request<{ workspace: Workspace }>(`/workspaces/${workspaceId}`, { method: "PATCH", session, body }),
  deleteWorkspace: (session: Session, workspaceId: string) =>
    request<void>(`/workspaces/${workspaceId}`, { method: "DELETE", session }),
  members: (session: Session, workspaceId: string) =>
    request<{ members: Member[] }>(`/workspaces/${workspaceId}/members`, { session }),
  updateMemberRole: (
    session: Session,
    workspaceId: string,
    userId: string,
    role: Exclude<Member["role"], "owner">,
  ) =>
    request<{ member: Pick<Member, "userId" | "role"> }>(`/workspaces/${workspaceId}/members/${userId}`, {
      method: "PATCH",
      session,
      body: { role },
    }),
  removeMember: (session: Session, workspaceId: string, userId: string) =>
    request<void>(`/workspaces/${workspaceId}/members/${userId}`, { method: "DELETE", session }),
  listAssets: (session: Session, workspaceId: string) =>
    request<{ assets: Asset[] }>(`/workspaces/${workspaceId}/assets`, { session }),
  createNote: (session: Session, workspaceId: string, text: string, capturedAt?: string) =>
    request<{ asset: Asset }>(`/workspaces/${workspaceId}/assets/notes`, {
      method: "POST",
      session,
      body: { text, capturedAt },
    }),
  uploadAsset: async (
    session: Session,
    workspaceId: string,
    file: File,
    contextNote?: string,
    meta?: { originalName?: string; capturedAt?: string; location?: string; latitude?: number; longitude?: number },
  ) => {
    const kind = file.type.startsWith("image/") ? "photo" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : null;
    if (!kind) throw new Error("Elige una foto, un video o un archivo de audio compatible.");

    const created = await request<{
      asset: Asset;
      upload: { method: "PUT"; url: string; headers: Record<string, string> };
    }>(`/workspaces/${workspaceId}/assets/uploads`, {
      method: "POST",
      session,
      body: {
        kind,
        mimeType: file.type,
        originalName: meta?.originalName ?? file.name,
        sizeBytes: file.size,
        contextNote,
        ...(meta?.capturedAt ? { capturedAt: meta.capturedAt } : {}),
        ...(meta?.location ? { location: meta.location } : {}),
        ...(meta?.latitude !== undefined && meta?.longitude !== undefined
          ? { latitude: meta.latitude, longitude: meta.longitude }
          : {}),
      },
    });

    const discardPendingAsset = () => request<void>(`/workspaces/${workspaceId}/assets/${created.asset.id}`, {
      method: "DELETE",
      session,
    }).catch(() => undefined);
    let uploaded: Response;
    try {
      uploaded = await fetch(created.upload.url, {
        method: created.upload.method,
        headers: created.upload.headers,
        body: file,
      });
    } catch {
      await discardPendingAsset();
      throw new Error("No se pudo conectar al almacenamiento. Revisa el CORS del bucket R2 para http://localhost:5173 y el método PUT.");
    }
    if (!uploaded.ok) {
      await discardPendingAsset();
      throw new Error(`R2 rechazó la subida (HTTP ${uploaded.status}). Revisa que el token tenga Object Read & Write sobre el bucket.`);
    }

    return request<{ asset: Asset }>(`/workspaces/${workspaceId}/assets/${created.asset.id}/confirm`, {
      method: "POST",
      session,
    });
  },
  updateAsset: (
    session: Session,
    workspaceId: string,
    assetId: string,
    body: { contextNote?: string | null; capturedAt?: string | null; location?: string | null },
  ) => request<{ asset: Asset }>(`/workspaces/${workspaceId}/assets/${assetId}`, { method: "PATCH", session, body }),
  enhancePhotoHint: (session: Session, workspaceId: string, imageBase64: string) =>
    request<{
      ai: boolean;
      adjustments: {
        brightness: number;
        contrast: number;
        saturation: number;
        warmth: number;
        shadows: number;
        note: string;
      } | null;
    }>(`/workspaces/${workspaceId}/assets/enhance-hint`, {
      method: "POST",
      session,
      body: { imageBase64, mimeType: "image/jpeg" },
    }),
  deleteAsset: (session: Session, workspaceId: string, assetId: string) =>
    request<void>(`/workspaces/${workspaceId}/assets/${assetId}`, { method: "DELETE", session }),
  startJob: (session: Session, workspaceId: string, stage: "analysis" | "storyboard" | "render") =>
    request<{ job: Job }>(`/workspaces/${workspaceId}/jobs`, { method: "POST", session, body: { stage } }),
  jobs: (session: Session, workspaceId: string) =>
    request<{ jobs: Job[] }>(`/workspaces/${workspaceId}/jobs`, { session }),
  job: (session: Session, workspaceId: string, jobId: string) =>
    request<{ job: Job }>(`/workspaces/${workspaceId}/jobs/${jobId}`, { session }),
  jobEvents: (session: Session, workspaceId: string, jobId: string, after = 0) =>
    request<{ events: JobEvent[] }>(`/workspaces/${workspaceId}/jobs/${jobId}/events?after=${after}`, { session }),
  storyPlan: (session: Session, workspaceId: string) =>
    request<{ plan: StoryPlan | null }>(`/workspaces/${workspaceId}/story-plan`, { session }),
  updateStoryPlan: (
    session: Session,
    workspaceId: string,
    body: { title?: string; moments?: Array<Pick<StoryMoment, "id" | "title" | "narration" | "excluded">> },
  ) => request<{ plan: StoryPlan }>(`/workspaces/${workspaceId}/story-plan`, { method: "PATCH", session, body }),
  approveStoryPlan: (session: Session, workspaceId: string) =>
    request<{ planVersion: number; job: Job }>(`/workspaces/${workspaceId}/story-plan/approve`, {
      method: "POST",
      session,
      body: {},
    }),
  deliverables: (session: Session, workspaceId: string) =>
    request<{ deliverables: Deliverable[] }>(`/workspaces/${workspaceId}/deliverables`, { session }),
  deliverable: (session: Session, workspaceId: string, deliverableId: string) =>
    request<{ deliverable: Deliverable }>(`/workspaces/${workspaceId}/deliverables/${deliverableId}`, { session }),
  invitations: (session: Session, workspaceId: string) =>
    request<{ invitations: Invitation[] }>(`/workspaces/${workspaceId}/invitations`, { session }),
  createInvitation: (
    session: Session,
    workspaceId: string,
    body: { email?: string; role?: Invitation["role"]; ttlHours?: number },
  ) => request<{ token: string; inviteUrl: string; role: Invitation["role"]; email: string | null; emailSent?: boolean }>(
    `/workspaces/${workspaceId}/invitations`,
    { method: "POST", session, body },
  ),
  acceptInvitation: (session: Session, token: string) =>
    request<{ workspaceId: string }>("/invitations/accept", { method: "POST", session, body: { token } }),
  revokeInvitation: (session: Session, invitationId: string) =>
    request<void>(`/invitations/${invitationId}`, { method: "DELETE", session }),
  driveStatus: (session: Session, workspaceId: string) =>
    request<DriveStatus>(`/workspaces/${workspaceId}/drive`, { session }),
  startDriveConnection: (session: Session, workspaceId: string) =>
    request<{ authorizationUrl: string }>(`/workspaces/${workspaceId}/drive/connect`, { method: "POST", session, body: {} }),
  disconnectDrive: (session: Session, workspaceId: string) =>
    request<void>(`/workspaces/${workspaceId}/drive`, { method: "DELETE", session }),
  startDriveBackup: (session: Session, workspaceId: string) =>
    request<{ job: Job }>(`/workspaces/${workspaceId}/drive/backup`, { method: "POST", session, body: {} }),
  shareStatus: (session: Session, workspaceId: string) =>
    request<ShareStatus>(`/workspaces/${workspaceId}/share`, { session }),
  enablePublicShare: (session: Session, workspaceId: string, regenerate = false) =>
    request<ShareStatus>(`/workspaces/${workspaceId}/share`, { method: "POST", session, body: regenerate ? { regenerate: true } : {} }),
  disablePublicShare: (session: Session, workspaceId: string) =>
    request<ShareStatus>(`/workspaces/${workspaceId}/share`, { method: "DELETE", session }),
  publicStory: (token: string) =>
    request<PublicStoryResponse>(`/public/stories/${encodeURIComponent(token)}`),
};
