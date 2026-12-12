import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { api, type Asset, type Deliverable, type Job, type JobEvent, type StoryPlan, type Workspace } from "../lib/api";
import { currentJob, loadWorkspaceSections } from "../lib/workspace-sections";

interface WorkspaceData {
  workspace: Workspace | null;
  assets: Asset[];
  jobs: Job[];
  plan: StoryPlan | null;
  deliverables: Deliverable[];
}

const emptyData: WorkspaceData = { workspace: null, assets: [], jobs: [], plan: null, deliverables: [] };

export function useWorkspace(session: Session | null, workspaceId: string | null) {
  const [data, setData] = useState<WorkspaceData>(emptyData);
  const [dataKey, setDataKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(session && workspaceId));
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<JobEvent[]>([]);
  const eventCursor = useRef(0);
  const requestSequence = useRef(0);
  const dataKeyRef = useRef<string | null>(null);
  const currentKey = session && workspaceId ? `${session.user.id}:${workspaceId}` : null;

  const refresh = useCallback(async (silent = false) => {
    const requestId = ++requestSequence.current;
    const key = session && workspaceId ? `${session.user.id}:${workspaceId}` : null;
    if (!session || !workspaceId) {
      if (requestId === requestSequence.current) {
        setData(emptyData);
        setDataKey(null);
        dataKeyRef.current = null;
        setEvents([]);
        setError(null);
        setLoading(false);
      }
      return;
    }
    if (dataKeyRef.current !== key) {
      dataKeyRef.current = key;
      setData(emptyData);
      setDataKey(key);
      setError(null);
      setEvents([]);
      eventCursor.current = 0;
    }
    if (!silent) setLoading(true);

    try {
      const workspace = await api.getWorkspace(session, workspaceId);
      const role = workspace.workspace.role;
      const canSeeAssets = role === "owner" || role === "editor" || role === "contributor";
      const canCurate = role === "owner" || role === "editor";
      if (requestId !== requestSequence.current) return;
      setData((current) => ({
        ...current,
        workspace: workspace.workspace,
        ...(!canSeeAssets ? { assets: [] } : {}),
        ...(!canCurate ? { jobs: [], plan: null } : {}),
      }));
      setError(null);
      await loadWorkspaceSections({
        assets: canSeeAssets ? api.listAssets(session, workspaceId).then((result) => result.assets) : Promise.resolve([]),
        jobs: canCurate ? api.jobs(session, workspaceId).then((result) => result.jobs) : Promise.resolve([]),
        plan: canCurate ? api.storyPlan(session, workspaceId).then((result) => result.plan) : Promise.resolve(null),
        deliverables: api.deliverables(session, workspaceId).then((result) => result.deliverables),
      }, (patch) => {
        if (requestId === requestSequence.current) setData((current) => ({ ...current, ...patch }));
      }, (cause) => {
        if (requestId === requestSequence.current) setError(cause instanceof Error ? cause.message : "No se pudo actualizar una sección del espacio.");
      });
    } catch (cause) {
      if (requestId === requestSequence.current) {
        setError(cause instanceof Error ? cause.message : "No se pudo cargar el espacio.");
      }
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [session, workspaceId]);

  useEffect(() => { void refresh(); }, [refresh]);

  const visibleData = dataKey === currentKey ? data : emptyData;
  const visibleLoading = loading || Boolean(currentKey && dataKey !== currentKey);
  const hasActiveJobs = visibleData.jobs.some((job) => job.status === "queued" || job.status === "running");
  const latestJobId = currentJob(visibleData.jobs)?.id ?? null;

  useEffect(() => {
    eventCursor.current = 0;
    setEvents([]);
  }, [latestJobId]);

  useEffect(() => {
    if (!session || !workspaceId || !latestJobId) return;
    let active = true;
    const loadEvents = async () => {
      try {
        const result = await api.jobEvents(session, workspaceId, latestJobId, eventCursor.current);
        if (!active || result.events.length === 0) return;
        eventCursor.current = result.events[result.events.length - 1]!.id;
        setEvents((current) => [...current, ...result.events]);
      } catch {
        // Job state is still available through the regular job refresh.
      }
    };
    void loadEvents();
    const timer = window.setInterval(() => { void loadEvents(); }, hasActiveJobs ? 2500 : 10000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [session, workspaceId, latestJobId, hasActiveJobs]);

  useEffect(() => {
    if (!hasActiveJobs && visibleData.workspace?.status !== "processing") return;
    let active = true;
    let timer: number;
    const poll = async () => {
      await refresh(true);
      if (active) timer = window.setTimeout(() => { void poll(); }, 3000);
    };
    timer = window.setTimeout(() => { void poll(); }, 3000);
    return () => { active = false; window.clearTimeout(timer); };
  }, [hasActiveJobs, visibleData.workspace?.status, refresh]);

  const requireSession = () => {
    if (!session || !workspaceId) throw new Error("Selecciona un espacio e inicia sesión para continuar.");
    return { session, workspaceId };
  };

  const uploadAsset = useCallback(
    async (
      file: File,
      note?: string,
      meta?: { originalName?: string; capturedAt?: string; location?: string; latitude?: number; longitude?: number },
    ) => {
      const context = requireSession();
      const result = await api.uploadAsset(context.session, context.workspaceId, file, note, meta);
      await refresh(true);
      return result.asset;
    },
    [session, workspaceId, refresh],
  );

  const createNote = useCallback(async (text: string, capturedAt?: string) => {
    const context = requireSession();
    const result = await api.createNote(context.session, context.workspaceId, text, capturedAt);
    await refresh(true);
    return result.asset;
  }, [session, workspaceId, refresh]);

  const startJob = useCallback(async (stage: "analysis" | "storyboard" | "render") => {
    const context = requireSession();
    const result = await api.startJob(context.session, context.workspaceId, stage);
    await refresh(true);
    return result.job;
  }, [session, workspaceId, refresh]);

  const saveStoryPlan = useCallback(async (body: Parameters<typeof api.updateStoryPlan>[2]) => {
    const context = requireSession();
    const result = await api.updateStoryPlan(context.session, context.workspaceId, body);
    setData((current) => ({ ...current, plan: result.plan }));
    return result.plan;
  }, [session, workspaceId]);

  const approveStoryPlan = useCallback(async () => {
    const context = requireSession();
    const result = await api.approveStoryPlan(context.session, context.workspaceId);
    await refresh(true);
    return result;
  }, [session, workspaceId, refresh]);

  const deleteAsset = useCallback(async (assetId: string) => {
    const context = requireSession();
    await api.deleteAsset(context.session, context.workspaceId, assetId);
    setData((current) => ({ ...current, assets: current.assets.filter((asset) => asset.id !== assetId) }));
  }, [session, workspaceId]);

  return {
    ...visibleData,
    events,
    loading: visibleLoading,
    error,
    hasActiveJobs,
    refresh,
    uploadAsset,
    createNote,
    startJob,
    saveStoryPlan,
    approveStoryPlan,
    deleteAsset,
  };
}
