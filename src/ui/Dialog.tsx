import { useEffect, useRef, type ReactNode } from "react";

/** Native modal provides focus containment, inert background and Escape support. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    dialog?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = overflow;
      const target = previous?.isConnected ? previous : document.querySelector<HTMLElement>("#main-content");
      target?.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} className="functional-modal" aria-labelledby={title} onCancel={onClose} onClick={(event) => {
    if (event.target !== event.currentTarget) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) onClose();
  }}>{children}</dialog>;
}
