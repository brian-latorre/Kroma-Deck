import {
  CodeDiagramMeta,
  CustomSceneElement,
  DEFAULT_SLIDE_ANIMATION,
  Deck,
  Geometry3DData,
  GitTopologyData,
  PlaybackMode,
  Slide,
  SlideLayout,
  VideoStageData,
} from '../types/presentation';
import { DEFAULT_SCENE_3D_CONFIG } from '../components/Scene3DRenderer';
import { sanitizeDeckForExport } from '../utils/slideSteps';
import { DEFAULT_MANIM_SCENE_CODE } from '../utils/manimLibraryStorage';

export const DEFAULT_CODE_DIAGRAM: CodeDiagramMeta = {
  stackTitle: 'STACK FRAME',
  heapTitle: 'HEAP · PyObject',
  varRoleLabel: 'nombre',
  varAName: 'a',
  varBName: 'b',
  objectHeader: 'PyListObject @ 0x7F04A1C0',
  refCountLabel: 'ob_refcnt',
  typeLabel: 'ob_type',
  typeValue: '&PyList_Type',
  itemsLabel: 'ob_item[] (punteros a PyLongObject)',
  footerRule: 'activa mientras refcnt > 0',
};

export const DEFAULT_GIT_DATA: GitTopologyData = {
  mainLabel: 'main',
  featureLabel: 'feature/cache',
  commitLabels: ['C1', 'C2', 'F1', 'C3', 'F2', 'M1'],
  commitNotes: ['init', 'branch point', 'cache layer', 'hotfix', 'unit tests', 'merge HEAD'],
  phaseHints: [
    'Base estable sobre la línea principal',
    'Bifurcación limpia hacia feature/cache',
    'Desarrollo paralelo sin bloqueos entre ramas',
    'Integración mediante commit de merge preservando historial',
  ],
};

export const DEFAULT_GEOMETRY_3D: Geometry3DData = {
  eyebrow: 'ANIMACIÓN INTERNA · KEYFRAME PDF',
  caption:
    'La proyección 3D rota a velocidad orbital constante en vivo y se congela exactamente en el ángulo definido por pdfKeyframe al imprimir.',
  metricA: 'Proyección SVG determinista',
  metricB: 'Fidelidad exacta en exportación 16:9',
  solidType: 'icosahedron',
};

export const DEFAULT_VIDEO_STAGE: VideoStageData = {
  sourceType: 'manim',
  src: '',
  filename: 'vector_transform.mp4',
  caption: 'Escenario de Video / Manim · Carga un archivo MP4/WebM local, pega una URL o renderiza código Manim real.',
  showHeader: true,
  frameWidth: 1460,
  frameHeight: 660,
  loop: true,
  fps: 30,
  manimCode: DEFAULT_MANIM_SCENE_CODE,
  manimQuality: 'low',
  manimClipName: 'Transformación Vectorial',
};

