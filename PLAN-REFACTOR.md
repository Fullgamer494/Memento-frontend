# Plan de acción: rediseño del frontend existente de Memento

## 1. Punto de partida y protección del flujo
1. Abrir Memento/ y leer AGENTS.md, contrato y archivos existentes. Comprobar estado Git por repositorio y conservar cambios del usuario.
2. Inventariar stack, rutas, componentes, llamadas API, login, roles, privacidad, subida, procesamiento, curaduría y entrega. No rehacer la aplicación desde cero.
3. Ejecutar la app con sus instrucciones comprobadas. Registrar capturas iniciales y errores existentes. Pedir enlace Figma real si falta.
4. Relacionar pantalla/rol/estado con API real. Un rediseño debe conservar comportamiento aunque su presentación cambie considerablemente.

## 2. Curación de referencias
5. Abrir INDICE.html y escoger 8–12 referencias: 3 de productos similares, 3 de patrones de interfaz, 2 de dirección visual y 2 de movimiento/sonido.
6. Para cada captura accesible anotar patrón observado, adaptación específica, ruta destino y motivo. No copiar marca ni atribuir contenido a una pantalla no vista.
7. Priorizar web para estructura desktop; usar móvil como referencia para cámara, aportaciones y editor responsive. Evitar forzar una pantalla de teléfono dentro de toda la web.
8. Analizar Nara/Storynote para narrativa, GuestCam/Kululu para aportaciones, Canva/Unfold para composición y editores para preview y controles. Esta asignación es una recomendación de estudio, no una auditoría visual ya realizada.
9. En Figma distinguir elementos aprobados de propuestas. El contrato manda en permisos; la identidad Memento manda en marca; Refero/Mobbin aportan patrones.

## 3. Sistema visual
10. Usar la paleta #0C090D #E01A4F #F15946 #F9C22E #53B3CB con roles semánticos y neutros. No usar todos los acentos a la vez en cada componente.
11. Definir fuentes con español, escala, anchos de lectura, márgenes, espaciado, bordes, radios y tratamiento fotográfico. Valores tipográficos deben contrastarse con Figma.
12. Mantener una familia de iconos: Lucide recomendado como base; OpenMoji solo como ilustración/sticker ocasional. Evitar mezclar cinco estilos de trazo.
13. Escoger una base UI compatible con lo existente. shadcn/Radix o React Aria son opciones, no dependencias obligatorias acumulables.
14. Usar React Photo Album/Lightbox si resuelven galerías existentes; Uppy si encaja con endpoints y protocolos de subida; dnd-kit para curaduría con alternativa de botones. No importar servicios cloud no previstos en contrato.

## 4. Primera pantalla y componentes
15. Rediseñar una pantalla representativa de Mis Mementos o bóveda. Cubrir datos reales, vacíos, loading, errores y permisos en 390, 768 y 1440 px como puntos de revisión iniciales.
16. Revisar jerarquía, proximidad, alineación, contraste y densidad. Mostrar antes/después antes de propagar.
17. Extender tokens, layout, botones, formularios, tarjetas, gallery, uploader, dialogs y toasts. Evitar cambios masivos sin revisión de pantallas intermedias.
18. Refactorizar cada familia de rutas: acceso; panel; creación; aportes; análisis; curaduría; render; entrega. Preservar confirmación humana antes de generar.

## 5. Movimiento y sonido
19. Usar Motion como motor preferente si no existe otro que ya resuelva la app. No sumar GSAP, Lenis y Motion sin necesidad concreta.
20. Microinteracciones propuestas: botón 100–160 ms; drawer 180–240 ms; reordenamiento 180–280 ms; aparición de recuerdo 180–260 ms. Son valores de partida para revisar, no reglas universales.
21. Parallax moderado solo en bienvenida y lectura de historia terminada; sin parallax en formularios, curaduría densa o cámara. Reducir desplazamiento en móvil y desactivarlo con reduced-motion. Mantener scroll nativo en vistas operativas.
22. Limitar efectos decorativos: uno dominante por vista como máximo. Evitar cursor especial obligatorio, scroll bloqueado, partículas permanentes y fondos costosos detrás de galerías.
23. Aplicar FOLEY.md: sonidos optativos, breves y sincronizados con eventos verdaderos, sin duplicaciones ni competencia con video/voz.

## 6. Skills y evaluación
24. Revisar SKILLS.md y seleccionar inicialmente frontend-design, web-design-guidelines, react-best-practices y un flujo Playwright. Comprobar disponibilidad y licencias del commit descargado.
25. Incorporarlas al repo después de inspección y configurar AGENTS.md con cuándo utilizarlas. No instalar todo el archivo como si fuera código listo.
26. Probar teclado, foco, lectores/semántica, contraste AA aplicable, botones táctiles, zoom, reducción de movimiento y sonido silenciado.
27. Verificar roles, invitación, privacidad, límites, carga fallida, reintento, recarga y exportación. Success solo tras respuesta real. No borrar originales al excluir del montaje.
28. Revisar performance antes/después: tamaño de bundle, tamaños de imágenes, lazy loading, CLS, listeners y limpieza de efectos. Cargar editor pesado y recursos decorativos solo al entrar en su ruta.
29. Capturar evidencia por ruta y corregir regresiones. Consolidar decisiones en docs/diseno.md y referencias.md, no en muchos reportes temporales.
30. Integrar Deska tras estabilizar curaduría: revisar restricciones actuales y mantener compatibilidad del borrador. El panel con acciones puede requerir intercambio local al no permitir red; no prometer que Foley o libs pesadas funcionan allí sin verificar sandbox.

