import type { Asset, Deliverable, Job, StoryPlan } from "./api";

export interface WorkspaceSections {
  assets: Asset[];
  jobs: Job[];
  plan: StoryPlan | null;
  deliverables: Deliverable[];
}

// A slow or failed story query must not hide completed jobs or their errors.
export async function loadWorkspaceSections(
  requests: { [K in keyof WorkspaceSections]: Promise<WorkspaceSections[K]> },
  publish: (patch: Partial<WorkspaceSections>) => void,
  onError: (error: unknown) => void,
): Promise<void> {
  await Promise.allSettled([
    requests.assets.then((assets) => publish({ assets })).catch(onError),
    requests.jobs.then((jobs) => publish({ jobs })).catch(onError),
    requests.plan.then((plan) => publish({ plan })).catch(onError),
    requests.deliverables.then((deliverables) => publish({ deliverables })).catch(onError),
  ]);
}

export function currentJob(jobs: Job[]): Job | null {
  const active = jobs.filter((job) => job.status === "running" || job.status === "queued");
  return active.find((job) => job.stage !== "drive_backup" && job.status === "running")
    ?? active.find((job) => job.stage !== "drive_backup")
    ?? active[0]
    ?? jobs[0]
    ?? null;
}