export const DEFAULT_CUSTOM_SCENE_ELEMENTS: CustomSceneElement[] = [
  {
    id: 'custom-title',
    type: 'text',
    label: 'Encabezado Libre',
    x: 116,
    y: 84,
    w: 1380,
    h: 150,
    title: 'Escena Libre · Arreglo Contiguo en Memoria',
    content:
      'Compone texto libre, bloques de código paso a paso y gráficos SVG que heredan los tokens del tema activo.',
    fontSize: 54,
    align: 'left',
  },
  {
    id: 'custom-code',
    type: 'code-stepper',
    label: 'Código Paso a Paso',
    x: 116,
    y: 280,
    w: 760,
    h: 500,
    filename: 'ring_buffer.ts',
    steps: [
      { line: 'const buf = new Int32Array(4);', annotation: 'Reserva 4 slots contiguos de 32 bits.' },
      { line: 'buf[0] = 14; buf[1] = 28;', annotation: 'Escribe en los dos primeros desplazamientos O(1).' },
      { line: 'buf[2] = 42; buf[3] = 56;', annotation: 'Completa la línea de caché sin saltos de puntero.' },
    ],
  },
  {
    id: 'custom-svg',
    type: 'svg-graphic',
    label: 'Gráfico SVG Memoria',
    x: 924,
    y: 280,
    w: 880,
    h: 500,
    containerStyle: 'open',
    svg: `<svg viewBox="0 0 820 420" xmlns="http://www.w3.org/2000/svg">
  <text x="24" y="42" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)" font-weight="600">CONTIGUOUS MEMORY · 16 BYTES</text>
  <g data-step="1">
    <rect x="24" y="76" width="176" height="148" rx="6" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="112" y="114" text-anchor="middle" fill="var(--text-secondary)" font-size="16" font-family="var(--font-mono)">0x00 · [0]</text>
    <text x="112" y="176" text-anchor="middle" fill="var(--accent)" font-size="44" font-family="var(--font-mono)" font-weight="700">14</text>
  </g>
  <g data-step="2">
    <rect x="220" y="76" width="176" height="148" rx="6" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="308" y="114" text-anchor="middle" fill="var(--text-secondary)" font-size="16" font-family="var(--font-mono)">0x04 · [1]</text>
    <text x="308" y="176" text-anchor="middle" fill="var(--text-primary)" font-size="44" font-family="var(--font-mono)" font-weight="700">28</text>
  </g>
  <g data-step="3">
    <rect x="416" y="76" width="176" height="148" rx="6" fill="var(--bg-surface)" stroke="var(--accent-secondary)" stroke-width="2.5"/>
    <text x="504" y="114" text-anchor="middle" fill="var(--text-secondary)" font-size="16" font-family="var(--font-mono)">0x08 · [2]</text>
    <text x="504" y="176" text-anchor="middle" fill="var(--text-primary)" font-size="44" font-family="var(--font-mono)" font-weight="700">42</text>
    <rect x="612" y="76" width="176" height="148" rx="6" fill="var(--bg-surface)" stroke="var(--accent-secondary)" stroke-width="2.5"/>
    <text x="700" y="114" text-anchor="middle" fill="var(--text-secondary)" font-size="16" font-family="var(--font-mono)">0x0C · [3]</text>
    <text x="700" y="176" text-anchor="middle" fill="var(--accent-secondary)" font-size="44" font-family="var(--font-mono)" font-weight="700">56</text>
  </g>
  <line x1="24" y1="286" x2="788" y2="286" stroke="var(--border-strong)" stroke-width="2" stroke-dasharray="8 8"/>
  <text x="24" y="336" fill="var(--text-secondary)" font-size="22" font-family="var(--font-mono)">addr(i) = base + i × sizeof(Int32)  →  O(1)</text>
</svg>`,
  },
  {
    id: 'custom-callout',
    type: 'container',
    label: 'Nota Destacada',
    x: 116,
    y: 830,
    w: 1688,
    h: 146,
    title: 'Escena 100% componible',
    content:
      'Todos los elementos son arrastrables y editables en Modo Edición o reemplazables mediante JSON de un solo slide.',
    highlighted: true,
    containerStyle: 'solid',
    fontSize: 28,
  },
];

