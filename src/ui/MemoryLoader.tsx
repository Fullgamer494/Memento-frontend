export function MemoryLoader({ compact = false, label = "Preparando recuerdos" }: { compact?: boolean; label?: string }) {
  return <div className={`memory-loader ${compact ? "is-compact" : ""}`} role="status" aria-label={label}><span /><span /><span /></div>;
}
