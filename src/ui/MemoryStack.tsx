import { Icon } from "./Icon";
export function MemoryStack({ className = "" }: { className?: string }) {
  return <span className={`memory-stack ${className}`} aria-hidden="true"><Icon name="images" /><span className="memory-stack-add"><Icon name="plus" /></span></span>;
}