export function createInitialDecks(): Deck[] {
  return [
    {
      id: 'deck-core-architecture',
      title: 'Ingeniería de Software & Sistemas',
      subtitle: 'Arquitectura visual, memoria de ejecución y topología Git',
      defaultTheme: 'dark',
      defaultVariant: 'standard',
      defaultIdentity: 'core-cs',
      courseId: 'course-sistemas',
      courseName: 'Sistemas y Arquitectura',
      slides: [
        {
          id: 'slide-1-cover',
          layout: 'cover-centered',
          title: 'Sistemas de Diseño Deterministas',
          subtitle:
            'Separación estricta entre estructura semántica, estética conmutable y estado en vivo.',
          badge: 'Core CS · Sesión Técnica',
          animation: {
            ...DEFAULT_SLIDE_ANIMATION,
            playbackMode: 'auto',
          },
          notes: `### Apertura de la sesión
- Presentar el objetivo: demostrar cómo una arquitectura de **3 capas** elimina inconsistencias visuales en presentaciones técnicas.
- Cambiar las **5 variantes** desde *Modo Edición* para mostrar la misma información sin remaquetar.
- Hacer **doble clic** sobre cualquier título en este panel para editar en vivo.`,
        },
        {
          id: 'slide-2-layers',
          layout: 'layered-architecture',
          title: 'Separación estricta en tres capas',
          subtitle:
            'Cada estrato gobierna una sola responsabilidad; modificar una variante nunca rompe el contraste.',
          animation: {
            ...DEFAULT_SLIDE_ANIMATION,
            playbackMode: 'step-by-step',
            durationSec: 0.55,
          },
          layers: [
            {
              id: 'layer-1',
              tag: 'CAPA 01',
              title: 'Base Inmutable',
              description:
                'Tokens semánticos 60-30-10 con paridad estricta Claro/Oscuro y contraste WCAG AA garantizado.',
              highlighted: true,
            },
            {
              id: 'layer-2',
              tag: 'CAPA 02',
              title: 'Variantes de Estilo',
              description:
                'Tipografía, patrón de retícula y radio geométrico intercambiables en tiempo real sobre la misma estructura.',
              highlighted: false,
            },
            {
              id: 'layer-3',
              tag: 'CAPA 03',
              title: 'Identidad de Proyecto',
              description:
                'Presupuesto máximo del 10% reservado exclusivamente al color de acento para jerarquía y foco activo.',
              highlighted: false,
            },
          ],
          notes: `### Puntos clave — Arquitectura (Paso a paso)
- Inicia siempre en la **Capa 1**; presiona **Siguiente** o **→** para revelar cada estrato uno por uno.
- En *Modo Edición* puedes arrastrar cualquier bloque o ajustar los extremos de cada conector SVG directamente sobre el lienzo.`,
        },
        {
          id: 'slide-3-code-memory',
          layout: 'code-memory',
          title: 'Referencias mutables en el Heap',
          subtitle:
            'Las variables en Python actúan como punteros nombrados en el Stack hacia un único PyObject compartido.',
          animation: {
            ...DEFAULT_SLIDE_ANIMATION,
            playbackMode: 'step-by-step',
            durationSec: 0.45,
          },
          codeFilename: 'heap_aliasing.py',
          codeDiagram: { ...DEFAULT_CODE_DIAGRAM },
          codeSteps: [
            {
              line: 'a = [10, 20]',
              caption: 'Se asigna un PyListObject en el Heap y el nombre «a» toma la referencia.',
              refCount: 1,
              hasPointerA: true,
              hasPointerB: false,
              values: ['10', '20'],
            },
            {
              line: 'b = a',
              caption: 'No se clona la lista: «b» enlaza la misma dirección y ob_refcnt sube a 2.',
              refCount: 2,
              hasPointerA: true,
              hasPointerB: true,
              values: ['10', '20'],
            },
            {
              line: 'b.append(30)',
              caption: 'La mutación in-place altera el bloque compartido; «a» observa el tercer slot.',
              refCount: 2,
              hasPointerA: true,
              hasPointerB: true,
              values: ['10', '20', '30'],
            },
            {
              line: 'del a',
              caption: 'Se elimina el vínculo «a» del Stack; el objeto persiste mientras ob_refcnt > 0.',
              refCount: 1,
              hasPointerA: false,
              hasPointerB: true,
              values: ['10', '20', '30'],
            },
          ],
          notes: `### Demostración paso a paso
- Comienza en **Línea 1 / 4**; cada pulsación de **Siguiente** o **→** ejecuta la siguiente línea y actualiza \`ob_refcnt\` en el Heap.
- En **Modo Edición** selecciona las flechas ortogonales y arrastra sus tiradores circulares en el lienzo.`,
        },
        {
          id: 'slide-4-git',
          layout: 'git-topology',
          title: 'Divergencia e integración en el grafo',
          subtitle:
            'Aislamiento de cambios en una rama paralela e integración segura preservando el historial completo.',
          animation: {
            ...DEFAULT_SLIDE_ANIMATION,
            playbackMode: 'auto',
          },
          gitData: {
            ...DEFAULT_GIT_DATA,
            commitLabels: [...DEFAULT_GIT_DATA.commitLabels],
            commitNotes: [...DEFAULT_GIT_DATA.commitNotes],
            phaseHints: [...DEFAULT_GIT_DATA.phaseHints],
          },
          notes: `### Control Frame-by-Frame (1%)
- **0% – 24%:** commits base \`C1\` y \`C2\` sobre \`main\`.
- **25% – 52%:** bifurcación limpia hacia \`feature/cache\`.
- **53% – 76%:** evolución paralela (\`C3\` en \`main\` y \`F2\` en \`feature/cache\`).
- **77% – 100%:** integración hacia \`M1\` conservando ambos padres.`,
        },
        {
          id: 'slide-5-flow',
          layout: 'open-flow',
          title: 'Ciclo de entrega determinista',
          subtitle:
            'Cuatro fases secuenciales sin contenedores rígidos; la tercera concentra la garantía de calidad.',
          animation: {
            ...DEFAULT_SLIDE_ANIMATION,
            playbackMode: 'auto',
          },
          stages: [
            {
              number: '01',
              title: 'Especificación',
              description: 'Invariantes del dominio, contratos tipados y métricas de rendimiento.',
              highlighted: false,
            },
            {
              number: '02',
              title: 'Construcción',
              description: 'Componentes puros desacoplados del tema y del estado persistido.',
              highlighted: false,
            },
            {
              number: '03',
              title: 'Verificación',
              description: 'Auditoría de contraste, límites geométricos y pruebas bajo carga real.',
              highlighted: true,
            },
            {
              number: '04',
              title: 'Operación',
              description: 'Despliegue progresivo con observabilidad limpia y reversión en segundos.',
              highlighted: false,
            },
          ],
          notes: `### Flujo de 4 etapas
- Enfatizar la etapa **03 (Verificación)** destacada en \`--accent\`.
- Selecciona cualquier etapa o flecha en **Modo Edición** para personalizar estilo o resaltado.`,
        },
        {
          id: 'slide-6-geometry-3d',
          layout: 'geometry-3d',
          title: 'Geometría 3D en tiempo real y Keyframe',
          subtitle:
            'Rotación orbital continua desde el primer milisegundo con fotograma exacto configurable para exportación PDF.',
          animation: {
            playbackMode: 'loop',
            durationSec: 5.0,
            curve: 'smooth',
            loopActive: true,
            pdfKeyframe: 38,
          },
          geometry3dData: { ...DEFAULT_GEOMETRY_3D },
          notes: `### Validación de bucle orbital y Keyframe PDF
- En modo **Bucle continuo**, el poliedro rota a velocidad orbital constante sin saltos de entrada.
- Ajusta el deslizador de \`pdfKeyframe\` o pulsa **Previsualizar Frame PDF** en *Modo Edición* para inspeccionar el ángulo exacto de impresión.`,
        },
        {
          id: 'slide-7-video-manim',
          layout: 'video-stage',
          title: 'Escenario de Video Limpio · Manim',
          subtitle:
            'Proyección 100% libre de controles invasivos con control desacoplado y paso frame-by-frame desde el panel izquierdo.',
          animation: {
            ...DEFAULT_SLIDE_ANIMATION,
            playbackMode: 'auto',
          },
          videoData: { ...DEFAULT_VIDEO_STAGE },
          notes: `### Control desacoplado de Video (Manim / MP4)
- Haz **clic dentro del video** para activar foco exclusivo: \`Espacio\` pausa/reproduce, \`.\` / \`,\` avanza/retrocede 1 frame, \`↑\`/\`↓\` volumen, \`F\` pantalla completa solo video y \`Shift + Rueda\` scrubbing temporal.
- La rueda del ratón **sin Shift** jamás altera la reproducción del video. Pulsa \`Esc\` o haz clic fuera para devolver el foco a las diapositivas.`,
        },
      ],
    },
    {
      id: 'deck-distributed-systems',
      title: 'Sistemas Distribuidos & Consenso',
      subtitle: 'Replicación, tolerancia a particiones y cierre arquitectónico',
      defaultTheme: 'dark',
      defaultVariant: 'blueprint-cad',
      defaultIdentity: 'distributed-systems',
      courseId: 'course-sistemas',
      courseName: 'Sistemas y Arquitectura',
      slides: [
        {
          id: 'dist-1-cover-3d',
          layout: 'geometry-3d',
          title: 'Consenso bajo Particiones de Red',
          subtitle:
            'Topología de quórum simétrico para mantener consistencia linealizable ante fallos parciales.',
          animation: {
            playbackMode: 'loop',
            durationSec: 5.0,
            curve: 'smooth',
            loopActive: true,
            pdfKeyframe: 62,
          },
          geometry3dData: {
            eyebrow: 'DISTRIBUTED SYSTEMS · MÓDULO 04',
            caption:
              'Malla octaedro-cubo proyectada en SVG con rotación orbital constante en vivo y ángulo fijo para PDF.',
            metricA: 'Quórum N/2 + 1 determinista',
            metricB: 'Tolerancia ante f < N/2 fallos',
            solidType: 'octa-cube',
          },
          notes: `### Portada 3D — Sistemas Distribuidos
- Variante \`blueprint-cad\` e identidad \`distributed-systems\` (#10B981).
- Incluye geometría 3D en bucle continuo con \`pdfKeyframe\` fijado en **62%**.`,
        },
        {
          id: 'dist-2-layers',
          layout: 'layered-architecture',
          title: 'Anatomía de un nodo replicado',
          subtitle:
            'El registro replicado garantiza orden global antes de aplicar cambios sobre la máquina de estados.',
          animation: {
            ...DEFAULT_SLIDE_ANIMATION,
            playbackMode: 'step-by-step',
            durationSec: 0.55,
          },
          layers: [
            {
              id: 'd-layer-1',
              tag: 'NÚCLEO',
              title: 'Bitácora Replicada (WAL)',
              description:
                'Persistencia secuencial inmutable replicada por quórum antes de confirmar al cliente.',
              highlighted: true,
            },
            {
              id: 'd-layer-2',
              tag: 'PROTOCOLO',
              title: 'Elección y Latidos Raft',
              description:
                'Términos monotónicos y temporizadores aleatorios para evitar empates tras fallos del líder.',
              highlighted: false,
            },
            {
              id: 'd-layer-3',
              tag: 'APLICACIÓN',
              title: 'Máquina de Estados',
              description:
                'Ejecución determinista que converge al mismo estado en cada réplica saludable.',
              highlighted: false,
            },
          ],
          notes: `### Notas — Nodo replicado (Paso a paso)
- Avanza con **Siguiente** o **→** para revelar cada capa secuencialmente.`,
        },
        {
          id: 'dist-3-flow',
          layout: 'open-flow',
          title: 'Camino crítico de una escritura',
          subtitle:
            'Una operación solo se confirma al cliente tras alcanzar mayoría física en disco.',
          animation: {
            ...DEFAULT_SLIDE_ANIMATION,
            playbackMode: 'auto',
          },
          stages: [
            {
              number: '01',
              title: 'Recepción',
              description: 'El líder valida el mandato vigente y anexa la entrada localmente.',
              highlighted: false,
            },
            {
              number: '02',
              title: 'Difusión',
              description: 'Envío paralelo de AppendEntries hacia todos los seguidores activos.',
              highlighted: false,
            },
            {
              number: '03',
              title: 'Quórum',
              description: 'Confirmación de N/2 + 1 nodos; el índice pasa a estado comprometido.',
              highlighted: true,
            },
            {
              number: '04',
              title: 'Respuesta',
              description: 'Aplicación determinista local y retorno de confirmación al cliente.',
              highlighted: false,
            },
          ],
          notes: `### Punto de atención
- Destacar que el paso **03 (Quórum)** define el límite inferior de latencia en el clúster.`,
        },
        {
          id: 'dist-4-closing',
          layout: 'closing-statement',
          title: 'Cierre de arquitectura',
          subtitle: 'Principios operativos para producción',
          animation: {
            ...DEFAULT_SLIDE_ANIMATION,
            playbackMode: 'auto',
          },
          closingData: {
            eyebrow: 'SÍNTESIS FINAL',
            statement: 'Diseña cada contrato asumiendo latencia variable y fallos parciales.',
            takeaways: [
              'Idempotencia obligatoria en toda mutación de red',
              'Quórum explícito sobre consenso implícito',
              'Observabilidad determinista en cada transición',
            ],
            reference: 'Lectura complementaria · Ongaro & Ousterhout (Raft, USENIX ATC)',
          },
          notes: `### Variedad de cierre
- Este slide utiliza el layout **Cierre Editorial** para cerrar con una síntesis memorable.`,
        },
      ],
    },
  ];
}