## Prompt de inicio para Codex

Lee AGENTS.md, el contrato y los documentos de diseño existentes. Usa este dossier como catálogo de opciones, no como orden de instalar todo. El frontend ya existe y buscamos una refactorización visual importante. Primero inspecciona código y ejecuta la app, identifica flujos y toma capturas iniciales. Estudia las referencias accesibles y Figma real; si algo no puede observarse, decláralo. Propón una dirección visual y selección mínima de componentes, movimiento, sonidos y skills revisadas. Explica qué patrón de qué recurso aplicarás en cada ruta. Implementa primero una pantalla representativa cuando apruebe la propuesta. Conserva contratos, permisos y comportamiento, y verifica en navegador móvil/escritorio. Consulta FOLEY.md antes de añadir sonido. No simules integraciones ni ejecutes scripts de skills sin leerlos.

## Aplicación del plan en la UI existente

- Sistema compartido en src/styles/tokens.css; estilos de vistas en product.css y componentes/layout en components.css. Plus Jakarta Sans conserva la familia existente. El acceso y los controles usan colores de texto contrastados; coral, cian y amarillo llevan texto oscuro.
- Se retiró la capa del prototipo anterior y se eliminaron declaraciones reemplazadas. La navegación se adapta de lateral a dock inferior sin ocultar la creación en móvil.
- Mis Mementos está separado en features/mementos/Dashboard.tsx. Agrupa por role, conserva apertura y creación mediante callbacks y cubre carga, vacío, error y reintento.
- ui/ centraliza iconos Lucide locales, marca, botón, campos, diálogo nativo y pestañas con teclado. El diálogo contiene el foco, bloquea el fondo y devuelve el foco al cerrar.
- La galería presenta los archivos de la API. Revisión conserva orden con botones, exclusión reversible, guardado y aprobación del owner. Entregables y Drive conservan sus operaciones existentes.
- Las comprobaciones automatizadas de scripts/ui-review.cjs usan respuestas interceptadas y cuentas ficticias solo en el navegador de prueba. No prueban credenciales, permisos de servidor, subida real, IA, render ni respaldo real. La aceptación contra servicios sigue requiriendo un entorno configurado.
- Se eligieron microinteracciones CSS breves con reduced-motion. Foley está integrado con @foleyjs/react, tema soft, activación voluntaria y volumen persistente. El movimiento decorativo usa CSS, IntersectionObserver y un listener de scroll pasivo con requestAnimationFrame; no se acumulan motores de animación.

### Patrones locales aplicados

| Material observado | Patrón | Aplicación |
|---|---|---|
| refs/refero.design - Signing up on Aboard.zip, pasos 2–5 | Formulario concentrado, controles etiquetados y error junto a la tarea | Acceso y diálogos de invitación/contexto |
| Mismo ZIP, paso 6 | Navegación persistente y secciones con estados vacíos explícitos | Mis Mementos: grupos por rol, vacío y recuperación |
| refs/refero.design 64d82940-af44-4bc1-ad29-5f6e347e47f2.jpg | Bloques amplios con texto y representación del producto | Bienvenida: promesa y familias de entregables |
| Capturas móviles de refs/ | Una tarea dominante y fotografía protagonista | Aportes y vistas previas con medios de la API; sin incorporar fotos de ejemplo al contenido |

Los nombres anteriores identifican archivos de Memento/refs; no implican acceso actual a los sitios enlazados del catálogo. Los demás recursos de INDICE.html se mantienen como opciones de consulta, no como funcionalidades implementadas.

### Identidad, medios y feedback compartido

- La landing utiliza fotos locales de ejemplo, composición fotográfica, collage con aparición escalonada y repetición, video con reproducción explícita y timeline ilustrativa. Los ejemplos están rotulados y no se mezclan con archivos del workspace. Las fuentes y la licencia están en LICENCIAS-Y-CREDITOS.md y public/assets/demo/sources.json.
- Amarillo y cian articulan las secciones públicas; coral conserva el banner de creación; rosa identifica acciones y cierre de la landing. Los colores saturados cian/coral/amarillo usan texto oscuro y rosa admite texto blanco. Un SVG de ruido añade grano sutil, sin interceptar eventos.
- Avatar y cruz usan medidas y centrado explícitos. La navegación usa chevrons; los estados conservan texto real sin puntos de conexión. Las pestañas, cards y vacíos comparten jerarquía y alineación.
- ValidatedForm cubre requeridos, correo, URL http(s), longitud, números y relación de fechas; Field asocia etiquetas, ayuda y errores. Registro añade confirmación de contraseña. El mínimo de ocho caracteres se exige al registrar, sin impedir acceso a cuentas existentes con otra longitud.
- FeedbackProvider centraliza toasts personalizados, confirmaciones y Foley. Los toasts funcionan también en la capa modal, se pausan con foco/hover y se cierran manualmente. Sonido inicialmente apagado, volumen persistente, mute durante medios y pestaña oculta. Los procesos solo notifican transiciones observadas a un estado terminal, con deduplicación por trabajo en sessionStorage.
- scripts/access-review.cjs y scripts/experience-review.cjs amplían la comprobación del producto existente: acceso 320–1440 px, fotos, video, collage, parallax, reduced-motion y preferencias de sonido. scripts/ui-review.cjs cubre validaciones, roles, acciones, foco y notificaciones de procesos con HTTP interceptado.

