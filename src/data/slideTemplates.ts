import {
  CustomSceneElement,
  DEFAULT_SLIDE_ANIMATION,
  Slide,
} from '../types/presentation';

export type SlideTemplateCategoryId =
  | 'portadas'
  | 'bento-datos'
  | 'narrativa-editorial'
  | 'arquitectura-procesos'
  | 'comparativas';

export interface SlideTemplateCategoryMeta {
  id: SlideTemplateCategoryId;
  label: string;
  description: string;
}

export interface SlideTemplateEntry {
  id: string;
  category: SlideTemplateCategoryId;
  name: string;
  summary: string;
  isDefault: boolean;
  tags?: string[];
  createSlide: () => Slide;
  createInsertElements: () => CustomSceneElement[];
}

export const SLIDE_TEMPLATE_CATEGORIES: SlideTemplateCategoryMeta[] = [
  {
    id: 'portadas',
    label: 'Portadas',
    description:
      'Portadas editoriales asimétricas y aperturas con paneles divididos, atmósfera y gráficos vectoriales con gradientes.',
  },
  {
    id: 'bento-datos',
    label: 'Bento & Datos',
    description:
      'Retículas Bento modulares, KPIs protagonistas y tarjetas elevadas o translúcidas para métricas de impacto.',
  },
  {
    id: 'narrativa-editorial',
    label: 'Narrativa & Editorial',
    description:
      'Tesis de cierre, citas de alto impacto y composiciones atmosféricas enfocadas en claridad ejecutiva.',
  },
  {
    id: 'arquitectura-procesos',
    label: 'Arquitectura & Procesos',
    description:
      'Roadmaps horizontales, marcos técnicos HUD y diagramas arquitectónicos con callouts laterales.',
  },
  {
    id: 'comparativas',
    label: 'Comparativas',
    description:
      'Matrices estratégicas 2×2 y marcos de decisión con ejes vectoriales y cuadrantes diferenciados.',
  },
];

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/* ============================================================================
   HIGH-CRAFT SVG ASSETS WITH <defs> GRADIENTS & FILTERS
   (IDs are automatically instance-scoped by SafeSvgGraphic)
   ============================================================================ */

const EDITORIAL_COVER_SVG = `<svg viewBox="0 0 660 824" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="covGradA" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="var(--accent-secondary)" stop-opacity="0.24"/>
    </linearGradient>
    <radialGradient id="covGlow" cx="50%" cy="46%" r="52%">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.34"/>
      <stop offset="70%" stop-color="var(--accent-secondary)" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="covPlane" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="var(--bg-surface)" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="var(--accent-soft)" stop-opacity="0.95"/>
    </linearGradient>
  </defs>
  <circle cx="336" cy="390" r="286" fill="url(#covGlow)"/>
  <rect x="44" y="52" width="572" height="720" rx="28" fill="none" stroke="var(--border-strong)" stroke-width="1.5" stroke-dasharray="8 8"/>
  <circle cx="330" cy="392" r="218" fill="none" stroke="url(#covGradA)" stroke-width="3"/>
  <circle cx="330" cy="392" r="154" fill="none" stroke="var(--border-strong)" stroke-width="1.5" stroke-dasharray="6 8"/>
  <polygon points="330,152 512,486 148,486" fill="url(#covPlane)" stroke="url(#covGradA)" stroke-width="2.5" stroke-linejoin="round"/>
  <polygon points="330,224 456,454 204,454" fill="none" stroke="var(--accent)" stroke-width="2" stroke-opacity="0.7"/>
  <line x1="92" y1="596" x2="568" y2="596" stroke="var(--border-strong)" stroke-width="1.5"/>
  <circle cx="330" cy="152" r="10" fill="var(--accent)"/>
  <circle cx="512" cy="486" r="8" fill="var(--accent-secondary)"/>
  <circle cx="148" cy="486" r="8" fill="var(--text-primary)"/>
  <text x="92" y="646" fill="var(--accent)" font-size="18" font-family="var(--font-mono)" font-weight="700">SISTEMA VISUAL · 1920×1080</text>
  <text x="92" y="684" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)">Capas vectoriales + Tokens heredables</text>
</svg>`;

