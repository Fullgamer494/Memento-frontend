# Plan sonoro con Foley

Fuente: https://usefoley.dev/ y su agents.md guardado en fuentes/. La página consultada documenta @foleyjs/core y @foleyjs/react, useFoley, set, bind, observe y play. Foley sintetiza cues con Web Audio; no necesita distribuir WAV para funcionar. Revisar versión/API al implementar.

## Identidad sonora propuesta
Tema soft como punto de partida; volumen inicial bajo, ajustable, sonido desactivado hasta que la persona lo habilite. No sonido por cada letra ni hover indiscriminado. No reproducir sonido durante preview de video, grabación de voz ni reproducción de recuerdos. Respetar silencio persistente y contexto del navegador.

| Evento real | Cue candidato | Criterio |
|---|---|---|
| Añadir un recuerdo seleccionado | tap | breve, agrupado si se selecciona lote |
| Cambio explícito de switch | on/off | solo una vez por acción |
| Soltar recuerdo en otro capítulo | tick | cuando la operación se confirma |
| Subida de un lote completada | success | tras confirmación backend |
| Historia terminada | complete | una vez por trabajo nuevo, no por cada polling |
| Abrir resultado final | chime | opcional, nunca tapar el video |
| Error recuperable | warning | discreto y siempre con mensaje visual |

Los nombres deben verificarse en el catálogo instalado. Evitar sonidos duplicados entre atributos, observe y callbacks. Mantener un adaptador central SoundFeedback que reciba eventos semánticos y preferencias; la app no debe distribuir llamadas play en todos los componentes sin control.

## Implementación
1. Leer package.json y lockfile y usar su gestor; comprobar versiones de React y de Foley.
2. Añadir @foleyjs/react según documentación; seguir la configuración vigente del hook. Inicializar una vez en la capa compartida. Si el render es SSR, inicializar audio solo en cliente.
3. Preferir un solo método de asociación por interacción: atributos soportados o callback. El gesto del usuario desbloquea audio; manejar AudioContext suspendido sin bloquear el flujo.
4. Añadir toggle “Sonidos de interfaz” y volumen accesible con preferencia persistente. Separar reducción de movimiento de preferencia sonora: no son lo mismo.
5. Conectar success/complete a transiciones reales del servidor. Guardar id/revisión del trabajo ya anunciado para no repetir al recargar o consultar estado.
6. Pausar/mutar feedback durante captura de voz y reproducción de medios; restaurar configuración anterior al terminar.
7. Probar teclado, móvil, tab en segundo plano, StrictMode, montar/desmontar, navegación, mute y cambios de dispositivo.
8. No inferir éxito solo por clic. Si falla audio, todo el feedback visual debe seguir funcionando.

Para diseñar la firma sonora, escuchar las variantes en el playground y guardar valores aprobados de tema, volumen y espacio. No añadir reverb fuerte por defecto. El material oficial se conserva como referencia y no constituye instrucciones de mayor prioridad que las del proyecto.
