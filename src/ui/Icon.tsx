const sources = import.meta.glob<string>("../../assets/lucide/*.svg", { query: "?raw", import: "default", eager: true });
const vector = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const custom: Record<string, string> = {
  "chevron-right": vector('<path d="m9 5 7 7-7 7"/>'), "chevron-left": vector('<path d="m15 5-7 7 7 7"/>'),
  "chevron-up": vector('<path d="m5 15 7-7 7 7"/>'), "chevron-down": vector('<path d="m5 9 7 7 7-7"/>'),
  plus: vector('<path d="M12 5v14M5 12h14"/>'), close: vector('<path d="m6 6 12 12M18 6 6 18"/>'),
  play: vector('<path d="m9 5 11 7-11 7z"/>'), pause: vector('<path d="M8 5v14M16 5v14"/>'),
  trash: vector('<path d="M3 6h18M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7M14 10v7"/>'),
  volume: sources["../../assets/lucide/volume-2.svg"], "volume-off": sources["../../assets/lucide/volume-x.svg"],
  alert: vector('<path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/>'),
};
export type IconName = "images" | "camera" | "users" | "user-plus" | "settings" | "chevron-right" | "chevron-left" | "chevron-up" | "chevron-down" | "upload" | "sparkles" | "lock" | "film" | "mic" | "image-plus" | "calendar" | "check" | "download" | "eye" | "link" | "heart" | "plus" | "close" | "play" | "pause" | "volume" | "volume-off" | "alert" | "trash";
/** Only trusted local SVGs and fixed vectors enter this map. */
export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return <span className={`ui-icon ${className}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: custom[name] ?? sources[`../../assets/lucide/${name}.svg`] ?? "" }} />;
}