const ROADMAP_SPINE_SVG = `<svg viewBox="0 0 1704 176" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="spineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.35"/>
      <stop offset="55%" stop-color="var(--accent)" stop-opacity="1"/>
      <stop offset="100%" stop-color="var(--accent-secondary)" stop-opacity="0.95"/>
    </linearGradient>
    <radialGradient id="nodeGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.4"/>
      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <line x1="96" y1="88" x2="1608" y2="88" stroke="url(#spineGrad)" stroke-width="5" stroke-linecap="round"/>
  <polygon points="1622,88 1602,77 1602,99" fill="var(--accent-secondary)"/>

  <g data-step="1">
    <circle cx="198" cy="88" r="44" fill="url(#nodeGlow)"/>
    <circle cx="198" cy="88" r="28" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="3.5"/>
    <text x="198" y="95" text-anchor="middle" fill="var(--accent)" font-size="20" font-family="var(--font-mono)" font-weight="700">01</text>
    <text x="198" y="34" text-anchor="middle" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)" font-weight="600">FASE I</text>
  </g>
  <g data-step="2">
    <circle cx="634" cy="88" r="44" fill="url(#nodeGlow)"/>
    <circle cx="634" cy="88" r="28" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="3.5"/>
    <text x="634" y="95" text-anchor="middle" fill="var(--accent)" font-size="20" font-family="var(--font-mono)" font-weight="700">02</text>
    <text x="634" y="34" text-anchor="middle" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)" font-weight="600">FASE II</text>
  </g>
  <g data-step="3">
    <circle cx="1070" cy="88" r="52" fill="url(#nodeGlow)"/>
    <circle cx="1070" cy="88" r="32" fill="var(--accent)" stroke="var(--bg-canvas)" stroke-width="4"/>
    <text x="1070" y="96" text-anchor="middle" fill="var(--bg-canvas)" font-size="21" font-family="var(--font-mono)" font-weight="700">03</text>
    <text x="1070" y="32" text-anchor="middle" fill="var(--accent)" font-size="18" font-family="var(--font-mono)" font-weight="700">HITO CLAVE</text>
  </g>
  <g data-step="4">
    <circle cx="1506" cy="88" r="44" fill="url(#nodeGlow)"/>
    <circle cx="1506" cy="88" r="28" fill="var(--bg-surface)" stroke="var(--accent-secondary)" stroke-width="3.5"/>
    <text x="1506" y="95" text-anchor="middle" fill="var(--accent-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="700">04</text>
    <text x="1506" y="34" text-anchor="middle" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)" font-weight="600">ESCALA</text>
  </g>
</svg>`;

const MATRIX_AXES_SVG = `<svg viewBox="0 0 1704 792" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="axisVert" x1="0%" y1="100%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="var(--border-strong)" stop-opacity="0.6"/>
      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.95"/>
    </linearGradient>
    <linearGradient id="axisHoriz" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="var(--border-strong)" stop-opacity="0.6"/>
    </linearGradient>
  </defs>
  <line x1="852" y1="34" x2="852" y2="758" stroke="url(#axisVert)" stroke-width="3"/>
  <polygon points="852,22 843,40 861,40" fill="var(--accent)"/>
  <line x1="34" y1="396" x2="1670" y2="396" stroke="url(#axisHoriz)" stroke-width="3"/>
  <polygon points="1682,396 1664,387 1664,405" fill="var(--border-strong)"/>
  <circle cx="852" cy="396" r="8" fill="var(--accent)"/>
  <text x="852" y="16" text-anchor="middle" fill="var(--accent)" font-size="17" font-family="var(--font-mono)" font-weight="700">ALTO IMPACTO</text>
  <text x="852" y="784" text-anchor="middle" fill="var(--text-secondary)" font-size="17" font-family="var(--font-mono)" font-weight="600">BAJO IMPACTO</text>
  <text x="48" y="382" text-anchor="start" fill="var(--accent)" font-size="16" font-family="var(--font-mono)" font-weight="700">MENOR ESFUERZO</text>
  <text x="1656" y="382" text-anchor="end" fill="var(--text-secondary)" font-size="16" font-family="var(--font-mono)" font-weight="600">MAYOR ESFUERZO</text>
</svg>`;

