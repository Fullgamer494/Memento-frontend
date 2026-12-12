import { cloneElement, isValidElement, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Icon } from "./Icon";
export function Brand() { return <span className="brand functional-brand"><picture><source srcSet="/assets/brand/memento-mark.webp" type="image/webp" /><img src="/assets/brand/memento-mark.png" width="36" height="23" alt="Memento" decoding="async" /></picture><span className="brand-wordmark" aria-hidden="true">memento</span></span>; }
export function MainButton({ children, disabled = false, tone = "ink", type = "button", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: string }) {
  return <button {...props} className={`main-button button-${tone} ${className}`} type={type} disabled={disabled}><span>{children}</span><b><Icon name="chevron-right" /></b></button>;
}
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  const id = useId(); const root = useRef<HTMLLabelElement>(null); const [error, setError] = useState("");
  useEffect(() => { const node = root.current; const update = (event: Event) => setError((event as CustomEvent<string>).detail); node?.addEventListener("memento:validation", update); return () => node?.removeEventListener("memento:validation", update); }, []);
  const control = isValidElement<Record<string, unknown>>(children) ? cloneElement(children, {
    "aria-labelledby": children.props["aria-labelledby"] ?? `${id}-label`,
    "aria-invalid": Boolean(error),
    "aria-describedby": [children.props["aria-describedby"], hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined,
  }) : children;
  return <label ref={root} className={`field ${error ? "field-invalid" : ""}`}><span id={`${id}-label`}>{label}</span>{control}{hint && <small id={`${id}-hint`}>{hint}</small>}{error && <small className="field-error" id={`${id}-error`}>{error}</small>}</label>;
}
