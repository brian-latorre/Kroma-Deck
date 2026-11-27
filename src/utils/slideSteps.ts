import { Deck, ProjectIdentity, Slide, StyleVariant } from '../types/presentation';

/**
 * Computes discrete progress checkpoints from 0% to 100% inclusive so step-by-step
 * always walks cleanly 0 -> step1 -> step2 -> ... -> 100 and can step back all the way to 0%
 * before navigating to the previous slide.
 */
export function getSlideStepCheckpoints(slide: Slide): number[] {
  switch (slide.layout) {
    case 'layered-architecture': {
      const count = Math.max(1, Math.min(3, slide.layers?.length ?? 3));
      if (count === 1) return [0, 100];
      if (count === 2) return [0, 50, 100];
      return [0, 33, 66, 100];
    }

    case 'code-memory': {
      const count = Math.max(1, slide.codeSteps?.length ?? 4);
      if (count <= 1) return [0, 100];
      const pts: number[] = [];
      for (let i = 0; i < count; i++) {
        pts.push(Math.round((i / (count - 1)) * 100));
      }
      return pts;
    }

    case 'git-topology':
      return [0, 25, 50, 75, 100];

    case 'open-flow': {
      const count = Math.max(1, Math.min(4, slide.stages?.length ?? 4));
      const pts: number[] = [0];
      for (let i = 1; i <= count; i++) {
        pts.push(Math.round((i / count) * 100));
      }
      return pts;
    }

    case 'custom-scene': {
      const elements = slide.elements ?? [];
      let maxSteps = 1;
      const customKeyframes = new Set<number>();

      for (const el of elements) {
        if (el.type === 'code-stepper' && el.steps && el.steps.length > maxSteps) {
          maxSteps = el.steps.length;
        }
        if (typeof el.revealStep === 'number' && el.revealStep > maxSteps) {
          maxSteps = el.revealStep;
        }
        if (el.type === 'svg-graphic' && el.svg) {
          const matches = el.svg.match(/data-step=["'](\d+)["']/g) ?? [];
          for (const m of matches) {
            const num = Number(m.replace(/\D/g, ''));
            if (Number.isFinite(num) && num > maxSteps) {
              maxSteps = num;
            }
          }
        }
        if (el.type === 'scene-3d' && Array.isArray(el.scene3d?.keyframes)) {
          for (const kf of el.scene3d.keyframes) {
            if (typeof kf.progress === 'number' && Number.isFinite(kf.progress)) {
              customKeyframes.add(Math.max(0, Math.min(100, Math.round(kf.progress))));
            }
          }
        }
      }

      if (customKeyframes.size >= 2 && maxSteps <= 1) {
        customKeyframes.add(0);
        customKeyframes.add(100);
        return Array.from(customKeyframes).sort((a, b) => a - b);
      }

      if (maxSteps <= 1) return [0, 100];
      const pts: number[] = [];
      for (let i = 0; i < maxSteps; i++) {
        pts.push(Math.round((i / (maxSteps - 1)) * 100));
      }
      return pts;
    }

    case 'closing-statement':
      return [0, 33, 66, 100];

    case 'cover-centered':
      return [0, 50, 100];

    case 'geometry-3d':
      return [0, 33, 66, 100];

    case 'video-stage':
      return [100];
  }
}

/**
 * Finds the nearest checkpoint index for the given progress value (0..100).
 */
export function getStepIndexForProgress(checkpoints: number[], progress: number): number {
  if (checkpoints.length <= 1) return 0;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < checkpoints.length; i++) {
    const d = Math.abs(checkpoints[i] - progress);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function slideHasVideo(slide: Slide): boolean {
  if (slide.layout === 'video-stage') return true;
  if (slide.layout === 'custom-scene') {
    return (slide.elements ?? []).some((el) => el.type === 'video');
  }
  return false;
}

/**
 * Sanitizes a slide before JSON export/copy by removing orphan properties belonging to
 * inactive layouts and omitting empty override maps.
 */
export function sanitizeSlideForExport(slide: Slide): Slide {
  const clean: Slide = {
    id: slide.id,
    layout: slide.layout,
    title: slide.title,
    subtitle: slide.subtitle,
    notes: slide.notes,
  };

  if (slide.animation) {
    clean.animation = { ...slide.animation };
  }

  if (slide.blockOffsets && Object.keys(slide.blockOffsets).length > 0) {
    clean.blockOffsets = slide.blockOffsets;
  }
  if (slide.theme) clean.theme = slide.theme;
  if (slide.variant) clean.variant = slide.variant;
  if (slide.identity) clean.identity = slide.identity;
  if (slide.elementStyles && Object.keys(slide.elementStyles).length > 0) {
    clean.elementStyles = slide.elementStyles;
  }
  if (slide.connectorOverrides && Object.keys(slide.connectorOverrides).length > 0) {
    clean.connectorOverrides = slide.connectorOverrides;
  }
  if (slide.backdrop && Object.keys(slide.backdrop).length > 0) {
    clean.backdrop = slide.backdrop;
  }
  if (slide.customTokens && Object.keys(slide.customTokens).length > 0) {
    clean.customTokens = slide.customTokens;
  }

  switch (slide.layout) {
    case 'cover-centered':
      if (slide.badge !== undefined) clean.badge = slide.badge;
      break;
    case 'layered-architecture':
      if (slide.layers) clean.layers = slide.layers;
      break;
    case 'code-memory':
      if (slide.codeFilename !== undefined) clean.codeFilename = slide.codeFilename;
      if (slide.codeSteps) {
        clean.codeSteps = slide.codeSteps.map((st) => ({
          ...st,
          line: st.line.trim() === 'b =' ? 'b = a' : st.line,
        }));
      }
      if (slide.codeDiagram) clean.codeDiagram = slide.codeDiagram;
      break;
    case 'git-topology':
      if (slide.gitData) clean.gitData = slide.gitData;
      break;
    case 'open-flow':
      if (slide.stages) clean.stages = slide.stages;
      break;
    case 'geometry-3d':
      if (slide.geometry3dData) clean.geometry3dData = slide.geometry3dData;
      break;
    case 'video-stage':
      if (slide.videoData) clean.videoData = slide.videoData;
      break;
    case 'closing-statement':
      if (slide.closingData) clean.closingData = slide.closingData;
      break;
    case 'custom-scene':
      if (slide.elements) clean.elements = slide.elements;
      break;
  }

  return clean;
}

export function sanitizeDeckForExport(deck: Deck): Deck {
  const clean: Deck = {
    id: deck.id,
    title: deck.title,
    subtitle: deck.subtitle,
    defaultVariant: deck.defaultVariant,
    defaultIdentity: deck.defaultIdentity,
    slides: deck.slides.map((s) => sanitizeSlideForExport(s)),
  };
  if (deck.defaultTheme) clean.defaultTheme = deck.defaultTheme;
  if (deck.courseId) clean.courseId = deck.courseId;
  if (deck.courseName) clean.courseName = deck.courseName;
  if (deck.customTokens && Object.keys(deck.customTokens).length > 0) {
    clean.customTokens = deck.customTokens;
  }
  return clean;
}

export function serializeSlideSchema(slide: Slide): string {
  return JSON.stringify(sanitizeSlideForExport(slide), null, 2);
}

function compactSlideForPrompt(slide: Slide): string {
  const cleanSlide = sanitizeSlideForExport(slide);
  return JSON.stringify(
    {
      ...cleanSlide,
      elements: cleanSlide.elements?.map((el) =>
        el.type === 'image' && el.imageSrc?.startsWith('data:') && el.imageSrc.length > 400
          ? { ...el, imageSrc: '<data-url-local-omitido>' }
          : el
      ),
    },
    null,
    2
  );
}

function buildAdaptiveDesignRules(variant: StyleVariant, identity: ProjectIdentity): string[] {
  return [
    '## 1. PRESUPUESTO COGNITIVO Y REDACCIÓN (ANTI-SATURACIÓN)',
    '- **1 sola idea central por diapositiva.** Si el tema contiene muchos conceptos o ramas, incluye primero una diapositiva de **mapa general** antes de desglosarlos.',
    '- **Densidad estricta en el lienzo:** entre **25 y 35 palabras visibles** en el cuerpo de cada diapositiva (límite duro absoluto: **50 palabras**, excluyendo el título principal).',
    '- **Bullets concisos:** máximo **3 bullets por bloque**, cada uno de **3 a 6 palabras**.',
    '- **Regla Split-Don’t-Compress:** si una idea no cabe holgada en 1920×1080 con aire visual, divídela en **2 diapositivas**; jamás reduzcas tipografía ni comprimas márgenes.',
    '- **Títulos causales o afirmativos:** el título debe enunciar la conclusión o relación causal (ej. "El caché L1 reduce la latencia en 10×"), nunca etiquetas vacías como "Introducción" o "Resumen".',
    '- **Cero duplicación y cero metatexto interno:** no repitas el mismo concepto en dos bloques del mismo slide ni escribas notas de diseño dentro del lienzo (nada de "Slide 2", "Ejemplo visual", "Aquí explicar...").',
    '- **Reparto de expositores:** cuando aplique distribución por expositor, colócalo ÚNICAMENTE al inicio de `notes` (ej. `Expositor: Nombre`), nunca sobre el lienzo.',
    '- **Código y Git:** **CERO bloques de código o diagramas de Git** a menos que el usuario los pida explícitamente. Si el usuario solicita código, cada línea debe tener **máximo 34 caracteres** para garantizar lectura nítida.',
    '',
    '## 2. DIRECCIÓN DE ARTE ADAPTATIVA, CAPAS Y TOKENS CSS (1920×1080)',
    `- **Contexto visual activo:** Variante \`${variant}\` · Identidad \`${identity}\`. Adapta la riqueza visual al tema en lugar de limitarte a un único estilo minimalista: combina portadas editoriales con panel dividido, retículas Bento de datos, roadmaps horizontales, matrices 2×2, marcos técnicos HUD o cierres atmosféricos sin repetir la misma composición en diapositivas consecutivas.`,
    '- **Atmósfera y fondo por slide (`slide.backdrop`):**',
    '  - `pattern`: `"inherit" | "dots" | "grid" | "isometric" | "diagonal" | "none"` (elige patrones geométricos o limpia el fondo en citas/cierres).',
    '  - `glow`: `"none" | "top-right" | "bottom-left" | "center" | "dual"` (halos ambientales derivados de `--accent` y `--accent-secondary`).',
    '  - `splitPanel`: `{ "side": "left"|"right"|"top", "ratio": 0.25..0.55, "tone": "surface"|"accent"|"contrast" }` (ideal para portadas asimétricas o splits editoriales).',
    '- **Superficies ricas (`containerStyle` en `text` y `container`):**',
    '  - Clásicas: `"open"`, `"outline"`, `"solid"`, `"default"`.',
    '  - Ricas: `"elevated"` (tarjeta con profundidad y borde sutil), `"glass"` (superficie translúcida limpia), `"gradient"` (degradado sutil derivado del acento), `"accent-bar"` (barra lateral de acento editorial), `"technical-frame"` (marco con esquinas HUD de ingeniería), `"pill"` (etiqueta/pastilla compacta).',
    '- **Estilo visual granular opcional (`element.visualStyle`):**',
    '  - `{ "background"?, "gradient"?, "borderColor"?, "borderWidth"?, "shadow"?: "none"|"soft"|"deep"|"glow", "textColor"?, "accentOverride"?, "fontWeight"?, "letterSpacing"?, "padding"? }`.',
    '- **Paleta semántica y `customTokens`:** usa por defecto `var(--bg-canvas)`, `var(--bg-surface)`, `var(--text-primary)`, `var(--text-secondary)`, `var(--accent)`, `var(--accent-secondary)`, `var(--accent-soft)`, `var(--border-strong)` y `var(--font-mono)` para heredar Claro/Oscuro. Si el tema justifica una paleta propia, defínela limpiamente mediante `customTokens: { bgCanvas?, bgSurface?, textPrimary?, accent?, accentSecondary? }` en el `Deck` o en un `Slide` específico (asegurando contraste WCAG AA).',
    '- **Disciplina de geometría y foco:** conserva ≥30% de aire negativo, ubica contenido dentro de `x: 96..1824`, `y: 210..980` (título principal en `y: 68..190`), tipografía `>= 18px`, cero solapamientos entre elementos hermanos (salvo capas con `isBackground: true`), y reserva `highlighted: true` para máximo 1–2 puntos focales (≤30% de los elementos).',
    '- **Reglas estrictas para `svg-graphic` (con soporte completo de `<defs>`):**',
    '  - Puedes usar `<defs>` con `<linearGradient>`, `<radialGradient>`, `<pattern>`, `<clipPath>`, `<mask>` y `<filter>` (`feGaussianBlur`, `feDropShadow`) apoyándote en `var(--accent)`, `var(--accent-secondary)`, `var(--bg-surface)` y `var(--text-primary)` (los IDs se aíslan automáticamente para pantalla y PDF).',
    '  - Mantén el lienzo base del SVG transparente (`fill="none"` en el fondo global), `viewBox="0 0 W H"` coincidiendo exactamente con `w` y `h`, `font-size` entre **16 y 24**, nodos circulares de 2 líneas con `r >= 58`, separación `>= 24px` entre texto y trazos, y grupos opcionales `<g data-step="1..N">`.',
    '',
    '## 3. NOTAS DEL EXPOSITOR (`notes` EN MARKDOWN)',
    '- Redacta en lenguaje **natural y formal listo para leer en voz alta** durante la exposición.',
    '- **Cero párrafos densos:** cada idea clave va en su propia línea o bullet corto para lectura rápida con la vista.',
    '- Estructura recomendada en `notes`:',
    '  - `Expositor: <Nombre>` (solo si hay reparto de expositores)',
    '  - `**Idea central:**` (1 oración directa)',
    '  - `**Puntos a explicar:**` (bullets breves y escaneables)',
    '  - `**Flujo práctico (solo si la lámina incluye demo/terminal):**` (pasos concretos si aplica)',
    '  - `**Pregunta probable / Cierre:**` (transición o respuesta anticipada)',
    '',
    '## 4. REGLAS DE NOTACIÓN MATEMÁTICA Y LATEX (USO EQUILIBRADO)',
    '- **Soporte nativo KaTeX:** la aplicación renderiza LaTeX nativamente mediante `$...$` (fórmulas en línea) y `$$...$$` (ecuaciones en bloque centradas) tanto en los textos de las diapositivas como en `notes`.',
    '- **Prohibido texto plano matemático crudo:** nunca escribas `P_1`, `x_i`, `x^2`, `O(n^2)` ni `sum(i=1..n)` fuera de delimitadores; envuélvelos siempre como `$P_1$`, `$x_i$`, `$x^2$`, `$O(n^2)$`.',
    '- **Escape obligatorio en JSON:** recuerda duplicar todas las barras invertidas dentro de cadenas JSON válidas (ej. `"\\\\frac{a}{b}"`, `"\\\\sum_{i=1}^{n}"`, `"\\\\alpha"`, `"\\\\rightarrow"`).',
    '- **Uso equilibrado y anti-saturación:** utiliza LaTeX únicamente cuando el tema requiera precisión matemática o algorítmica; no fuerces fórmulas en slides conceptuales. Límite en lienzo: máximo **1 ecuación protagonista en bloque (`$$...$$`) por diapositiva** más expresiones breves en línea (`$...$`). Traslada demostraciones largas o derivaciones paso a paso al campo `notes`.',
    '- **Diagramas SVG:** las etiquetas `<text>` dentro de `svg-graphic` **NO** procesan KaTeX. Si un diagrama requiere fórmulas o símbolos LaTeX, colócalos como elementos `type: "text"` independientes en `custom-scene` posicionados sobre o junto al `svg-graphic`.',
  ];
}

function buildJsonSchemaSection(scope: 'deck' | 'single-slide'): string[] {
  const rootLine =
    scope === 'deck'
      ? '- **Objeto raíz `Deck`:** `{ "id", "title", "subtitle", "defaultTheme": "dark"|"light", "defaultVariant", "defaultIdentity", "customTokens"?, "slides": Slide[] }`'
      : '- **Objeto raíz `Slide` (UNA sola diapositiva):** `{ "id", "layout": "custom-scene", "title", "subtitle", "notes", "animation", "backdrop"?, "customTokens"?, "elements": CustomSceneElement[] }`';

  return [
    '## 5. ESQUEMA JSON SOPORTADO POR KROMA DECK',
    rootLine,
    '- **Variantes (`defaultVariant`):** `standard`, `swiss-editorial`, `blueprint-cad`, `brutalist-terminal`, `zen-canvas`.',
    '- **Identidades (`defaultIdentity`):** `core-cs`, `git-github`, `python-core`, `distributed-systems`, `editorial-crimson`, `blueprint-cobalt`, `monochrome-ink`, `sage-botanical`, `ai-violet`, `rust-copper`, `solar-amber`, `quantum-indigo`.',
    '- **Layouts permitidos:**',
    '  - Recomendado principal: `custom-scene` (lienzo libre 1920×1080 con `elements[]`, `backdrop` y `visualStyle`).',
    '  - Estructurados opcionales: `cover-centered`, `open-flow` (`stages[]`), `layered-architecture` (`layers[]`), `closing-statement` (`closingData`).',
    '- **Atmósfera y tokens opcionales por slide:**',
    '  - `backdrop?: { pattern?: "inherit"|"dots"|"grid"|"isometric"|"diagonal"|"none", glow?: "none"|"top-right"|"bottom-left"|"center"|"dual", splitPanel?: { side: "left"|"right"|"top", ratio: number, tone: "surface"|"accent"|"contrast" } }`',
    '  - `customTokens?: { bgCanvas?: string, bgSurface?: string, textPrimary?: string, accent?: string, accentSecondary?: string }`',
    '- **Animación por slide:** `animation: { "playbackMode": "step-by-step"|"auto"|"loop", "durationSec": 0.6, "curve": "smooth"|"linear"|"spring"|"none", "loopActive": false, "pdfKeyframe": 100 }`.',
    '- **Elementos dentro de `layout: "custom-scene"` (`elements[]`):**',
    '  - Base común: `{ id, type, label?, x, y, w, h, rotation?, zIndex?, opacity?, borderRadius?, revealStep?, locked?, groupId?, isBackground?, visualStyle? }`',
    '  - `text` | `container`: `{ title?, content?, fontSize?, align?: "left"|"center"|"right", highlighted?, accentColor?, containerStyle?: "default"|"solid"|"outline"|"open"|"elevated"|"glass"|"gradient"|"accent-bar"|"technical-frame"|"pill", visualStyle?: { background?, gradient?, borderColor?, borderWidth?, shadow?: "none"|"soft"|"deep"|"glow", textColor?, accentOverride?, fontWeight?, letterSpacing?, padding? } }`',
    '  - `svg-graphic`: `{ svg, containerStyle?: "open"|"technical-frame"|"elevated"|"glass"|"outline", visualStyle? }` (soporta `<defs>` con gradientes, patrones y filtros)',
    '  - `image`: `{ imageSrc?, imageAlt?, imageFit?: "cover"|"contain", imageMask?: "rect"|"rounded"|"circle", crop?: { top, right, bottom, left }, imageZoom?: 1..3, imageOffsetX?: 0..100, imageOffsetY?: 0..100 }`',
    '  - `code-stepper` (solo si el usuario pide código): `{ filename, steps: [{ line, annotation }] }`',
    '  - `video`: `{ videoSourceType: "manim"|"url"|"local", videoSrc?, videoFps?: 30|60, manimCode?, manimQuality?: "low"|"medium"|"high" }`',
    '  - `scene-3d`: `{ scene3d: { camera: { distance, fov, pitch, yaw }, autoOrbit?, objects: [{ id, type: "cube"|"sphere"|"cylinder"|"axes"|"grid-plane"|"custom-mesh", position?, rotation?, scale?, opacity?, highlighted?, vertices?, edges?, labels? }], keyframes?: [{ progress: 0..100, objects, camera? }] } }`',
    '- **Limpieza estricta:** no incluyas propiedades huérfanas de otros layouts dentro de un slide.',
  ];
}

/**
 * Master prompt focused strictly on designing or refining ONE single Slide JSON object
 * (never a full Deck array, ready for "Pegar JSON slide").
 */
export function buildMasterSingleSlidePrompt(
  slide: Slide,
  variant: StyleVariant,
  identity: ProjectIdentity
): string {
  const compactSlideJson = compactSlideForPrompt(slide);
  return [
    `# PROMPT MAESTRO · SLIDE ÚNICO · KROMA DECK (1920×1080 · Variante: ${variant} · Identidad: ${identity})`,
    '',
    'Actúa como director de arte editorial y diseñador de presentaciones de alto nivel para Kroma Deck.',
    'Tu tarea es **crear o rediseñar ÚNICAMENTE UNA diapositiva (`Slide`)** con riqueza visual, jerarquía clara y cero saturación.',
    '',
    ...buildAdaptiveDesignRules(variant, identity),
    '',
    ...buildJsonSchemaSection('single-slide'),
    '',
    '## 6. FORMATO DE RESPUESTA (ESTRICTAMENTE UN SOLO SLIDE)',
    '- **NO generes un objeto `Deck`, NO envuelvas en `slides: [...]` y NO pidas índice de presentación.**',
    '- Devuelve ÚNICAMENTE un bloque ```json ... ``` con **un solo objeto `Slide` válido** listo para pegar en "Pegar JSON slide".',
    '',
    '## Instrucción específica para este slide (opcional):',
    '<DESCRIBE AQUÍ QUÉ QUIERES CREAR O MEJORAR EN ESTE SLIDE>',
    '',
    '## JSON actual del slide de referencia:',
    '```json',
    compactSlideJson,
    '```',
  ].join('\n');
}

/**
 * Alias preserved for full backward compatibility across App/AdminPanel/EditModeDrawer.
 */
export function buildAiSlideContextMarkdown(
  slide: Slide,
  variant: StyleVariant,
  identity: ProjectIdentity
): string {
  return buildMasterSingleSlidePrompt(slide, variant, identity);
}

/**
 * Generates a full-presentation AI prompt block so an external AI can generate or redesign
 * multiple slides (a complete Deck JSON ready for "Importar presentación (.json)").
 */
export function buildAiDeckContextMarkdown(
  deck: Deck,
  variant: StyleVariant,
  identity: ProjectIdentity
): string {
  const cleanDeck = sanitizeDeckForExport(deck);
  const compactDeckJson = JSON.stringify(
    {
      ...cleanDeck,
      slides: cleanDeck.slides.map((s) => ({
        ...s,
        elements: s.elements?.map((el) =>
          el.type === 'image' && el.imageSrc?.startsWith('data:') && el.imageSrc.length > 400
            ? { ...el, imageSrc: '<data-url-local-omitido>' }
            : el
        ),
      })),
    },
    null,
    2
  );

  return [
    `# Prompt Presentación Completa · Kroma Deck (1920×1080 · Variante: ${variant} · Identidad: ${identity})`,
    '',
    '## Objetivo',
    'Genera o rediseña una presentación completa en formato JSON `Deck` compatible con "Pegar / Reemplazar presentación (JSON)".',
    '',
    ...buildAdaptiveDesignRules(variant, identity),
    '',
    ...buildJsonSchemaSection('deck'),
    '',
    '## JSON actual de la presentación',
    '```json',
    compactDeckJson,
    '```',
  ].join('\n');
}

export type QuickAiActionType = 'improve-visual' | 'svg-3d' | 'deck-from-script';

/**
 * Generates a specialized, ready-to-paste prompt for common rapid AI authoring workflows.
 */
export function buildQuickAiPrompt(
  kind: QuickAiActionType,
  slide: Slide,
  deck: Deck,
  variant: StyleVariant,
  identity: ProjectIdentity
): string {
  if (kind === 'improve-visual') {
    return [
      buildMasterSingleSlidePrompt(slide, variant, identity),
      '',
      '## Tarea específica: Elevar calidad visual del slide',
      '- Convierte o refina este slide usando `layout: "custom-scene"`, eligiendo un `backdrop` adecuado y superficies ricas (`elevated`, `glass`, `gradient`, `accent-bar`, `technical-frame` o `pill`) con aire negativo y alineación precisa a 1920×1080.',
      '- Sintetiza el texto (25–35 palabras en cuerpo, máximo 50) y reserva `highlighted: true` para 1 solo foco principal.',
      '- Devuelve ÚNICAMENTE el bloque JSON del objeto `Slide` final.',
    ].join('\n');
  }

  if (kind === 'svg-3d') {
    return [
      buildMasterSingleSlidePrompt(slide, variant, identity),
      '',
      '## Tarea específica: Crear diagrama SVG con gradientes o Escena 3D',
      '- Agrega o mejora un elemento visual protagonista (`type: "svg-graphic"` con `<defs>` gradientes, fondo transparente y pasos `data-step="1..N"`, o `type: "scene-3d"` con `objects[]` y `keyframes[]` de 0 a 100) que explique el concepto de este slide.',
      '- Mantén todos los elementos dentro de 1920×1080 con márgenes ≥ 60px y variables CSS heredables.',
      '- Devuelve ÚNICAMENTE el bloque JSON del objeto `Slide` final.',
    ].join('\n');
  }

  return [
    buildMasterNewDeckPrompt(variant, identity),
    '',
    '## Nota adicional:',
    `Toma como referencia el estilo de la presentación "${deck.title}" si aporta coherencia, alternando composiciones ricas (Portada editorial asimétrica, Bento Grid de métricas, Roadmap horizontal, Matriz 2×2, Arquitectura con callouts y Cierre de alto impacto).`,
  ].join('\n');
}

function buildMasterRulesBody(variant: StyleVariant, identity: ProjectIdentity): string[] {
  return [
    `# PROMPT MAESTRO · KROMA DECK (Lienzo 1920×1080 · Variante activa: ${variant} · Identidad activa: ${identity})`,
    '',
    'Actúa como director de arte editorial y arquitecto de presentaciones técnicas/académicas/ejecutivas para Kroma Deck.',
    'Sigue TODAS las reglas siguientes de forma estricta e innegociable.',
    '',
    ...buildAdaptiveDesignRules(variant, identity),
    '',
    ...buildJsonSchemaSection('deck'),
    '',
    '## 6. PROTOCOLO OBLIGATORIO EN 2 PASOS',
    '- **PASO 1 (Arquitectura e Índice — NO generes JSON todavía):**',
    '  Analiza el tema o material del usuario y responde ÚNICAMENTE con una tabla Markdown con las columnas exactas:',
    '  `| N° | Título | Foco único | Estructura visual y superficies | Palabras estimadas | Qué va a Notas |`',
    '  Termina preguntando si apruebo la estructura o deseo ajustes antes de pasar al JSON.',
    '- **PASO 2 (Generación JSON — solo tras mi aprobación):**',
    '  Cuando apruebe el índice, entrega ÚNICAMENTE un bloque ```json ... ``` con el objeto `Deck` completo, válido y sin texto adicional ni propiedades huérfanas.',
  ];
}

/**
 * Master prompt to create a brand-new presentation from scratch without biasing the AI
 * with any slides from the currently open deck.
 */
export function buildMasterNewDeckPrompt(
  variant: StyleVariant,
  identity: ProjectIdentity
): string {
  return [
    ...buildMasterRulesBody(variant, identity),
    '',
    '## TEMA / CONTENIDO PARA CREAR LA NUEVA PRESENTACIÓN (DESDE CERO)',
    'A continuación te comparto el tema, audiencia o material base. Ejecuta primero el **PASO 1** (tabla índice):',
    '<PEGA AQUÍ TU TEMA, GUION O DOCUMENTO>',
  ].join('\n');
}

/**
 * Master prompt to audit, redesign, or iterate the ENTIRE active presentation,
 * appending the sanitized compact JSON of the current Deck.
 */
export function buildMasterIterateDeckPrompt(
  deck: Deck,
  variant: StyleVariant,
  identity: ProjectIdentity
): string {
  const cleanDeck = sanitizeDeckForExport(deck);
  const compactDeckJson = JSON.stringify(
    {
      ...cleanDeck,
      slides: cleanDeck.slides.map((s) => ({
        ...s,
        elements: s.elements?.map((el) =>
          el.type === 'image' && el.imageSrc?.startsWith('data:') && el.imageSrc.length > 400
            ? { ...el, imageSrc: '<data-url-local-omitido>' }
            : el
        ),
      })),
    },
    null,
    2
  );

  return [
    ...buildMasterRulesBody(variant, identity),
    '',
    '## MODO ITERACIÓN: PRESENTACIÓN ACTUAL A AUDITAR / REDISEÑAR',
    'Revisa la presentación actual adjunta debajo, detecta violaciones de densidad cognitiva, geometría 1920×1080, falta de variedad visual, SVGs o calidad de `notes`, y ejecuta primero el **PASO 1** (tabla índice propuesta con dirección visual enriquecida) esperando mi aprobación antes de devolver el JSON corregido en el **PASO 2**.',
    '',
    '### Cambios o enfoque deseado (opcional):',
    '<DESCRIBE AQUÍ QUÉ QUIERES MEJORAR O CAMBIAR>',
    '',
    '### JSON actual de la presentación activa:',
    '```json',
    compactDeckJson,
    '```',
  ].join('\n');
}