const ARCHITECTURE_CORE_SVG = `<svg viewBox="0 0 792 752" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="archCardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="var(--accent-soft)" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="var(--bg-surface)" stop-opacity="0.85"/>
    </linearGradient>
    <linearGradient id="archFlow" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="var(--accent)"/>
      <stop offset="100%" stop-color="var(--accent-secondary)"/>
    </linearGradient>
  </defs>
  <text x="396" y="54" text-anchor="middle" fill="var(--accent)" font-size="18" font-family="var(--font-mono)" font-weight="700">NÚCLEO ARQUITECTÓNICO · FLUJO EN 3 CAPAS</text>

  <g data-step="1">
    <rect x="88" y="96" width="616" height="148" rx="14" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <rect x="116" y="124" width="128" height="36" rx="18" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.5"/>
    <text x="180" y="148" text-anchor="middle" fill="var(--accent)" font-size="16" font-family="var(--font-mono)" font-weight="700">CAPA 01</text>
    <text x="272" y="150" fill="var(--text-primary)" font-size="26" font-family="var(--font-body)" font-weight="700">Ingesta y Entrada Directa</text>
    <text x="116" y="206" fill="var(--text-secondary)" font-size="19" font-family="var(--font-mono)">Puntero coalesced · Atajos · Sincronización local</text>
  </g>

  <line x1="396" y1="244" x2="396" y2="300" stroke="url(#archFlow)" stroke-width="3.5"/>
  <polygon points="396,308 387,292 405,292" fill="var(--accent)"/>

  <g data-step="2">
    <rect x="88" y="312" width="616" height="156" rx="14" fill="url(#archCardGrad)" stroke="var(--accent)" stroke-width="2.5"/>
    <rect x="116" y="340" width="128" height="36" rx="18" fill="var(--accent)"/>
    <text x="180" y="364" text-anchor="middle" fill="var(--bg-canvas)" font-size="16" font-family="var(--font-mono)" font-weight="700">CAPA 02</text>
    <text x="272" y="366" fill="var(--text-primary)" font-size="26" font-family="var(--font-body)" font-weight="700">Motor de Composición 16:9</text>
    <text x="116" y="424" fill="var(--text-secondary)" font-size="19" font-family="var(--font-mono)">Tokens semánticos · Capas z-index · SVGs + KaTeX</text>
  </g>

  <line x1="396" y1="468" x2="396" y2="524" stroke="url(#archFlow)" stroke-width="3.5"/>
  <polygon points="396,532 387,516 405,516" fill="var(--accent-secondary)"/>

  <g data-step="3">
    <rect x="88" y="536" width="616" height="148" rx="14" fill="var(--bg-surface)" stroke="var(--accent-secondary)" stroke-width="2"/>
    <rect x="116" y="564" width="128" height="36" rx="18" fill="var(--accent-soft)" stroke="var(--accent-secondary)" stroke-width="1.5"/>
    <text x="180" y="588" text-anchor="middle" fill="var(--accent-secondary)" font-size="16" font-family="var(--font-mono)" font-weight="700">CAPA 03</text>
    <text x="272" y="590" fill="var(--text-primary)" font-size="26" font-family="var(--font-body)" font-weight="700">Proyección y Exportación Fiel</text>
    <text x="116" y="646" fill="var(--text-secondary)" font-size="19" font-family="var(--font-mono)">Monitor Master-Slave · Zoom vectorial · PDF limpio</text>
  </g>
</svg>`;

const CLOSING_DIVIDER_SVG = `<svg viewBox="0 0 800 48" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="closeLine" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0"/>
      <stop offset="50%" stop-color="var(--accent)" stop-opacity="1"/>
      <stop offset="100%" stop-color="var(--accent-secondary)" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <line x1="20" y1="24" x2="780" y2="24" stroke="url(#closeLine)" stroke-width="3"/>
  <polygon points="400,10 414,24 400,38 386,24" fill="var(--accent)"/>
</svg>`;

/* ============================================================================
   EXTENSIBLE TEMPLATE REGISTRY (6 HIGH-CRAFT RICH TEMPLATES)
   ============================================================================ */

