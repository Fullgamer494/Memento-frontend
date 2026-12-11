import { useEffect, useRef, useState, type FormEvent } from "react";
import { Brand, Field, MainButton } from "../../ui/controls";
import { Icon } from "../../ui/Icon";
import { GoogleIcon } from "../../ui/GoogleIcon";
import { ValidatedForm, validateControl } from "../../ui/validation";
import { useFeedback } from "../../ui/Feedback";

interface Props {
  mode: "login" | "signup"; busy: boolean; magicSent: boolean; invited: boolean; error: string;
  name: string; email: string; password: string;
  onMode: (mode: "login" | "signup") => void; onName: (value: string) => void; onEmail: (value: string) => void; onPassword: (value: string) => void;
  onBack: () => void; onSubmit: (event: FormEvent) => void; onGoogle: () => void; onMagicLink: () => void; onReturn: () => void;
}
export function AuthScreen(props: Props) {
  const { mode, busy, magicSent, invited, error } = props;
  const [confirmation, setConfirmation] = useState(""); const email = useRef<HTMLInputElement>(null); const { notify } = useFeedback();
  useEffect(() => { setConfirmation(""); }, [mode]);
  const sendLink = () => { if (email.current && validateControl(email.current)) { email.current.focus(); notify("Escribe un correo válido para recibir tu enlace.", "warning"); return; } props.onMagicLink(); };
  return <main className="access-page">
    <header className="access-header"><Brand /><button className="access-back" onClick={props.onBack}><Icon name="chevron-left" />Inicio</button></header>
    <div className="access-shell" data-mode={mode}>
      <aside className="access-art" aria-label="Recuerdos compartidos"><div><span className="access-art-label">Un Memento empieza contigo</span><h2>Lo mejor del día<br />fue estar juntos.</h2></div><div className="access-photo"><img src="/assets/demo/laughing.jpg" alt="Amigas riendo juntas, imagen de ejemplo" width={400} height={520} /><span><Icon name="heart" /></span></div><p>Invita a tu grupo, reúnan sus recuerdos y denle forma a su historia.</p></aside>
      <section className="access-form-panel" aria-labelledby="access-title">
        <div className="access-form-intro"><p>{invited ? "Tu grupo te está esperando" : mode === "login" ? "Qué gusto tenerte de vuelta" : "Haz espacio para otra historia"}</p><h1 id="access-title">{magicSent ? "Revisa tu correo." : invited ? "Únete a tu grupo." : mode === "login" ? "Entra a tu espacio." : "Crea tu cuenta."}</h1></div>
        {magicSent ? <div className="access-email-sent" role="status"><Icon name="check" /><p>Confirma el acceso desde el correo que te enviamos y vuelve aquí. Si recibiste una invitación, se aceptará al entrar.</p><MainButton onClick={props.onReturn}>Volver al acceso</MainButton></div> : <>
          <div className="access-mode" role="group" aria-label="Tipo de acceso"><button type="button" disabled={busy} aria-pressed={mode === "login"} onClick={() => props.onMode("login")}>Iniciar sesión</button><button type="button" disabled={busy} aria-pressed={mode === "signup"} onClick={() => props.onMode("signup")}>Crear cuenta</button></div>
          <ValidatedForm className="access-form" onSubmit={props.onSubmit} aria-busy={busy}>
            {mode === "signup" && <Field label="Nombre"><input name="name" required maxLength={100} autoComplete="name" value={props.name} onChange={(event) => props.onName(event.target.value)} placeholder="Tu nombre" /></Field>}
            <Field label="Correo electrónico"><input ref={email} name="email" required type="email" maxLength={254} spellCheck={false} autoComplete="email" value={props.email} onChange={(event) => props.onEmail(event.target.value)} placeholder="nombre@correo.com" /></Field>
            <Field label="Contraseña" hint={mode === "signup" ? "Usa al menos 8 caracteres." : undefined}><input name="password" required type="password" minLength={mode === "signup" ? 8 : undefined} autoComplete={mode === "login" ? "current-password" : "new-password"} value={props.password} onChange={(event) => props.onPassword(event.target.value)} /></Field>
            {mode === "signup" && <Field label="Confirmar contraseña"><input name="passwordConfirmation" type="password" required minLength={8} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></Field>}
            {error && <p className="access-error">{error}</p>}
            <MainButton type="submit" disabled={busy}>{busy ? "Conectando…" : mode === "login" ? "Iniciar sesión" : "Crear cuenta"}</MainButton>
          </ValidatedForm>
          <div className="access-divider"><span>O continúa con</span></div>
          <button type="button" className="access-google" disabled={busy} onClick={props.onGoogle}><GoogleIcon /><span>Continuar con Google</span><Icon name="chevron-right" /></button>
          <button type="button" className="access-magic" disabled={busy} onClick={sendLink}>Recibir un enlace de acceso por correo</button>
        </>}
        {magicSent && error && <p className="access-error">{error}</p>}
      </section>
    </div>
  </main>;
}
