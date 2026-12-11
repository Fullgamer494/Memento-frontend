# Skills candidatas para Codex

Las carpetas descargadas pertenecen a repositorios originales identificables, con revisión fijada en inventario.json. No están instaladas ni ejecutadas. El inventario distingue carpetas existentes de las no encontradas. Los hashes de archivos se registran en manifest-descargas.json.

## Prioridad recomendada
1. anthropics/skills — frontend-design: dirección visual y composición. Ajustar su uso a Figma, paleta y reglas del proyecto; no adoptar prohibiciones estéticas universales.
2. vercel-labs/agent-skills — web-design-guidelines: revisión de interacción y accesibilidad. Puede referenciar reglas externas: inspeccionar esas referencias también.
3. vercel-labs/agent-skills — react-best-practices: rendimiento; aplicar solo reglas compatibles con el stack real, no imponer Next.js a Vite.
4. vercel-labs/agent-skills — composition-patterns: composición y reutilización si la carpeta existe en la revisión descargada.
5. openai/skills — playwright: evidencia visual y recorridos reales; scripts requieren inspección y herramientas locales.
6. openai/skills — figma / figma-implement-design: usar si están disponibles en la revisión, con integración Figma autenticada.
7. anthropics/skills — webapp-testing: alternativa al flujo Playwright, evitar duplicar dos ejecutores.
8. anthropics/skills — canvas-design: solo para composiciones gráficas específicas, no define automáticamente UI React.
9. anthropics/skills — theme-factory: inspiración de temas; no debe sustituir la paleta Memento.
10. openai/skills — screenshot / playwright-interactive: opcionales según capacidades locales, no garantizadas en todo entorno.

## Revisión previa a activación
- Leer SKILL.md completo, scripts, dependencias y referencias, incluido contenido remoto indicado.
- Mantener licencias y avisos; algunos paquetes tienen términos por subcarpeta.
- Inspeccionar comandos de instalación, lectura de credenciales, escritura fuera del proyecto, red, hooks y permisos. El escaneo de palabras del inventario es solo una ayuda, no auditoría de seguridad.
- No ejecutar instaladores masivos ni comandos copiados de agregadores. No activar todas las skills simultáneamente.
- Copiar solo las seleccionadas a .agents/skills/<nombre>/, preservar recursos necesarios y ajustar compatibilidad de entorno de forma explícita.
- Comprobar que Codex las descubre; recargar la sesión si la versión lo requiere. AGENTS.md debe indicar cuándo usar cada flujo sin duplicar el contenido completo.
- Si modificas una skill, registrar el cambio respecto a upstream y versionarlo en el repositorio de destino.

## Fuentes para ampliar (no descargadas ni garantizadas)
- https://github.com/openai/skills
- https://github.com/anthropics/skills
- https://github.com/vercel-labs/agent-skills
- https://skills.sh/ — buscador, no certificación de seguridad.
- https://refero.design/mcp — integración y metodología, requiere comprobar acceso/plan.

Instalar una skill no da acceso automático a Figma o navegador: requiere herramienta y autorización del servicio.