export const SLIDE_TEMPLATE_REGISTRY: SlideTemplateEntry[] = [
  // 1. PORTADA EDITORIAL ASIMÉTRICA
  {
    id: 'tpl-portada-editorial-asimetrica',
    category: 'portadas',
    name: 'Portada Editorial Asimétrica',
    summary:
      'Panel dividido lateral con atmósfera de puntos, tipografía display protagonista y gráfico SVG con gradientes.',
    isDefault: true,
    tags: ['portada', 'editorial', 'split', 'gradient', 'hero'],
    createSlide: () => ({
      id: uid('slide-portada-editorial'),
      layout: 'custom-scene',
      title: 'Sistemas que escalan con precisión editorial',
      subtitle: 'Una propuesta visual clara que combina profundidad tipográfica y foco ejecutivo.',
      notes:
        '**Idea central:** Abre la sesión fijando la tesis principal y el tono visual del resto de la presentación.\n- Ajusta la etiqueta superior y el bloque inferior con fecha, ponente u organización.\n- El panel lateral derecho hereda automáticamente los tokens Claro/Oscuro.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'auto', durationSec: 5.0 },
      backdrop: {
        pattern: 'dots',
        glow: 'top-right',
        splitPanel: { side: 'right', ratio: 0.42, tone: 'contrast' },
      },
      elements: [
        {
          id: uid('eyebrow'),
          type: 'container',
          label: 'Etiqueta Superior',
          x: 112,
          y: 156,
          w: 410,
          h: 62,
          zIndex: 10,
          title: 'EDICIÓN 2026 · ARQUITECTURA',
          content: '',
          fontSize: 20,
          align: 'center',
          highlighted: true,
          containerStyle: 'pill',
        },
        {
          id: uid('hero-title'),
          type: 'text',
          label: 'Título Editorial',
          x: 112,
          y: 264,
          w: 940,
          h: 420,
          zIndex: 11,
          title: 'Sistemas que escalan con precisión editorial',
          content:
            'Una propuesta visual clara que combina profundidad tipográfica, geometría limpia y foco ejecutivo.',
          fontSize: 80,
          align: 'left',
          containerStyle: 'open',
        },
        {
          id: uid('meta-strip'),
          type: 'container',
          label: 'Banda Contextual',
          x: 112,
          y: 748,
          w: 860,
          h: 164,
          zIndex: 10,
          title: 'Ponencia magistral · Estrategia y Diseño',
          content: 'Dirección visual adaptable a modo claro, oscuro y exportación PDF.',
          fontSize: 24,
          align: 'left',
          containerStyle: 'accent-bar',
          visualStyle: { shadow: 'soft', padding: 26 },
        },
        {
          id: uid('hero-svg'),
          type: 'svg-graphic',
          label: 'Composición Vectorial',
          x: 1156,
          y: 128,
          w: 660,
          h: 824,
          zIndex: 9,
          containerStyle: 'open',
          svg: EDITORIAL_COVER_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('hero-svg'),
        type: 'svg-graphic',
        label: 'Composición Vectorial',
        x: 1156,
        y: 128,
        w: 660,
        h: 824,
        containerStyle: 'open',
        svg: EDITORIAL_COVER_SVG,
      },
    ],
  },

  // 2. BENTO GRID 4 BLOQUES
  {
    id: 'tpl-bento-grid-4',
    category: 'bento-datos',
    name: 'Bento Grid 4 Bloques',
    summary:
      'Retícula modular con KPI protagonista en tarjeta gradient y 3 bloques de insights en superficies elevated, glass y accent-bar.',
    isDefault: true,
    tags: ['bento', 'kpi', 'datos', 'dashboard', 'metricas'],
    createSlide: () => ({
      id: uid('slide-bento-4'),
      layout: 'custom-scene',
      title: 'El nuevo motor reduce la latencia y eleva la conversión',
      subtitle: 'Resumen ejecutivo de impacto operativo en 4 indicadores clave',
      notes:
        '**Idea central:** Presenta el KPI principal a la izquierda y desglosa tres pruebas de impacto a la derecha.\n- Avanza paso a paso para revelar primero la reducción de latencia y luego cada insight complementario.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.6 },
      backdrop: {
        pattern: 'grid',
        glow: 'bottom-left',
      },
      elements: [
        {
          id: uid('bento-hdr'),
          type: 'text',
          label: 'Título Causal',
          x: 108,
          y: 76,
          w: 1320,
          h: 126,
          zIndex: 10,
          title: 'El nuevo motor reduce la latencia y eleva la conversión',
          content: '',
          fontSize: 50,
          align: 'left',
          containerStyle: 'open',
        },
        {
          id: uid('bento-pill'),
          type: 'container',
          label: 'Etiqueta Trimestre',
          x: 1476,
          y: 92,
          w: 336,
          h: 64,
          zIndex: 10,
          title: 'MÉTRICAS Q4 · EN VIVO',
          content: '',
          fontSize: 20,
          align: 'center',
          containerStyle: 'pill',
        },
        {
          id: uid('bento-hero'),
          type: 'container',
          label: 'KPI Principal',
          x: 108,
          y: 236,
          w: 740,
          h: 744,
          zIndex: 11,
          revealStep: 1,
          title: '−68%',
          content:
            'Latencia p99 tras migrar la capa de cómputo al borde y eliminar bloqueos en el renderizado.',
          fontSize: 84,
          align: 'left',
          highlighted: true,
          containerStyle: 'gradient',
          borderRadius: 18,
          visualStyle: { shadow: 'glow', padding: 40 },
        },
        {
          id: uid('bento-top-right'),
          type: 'container',
          label: 'Insight Superior',
          x: 884,
          y: 236,
          w: 928,
          h: 350,
          zIndex: 11,
          revealStep: 2,
          title: '99.98% disponibilidad sostenida',
          content:
            'Conmutación automática entre regiones sin interrumpir sesiones activas ni perder estado local.',
          fontSize: 42,
          align: 'left',
          containerStyle: 'elevated',
          borderRadius: 16,
          visualStyle: { shadow: 'soft', padding: 34 },
        },
        {
          id: uid('bento-bot-left'),
          type: 'container',
          label: 'Insight Inferior Izq.',
          x: 884,
          y: 620,
          w: 446,
          h: 360,
          zIndex: 11,
          revealStep: 3,
          title: '3.4×',
          content: 'Velocidad de iteración en equipos multidisciplinarios.',
          fontSize: 44,
          align: 'left',
          containerStyle: 'glass',
          borderRadius: 16,
          visualStyle: { shadow: 'soft', padding: 30 },
        },
        {
          id: uid('bento-bot-right'),
          type: 'container',
          label: 'Insight Inferior Der.',
          x: 1366,
          y: 620,
          w: 446,
          h: 360,
          zIndex: 11,
          revealStep: 4,
          title: '+42 pts',
          content: 'Mejora neta en claridad percibida durante sesiones en vivo.',
          fontSize: 44,
          align: 'left',
          containerStyle: 'accent-bar',
          borderRadius: 14,
          visualStyle: { shadow: 'soft', padding: 30 },
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('bento-hero'),
        type: 'container',
        label: 'KPI Principal',
        x: 108,
        y: 236,
        w: 740,
        h: 744,
        title: '−68%',
        content: 'Latencia p99 tras optimizar la capa crítica.',
        fontSize: 84,
        highlighted: true,
        containerStyle: 'gradient',
        borderRadius: 18,
        visualStyle: { shadow: 'glow', padding: 40 },
      },
    ],
  },

  // 3. ROADMAP / TIMELINE HORIZONTAL
  {
    id: 'tpl-roadmap-timeline-horizontal',
    category: 'arquitectura-procesos',
    name: 'Roadmap / Timeline Horizontal',
    summary:
      'Línea temporal SVG conectada con gradiente, 4 nodos numerados y tarjetas de hitos con barra de acento.',
    isDefault: true,
    tags: ['roadmap', 'timeline', 'proceso', 'hitos', 'trimestres'],
    createSlide: () => ({
      id: uid('slide-roadmap-horiz'),
      layout: 'custom-scene',
      title: 'Cuatro hitos sincronizados llevan el producto a producción',
      subtitle: 'Secuencia progresiva con entregas verificables en cada fase',
      notes:
        '**Idea central:** Muestra la progresión temporal destacando el hito crítico en Q3.\n- Cada fase aparece en orden para acompañar el relato paso a paso.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.6 },
      backdrop: {
        pattern: 'diagonal',
        glow: 'center',
      },
      elements: [
        {
          id: uid('rm-hdr'),
          type: 'text',
          label: 'Encabezado Roadmap',
          x: 108,
          y: 76,
          w: 1704,
          h: 144,
          zIndex: 10,
          title: 'Cuatro hitos sincronizados llevan el producto a producción',
          content: 'Secuencia progresiva con entregas verificables en cada trimestre.',
          fontSize: 50,
          align: 'left',
          containerStyle: 'open',
        },
        {
          id: uid('rm-spine'),
          type: 'svg-graphic',
          label: 'Eje Temporal SVG',
          x: 108,
          y: 256,
          w: 1704,
          h: 176,
          zIndex: 9,
          containerStyle: 'open',
          svg: ROADMAP_SPINE_SVG,
        },
        {
          id: uid('rm-m1'),
          type: 'container',
          label: 'Hito Q1',
          x: 108,
          y: 468,
          w: 396,
          h: 492,
          zIndex: 11,
          revealStep: 1,
          title: 'Q1 · Descubrimiento',
          content: 'Validación de requisitos críticos, arquitectura base y prototipo navegable.',
          fontSize: 30,
          align: 'left',
          containerStyle: 'accent-bar',
          visualStyle: { shadow: 'soft', padding: 28 },
        },
        {
          id: uid('rm-m2'),
          type: 'container',
          label: 'Hito Q2',
          x: 544,
          y: 468,
          w: 396,
          h: 492,
          zIndex: 11,
          revealStep: 2,
          title: 'Q2 · Núcleo Vectorial',
          content: 'Motor de renderizado en 60fps, tokens semánticos y librería de componentes.',
          fontSize: 30,
          align: 'left',
          containerStyle: 'accent-bar',
          visualStyle: { shadow: 'soft', padding: 28 },
        },
        {
          id: uid('rm-m3'),
          type: 'container',
          label: 'Hito Q3 (Foco)',
          x: 980,
          y: 468,
          w: 396,
          h: 492,
          zIndex: 12,
          revealStep: 3,
          title: 'Q3 · Piloto Controlado',
          content: 'Pruebas con equipos reales, telemetría de rendimiento y ajuste fino.',
          fontSize: 30,
          align: 'left',
          highlighted: true,
          containerStyle: 'gradient',
          borderRadius: 14,
          visualStyle: { shadow: 'glow', padding: 28 },
        },
        {
          id: uid('rm-m4'),
          type: 'container',
          label: 'Hito Q4',
          x: 1416,
          y: 468,
          w: 396,
          h: 492,
          zIndex: 11,
          revealStep: 4,
          title: 'Q4 · Escala Global',
          content: 'Lanzamiento general, exportación determinista y automatización continua.',
          fontSize: 30,
          align: 'left',
          containerStyle: 'elevated',
          borderRadius: 14,
          visualStyle: { shadow: 'soft', padding: 28 },
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('rm-spine'),
        type: 'svg-graphic',
        label: 'Eje Temporal SVG',
        x: 108,
        y: 256,
        w: 1704,
        h: 176,
        containerStyle: 'open',
        svg: ROADMAP_SPINE_SVG,
      },
    ],
  },

  // 4. MATRIZ ESTRATÉGICA 2×2
  {
    id: 'tpl-matriz-estrategica-2x2',
    category: 'comparativas',
    name: 'Matriz Estratégica 2×2',
    summary:
      'Ejes vectoriales limpios de impacto vs. esfuerzo con 4 cuadrantes diferenciados y foco prioritario destacado.',
    isDefault: true,
    tags: ['matriz', '2x2', 'estrategia', 'comparativa', 'priorizacion'],
    createSlide: () => ({
      id: uid('slide-matriz-2x2'),
      layout: 'custom-scene',
      title: 'Priorizar impacto frente a esfuerzo define la hoja de ruta',
      subtitle: 'Cuatro cuadrantes claros para asignar recursos sin dispersión',
      notes:
        '**Idea central:** Ubica las iniciativas según impacto esperado y esfuerzo de implementación.\n- Señala el cuadrante superior izquierdo como prioridad inmediata del trimestre.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.6 },
      backdrop: {
        pattern: 'dots',
        glow: 'top-right',
      },
      elements: [
        {
          id: uid('mx-hdr'),
          type: 'text',
          label: 'Título Matriz',
          x: 108,
          y: 68,
          w: 1704,
          h: 132,
          zIndex: 10,
          title: 'Priorizar impacto frente a esfuerzo define la hoja de ruta',
          content: 'Cuatro cuadrantes claros para asignar recursos sin dispersión.',
          fontSize: 48,
          align: 'left',
          containerStyle: 'open',
        },
        {
          id: uid('mx-axes'),
          type: 'svg-graphic',
          label: 'Ejes Matriz 2×2',
          x: 108,
          y: 220,
          w: 1704,
          h: 792,
          zIndex: 2,
          isBackground: true,
          containerStyle: 'open',
          svg: MATRIX_AXES_SVG,
        },
        {
          id: uid('mx-q1'),
          type: 'container',
          label: 'Cuadrante 01 · Foco',
          x: 156,
          y: 268,
          w: 748,
          h: 300,
          zIndex: 11,
          revealStep: 1,
          title: '01 · Victorias Rápidas',
          content: 'Alto impacto y baja fricción. Ejecutar inmediatamente este trimestre.',
          fontSize: 32,
          align: 'left',
          highlighted: true,
          containerStyle: 'gradient',
          borderRadius: 16,
          visualStyle: { shadow: 'glow', padding: 30 },
        },
        {
          id: uid('mx-q2'),
          type: 'container',
          label: 'Cuadrante 02 · Apuestas',
          x: 1016,
          y: 268,
          w: 748,
          h: 300,
          zIndex: 11,
          revealStep: 2,
          title: '02 · Apuestas Estratégicas',
          content: 'Iniciativas transformadoras que requieren fases dedicadas y patrocinio.',
          fontSize: 32,
          align: 'left',
          containerStyle: 'glass',
          borderRadius: 16,
          visualStyle: { shadow: 'soft', padding: 30 },
        },
        {
          id: uid('mx-q3'),
          type: 'container',
          label: 'Cuadrante 03 · Incrementales',
          x: 156,
          y: 664,
          w: 748,
          h: 300,
          zIndex: 11,
          revealStep: 3,
          title: '03 · Mejoras Incrementales',
          content: 'Ajustes rápidos que se integran cuando exista capacidad disponible.',
          fontSize: 32,
          align: 'left',
          containerStyle: 'elevated',
          borderRadius: 16,
          visualStyle: { shadow: 'soft', padding: 30 },
        },
        {
          id: uid('mx-q4'),
          type: 'container',
          label: 'Cuadrante 04 · Postergar',
          x: 1016,
          y: 664,
          w: 748,
          h: 300,
          zIndex: 11,
          revealStep: 4,
          title: '04 · Postergar o Descartar',
          content: 'Alto costo operativo con retorno marginal; mantener fuera del alcance.',
          fontSize: 32,
          align: 'left',
          containerStyle: 'outline',
          borderRadius: 16,
          visualStyle: { padding: 30 },
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('mx-axes'),
        type: 'svg-graphic',
        label: 'Ejes Matriz 2×2',
        x: 108,
        y: 220,
        w: 1704,
        h: 792,
        isBackground: true,
        containerStyle: 'open',
        svg: MATRIX_AXES_SVG,
      },
    ],
  },

  // 5. ARQUITECTURA CON CALLOUTS
  {
    id: 'tpl-arquitectura-callouts',
    category: 'arquitectura-procesos',
    name: 'Arquitectura con Callouts',
    summary:
      'Diagrama central de 3 capas dentro de marco técnico HUD rodeado por 4 tarjetas laterales de especificaciones.',
    isDefault: true,
    tags: ['arquitectura', 'technical-frame', 'callouts', 'diagrama', 'sistemas'],
    createSlide: () => ({
      id: uid('slide-arch-callouts'),
      layout: 'custom-scene',
      title: 'Tres capas desacopladas garantizan rendimiento y extensibilidad',
      subtitle: 'Diagrama central en marco técnico rodeado por decisiones clave de ingeniería',
      notes:
        '**Idea central:** Explica primero la pila central de 3 capas y luego detalla los 4 compromisos técnicos en las tarjetas laterales.\n- El fondo isométrico refuerza la sensación de plano de ingeniería sin competir con el texto.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.6 },
      backdrop: {
        pattern: 'isometric',
        glow: 'dual',
      },
      elements: [
        {
          id: uid('arch-hdr'),
          type: 'text',
          label: 'Título Arquitectura',
          x: 108,
          y: 72,
          w: 1704,
          h: 132,
          zIndex: 10,
          title: 'Tres capas desacopladas garantizan rendimiento y extensibilidad',
          content: 'Diagrama central en marco técnico rodeado por decisiones clave de ingeniería.',
          fontSize: 48,
          align: 'left',
          containerStyle: 'open',
        },
        {
          id: uid('arch-core'),
          type: 'svg-graphic',
          label: 'Diagrama Central HUD',
          x: 564,
          y: 236,
          w: 792,
          h: 752,
          zIndex: 10,
          revealStep: 1,
          containerStyle: 'technical-frame',
          svg: ARCHITECTURE_CORE_SVG,
        },
        {
          id: uid('arch-c1'),
          type: 'container',
          label: 'Callout 01 · Captura',
          x: 108,
          y: 260,
          w: 416,
          h: 320,
          zIndex: 11,
          revealStep: 2,
          title: '01 · Captura 60fps',
          content: 'Eventos coalesced sin bloquear el ciclo principal de renderizado.',
          fontSize: 28,
          align: 'left',
          highlighted: true,
          containerStyle: 'accent-bar',
          visualStyle: { shadow: 'soft', padding: 26 },
        },
        {
          id: uid('arch-c2'),
          type: 'container',
          label: 'Callout 02 · Estado',
          x: 108,
          y: 632,
          w: 416,
          h: 320,
          zIndex: 11,
          revealStep: 3,
          title: '02 · Estado Unidireccional',
          content: 'Sincronización determinista por canal local y retransmisión en vivo.',
          fontSize: 28,
          align: 'left',
          containerStyle: 'elevated',
          borderRadius: 14,
          visualStyle: { shadow: 'soft', padding: 26 },
        },
        {
          id: uid('arch-c3'),
          type: 'container',
          label: 'Callout 03 · Motor',
          x: 1396,
          y: 260,
          w: 416,
          h: 320,
          zIndex: 11,
          revealStep: 4,
          title: '03 · Motor Vectorial',
          content: 'SVGs con gradientes seguros, LaTeX nativo y tokens heredables.',
          fontSize: 28,
          align: 'left',
          containerStyle: 'glass',
          borderRadius: 14,
          visualStyle: { shadow: 'soft', padding: 26 },
        },
        {
          id: uid('arch-c4'),
          type: 'container',
          label: 'Callout 04 · Salida',
          x: 1396,
          y: 632,
          w: 416,
          h: 320,
          zIndex: 11,
          revealStep: 5,
          title: '04 · Salida Fiel',
          content: 'Exportación a PDF con resolución exacta de variables CSS.',
          fontSize: 28,
          align: 'left',
          containerStyle: 'elevated',
          borderRadius: 14,
          visualStyle: { shadow: 'soft', padding: 26 },
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('arch-core'),
        type: 'svg-graphic',
        label: 'Diagrama Central HUD',
        x: 564,
        y: 236,
        w: 792,
        h: 752,
        containerStyle: 'technical-frame',
        svg: ARCHITECTURE_CORE_SVG,
      },
    ],
  },

  // 6. CIERRE / TESIS DE ALTO IMPACTO
  {
    id: 'tpl-cierre-tesis-impacto',
    category: 'narrativa-editorial',
    name: 'Cierre / Tesis de Alto Impacto',
    summary:
      'Atmósfera dual limpia sin grilla, pastilla superior contextual, cita display protagonista y dos bloques de acción final.',
    isDefault: true,
    tags: ['cierre', 'tesis', 'cita', 'editorial', 'conclusion'],
    createSlide: () => ({
      id: uid('slide-cierre-tesis'),
      layout: 'custom-scene',
      title: 'La claridad visual elimina el ruido para que la decisión sea inevitable',
      subtitle: 'Tesis de cierre y siguientes pasos',
      notes:
        '**Idea central:** Deja una frase memorable en pantalla y cierra con dos acciones concretas.\n- Haz una pausa breve tras revelar la cita principal antes de abrir el espacio de preguntas.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.7 },
      backdrop: {
        pattern: 'none',
        glow: 'dual',
      },
      elements: [
        {
          id: uid('close-pill'),
          type: 'container',
          label: 'Etiqueta Tesis',
          x: 740,
          y: 152,
          w: 440,
          h: 64,
          zIndex: 10,
          title: 'TESIS FINAL · CONCLUSIÓN',
          content: '',
          fontSize: 20,
          align: 'center',
          highlighted: true,
          containerStyle: 'pill',
        },
        {
          id: uid('close-quote'),
          type: 'text',
          label: 'Tesis Protagonista',
          x: 180,
          y: 264,
          w: 1560,
          h: 376,
          zIndex: 11,
          revealStep: 1,
          title:
            'La claridad visual no simplifica la idea: elimina el ruido para que la decisión sea inevitable.',
          content: '— Principio rector de diseño para presentaciones de alto impacto',
          fontSize: 72,
          align: 'center',
          containerStyle: 'open',
        },
        {
          id: uid('close-divider'),
          type: 'svg-graphic',
          label: 'Separador Gradiente',
          x: 560,
          y: 668,
          w: 800,
          h: 48,
          zIndex: 9,
          containerStyle: 'open',
          svg: CLOSING_DIVIDER_SVG,
        },
        {
          id: uid('close-next'),
          type: 'container',
          label: 'Siguiente Paso',
          x: 240,
          y: 760,
          w: 684,
          h: 204,
          zIndex: 11,
          revealStep: 2,
          title: 'Siguiente paso inmediato',
          content: 'Definir el piloto con métricas observables esta misma semana.',
          fontSize: 28,
          align: 'center',
          containerStyle: 'glass',
          borderRadius: 16,
          visualStyle: { shadow: 'soft', padding: 26 },
        },
        {
          id: uid('close-qa'),
          type: 'container',
          label: 'Contacto y Preguntas',
          x: 996,
          y: 760,
          w: 684,
          h: 204,
          zIndex: 11,
          revealStep: 3,
          title: 'Preguntas y conversación',
          content: 'contacto@organizacion.org · Repositorio y anexos disponibles.',
          fontSize: 28,
          align: 'center',
          containerStyle: 'elevated',
          borderRadius: 16,
          visualStyle: { shadow: 'soft', padding: 26 },
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('close-quote'),
        type: 'text',
        label: 'Tesis Protagonista',
        x: 180,
        y: 264,
        w: 1560,
        h: 376,
        title: 'La claridad visual elimina el ruido para que la decisión sea inevitable.',
        content: '— Principio rector de diseño',
        fontSize: 72,
        align: 'center',
        containerStyle: 'open',
      },
    ],
  },
];

export function getTemplatesByCategory(
  category: SlideTemplateCategoryId
): SlideTemplateEntry[] {
  return SLIDE_TEMPLATE_REGISTRY.filter((tpl) => tpl.category === category);
}