function defaultPlaybackModeForLayout(layout: SlideLayout): PlaybackMode {
  if (layout === 'code-memory' || layout === 'layered-architecture') return 'step-by-step';
  if (layout === 'geometry-3d') return 'loop';
  return 'auto';
}

export function hydrateSlide(slide: Slide): Slide {
  const layout: SlideLayout = slide.layout ?? 'cover-centered';
  const rawAnim = slide.animation;
  const resolvedMode: PlaybackMode =
    rawAnim?.playbackMode === 'step-by-step' ||
    rawAnim?.playbackMode === 'auto' ||
    rawAnim?.playbackMode === 'loop'
      ? rawAnim.playbackMode
      : rawAnim?.loopActive
        ? 'loop'
        : defaultPlaybackModeForLayout(layout);

  const next: Slide = {
    ...slide,
    id: slide.id || `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    layout,
    title: slide.title ?? '',
    subtitle: slide.subtitle ?? '',
    notes: slide.notes ?? '',
    animation: {
      ...DEFAULT_SLIDE_ANIMATION,
      ...(rawAnim ?? {}),
      playbackMode: resolvedMode,
      loopActive: resolvedMode === 'loop',
    },
  };

  if (next.layout === 'code-memory') {
    next.codeDiagram = {
      ...DEFAULT_CODE_DIAGRAM,
      ...(next.codeDiagram ?? {}),
    };
    if (Array.isArray(next.codeSteps)) {
      next.codeSteps = next.codeSteps.map((st) => ({
        ...st,
        line: st.line.trim() === 'b =' ? 'b = a' : st.line,
      }));
    }
  }

  if (next.layout === 'git-topology') {
    next.gitData = {
      ...DEFAULT_GIT_DATA,
      ...(next.gitData ?? {}),
      commitNotes:
        next.gitData?.commitNotes && next.gitData.commitNotes.length === 6
          ? next.gitData.commitNotes
          : [...DEFAULT_GIT_DATA.commitNotes],
    };
    if (next.subtitle.includes('Mantén Shift')) {
      next.subtitle =
        'Aislamiento de cambios en una rama paralela e integración segura preservando el historial completo.';
    }
  }

  if (next.layout === 'geometry-3d') {
    next.geometry3dData = {
      ...DEFAULT_GEOMETRY_3D,
      ...(next.geometry3dData ?? {}),
    };
  }

  // Sanitize invalid negative offset on slide-1-cover badge if restored from older sessions
  if (next.id === 'slide-1-cover' && next.blockOffsets?.['cover-badge']) {
    const badgeOff = next.blockOffsets['cover-badge'];
    if (badgeOff.y < -40) {
      next.blockOffsets = {
        ...next.blockOffsets,
        'cover-badge': { x: 0, y: 0 },
      };
    }
  }

  if (next.layout === 'video-stage') {
    const rawSource = (next.videoData?.sourceType as string | undefined);
    const normalizedSource =
      rawSource === 'local' || rawSource === 'url' || rawSource === 'manim'
        ? rawSource
        : 'manim';
    const rawSrc = next.videoData?.src ?? '';
    const sanitizedSrc = rawSrc.startsWith('blob:') ? '' : rawSrc;
    next.videoData = {
      ...DEFAULT_VIDEO_STAGE,
      ...(next.videoData ?? {}),
      src: sanitizedSrc,
      sourceType: normalizedSource,
      fps: next.videoData?.fps || 30,
    };
  }

  if (next.layout === 'custom-scene') {
    // CRITICAL: Preserve explicit empty arrays (e.g., "Lienzo en Blanco" / slide-univ-blank)
    // and only inject default demo elements when `elements` is completely missing (`undefined`).
    if (Array.isArray(next.elements)) {
      const hasTopHeader = next.elements.some(
        (item) => item.type === 'text' && item.y <= 140
      );
      next.elements = next.elements.map((el, idx) => {
        const rawVidSource = el.videoSourceType as string | undefined;
        const normalizedVidSource =
          el.type === 'video'
            ? rawVidSource === 'local' || rawVidSource === 'url' || rawVidSource === 'manim'
              ? rawVidSource
              : 'manim'
            : el.videoSourceType;

        const cleanVideoSrc =
          typeof el.videoSrc === 'string' && el.videoSrc.startsWith('blob:')
            ? ''
            : el.videoSrc;
        const cleanImageSrc =
          typeof el.imageSrc === 'string' && el.imageSrc.startsWith('blob:')
            ? ''
            : el.imageSrc;

        let x = Number.isFinite(el.x) ? el.x : 120;
        let y = Number.isFinite(el.y) ? el.y : 120 + idx * 140;
        const w = Number.isFinite(el.w) ? Math.max(80, el.w) : 640;
        let h = Number.isFinite(el.h) ? Math.max(60, el.h) : 200;

        // Prevent video element from overlapping top header on slide-7-video-manim
        if (next.id === 'slide-7-video-manim' && el.type === 'video' && hasTopHeader && y < 220) {
          y = 230;
          h = Math.min(h, 740);
          x = Math.round((1920 - w) / 2);
        }

        return {
          ...el,
          id: el.id || `custom-el-${idx + 1}`,
          x,
          y,
          w,
          h,
          ...(el.type === 'image' ? { imageSrc: cleanImageSrc } : {}),
          ...(el.type === 'video'
            ? {
                videoSrc: cleanVideoSrc,
                videoSourceType: normalizedVidSource,
                videoFps: el.videoFps || 30,
                manimCode: el.manimCode ?? DEFAULT_MANIM_SCENE_CODE,
                manimQuality: el.manimQuality ?? 'low',
              }
            : {}),
          ...(el.type === 'scene-3d' && !el.scene3d
            ? { scene3d: JSON.parse(JSON.stringify(DEFAULT_SCENE_3D_CONFIG)) }
            : {}),
        };
      });
    } else {
      next.elements = JSON.parse(JSON.stringify(DEFAULT_CUSTOM_SCENE_ELEMENTS));
    }
  }

  return next;
}

export function hydrateDecks(decks: Deck[]): Deck[] {
  return decks.map((deck) => ({
    ...deck,
    courseId: deck.courseId || 'course-general',
    slides: deck.slides.map((slide) => hydrateSlide(slide)),
  }));
}

export function coerceSlideToLayout(slide: Slide, nextLayout: SlideLayout): Slide {
  const nextPlaybackMode = defaultPlaybackModeForLayout(nextLayout);
  const base: Slide = {
    ...slide,
    layout: nextLayout,
    blockOffsets: {},
    connectorOverrides: {},
    animation: {
      ...DEFAULT_SLIDE_ANIMATION,
      ...(slide.animation ?? {}),
      playbackMode: nextPlaybackMode,
      loopActive: nextPlaybackMode === 'loop',
    },
  };

  if (nextLayout === 'cover-centered' && !base.badge) {
    base.badge = 'Core CS · Presentación Técnica';
  }

  if (nextLayout === 'layered-architecture' && (!base.layers || base.layers.length === 0)) {
    base.layers = [
      {
        id: 'layer-1',
        tag: 'CAPA 01',
        title: 'Base Inmutable',
        description: 'Tokens semánticos 60-30-10 con paridad estricta Claro y Oscuro.',
        highlighted: true,
      },
      {
        id: 'layer-2',
        tag: 'CAPA 02',
        title: 'Variantes de Estilo',
        description: 'Tipografía, retícula y curvatura intercambiables sin alterar la estructura.',
        highlighted: false,
      },
      {
        id: 'layer-3',
        tag: 'CAPA 03',
        title: 'Identidad de Proyecto',
        description: 'Acento del 10% concentrado en jerarquía y puntos de atención.',
        highlighted: false,
      },
    ];
  }

  if (nextLayout === 'code-memory') {
    if (!base.codeDiagram) {
      base.codeDiagram = { ...DEFAULT_CODE_DIAGRAM };
    }
    if (!base.codeSteps || base.codeSteps.length === 0) {
      base.codeFilename = 'heap_aliasing.py';
      base.codeSteps = [
        {
          line: 'a = [10, 20]',
          caption: 'Asigna PyListObject en el Heap con ob_refcnt = 1.',
          refCount: 1,
          hasPointerA: true,
          hasPointerB: false,
          values: ['10', '20'],
        },
        {
          line: 'b = a',
          caption: 'Comparte la referencia sin copiar datos; ob_refcnt = 2.',
          refCount: 2,
          hasPointerA: true,
          hasPointerB: true,
          values: ['10', '20'],
        },
        {
          line: 'b.append(30)',
          caption: 'Mutación in-place visible desde ambos punteros.',
          refCount: 2,
          hasPointerA: true,
          hasPointerB: true,
          values: ['10', '20', '30'],
        },
        {
          line: 'del a',
          caption: 'Libera el vínculo «a»; el bloque vive mientras «b» lo referencie.',
          refCount: 1,
          hasPointerA: false,
          hasPointerB: true,
          values: ['10', '20', '30'],
        },
      ];
    }
  }

  if (nextLayout === 'git-topology' && !base.gitData) {
    base.gitData = {
      ...DEFAULT_GIT_DATA,
      commitLabels: [...DEFAULT_GIT_DATA.commitLabels],
      commitNotes: [...DEFAULT_GIT_DATA.commitNotes],
      phaseHints: [...DEFAULT_GIT_DATA.phaseHints],
    };
  }

  if (nextLayout === 'open-flow' && (!base.stages || base.stages.length === 0)) {
    base.stages = [
      {
        number: '01',
        title: 'Especificación',
        description: 'Definición de contratos y límites de comportamiento.',
        highlighted: false,
      },
      {
        number: '02',
        title: 'Construcción',
        description: 'Implementación modular libre de acoplamiento visual.',
        highlighted: false,
      },
      {
        number: '03',
        title: 'Verificación',
        description: 'Validación geométrica, contraste y flujo determinista.',
        highlighted: true,
      },
      {
        number: '04',
        title: 'Operación',
        description: 'Entrega continua con recuperación rápida ante fallos.',
        highlighted: false,
      },
    ];
  }

  if (nextLayout === 'closing-statement' && !base.closingData) {
    base.closingData = {
      eyebrow: 'SÍNTESIS FINAL',
      statement: 'La claridad estructural multiplica el impacto de cada explicación técnica.',
      takeaways: [
        'Separar estructura semántica de estilo superficial',
        'Mostrar la evolución paso a paso con control progresivo',
        'Mantener la pantalla proyectada libre de ruido operativo',
      ],
      reference: 'Sesión abierta para preguntas y exploración en vivo',
    };
  }

  if (nextLayout === 'geometry-3d' && !base.geometry3dData) {
    base.geometry3dData = { ...DEFAULT_GEOMETRY_3D };
  }

  if (nextLayout === 'video-stage' && !base.videoData) {
    base.videoData = { ...DEFAULT_VIDEO_STAGE };
  }

  if (nextLayout === 'custom-scene' && (!base.elements || base.elements.length === 0)) {
    base.elements = JSON.parse(JSON.stringify(DEFAULT_CUSTOM_SCENE_ELEMENTS));
    base.animation = {
      ...DEFAULT_SLIDE_ANIMATION,
      playbackMode: 'step-by-step',
      durationSec: 0.5,
      loopActive: false,
    };
  }

  return base;
}

export function createBlankSlide(layout: SlideLayout): Slide {
  const id = `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return coerceSlideToLayout(
    {
      id,
      layout,
      title: 'Nueva diapositiva técnica',
      subtitle: 'Resumen conceptual editable directamente desde el panel de administrador.',
      notes: `### Notas de la diapositiva\n- Agrega aquí puntos clave en **Markdown**.`,
      animation: { ...DEFAULT_SLIDE_ANIMATION },
    },
    layout
  );
}

export function createBlankDeck(
  courseId: string,
  courseName: string,
  title = 'Nueva presentación'
): Deck {
  const id = `deck-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  return {
    id,
    title,
    subtitle: 'Presentación técnica determinista 16:9',
    defaultTheme: 'dark',
    defaultVariant: 'standard',
    defaultIdentity: 'core-cs',
    courseId,
    courseName,
    slides: [
      {
        id: `slide-${Date.now().toString(36)}-cover`,
        layout: 'cover-centered',
        title,
        subtitle: 'Doble clic en cualquier texto o abre Modo Edición para comenzar a construir.',
        badge: courseName || 'Sesión Técnica',
        animation: {
          ...DEFAULT_SLIDE_ANIMATION,
          playbackMode: 'auto',
        },
        notes: `### ${title}\n- Agrega tus notas del presentador en **Markdown**.`,
      },
    ],
  };
}

/**
 * Returns clean, token-efficient sanitized JSON representation of a deck (pure data, zero orphan layout fields).
 */
export function serializeDeckSchema(deck: Deck): string {
  return JSON.stringify(sanitizeDeckForExport(deck), null, 2);
}
