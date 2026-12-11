import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Brand, MainButton } from "../../ui/controls";
import { Icon } from "../../ui/Icon";
import { useFeedback } from "../../ui/Feedback";

const pictures = [
  { file: "beach-picnic.jpg", alt: "Amigos compartiendo música y un picnic en la playa", label: "Un día sin prisa" },
  { file: "laughing.jpg", alt: "Un grupo de amigas riendo juntas en el campo", label: "La risa de siempre" },
  { file: "friends.jpg", alt: "Amigos brindando y riendo alrededor de una mesa", label: "Una más y nos vamos" },
  { file: "bonfire.jpg", alt: "Amigos reunidos junto a una fogata en la playa", label: "Hasta que anochezca" },
];
export function Landing({ onLogin, onRegister }: { onLogin: () => void; onRegister: () => void }) {
  const root = useRef<HTMLElement>(null); const video = useRef<HTMLVideoElement>(null);
  const [replay, setReplay] = useState(0); const [playing, setPlaying] = useState(false);
  const { notify } = useFeedback();
  useEffect(() => {
    const node = root.current; if (!node) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)"); let frame = 0;
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add("is-revealed"); observer.unobserve(entry.target); } }), { threshold: .12 });
    node.querySelectorAll("[data-reveal]").forEach((element) => { element.classList.add("reveal-ready"); observer.observe(element); });
    const update = () => { frame = 0; node.style.setProperty("--parallax", reduced.matches ? "0px" : `${Math.min(scrollY, 1300) * .09}px`); };
    const scroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update(); addEventListener("scroll", scroll, { passive: true }); reduced.addEventListener("change", update);
    return () => { observer.disconnect(); removeEventListener("scroll", scroll); reduced.removeEventListener("change", update); cancelAnimationFrame(frame); };
  }, []);
  return <main className="welcome-page experience-landing" ref={root}>
    <header className="access-header"><Brand /><nav aria-label="Explorar Memento"><a href="#como-funciona">Cómo funciona</a><a href="#ejemplos">Ver ejemplos</a></nav><button className="functional-button functional-button-quiet" onClick={onLogin}>Entrar <Icon name="chevron-right" /></button></header>
    <section className="welcome-hero" aria-labelledby="welcome-title">
      <div className="welcome-copy"><p className="landing-intro">Para los que siempre dicen “pasa las fotos”.</p><h1 id="welcome-title">Tus recuerdos,<br />una sola historia.</h1><p>Ese viaje. Esa fiesta. Esa risa que nadie vio venir. Reúne las fotos, videos y voces de todos y dales un lugar al que volver.</p><div className="welcome-actions"><MainButton onClick={onRegister}>Crear un Memento</MainButton><button className="functional-text-button" onClick={onLogin}>Ya tengo una cuenta</button></div><span className="landing-note">Tú eliges qué se queda en la historia.</span></div>
      <div className="photo-playground" aria-label="Recuerdos de ejemplo"><div className="hero-photo-layer">{[pictures[1], pictures[2], pictures[0]].map((photo, index) => <figure className={`hero-photo hero-photo-${index}`} key={photo.file}><img src={`/assets/demo/${photo.file}`} alt={photo.alt} width={540} height={650} fetchPriority={index === 0 ? "high" : "auto"} /><figcaption>{photo.label}</figcaption></figure>)}<span className="photo-sticker"><Icon name="sparkles" />De todos, para todos.</span><span className="photo-loop" aria-hidden="true">✳</span></div><small>Imágenes de ejemplo</small></div>
    </section>
    <section className="landing-process" id="como-funciona" aria-label="Cómo funciona" data-reveal>
      <article><span><Icon name="image-plus" /></span><h2>Un espacio para empezar.</h2><p>Crea un Memento para tu viaje, evento o lo que quieras recordar.</p></article>
      <article><span><Icon name="users" /></span><h2>Muchas formas de verlo.</h2><p>Invita a tu grupo y reúne lo que cada persona capturó.</p></article>
      <article><span><Icon name="eye" /></span><h2>Tu toque, al final.</h2><p>Revisa la propuesta y aprueba la historia antes de generar los entregables.</p></article>
    </section>
    <section className="landing-collage-section" id="ejemplos">
      <div className="landing-section-copy" data-reveal><span className="section-category">El collage</span><h2>El carrete de todos.<br />Un recuerdo juntos.</h2><p>La foto perfecta, la movida y la que te hace reír cada vez. Hay momentos que se ven mejor uno al lado del otro.</p><button className="functional-button functional-button-light" onClick={() => setReplay((value) => value + 1)}>Volver a armar el ejemplo <Icon name="chevron-right" /></button></div>
      <div className="collage-demo" data-reveal><div className="demo-collage" key={replay}>{pictures.map((photo, index) => <img className={`collage-photo collage-photo-${index}`} style={{ "--photo-delay": `${index * 130}ms` } as CSSProperties} src={`/assets/demo/${photo.file}`} alt={photo.alt} key={photo.file} width={600} height={450} loading="lazy" />)}</div><div className="collage-demo-caption"><span>Un fin de semana juntos</span><small>Collage de ejemplo</small></div></div>
    </section>
    <section className="landing-video-section" data-reveal><div className="landing-section-copy"><span className="section-category">La historia en movimiento</span><h2>Hay recuerdos<br />que se bailan.</h2><p>Fotos, clips y voces pueden contar mucho más juntos. Tú revisas la propuesta; Memento prepara la historia para volver a verla.</p><span className="video-example-note">Video de ejemplo · sin audio</span></div><div className="landing-video-frame"><video ref={video} controls playsInline preload="none" poster="/assets/demo/video-poster.jpg" aria-label="Video de ejemplo: amigos bailando en la playa" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}><source src="/assets/demo/beach-story.mp4" type="video/mp4" />Tu navegador no puede reproducir este video.</video>{!playing && <button className="video-start" aria-label="Reproducir video de ejemplo" onClick={() => void video.current?.play().catch(() => notify("No pudimos reproducir el video. Inténtalo otra vez.", "error"))}><Icon name="play" /></button>}</div></section>
    <section className="landing-timeline-section" data-reveal><div><span className="section-category">La línea de tiempo</span><h2>Cada momento<br />encuentra su lugar.</h2><p>Recorre los capítulos con fotos, videos y voces. La historia sigue siendo de tu grupo.</p><small className="landing-note">Línea de tiempo de ejemplo</small></div><ol className="demo-timeline" aria-label="Línea de tiempo de ejemplo"><li><span className="timeline-swatch swatch-cyan"><Icon name="camera" /></span><div><h3>El plan era salir un rato</h3><p>Las primeras fotos del día.</p></div></li><li><span className="timeline-swatch swatch-yellow"><Icon name="mic" /></span><div><h3>“¿Se acuerdan de esto?”</h3><p>Las voces también son recuerdos.</p></div></li><li><span className="timeline-swatch swatch-coral"><Icon name="film" /></span><div><h3>Y se nos hizo de noche</h3><p>Un capítulo para volver.</p></div></li></ol></section>
    <section className="landing-final" data-reveal><Icon name="sparkles" /><h2>Que no se queden<br />en el chat.</h2><MainButton onClick={onRegister}>Empezar mi Memento</MainButton></section>
    <footer className="landing-footer"><Brand /><p>Recuerdos compartidos. Historias que se quedan.</p><details><summary>Créditos de los ejemplos</summary><p>Fotos de <a href="https://www.pexels.com/photo/a-group-of-friends-sitting-on-a-picnic-blanket-while-having-fun-7568999/" target="_blank" rel="noreferrer">Kampus Production</a>, <a href="https://www.pexels.com/photo/laughing-friends-having-fun-on-picnic-7150075/" target="_blank" rel="noreferrer">Ashford Marx</a>, <a href="https://www.pexels.com/photo/friends-enjoying-outdoor-picnic-with-beer-and-snacks-27177804/" target="_blank" rel="noreferrer">Helena Lopes</a> y <a href="https://www.pexels.com/photo/group-of-friends-sitting-in-front-of-fire-pit-7148995/" target="_blank" rel="noreferrer">Kindel Media</a>. <a href="https://www.pexels.com/video/group-of-friends-dancing-together-7566857/" target="_blank" rel="noreferrer">Video de Kampus Production</a> en Pexels. Material ilustrativo; no son archivos de usuarios.</p></details></footer>
  </main>;
}
