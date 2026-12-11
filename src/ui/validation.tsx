import type { FormHTMLAttributes } from "react";
import { useFeedback } from "./Feedback";

export type FormControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
export function controlError(control: FormControl): string {
  if (control.disabled || !control.willValidate) return "";
  const value = control.value;
  if (control.required && !value.trim()) return "Completa este campo.";
  if (control instanceof HTMLInputElement && control.type === "email" && value && control.validity.typeMismatch) return "Escribe un correo válido, por ejemplo nombre@correo.com.";
  if (control instanceof HTMLInputElement && control.type === "url" && value) {
    try { if (!["http:", "https:"].includes(new URL(value).protocol)) return "Usa una dirección que empiece con https:// o http://."; } catch { return "Escribe una dirección web válida."; }
  }
  if ((control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) && value && control.minLength > 0 && value.length < control.minLength) return `Usa al menos ${control.minLength} caracteres.`;
  if ((control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) && control.maxLength > 0 && value.length > control.maxLength) return `Usa como máximo ${control.maxLength} caracteres.`;
  if (control instanceof HTMLInputElement && control.type === "number" && (!control.validity.valid || !Number.isFinite(control.valueAsNumber))) return `Elige un número entre ${control.min || "el mínimo"} y ${control.max || "el máximo"}.`;
  if (control instanceof HTMLInputElement && control.name === "passwordConfirmation" && value !== (control.form?.elements.namedItem("password") as HTMLInputElement | null)?.value) return "Las contraseñas no coinciden.";
  if (control instanceof HTMLInputElement && control.name === "eventEndsAt" && value) {
    const start = (control.form?.elements.namedItem("eventStartsAt") as HTMLInputElement | null)?.value;
    if (start && new Date(value).getTime() <= new Date(start).getTime()) return "El cierre debe ser después del inicio.";
  }
  if (!control.validity.valid) return control.validity.patternMismatch ? "Revisa el formato de este campo." : "Revisa el valor de este campo.";
  return "";
}
export function validateControl(control: FormControl) {
  const message = controlError(control);
  control.setAttribute("aria-invalid", message ? "true" : "false");
  control.dispatchEvent(new CustomEvent("memento:validation", { bubbles: true, detail: message }));
  return message;
}
export function ValidatedForm({ onSubmit, children, ...props }: FormHTMLAttributes<HTMLFormElement>) {
  const { notify } = useFeedback();
  const submit: NonNullable<FormHTMLAttributes<HTMLFormElement>["onSubmit"]> = (event) => {
    const controls = [...event.currentTarget.elements].filter((control): control is FormControl => control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement);
    let first: FormControl | undefined;
    for (const control of controls) if (validateControl(control) && !first) first = control;
    if (first) { event.preventDefault(); first.focus(); notify("Hay campos por revisar. Te llevamos al primero.", "warning"); return; }
    onSubmit?.(event);
  };
  return <form {...props} noValidate onSubmit={submit} onBlurCapture={(event) => { const node = event.target; if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement || node instanceof HTMLSelectElement) validateControl(node); }} onInputCapture={(event) => { const node = event.target; if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) { if (node.getAttribute("aria-invalid") === "true") queueMicrotask(() => { if (node.isConnected) validateControl(node); }); } }}>{children}</form>;
}

