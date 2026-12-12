import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { api, type Workspace } from "../lib/api";

export function useWorkspaces(session: Session | null) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(Boolean(session));
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session) {
      setWorkspaces([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const result = await api.workspaces(session);
      setWorkspaces(result.workspaces);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar los espacios.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => { void refresh(); }, [refresh]);

  const create = useCallback(async (input: Parameters<typeof api.createWorkspace>[1]) => {
    if (!session) throw new Error("Inicia sesión antes de crear un espacio.");
    const result = await api.createWorkspace(session, input);
    setWorkspaces((current) => [result.workspace, ...current]);
    return result.workspace;
  }, [session]);

  const acceptInvitation = useCallback(async (token: string) => {
    if (!session) throw new Error("Inicia sesión antes de aceptar una invitación.");
    const result = await api.acceptInvitation(session, token);
    await refresh();
    return result.workspaceId;
  }, [session, refresh]);

  const remove = useCallback(async (workspaceId: string) => {
    if (!session) throw new Error("Inicia sesión antes de eliminar un Memento.");
    await api.deleteWorkspace(session, workspaceId);
    setWorkspaces((current) => current.filter((item) => item.id !== workspaceId));
  }, [session]);

  return { workspaces, loading, error, refresh, create, remove, acceptInvitation };
}
