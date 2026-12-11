# Memento frontend

Aplicación web para reunir recuerdos y convertirlos en historias compartidas.

## Desarrollo local

Requiere Node.js 22.12 o posterior.

1. Copia `.env.example` a `.env` y agrega las credenciales públicas de Supabase.
2. Instala dependencias con `npm install`.
3. Inicia la API del repo `memento-backend` en el puerto 3000 y su worker (`npm run worker`), o configura `WORKER_IN_PROCESS=true`.
4. Ejecuta `npm run dev` y abre `http://localhost:5173`.

Variables del frontend:

- `VITE_API_URL`: origen de la API Express, sin `/api` (por ejemplo, `http://localhost:3000`).
- `VITE_SUPABASE_URL`: URL del proyecto Supabase.
- `VITE_SUPABASE_ANON_KEY`: clave pública/anon de Supabase. Nunca uses aquí `SUPABASE_SERVICE_ROLE_KEY`.

La interfaz conecta autenticación Supabase, espacios, invitaciones, recuerdos, planes, procesos y entregables mediante `src/lib/api.ts`, `src/auth/AuthProvider.tsx`, `src/hooks/useWorkspaces.ts` y `src/hooks/useWorkspace.ts`. El flujo es: iniciar sesión → crear espacio → invitar → aportar → analizar → revisar → aprobar como owner → generar → visualizar/descargar.

Los espacios admiten modalidad abierta o evento en vivo. Para eventos en vivo, `settings.eventStartsAt`, `settings.eventEndsAt` y `settings.maxPhotosPerMember` controlan la ventana y el máximo por miembro. En móvil, el selector sugiere usar la cámara; el navegador no puede demostrar que la foto se tomó en vivo.

El owner puede conectar Google Drive desde la pestaña **Proceso** del espacio. La API respalda recuerdos originales, notas y entregables en una carpeta del owner; los archivos se verifican por tamaño y tipo. El collage generado es SVG de alta resolución, el video es MP4 y la Timeline se puede visualizar y descargar como JSON. Los estados de Drive se muestran por archivo y permiten reintentar el respaldo.

Para habilitar Drive en el backend, aplica las migraciones SQL y configura `DRIVE_CLIENT_ID`, `DRIVE_CLIENT_SECRET`, `DRIVE_REDIRECT_URI` y `DRIVE_TOKEN_ENCRYPTION_KEY`. La URL de retorno OAuth debe apuntar a `/api/drive/oauth/callback`; la llave de cifrado debe codificar 32 bytes. No coloques estas variables en el frontend.

Las fechas y ubicaciones están ocultas en la historia por defecto. Los ajustes `showDates` y `showLocations` se envían al backend para orientar la narración; `showDates` también controla la fecha expuesta en la Timeline.

El backend debe tener `CORS_ORIGIN=http://localhost:5173` y `APP_URL=http://localhost:5173` durante el desarrollo local.


## UI y comprobación visual

La marca compartida usa el original `logo.png`, conservado sin cambios. Las variantes de `public/assets/brand` eliminan su margen transparente y conservan colores y transparencia: WebP de 144 px (9.05 KB, un 96.6 % menos que los 265.38 KB originales), PNG de respaldo y favicons PNG de 32/48 px. `Brand` aplica el mismo símbolo en landing, acceso, navegación, carga y configuración; `index.html` declara los iconos de pestaña y Apple Touch de 180 px.

El acceso HTTP y los hooks permanecen separados de la presentación. Los componentes compartidos están en src/ui; Mis Mementos está en src/features/mementos; la landing y los formularios de acceso están en src/features/access. src/main.tsx importa las hojas de estilo en orden: fuente base, tokens, vistas, componentes estilos públicos y experience.css para movimiento y feedback. Las importaciones directas evitan depender de la resolución relativa de @import en PostCSS. Los SVG de la interfaz proceden de assets/lucide y conservan su licencia local.

Build: npm.cmd run build.

La revisión reproducible está en scripts/ui-review.cjs. Requiere Playwright y Chromium disponibles; si Playwright está instalado fuera de node_modules, define PLAYWRIGHT_MODULE con la ruta de ese módulo. El runner guarda capturas en output/playwright, carpeta ignorada por Git.

Para levantar una instancia aislada de revisión en PowerShell (valores públicos ficticios, nunca credenciales reales):

    $env:VITE_SUPABASE_URL = "https://memento-ui.supabase.co"
    $env:VITE_SUPABASE_ANON_KEY = "ui-review-public-key"
    $env:VITE_API_URL = "http://localhost:3000"
    npm.cmd run dev -- --port 5174 --bypass-lock

En otra terminal, con Playwright disponible:

    node scripts/ui-review.cjs

UI_REVIEW_URL permite cambiar el origen de revisión (por defecto http://localhost:5174). El runner intercepta API y Supabase; comprueba la UI, sus acciones y los cuerpos enviados sin modificar datos del servidor. Incluye 390/768/1440 px, roles, carga/vacío/error, reintento, foco/Escape, pestañas, creación, curaduría y acceso al entregable. La subida, OAuth, IA, render y Drive reales deben verificarse por separado contra un entorno configurado.


La landing presenta fotos de ejemplo, un collage animado que puede repetirse, video local bajo demanda y una línea de tiempo ilustrativa. Login y registro usan una composición fotográfica distinta; el dashboard conserva MemoryStack con cruz centrada y avatar circular. La paleta completa y un grano sutil se aplican mediante los tokens compartidos. Los formularios conservan un solo eje para etiquetas, campos y acciones. scripts/access-review.cjs comprueba las tres pantallas a 320/390/768/1440 px, alineación de controles y estados de registro, error y enlace de acceso con peticiones de autenticación interceptadas. Usa UI_REVIEW_URL=http://localhost:5174 al ejecutarlo con la instancia aislada anterior; su valor por defecto es http://localhost:5173.

scripts/experience-review.cjs verifica reproducción del MP4 local, fotos, collage, parallax, movimiento reducido y Foley. Ejecuta los tres runners con la instancia aislada anterior. Las fuentes y licencias de los medios están en LICENCIAS-Y-CREDITOS.md y public/assets/demo/sources.json. El clip de ocho segundos se sirve a 1280 px, sin audio ni autoplay, con preload=none y poster; ocupa 3.44 MB. Las fotos suman aproximadamente 551 KB.

Los formularios muestran errores junto al campo y toasts propios; registro pide confirmar la contraseña. Las acciones destructivas usan un diálogo de confirmación. Sonidos permite habilitar Foley y ajustar su volumen; ambas preferencias son persistentes. Por defecto no suena, y se silencia durante reproducción de medios o al ocultar la pestaña. Los avisos de éxito siguen las respuestas y transiciones reales de la API.

La compilación conserva un aviso de Vite por el chunk principal superior a 500 KB (aproximadamente 156 KB gzip); no bloquea el build. Las pruebas interceptadas no sustituyen la aceptación de servicios reales.
