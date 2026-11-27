import { CustomSceneElement, DEFAULT_SLIDE_ANIMATION, Slide } from '../types/presentation';
import { DEFAULT_GIT_DATA } from './demoDecks';
import {
  SLIDE_TEMPLATE_CATEGORIES,
  SLIDE_TEMPLATE_REGISTRY,
  SlideTemplateCategoryId,
} from './slideTemplates';

export type VisualizationCategoryId =
  | SlideTemplateCategoryId
  | 'universal-layouts'
  | 'arrays-matrices'
  | 'graphs-trees'
  | 'algorithms-pseudocode'
  | 'math-stats';

export interface VisualizationCategoryMeta {
  id: VisualizationCategoryId;
  label: string;
  description: string;
}

export interface VisualizationTemplate {
  id: string;
  category: VisualizationCategoryId;
  name: string;
  summary: string;
  isDefault: boolean;
  /** Preview & new-slide full Slide definition */
  createSlide: () => Slide;
  /** Elements inserted when user chooses "Insertar en slide actual" */
  createInsertElements: () => CustomSceneElement[];
}

export const VISUALIZATION_CATEGORIES: VisualizationCategoryMeta[] = [
  ...SLIDE_TEMPLATE_CATEGORIES,
  {
    id: 'universal-layouts',
    label: 'Plantillas Universales',
    description:
      'Plantillas limpias y reutilizables para cualquier tema: portadas visuales, splits con imagen, comparativas, métricas y lienzo libre.',
  },
  {
    id: 'arrays-matrices',
    label: 'Arreglos y Matrices',
    description: 'Memoria contigua 1D con punteros, matrices 2D con recorrido y estructuras lineales.',
  },
  {
    id: 'graphs-trees',
    label: 'Grafos y Árboles',
    description: 'Topologías Git, grafos ponderados BFS/Dijkstra y árboles binarios de búsqueda.',
  },
  {
    id: 'algorithms-pseudocode',
    label: 'Algoritmos y Pseudocódigo',
    description: 'Ejecución paso a paso con tabla de variables, pilas recursivas y ventanas deslizantes.',
  },
  {
    id: 'math-stats',
    label: 'Gráficos Matemáticos y Estadísticos',
    description: 'Curvas integrales, distribuciones estadísticas y complejidad asintótica 100% SVG.',
  },
];

export { SLIDE_TEMPLATE_CATEGORIES, SLIDE_TEMPLATE_REGISTRY };

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/* ============================================================================
   1. ARREGLOS Y MATRICES
   ============================================================================ */

const ARRAY_1D_SVG = `<svg viewBox="0 0 1120 420" xmlns="http://www.w3.org/2000/svg">
  <text x="36" y="42" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">ARREGLO ORDENADO · BÚSQUEDA CON PUNTEROS (i, mid, j)</text>
  <g data-step="1">
    <rect x="36" y="128" width="124" height="118" rx="6" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="98" y="160" text-anchor="middle" fill="var(--text-secondary)" font-size="16" font-family="var(--font-mono)">[0]</text>
    <text x="98" y="216" text-anchor="middle" fill="var(--text-primary)" font-size="38" font-family="var(--font-mono)" font-weight="700">04</text>
    <rect x="174" y="128" width="124" height="118" rx="6" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="236" y="160" text-anchor="middle" fill="var(--text-secondary)" font-size="16" font-family="var(--font-mono)">[1]</text>
    <text x="236" y="216" text-anchor="middle" fill="var(--text-primary)" font-size="38" font-family="var(--font-mono)" font-weight="700">11</text>
    <rect x="312" y="128" width="124" height="118" rx="6" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="374" y="160" text-anchor="middle" fill="var(--text-secondary)" font-size="16" font-family="var(--font-mono)">[2]</text>
    <text x="374" y="216" text-anchor="middle" fill="var(--text-primary)" font-size="38" font-family="var(--font-mono)" font-weight="700">19</text>
    <rect x="450" y="128" width="124" height="118" rx="6" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="3"/>
    <text x="512" y="160" text-anchor="middle" fill="var(--accent)" font-size="16" font-family="var(--font-mono)" font-weight="700">[3]</text>
    <text x="512" y="216" text-anchor="middle" fill="var(--accent)" font-size="38" font-family="var(--font-mono)" font-weight="700">27</text>
    <rect x="588" y="128" width="124" height="118" rx="6" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="650" y="160" text-anchor="middle" fill="var(--text-secondary)" font-size="16" font-family="var(--font-mono)">[4]</text>
    <text x="650" y="216" text-anchor="middle" fill="var(--text-primary)" font-size="38" font-family="var(--font-mono)" font-weight="700">34</text>
    <rect x="726" y="128" width="124" height="118" rx="6" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="788" y="160" text-anchor="middle" fill="var(--text-secondary)" font-size="16" font-family="var(--font-mono)">[5]</text>
    <text x="788" y="216" text-anchor="middle" fill="var(--text-primary)" font-size="38" font-family="var(--font-mono)" font-weight="700">48</text>
    <rect x="864" y="128" width="124" height="118" rx="6" fill="var(--bg-surface)" stroke="var(--accent-secondary)" stroke-width="2.5"/>
    <text x="926" y="160" text-anchor="middle" fill="var(--text-secondary)" font-size="16" font-family="var(--font-mono)">[6]</text>
    <text x="926" y="216" text-anchor="middle" fill="var(--text-primary)" font-size="38" font-family="var(--font-mono)" font-weight="700">63</text>
  </g>
  <g data-step="2">
    <line x1="98" y1="74" x2="98" y2="118" stroke="var(--accent)" stroke-width="3"/>
    <polygon points="98,124 91,111 105,111" fill="var(--accent)"/>
    <text x="98" y="66" text-anchor="middle" fill="var(--accent)" font-size="22" font-family="var(--font-mono)" font-weight="700">i = 0</text>
    <line x1="926" y1="74" x2="926" y2="118" stroke="var(--accent-secondary)" stroke-width="3"/>
    <polygon points="926,124 919,111 933,111" fill="var(--accent-secondary)"/>
    <text x="926" y="66" text-anchor="middle" fill="var(--accent-secondary)" font-size="22" font-family="var(--font-mono)" font-weight="700">j = 6</text>
  </g>
  <g data-step="3">
    <line x1="512" y1="306" x2="512" y2="256" stroke="var(--accent)" stroke-width="3.5"/>
    <polygon points="512,249 504,263 520,263" fill="var(--accent)"/>
    <rect x="424" y="312" width="176" height="48" rx="6" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2"/>
    <text x="512" y="343" text-anchor="middle" fill="var(--accent)" font-size="22" font-family="var(--font-mono)" font-weight="700">mid = 3</text>
    <text x="36" y="392" fill="var(--text-secondary)" font-size="19" font-family="var(--font-mono)">mid = i + ⌊(j - i) / 2⌋   →   arr[mid] == 27   ·   O(log n)</text>
  </g>
</svg>`;

const MATRIX_2D_SVG = `<svg viewBox="0 0 980 480" xmlns="http://www.w3.org/2000/svg">
  <text x="32" y="40" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">MATRIZ 2D (3 × 4) · RECORRIDO ROW-MAJOR EN MEMORIA</text>
  <g data-step="1">
    <rect x="64" y="76" width="132" height="96" rx="4" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="130" y="134" text-anchor="middle" fill="var(--accent)" font-size="30" font-family="var(--font-mono)" font-weight="700">12</text>
    <rect x="212" y="76" width="132" height="96" rx="4" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="278" y="134" text-anchor="middle" fill="var(--accent)" font-size="30" font-family="var(--font-mono)" font-weight="700">08</text>
    <rect x="360" y="76" width="132" height="96" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="426" y="134" text-anchor="middle" fill="var(--text-primary)" font-size="30" font-family="var(--font-mono)" font-weight="700">19</text>
    <rect x="508" y="76" width="132" height="96" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="574" y="134" text-anchor="middle" fill="var(--text-primary)" font-size="30" font-family="var(--font-mono)" font-weight="700">03</text>
  </g>
  <g data-step="2">
    <rect x="64" y="188" width="132" height="96" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="130" y="246" text-anchor="middle" fill="var(--text-primary)" font-size="30" font-family="var(--font-mono)" font-weight="700">41</text>
    <rect x="212" y="188" width="132" height="96" rx="4" fill="var(--accent-soft)" stroke="var(--accent-secondary)" stroke-width="3"/>
    <text x="278" y="246" text-anchor="middle" fill="var(--accent-secondary)" font-size="30" font-family="var(--font-mono)" font-weight="700">27</text>
    <rect x="360" y="188" width="132" height="96" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="426" y="246" text-anchor="middle" fill="var(--text-primary)" font-size="30" font-family="var(--font-mono)" font-weight="700">15</text>
    <rect x="508" y="188" width="132" height="96" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="574" y="246" text-anchor="middle" fill="var(--text-primary)" font-size="30" font-family="var(--font-mono)" font-weight="700">09</text>
    <path d="M 130 124 L 278 124 L 278 236" fill="none" stroke="var(--accent-secondary)" stroke-width="3.5" stroke-dasharray="8 6"/>
  </g>
  <g data-step="3">
    <rect x="64" y="300" width="132" height="96" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="130" y="358" text-anchor="middle" fill="var(--text-primary)" font-size="30" font-family="var(--font-mono)" font-weight="700">07</text>
    <rect x="212" y="300" width="132" height="96" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="278" y="358" text-anchor="middle" fill="var(--text-primary)" font-size="30" font-family="var(--font-mono)" font-weight="700">33</text>
    <rect x="360" y="300" width="132" height="96" rx="4" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="426" y="358" text-anchor="middle" fill="var(--accent)" font-size="30" font-family="var(--font-mono)" font-weight="700">52</text>
    <rect x="508" y="300" width="132" height="96" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="574" y="358" text-anchor="middle" fill="var(--text-primary)" font-size="30" font-family="var(--font-mono)" font-weight="700">64</text>
    <rect x="692" y="106" width="256" height="256" rx="6" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="716" y="152" fill="var(--accent)" font-size="20" font-family="var(--font-mono)" font-weight="700">Celda activa (1, 1)</text>
    <text x="716" y="198" fill="var(--text-primary)" font-size="20" font-family="var(--font-mono)">valor = 27</text>
    <text x="716" y="242" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)">offset = r·C + c</text>
    <text x="716" y="278" fill="var(--accent-secondary)" font-size="20" font-family="var(--font-mono)">= 1·4 + 1 = 5</text>
    <text x="716" y="330" fill="var(--text-secondary)" font-size="17" font-family="var(--font-mono)">Cache locality: alta</text>
  </g>
</svg>`;

const STACK_QUEUE_SVG = `<svg viewBox="0 0 1080 460" xmlns="http://www.w3.org/2000/svg">
  <g data-step="1">
    <text x="64" y="44" fill="var(--accent)" font-size="22" font-family="var(--font-mono)" font-weight="700">PILA (STACK · LIFO)</text>
    <path d="M 88 86 L 88 396 L 348 396 L 348 86" fill="none" stroke="var(--border-strong)" stroke-width="3"/>
    <rect x="108" y="318" width="220" height="60" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="218" y="356" text-anchor="middle" fill="var(--text-primary)" font-size="24" font-family="var(--font-mono)">frame_main</text>
    <rect x="108" y="244" width="220" height="60" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="218" y="282" text-anchor="middle" fill="var(--text-primary)" font-size="24" font-family="var(--font-mono)">frame_parse</text>
    <rect x="108" y="170" width="220" height="60" rx="4" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="218" y="208" text-anchor="middle" fill="var(--accent)" font-size="24" font-family="var(--font-mono)" font-weight="700">TOP · eval()</text>
    <text x="218" y="130" text-anchor="middle" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)">push / pop → O(1)</text>
  </g>
  <g data-step="2">
    <text x="480" y="44" fill="var(--accent-secondary)" font-size="22" font-family="var(--font-mono)" font-weight="700">COLA (QUEUE · FIFO)</text>
    <line x1="480" y1="168" x2="1020" y2="168" stroke="var(--border-strong)" stroke-width="3"/>
    <line x1="480" y1="292" x2="1020" y2="292" stroke="var(--border-strong)" stroke-width="3"/>
    <rect x="504" y="188" width="144" height="84" rx="4" fill="var(--accent-soft)" stroke="var(--accent-secondary)" stroke-width="2.5"/>
    <text x="576" y="238" text-anchor="middle" fill="var(--accent-secondary)" font-size="24" font-family="var(--font-mono)" font-weight="700">JOB #1</text>
    <rect x="668" y="188" width="144" height="84" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="740" y="238" text-anchor="middle" fill="var(--text-primary)" font-size="24" font-family="var(--font-mono)">JOB #2</text>
    <rect x="832" y="188" width="144" height="84" rx="4" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="904" y="238" text-anchor="middle" fill="var(--accent)" font-size="24" font-family="var(--font-mono)" font-weight="700">JOB #3</text>
    <text x="576" y="340" text-anchor="middle" fill="var(--accent-secondary)" font-size="19" font-family="var(--font-mono)">← dequeue (front)</text>
    <text x="904" y="340" text-anchor="middle" fill="var(--accent)" font-size="19" font-family="var(--font-mono)">enqueue (back) ←</text>
  </g>
</svg>`;

/* ============================================================================
   2. GRAFOS Y ÁRBOLES
   ============================================================================ */

const WEIGHTED_GRAPH_SVG = `<svg viewBox="0 0 1080 480" xmlns="http://www.w3.org/2000/svg">
  <text x="32" y="40" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">GRAFO DIRIGIDO PONDERADO · RUTA MÍNIMA DIJKSTRA (S → T)</text>
  <g data-step="1">
    <line x1="150" y1="240" x2="410" y2="128" stroke="var(--accent)" stroke-width="4"/>
    <line x1="150" y1="240" x2="410" y2="356" stroke="var(--border-strong)" stroke-width="2.5"/>
    <line x1="410" y1="128" x2="690" y2="128" stroke="var(--border-strong)" stroke-width="2.5"/>
    <line x1="410" y1="128" x2="690" y2="356" stroke="var(--accent)" stroke-width="4"/>
    <line x1="410" y1="356" x2="690" y2="356" stroke="var(--border-strong)" stroke-width="2.5"/>
    <line x1="690" y1="128" x2="940" y2="240" stroke="var(--border-strong)" stroke-width="2.5"/>
    <line x1="690" y1="356" x2="940" y2="240" stroke="var(--accent)" stroke-width="4"/>
    <text x="268" y="164" fill="var(--accent)" font-size="22" font-family="var(--font-mono)" font-weight="700">2</text>
    <text x="268" y="330" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)">6</text>
    <text x="550" y="110" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)">7</text>
    <text x="562" y="232" fill="var(--accent)" font-size="22" font-family="var(--font-mono)" font-weight="700">3</text>
    <text x="550" y="392" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)">4</text>
    <text x="826" y="166" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)">5</text>
    <text x="826" y="330" fill="var(--accent)" font-size="22" font-family="var(--font-mono)" font-weight="700">1</text>
  </g>
  <g data-step="2">
    <circle cx="150" cy="240" r="42" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="3.5"/>
    <text x="150" y="248" text-anchor="middle" fill="var(--accent)" font-size="26" font-family="var(--font-mono)" font-weight="700">S</text>
    <text x="150" y="308" text-anchor="middle" fill="var(--accent)" font-size="18" font-family="var(--font-mono)">d=0</text>
    <circle cx="410" cy="128" r="42" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="3.5"/>
    <text x="410" y="136" text-anchor="middle" fill="var(--accent)" font-size="26" font-family="var(--font-mono)" font-weight="700">A</text>
    <text x="410" y="72" text-anchor="middle" fill="var(--accent)" font-size="18" font-family="var(--font-mono)">d=2</text>
    <circle cx="410" cy="356" r="42" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2.5"/>
    <text x="410" y="364" text-anchor="middle" fill="var(--text-primary)" font-size="26" font-family="var(--font-mono)" font-weight="700">B</text>
    <text x="410" y="426" text-anchor="middle" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)">d=6</text>
  </g>
  <g data-step="3">
    <circle cx="690" cy="128" r="42" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2.5"/>
    <text x="690" y="136" text-anchor="middle" fill="var(--text-primary)" font-size="26" font-family="var(--font-mono)" font-weight="700">C</text>
    <text x="690" y="72" text-anchor="middle" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)">d=9</text>
    <circle cx="690" cy="356" r="42" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="3.5"/>
    <text x="690" y="364" text-anchor="middle" fill="var(--accent)" font-size="26" font-family="var(--font-mono)" font-weight="700">D</text>
    <text x="690" y="426" text-anchor="middle" fill="var(--accent)" font-size="18" font-family="var(--font-mono)">d=5</text>
    <circle cx="940" cy="240" r="44" fill="var(--accent-soft)" stroke="var(--accent-secondary)" stroke-width="4"/>
    <text x="940" y="248" text-anchor="middle" fill="var(--accent-secondary)" font-size="26" font-family="var(--font-mono)" font-weight="700">T</text>
    <text x="940" y="312" text-anchor="middle" fill="var(--accent-secondary)" font-size="19" font-family="var(--font-mono)" font-weight="700">min=6</text>
  </g>
</svg>`;

const BST_TREE_SVG = `<svg viewBox="0 0 1080 480" xmlns="http://www.w3.org/2000/svg">
  <text x="32" y="40" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">ÁRBOL BINARIO DE BÚSQUEDA (BST) · BÚSQUEDA DE CLAVE k = 37</text>
  <g data-step="1">
    <line x1="540" y1="116" x2="320" y2="236" stroke="var(--accent)" stroke-width="3.5"/>
    <line x1="540" y1="116" x2="760" y2="236" stroke="var(--border-strong)" stroke-width="2.5"/>
    <circle cx="540" cy="116" r="42" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="3.5"/>
    <text x="540" y="125" text-anchor="middle" fill="var(--accent)" font-size="28" font-family="var(--font-mono)" font-weight="700">50</text>
    <text x="612" y="114" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)">37 &lt; 50 → izq</text>
  </g>
  <g data-step="2">
    <line x1="320" y1="236" x2="200" y2="372" stroke="var(--border-strong)" stroke-width="2.5"/>
    <line x1="320" y1="236" x2="430" y2="372" stroke="var(--accent)" stroke-width="3.5"/>
    <line x1="760" y1="236" x2="650" y2="372" stroke="var(--border-strong)" stroke-width="2"/>
    <line x1="760" y1="236" x2="880" y2="372" stroke="var(--border-strong)" stroke-width="2"/>
    <circle cx="320" cy="236" r="40" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="3.5"/>
    <text x="320" y="245" text-anchor="middle" fill="var(--accent)" font-size="26" font-family="var(--font-mono)" font-weight="700">28</text>
    <circle cx="760" cy="236" r="40" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="760" y="245" text-anchor="middle" fill="var(--text-primary)" font-size="26" font-family="var(--font-mono)">74</text>
  </g>
  <g data-step="3">
    <circle cx="200" cy="372" r="36" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="200" y="381" text-anchor="middle" fill="var(--text-primary)" font-size="24" font-family="var(--font-mono)">14</text>
    <circle cx="430" cy="372" r="40" fill="var(--accent-soft)" stroke="var(--accent-secondary)" stroke-width="4"/>
    <text x="430" y="381" text-anchor="middle" fill="var(--accent-secondary)" font-size="26" font-family="var(--font-mono)" font-weight="700">37</text>
    <circle cx="650" cy="372" r="36" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="650" y="381" text-anchor="middle" fill="var(--text-primary)" font-size="24" font-family="var(--font-mono)">62</text>
    <circle cx="880" cy="372" r="36" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="880" y="381" text-anchor="middle" fill="var(--text-primary)" font-size="24" font-family="var(--font-mono)">91</text>
    <text x="430" y="446" text-anchor="middle" fill="var(--accent-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="700">✓ Encontrado en 3 comparaciones</text>
  </g>
</svg>`;

/* ============================================================================
   3. ALGORITMOS Y PSEUDOCÓDIGO
   ============================================================================ */

const VAR_TABLE_SVG = `<svg viewBox="0 0 820 480" xmlns="http://www.w3.org/2000/svg">
  <text x="28" y="42" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">TABLA DE VARIABLES EN VIVO · TRAZA STEP-BY-STEP</text>
  <rect x="28" y="68" width="764" height="58" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
  <text x="86" y="105" fill="var(--text-secondary)" font-size="19" font-family="var(--font-mono)" font-weight="700">PASO</text>
  <text x="236" y="105" fill="var(--text-secondary)" font-size="19" font-family="var(--font-mono)" font-weight="700">i</text>
  <text x="380" y="105" fill="var(--text-secondary)" font-size="19" font-family="var(--font-mono)" font-weight="700">acc</text>
  <text x="556" y="105" fill="var(--text-secondary)" font-size="19" font-family="var(--font-mono)" font-weight="700">invariante</text>
  <g data-step="1">
    <rect x="28" y="140" width="764" height="68" rx="4" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2"/>
    <text x="86" y="182" fill="var(--accent)" font-size="22" font-family="var(--font-mono)" font-weight="700">#1</text>
    <text x="236" y="182" fill="var(--text-primary)" font-size="22" font-family="var(--font-mono)">0</text>
    <text x="380" y="182" fill="var(--text-primary)" font-size="22" font-family="var(--font-mono)">0</text>
    <text x="556" y="182" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)">sum(arr[0..0]) = 0</text>
  </g>
  <g data-step="2">
    <rect x="28" y="222" width="764" height="68" rx="4" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2"/>
    <text x="86" y="264" fill="var(--accent)" font-size="22" font-family="var(--font-mono)" font-weight="700">#2</text>
    <text x="236" y="264" fill="var(--text-primary)" font-size="22" font-family="var(--font-mono)">1</text>
    <text x="380" y="264" fill="var(--text-primary)" font-size="22" font-family="var(--font-mono)">12</text>
    <text x="556" y="264" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)">acc += arr[0] (12)</text>
  </g>
  <g data-step="3">
    <rect x="28" y="304" width="764" height="68" rx="4" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2"/>
    <text x="86" y="346" fill="var(--accent)" font-size="22" font-family="var(--font-mono)" font-weight="700">#3</text>
    <text x="236" y="346" fill="var(--text-primary)" font-size="22" font-family="var(--font-mono)">2</text>
    <text x="380" y="346" fill="var(--text-primary)" font-size="22" font-family="var(--font-mono)">30</text>
    <text x="556" y="346" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)">acc += arr[1] (18)</text>
  </g>
  <g data-step="4">
    <rect x="28" y="386" width="764" height="68" rx="4" fill="var(--accent-soft)" stroke="var(--accent-secondary)" stroke-width="3"/>
    <text x="86" y="428" fill="var(--accent-secondary)" font-size="22" font-family="var(--font-mono)" font-weight="700">#4</text>
    <text x="236" y="428" fill="var(--accent-secondary)" font-size="22" font-family="var(--font-mono)" font-weight="700">3</text>
    <text x="380" y="428" fill="var(--accent-secondary)" font-size="22" font-family="var(--font-mono)" font-weight="700">55</text>
    <text x="556" y="428" fill="var(--accent-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="700">retorna 55 · O(n)</text>
  </g>
</svg>`;

const RECURSION_STACK_SVG = `<svg viewBox="0 0 1040 480" xmlns="http://www.w3.org/2000/svg">
  <text x="32" y="40" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">TRAZA RECURSIVA · PILA DE LLAMADAS fib(4) / factorial(4)</text>
  <g data-step="1">
    <rect x="64" y="344" width="420" height="82" rx="6" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="96" y="394" fill="var(--text-primary)" font-size="25" font-family="var(--font-mono)">fact(4) → 4 × fact(3)</text>
  </g>
  <g data-step="2">
    <rect x="112" y="246" width="420" height="82" rx="6" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="144" y="296" fill="var(--text-primary)" font-size="25" font-family="var(--font-mono)">fact(3) → 3 × fact(2)</text>
  </g>
  <g data-step="3">
    <rect x="160" y="148" width="420" height="82" rx="6" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="192" y="198" fill="var(--accent)" font-size="25" font-family="var(--font-mono)">fact(2) → 2 × fact(1)</text>
  </g>
  <g data-step="4">
    <rect x="208" y="56" width="420" height="76" rx="6" fill="var(--accent-soft)" stroke="var(--accent-secondary)" stroke-width="3"/>
    <text x="240" y="103" fill="var(--accent-secondary)" font-size="25" font-family="var(--font-mono)" font-weight="700">fact(1) == 1 (caso base)</text>
    <path d="M 656 94 L 748 94 L 748 386 L 520 386" fill="none" stroke="var(--accent-secondary)" stroke-width="3.5" stroke-dasharray="9 6"/>
    <text x="774" y="150" fill="var(--accent-secondary)" font-size="22" font-family="var(--font-mono)" font-weight="700">Unwind:</text>
    <text x="774" y="206" fill="var(--text-primary)" font-size="22" font-family="var(--font-mono)">2 × 1 = 2</text>
    <text x="774" y="256" fill="var(--text-primary)" font-size="22" font-family="var(--font-mono)">3 × 2 = 6</text>
    <text x="774" y="306" fill="var(--accent)" font-size="24" font-family="var(--font-mono)" font-weight="700">4 × 6 = 24</text>
  </g>
</svg>`;

const SLIDING_WINDOW_SVG = `<svg viewBox="0 0 1080 440" xmlns="http://www.w3.org/2000/svg">
  <text x="36" y="42" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">VENTANA DESLIZANTE (k = 3) · SUMA MÁXIMA EN O(n)</text>
  <g data-step="1">
    <rect x="40" y="132" width="136" height="118" rx="6" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="108" y="202" text-anchor="middle" fill="var(--text-secondary)" font-size="36" font-family="var(--font-mono)">2</text>
    <rect x="196" y="132" width="136" height="118" rx="6" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="3"/>
    <text x="264" y="202" text-anchor="middle" fill="var(--accent)" font-size="36" font-family="var(--font-mono)" font-weight="700">7</text>
    <rect x="352" y="132" width="136" height="118" rx="6" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="3"/>
    <text x="420" y="202" text-anchor="middle" fill="var(--accent)" font-size="36" font-family="var(--font-mono)" font-weight="700">4</text>
    <rect x="508" y="132" width="136" height="118" rx="6" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="3"/>
    <text x="576" y="202" text-anchor="middle" fill="var(--accent)" font-size="36" font-family="var(--font-mono)" font-weight="700">9</text>
    <rect x="664" y="132" width="136" height="118" rx="6" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="732" y="202" text-anchor="middle" fill="var(--text-primary)" font-size="36" font-family="var(--font-mono)">1</text>
    <rect x="820" y="132" width="136" height="118" rx="6" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="888" y="202" text-anchor="middle" fill="var(--text-primary)" font-size="36" font-family="var(--font-mono)">5</text>
  </g>
  <g data-step="2">
    <rect x="182" y="114" width="476" height="154" rx="10" fill="none" stroke="var(--accent-secondary)" stroke-width="3.5" stroke-dasharray="10 6"/>
    <text x="420" y="96" text-anchor="middle" fill="var(--accent-secondary)" font-size="22" font-family="var(--font-mono)" font-weight="700">Ventana activa [1..3] · suma = 20</text>
  </g>
  <g data-step="3">
    <text x="40" y="346" fill="var(--text-primary)" font-size="22" font-family="var(--font-mono)">nextSum = currentSum - arr[left] + arr[right + 1]</text>
    <text x="40" y="392" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)">Reutiliza el trabajo previo evitando recomputar k elementos en cada paso.</text>
  </g>
</svg>`;

/* ============================================================================
   4. GRÁFICOS MATEMÁTICOS Y ESTADÍSTICOS (100% PURE SVG)
   ============================================================================ */

const CARTESIAN_INTEGRAL_SVG = `<svg viewBox="0 0 1120 500" xmlns="http://www.w3.org/2000/svg">
  <text x="44" y="40" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">PLANO CARTESIANO · f(x) = 0.25x² + sin(x) + 1  ·  ∫ₐᵇ f(x) dx</text>
  <g data-step="1">
    <line x1="96" y1="420" x2="1056" y2="420" stroke="var(--border-strong)" stroke-width="2.5"/>
    <line x1="168" y1="70" x2="168" y2="452" stroke="var(--border-strong)" stroke-width="2.5"/>
    <line x1="168" y1="320" x2="1040" y2="320" stroke="var(--border-strong)" stroke-width="1" stroke-dasharray="6 6"/>
    <line x1="168" y1="220" x2="1040" y2="220" stroke="var(--border-strong)" stroke-width="1" stroke-dasharray="6 6"/>
    <line x1="168" y1="120" x2="1040" y2="120" stroke="var(--border-strong)" stroke-width="1" stroke-dasharray="6 6"/>
    <text x="1044" y="446" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)">x</text>
    <text x="140" y="84" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)">f(x)</text>
  </g>
  <g data-step="2">
    <path d="M 328 420 L 328 310 C 440 245, 560 295, 670 218 C 740 172, 792 146, 840 124 L 840 420 Z" fill="var(--accent-soft)" stroke="none"/>
    <line x1="328" y1="310" x2="328" y2="420" stroke="var(--accent-secondary)" stroke-width="2.5" stroke-dasharray="6 6"/>
    <line x1="840" y1="124" x2="840" y2="420" stroke="var(--accent-secondary)" stroke-width="2.5" stroke-dasharray="6 6"/>
    <text x="328" y="454" text-anchor="middle" fill="var(--accent-secondary)" font-size="22" font-family="var(--font-mono)" font-weight="700">a</text>
    <text x="840" y="454" text-anchor="middle" fill="var(--accent-secondary)" font-size="22" font-family="var(--font-mono)" font-weight="700">b</text>
  </g>
  <g data-step="3">
    <path d="M 168 360 C 240 342, 286 332, 328 310 C 440 245, 560 295, 670 218 C 764 152, 854 114, 980 86" fill="none" stroke="var(--accent)" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="328" cy="310" r="8" fill="var(--accent-secondary)"/>
    <circle cx="840" cy="124" r="8" fill="var(--accent-secondary)"/>
    <rect x="520" y="294" width="236" height="62" rx="6" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2"/>
    <text x="638" y="333" text-anchor="middle" fill="var(--accent)" font-size="23" font-family="var(--font-mono)" font-weight="700">Área = 14.82 u²</text>
  </g>
</svg>`;

const STATS_DISTRIBUTION_SVG = `<svg viewBox="0 0 1120 500" xmlns="http://www.w3.org/2000/svg">
  <text x="40" y="40" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">DISTRIBUCIÓN ESTADÍSTICA · LATENCIA DE RESPUESTA (μ = 42ms, σ = 9ms)</text>
  <line x1="88" y1="414" x2="1048" y2="414" stroke="var(--border-strong)" stroke-width="2.5"/>
  <line x1="88" y1="84" x2="88" y2="414" stroke="var(--border-strong)" stroke-width="2.5"/>
  <g data-step="1">
    <rect x="132" y="352" width="96" height="62" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <rect x="252" y="286" width="96" height="128" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <rect x="372" y="190" width="96" height="224" rx="4" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/>
    <rect x="492" y="116" width="96" height="298" rx="4" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="3"/>
    <rect x="612" y="176" width="96" height="238" rx="4" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/>
    <rect x="732" y="294" width="96" height="120" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <rect x="852" y="360" width="96" height="54" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2"/>
    <text x="180" y="450" text-anchor="middle" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)">15ms</text>
    <text x="300" y="450" text-anchor="middle" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)">25ms</text>
    <text x="420" y="450" text-anchor="middle" fill="var(--accent)" font-size="18" font-family="var(--font-mono)">35ms</text>
    <text x="540" y="450" text-anchor="middle" fill="var(--accent)" font-size="19" font-family="var(--font-mono)" font-weight="700">42ms</text>
    <text x="660" y="450" text-anchor="middle" fill="var(--accent)" font-size="18" font-family="var(--font-mono)">50ms</text>
    <text x="780" y="450" text-anchor="middle" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)">65ms</text>
    <text x="900" y="450" text-anchor="middle" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)">80ms</text>
  </g>
  <g data-step="2">
    <path d="M 120 398 C 240 388, 350 264, 456 150 C 504 100, 576 100, 624 150 C 730 264, 840 388, 972 398" fill="none" stroke="var(--accent-secondary)" stroke-width="4" stroke-linecap="round"/>
    <line x1="540" y1="88" x2="540" y2="414" stroke="var(--accent-secondary)" stroke-width="2.5" stroke-dasharray="8 6"/>
    <text x="556" y="106" fill="var(--accent-secondary)" font-size="21" font-family="var(--font-mono)" font-weight="700">μ = 42ms · 68.2% en ±1σ</text>
  </g>
</svg>`;

const ASYMPTOTIC_BIGO_SVG = `<svg viewBox="0 0 1120 500" xmlns="http://www.w3.org/2000/svg">
  <text x="40" y="40" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">COMPLEJIDAD ASINTÓTICA · COMPARATIVA DE CRECIMIENTO T(n)</text>
  <line x1="96" y1="422" x2="1040" y2="422" stroke="var(--border-strong)" stroke-width="2.5"/>
  <line x1="96" y1="74" x2="96" y2="422" stroke="var(--border-strong)" stroke-width="2.5"/>
  <text x="1032" y="456" text-anchor="end" fill="var(--text-secondary)" font-size="19" font-family="var(--font-mono)">Tamaño de entrada (n) →</text>
  <text x="114" y="96" fill="var(--text-secondary)" font-size="19" font-family="var(--font-mono)">Operaciones</text>
  <g data-step="1">
    <path d="M 96 404 L 960 404" fill="none" stroke="var(--text-secondary)" stroke-width="3"/>
    <text x="976" y="410" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">O(1)</text>
    <path d="M 96 410 C 220 374, 480 356, 960 344" fill="none" stroke="var(--accent)" stroke-width="4"/>
    <text x="976" y="350" fill="var(--accent)" font-size="21" font-family="var(--font-mono)" font-weight="700">O(log n)</text>
  </g>
  <g data-step="2">
    <path d="M 96 416 L 960 226" fill="none" stroke="var(--text-primary)" stroke-width="3.5"/>
    <text x="976" y="232" fill="var(--text-primary)" font-size="20" font-family="var(--font-mono)" font-weight="600">O(n)</text>
    <path d="M 96 416 C 320 356, 620 242, 860 112" fill="none" stroke="var(--accent-secondary)" stroke-width="4"/>
    <text x="876" y="116" fill="var(--accent-secondary)" font-size="21" font-family="var(--font-mono)" font-weight="700">O(n log n)</text>
  </g>
  <g data-step="3">
    <path d="M 96 420 C 260 412, 410 318, 520 84" fill="none" stroke="#EF4444" stroke-width="4" stroke-dasharray="10 6"/>
    <text x="536" y="102" fill="#EF4444" font-size="22" font-family="var(--font-mono)" font-weight="700">O(n²)</text>
  </g>
</svg>`;

/* ============================================================================
   0. PLANTILLAS UNIVERSALES (LIMPIAS, VISUALES Y REUTILIZABLES)
   ============================================================================ */

const UNIVERSAL_HERO_GRAPHIC_SVG = `<svg viewBox="0 0 640 520" xmlns="http://www.w3.org/2000/svg">
  <rect x="44" y="44" width="552" height="432" rx="20" fill="none" stroke="var(--border-strong)" stroke-width="2" stroke-dasharray="10 8"/>
  <circle cx="320" cy="250" r="144" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="3"/>
  <circle cx="320" cy="250" r="88" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="6 6"/>
  <path d="M 224 326 L 320 156 L 416 326 Z" fill="none" stroke="var(--text-primary)" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="320" cy="156" r="10" fill="var(--accent)"/>
  <circle cx="224" cy="326" r="8" fill="var(--text-primary)"/>
  <circle cx="416" cy="326" r="8" fill="var(--accent-secondary)"/>
  <text x="320" y="438" text-anchor="middle" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)">ZONA VISUAL · IMAGEN O GRÁFICO</text>
</svg>`;

const UNIVERSAL_COMPARE_A_SVG = `<svg viewBox="0 0 420 120" xmlns="http://www.w3.org/2000/svg">
  <rect x="16" y="18" width="84" height="84" rx="14" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.5"/>
  <path d="M 40 60 L 54 74 L 80 46" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="122" y="54" fill="var(--accent)" font-size="16" font-family="var(--font-mono)" font-weight="700">ENFOQUE A</text>
  <text x="122" y="86" fill="var(--text-primary)" font-size="28" font-family="var(--font-body)" font-weight="700">Opción Propuesta</text>
</svg>`;

const UNIVERSAL_COMPARE_B_SVG = `<svg viewBox="0 0 420 120" xmlns="http://www.w3.org/2000/svg">
  <rect x="16" y="18" width="84" height="84" rx="14" fill="none" stroke="var(--border-strong)" stroke-width="2.5"/>
  <circle cx="58" cy="60" r="22" fill="none" stroke="var(--text-secondary)" stroke-width="3"/>
  <text x="122" y="54" fill="var(--text-secondary)" font-size="16" font-family="var(--font-mono)" font-weight="700">ENFOQUE B</text>
  <text x="122" y="86" fill="var(--text-primary)" font-size="28" font-family="var(--font-body)" font-weight="700">Alternativa Base</text>
</svg>`;

const UNIVERSAL_PROCESS_1_SVG = `<svg viewBox="0 0 440 220" xmlns="http://www.w3.org/2000/svg">
  <circle cx="220" cy="110" r="64" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="3"/>
  <text x="220" y="124" text-anchor="middle" fill="var(--accent)" font-size="44" font-family="var(--font-mono)" font-weight="700">01</text>
</svg>`;

const UNIVERSAL_PROCESS_2_SVG = `<svg viewBox="0 0 440 220" xmlns="http://www.w3.org/2000/svg">
  <rect x="156" y="46" width="128" height="128" rx="18" fill="none" stroke="var(--accent)" stroke-width="3"/>
  <text x="220" y="124" text-anchor="middle" fill="var(--text-primary)" font-size="44" font-family="var(--font-mono)" font-weight="700">02</text>
</svg>`;

const UNIVERSAL_PROCESS_3_SVG = `<svg viewBox="0 0 440 220" xmlns="http://www.w3.org/2000/svg">
  <polygon points="220,38 292,168 148,168" fill="none" stroke="var(--accent-secondary)" stroke-width="3" stroke-linejoin="round"/>
  <text x="220" y="144" text-anchor="middle" fill="var(--accent-secondary)" font-size="38" font-family="var(--font-mono)" font-weight="700">03</text>
</svg>`;

/* ============================================================================
   CATALOG EXPORT
   ============================================================================ */

export const VISUALIZATION_LIBRARY: VisualizationTemplate[] = [
  // ---- HIGH-CRAFT RICH TEMPLATES REGISTRY (slideTemplates.ts) ----
  ...SLIDE_TEMPLATE_REGISTRY,
  // ---- 0. PLANTILLAS UNIVERSALES ----
  {
    id: 'universal-cover-visual',
    category: 'universal-layouts',
    name: 'Introducción / Portada Visual',
    summary: 'Título protagonista, subtítulo conciso, etiqueta superior y zona abierta para imagen o gráfico destacado.',
    isDefault: true,
    createSlide: () => ({
      id: uid('slide-univ-cover'),
      layout: 'custom-scene',
      title: 'Título Principal de la Sesión',
      subtitle: 'Una idea clara en una sola frase que enmarca el propósito de la presentación.',
      notes: '### Portada Visual\n- Arrastra cualquier bloque o reemplaza el gráfico derecho con una imagen propia (Ctrl+V o subir archivo).',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'auto', durationSec: 5.0 },
      elements: [
        {
          id: uid('eyebrow'),
          type: 'container',
          label: 'Etiqueta Superior',
          x: 116,
          y: 180,
          w: 420,
          h: 66,
          zIndex: 10,
          title: 'CAPÍTULO 01 · INTRODUCCIÓN',
          content: '',
          fontSize: 20,
          highlighted: true,
          containerStyle: 'outline',
        },
        {
          id: uid('hero-title'),
          type: 'text',
          label: 'Título y Subtítulo',
          x: 116,
          y: 280,
          w: 960,
          h: 460,
          zIndex: 11,
          title: 'Diseña ideas con claridad visual',
          content: 'Una frase breve y directa que prepara a la audiencia sin saturar la pantalla.',
          fontSize: 76,
          align: 'left',
          containerStyle: 'open',
        },
        {
          id: uid('hero-visual'),
          type: 'svg-graphic',
          label: 'Gráfico Destacado',
          x: 1140,
          y: 170,
          w: 664,
          h: 720,
          zIndex: 9,
          containerStyle: 'open',
          svg: UNIVERSAL_HERO_GRAPHIC_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('hero-visual'),
        type: 'svg-graphic',
        label: 'Gráfico Destacado',
        x: 1140,
        y: 170,
        w: 664,
        h: 720,
        containerStyle: 'open',
        svg: UNIVERSAL_HERO_GRAPHIC_SVG,
      },
    ],
  },

  {
    id: 'universal-split-image-ideas',
    category: 'universal-layouts',
    name: 'Split Imagen + Ideas',
    summary: 'Mitad del lienzo para una imagen recortable (subir, pegar Ctrl+V o URL) y mitad para título + 3 puntos clave.',
    isDefault: true,
    createSlide: () => ({
      id: uid('slide-univ-split'),
      layout: 'custom-scene',
      title: 'Split Imagen + Ideas',
      subtitle: 'Narrativa visual equilibrada con marco fotográfico recortable',
      notes: '### Split Imagen + Ideas\n- Haz clic en el marco izquierdo para subir una imagen, pegar con Ctrl+V o recortar libremente.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.45 },
      elements: [
        {
          id: uid('split-img'),
          type: 'image',
          label: 'Imagen Principal',
          x: 100,
          y: 110,
          w: 840,
          h: 860,
          zIndex: 10,
          imageSrc: '',
          imageAlt: 'Imagen destacada',
          imageFit: 'cover',
          imageMask: 'rounded',
          crop: { top: 0, right: 0, bottom: 0, left: 0 },
          imageZoom: 1,
          imageOffsetX: 50,
          imageOffsetY: 50,
          containerStyle: 'open',
        },
        {
          id: uid('split-hdr'),
          type: 'text',
          label: 'Título Derecho',
          x: 1020,
          y: 130,
          w: 780,
          h: 170,
          zIndex: 11,
          title: 'Tres claves para recordar',
          content: 'Sube o pega una imagen (Ctrl+V) a la izquierda y sintetiza tus ideas.',
          fontSize: 54,
          align: 'left',
          containerStyle: 'open',
        },
        {
          id: uid('idea-1'),
          type: 'container',
          label: 'Idea 01',
          x: 1020,
          y: 360,
          w: 780,
          h: 168,
          zIndex: 12,
          revealStep: 1,
          title: '01 · Contexto directo',
          content: 'Una oración corta que conecta la imagen con el mensaje principal.',
          fontSize: 28,
          highlighted: true,
          containerStyle: 'solid',
        },
        {
          id: uid('idea-2'),
          type: 'container',
          label: 'Idea 02',
          x: 1020,
          y: 560,
          w: 780,
          h: 168,
          zIndex: 13,
          revealStep: 2,
          title: '02 · Evidencia concreta',
          content: 'Dato verificable o ejemplo práctico que respalda la tesis.',
          fontSize: 28,
          containerStyle: 'outline',
        },
        {
          id: uid('idea-3'),
          type: 'container',
          label: 'Idea 03',
          x: 1020,
          y: 760,
          w: 780,
          h: 168,
          zIndex: 14,
          revealStep: 3,
          title: '03 · Siguiente paso',
          content: 'Acción o conclusión inmediata para cerrar la idea.',
          fontSize: 28,
          containerStyle: 'outline',
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('split-img'),
        type: 'image',
        label: 'Imagen Recortable',
        x: 120,
        y: 220,
        w: 780,
        h: 640,
        imageSrc: '',
        imageAlt: 'Imagen recortable',
        imageFit: 'cover',
        imageMask: 'rounded',
        crop: { top: 0, right: 0, bottom: 0, left: 0 },
        imageZoom: 1,
        imageOffsetX: 50,
        imageOffsetY: 50,
        containerStyle: 'open',
      },
    ],
  },

  {
    id: 'universal-two-column-compare',
    category: 'universal-layouts',
    name: 'Comparativa Visual (2 Columnas)',
    summary: 'Dos columnas limpias en contraste con cabecera visual e ícono/gráfico para comparar alternativas.',
    isDefault: true,
    createSlide: () => ({
      id: uid('slide-univ-compare'),
      layout: 'custom-scene',
      title: 'Comparativa Visual',
      subtitle: 'Contraste directo entre dos opciones o escenarios',
      notes: '### Comparativa Visual\n- Revela la columna A y luego la columna B paso a paso para contrastar ventajas y trade-offs.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.45 },
      elements: [
        {
          id: uid('cmp-hdr'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 84,
          w: 1688,
          h: 140,
          zIndex: 10,
          title: 'Comparativa de Enfoques',
          content: 'Dos caminos claros evaluados bajo el mismo criterio.',
          fontSize: 54,
          align: 'left',
          containerStyle: 'open',
        },
        {
          id: uid('cmp-a-ico'),
          type: 'svg-graphic',
          label: 'Cabecera Columna A',
          x: 116,
          y: 264,
          w: 810,
          h: 150,
          zIndex: 12,
          revealStep: 1,
          containerStyle: 'open',
          svg: UNIVERSAL_COMPARE_A_SVG,
        },
        {
          id: uid('cmp-a-body'),
          type: 'container',
          label: 'Columna A',
          x: 116,
          y: 430,
          w: 810,
          h: 520,
          zIndex: 11,
          revealStep: 1,
          title: 'Ventajas clave',
          content: '• Menor fricción operativa desde el primer día.\n• Escalado limpio y predecible.\n• Costo de mantenimiento controlado.',
          fontSize: 30,
          highlighted: true,
          containerStyle: 'solid',
        },
        {
          id: uid('cmp-b-ico'),
          type: 'svg-graphic',
          label: 'Cabecera Columna B',
          x: 994,
          y: 264,
          w: 810,
          h: 150,
          zIndex: 14,
          revealStep: 2,
          containerStyle: 'open',
          svg: UNIVERSAL_COMPARE_B_SVG,
        },
        {
          id: uid('cmp-b-body'),
          type: 'container',
          label: 'Columna B',
          x: 994,
          y: 430,
          w: 810,
          h: 520,
          zIndex: 13,
          revealStep: 2,
          title: 'Consideraciones',
          content: '• Requiere configuración manual inicial.\n• Mayor acoplamiento en cambios futuros.\n• Útil solo en despliegues acotados.',
          fontSize: 30,
          containerStyle: 'outline',
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('cmp-a'),
        type: 'container',
        label: 'Columna A',
        x: 116,
        y: 300,
        w: 810,
        h: 560,
        title: 'Enfoque A',
        content: '• Beneficio principal\n• Impacto medible',
        fontSize: 30,
        highlighted: true,
        containerStyle: 'solid',
      },
      {
        id: uid('cmp-b'),
        type: 'container',
        label: 'Columna B',
        x: 994,
        y: 300,
        w: 810,
        h: 560,
        title: 'Enfoque B',
        content: '• Alternativa base\n• Trade-off principal',
        fontSize: 30,
        containerStyle: 'outline',
      },
    ],
  },

  {
    id: 'universal-process-showcase',
    category: 'universal-layouts',
    name: 'Showcase / Galería de Procesos',
    summary: '3 tarjetas visuales con gráfico superior (o imagen) y descripción mínima en secuencia.',
    isDefault: true,
    createSlide: () => ({
      id: uid('slide-univ-showcase'),
      layout: 'custom-scene',
      title: 'Galería de Procesos',
      subtitle: 'Tres etapas visuales en progresión limpia',
      notes: '### Showcase / Galería de Procesos\n- Cada tarjeta puede sustituir su SVG superior por una imagen propia.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.45 },
      elements: [
        {
          id: uid('sh-hdr'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 84,
          w: 1688,
          h: 136,
          zIndex: 10,
          title: 'Cómo funciona en 3 pasos',
          content: 'Un flujo visual limpio, sin ruido ni bloques densos.',
          fontSize: 54,
          align: 'left',
          containerStyle: 'open',
        },
        {
          id: uid('sh-g1'),
          type: 'svg-graphic',
          label: 'Gráfico Paso 01',
          x: 116,
          y: 274,
          w: 528,
          h: 260,
          zIndex: 11,
          revealStep: 1,
          containerStyle: 'outline',
          svg: UNIVERSAL_PROCESS_1_SVG,
        },
        {
          id: uid('sh-c1'),
          type: 'container',
          label: 'Tarjeta 01',
          x: 116,
          y: 556,
          w: 528,
          h: 360,
          zIndex: 12,
          revealStep: 1,
          title: 'Explorar',
          content: 'Define el problema central y reúne la evidencia clave.',
          fontSize: 30,
          highlighted: true,
          containerStyle: 'solid',
        },
        {
          id: uid('sh-g2'),
          type: 'svg-graphic',
          label: 'Gráfico Paso 02',
          x: 696,
          y: 274,
          w: 528,
          h: 260,
          zIndex: 13,
          revealStep: 2,
          containerStyle: 'outline',
          svg: UNIVERSAL_PROCESS_2_SVG,
        },
        {
          id: uid('sh-c2'),
          type: 'container',
          label: 'Tarjeta 02',
          x: 696,
          y: 556,
          w: 528,
          h: 360,
          zIndex: 14,
          revealStep: 2,
          title: 'Construir',
          content: 'Itera prototipos pequeños con validación continua.',
          fontSize: 30,
          containerStyle: 'outline',
        },
        {
          id: uid('sh-g3'),
          type: 'svg-graphic',
          label: 'Gráfico Paso 03',
          x: 1276,
          y: 274,
          w: 528,
          h: 260,
          zIndex: 15,
          revealStep: 3,
          containerStyle: 'outline',
          svg: UNIVERSAL_PROCESS_3_SVG,
        },
        {
          id: uid('sh-c3'),
          type: 'container',
          label: 'Tarjeta 03',
          x: 1276,
          y: 556,
          w: 528,
          h: 360,
          zIndex: 16,
          revealStep: 3,
          title: 'Escalar',
          content: 'Estandariza lo que funciona y mide el impacto real.',
          fontSize: 30,
          containerStyle: 'outline',
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('sh-card'),
        type: 'container',
        label: 'Tarjeta de Proceso',
        x: 696,
        y: 360,
        w: 528,
        h: 360,
        title: '01 · Etapa Clave',
        content: 'Descripción breve de alto impacto.',
        fontSize: 30,
        highlighted: true,
        containerStyle: 'solid',
      },
    ],
  },

  {
    id: 'universal-impact-metric',
    category: 'universal-layouts',
    name: 'Impacto / Métrica o Cita',
    summary: 'Gran número, métrica protagonista o frase central con foco absoluto en el color de acento.',
    isDefault: true,
    createSlide: () => ({
      id: uid('slide-univ-impact'),
      layout: 'custom-scene',
      title: 'Impacto / Métrica Clave',
      subtitle: 'Un solo dato memorable que domina el espacio',
      notes: '### Impacto / Métrica\n- Haz doble clic en el número o cita central para personalizarlo al instante.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'auto', durationSec: 5.0 },
      elements: [
        {
          id: uid('imp-eyebrow'),
          type: 'text',
          label: 'Contexto Superior',
          x: 360,
          y: 200,
          w: 1200,
          h: 90,
          zIndex: 10,
          title: '',
          content: 'RESULTADO PRINCIPAL DEL TRIMESTRE',
          fontSize: 28,
          align: 'center',
          containerStyle: 'open',
        },
        {
          id: uid('imp-number'),
          type: 'text',
          label: 'Métrica Protagonista',
          x: 240,
          y: 310,
          w: 1440,
          h: 280,
          zIndex: 11,
          title: '3.8× más rápido',
          content: '',
          fontSize: 132,
          align: 'center',
          highlighted: true,
          containerStyle: 'open',
        },
        {
          id: uid('imp-quote'),
          type: 'container',
          label: 'Explicación Concisa',
          x: 420,
          y: 650,
          w: 1080,
          h: 210,
          zIndex: 12,
          title: 'Reducción sostenida de latencia p99',
          content: 'Menos complejidad accidental, mayor legibilidad y respuesta inmediata para el usuario final.',
          fontSize: 28,
          align: 'center',
          containerStyle: 'outline',
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('imp-number'),
        type: 'text',
        label: 'Métrica Protagonista',
        x: 320,
        y: 360,
        w: 1280,
        h: 240,
        title: '99.95%',
        content: 'Disponibilidad verificada en producción.',
        fontSize: 120,
        align: 'center',
        highlighted: true,
        containerStyle: 'open',
      },
    ],
  },

  {
    id: 'universal-blank-canvas',
    category: 'universal-layouts',
    name: 'Lienzo en Blanco (Escena Libre)',
    summary: 'Escena libre 1920×1080 lista para componer libremente con texto, imágenes, formas, SVG, código o 3D.',
    isDefault: true,
    createSlide: () => ({
      id: uid('slide-univ-blank'),
      layout: 'custom-scene',
      title: 'Lienzo en Blanco',
      subtitle: 'Escena libre para diseñar sin restricciones',
      notes: '### Lienzo en Blanco\n- Usa la barra rápida de elementos (+ Texto, + Imagen, + Forma, + SVG) o pega una imagen con Ctrl+V.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'auto', durationSec: 5.0 },
      elements: [],
    }),
    createInsertElements: () => [
      {
        id: uid('blank-txt'),
        type: 'text',
        label: 'Texto Libre',
        x: 240,
        y: 420,
        w: 1440,
        h: 200,
        title: 'Nuevo bloque de texto',
        content: 'Arrastra, redimensiona o rota libremente en todo el lienzo 1920×1080.',
        fontSize: 56,
        align: 'center',
        containerStyle: 'open',
      },
    ],
  },

  // ---- 1. ARREGLOS Y MATRICES ----
  {
    id: 'array-1d-pointers',
    category: 'arrays-matrices',
    name: 'Arreglo 1D con punteros (i, j, mid)',
    summary: 'Visualización canónica de búsqueda binaria o dos punteros sobre memoria contigua.',
    isDefault: true,
    createSlide: () => ({
      id: uid('slide-arr1d'),
      layout: 'custom-scene',
      title: 'Arreglo 1D con punteros (i, j, mid)',
      subtitle: 'Invariante de partición binaria sobre bloques contiguos',
      notes: '### Arreglo 1D con punteros\n- Avanza paso a paso para mostrar el arreglo base, los extremos `i`/`j` y el pivote `mid`.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.45 },
      elements: [
        {
          id: uid('title'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 80,
          w: 1688,
          h: 150,
          title: 'Partición binaria con punteros (i, mid, j)',
          content: 'Acceso indexado O(1) reduciendo el rango candidato a la mitad en cada iteración.',
          fontSize: 54,
        },
        {
          id: uid('svg-arr1d'),
          type: 'svg-graphic',
          containerStyle: 'open',
          label: 'Arreglo 1D con punteros',
          x: 116,
          y: 270,
          w: 1688,
          h: 700,
          svg: ARRAY_1D_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('svg-arr1d'),
        type: 'svg-graphic',
        label: 'Arreglo 1D con punteros',
        x: 220,
        y: 280,
        w: 1480,
        h: 580,
        svg: ARRAY_1D_SVG,
      },
    ],
  },
  {
    id: 'matrix-2d-traversal',
    category: 'arrays-matrices',
    name: 'Matriz 2D con recorrido de celdas',
    summary: 'Recorrido row-major con fórmula de desplazamiento lineal r·C + c.',
    isDefault: false,
    createSlide: () => ({
      id: uid('slide-mat2d'),
      layout: 'custom-scene',
      title: 'Matriz 2D y localidad de caché',
      subtitle: 'Mapeo lineal de filas y columnas sobre RAM',
      notes: '### Matriz 2D\n- Explica por qué recorrer por filas aprovecha las líneas de caché contiguas.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.45 },
      elements: [
        {
          id: uid('title'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 80,
          w: 1688,
          h: 146,
          title: 'Matriz 2D · Recorrido de celdas',
          content: 'Mapeo determinista de coordenadas bidimensionales (r, c) a direcciones lineales.',
          fontSize: 54,
        },
        {
          id: uid('svg-mat2d'),
          type: 'svg-graphic',
          containerStyle: 'open',
          label: 'Matriz 2D',
          x: 116,
          y: 266,
          w: 1688,
          h: 710,
          svg: MATRIX_2D_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('svg-mat2d'),
        type: 'svg-graphic',
        label: 'Matriz 2D',
        x: 240,
        y: 260,
        w: 1440,
        h: 620,
        svg: MATRIX_2D_SVG,
      },
    ],
  },
  {
    id: 'stack-queue-linear',
    category: 'arrays-matrices',
    name: 'Pila y Cola (LIFO / FIFO)',
    summary: 'Comparativa lado a lado de inserción y extracción en tiempo constante O(1).',
    isDefault: false,
    createSlide: () => ({
      id: uid('slide-sq'),
      layout: 'custom-scene',
      title: 'Pila (LIFO) vs Cola (FIFO)',
      subtitle: 'Disciplinas de acceso en estructuras lineales',
      notes: '### Pila y Cola\n- Contrasta el tope único de la pila con los extremos front/back de la cola.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.45 },
      elements: [
        {
          id: uid('title'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 80,
          w: 1688,
          h: 146,
          title: 'Disciplinas lineales: Pila vs Cola',
          content: 'Dos políticas de ordenamiento con operaciones críticas acotadas en O(1).',
          fontSize: 54,
        },
        {
          id: uid('svg-sq'),
          type: 'svg-graphic',
          containerStyle: 'open',
          label: 'Pila y Cola',
          x: 116,
          y: 268,
          w: 1688,
          h: 700,
          svg: STACK_QUEUE_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('svg-sq'),
        type: 'svg-graphic',
        label: 'Pila y Cola',
        x: 220,
        y: 270,
        w: 1480,
        h: 600,
        svg: STACK_QUEUE_SVG,
      },
    ],
  },

  // ---- 2. GRAFOS Y ÁRBOLES ----
  {
    id: 'git-branch-graph',
    category: 'graphs-trees',
    name: 'Grafo de ramas Git',
    summary: 'Topología DAG con bifurcación, evolución paralela y commit de merge.',
    isDefault: true,
    createSlide: () => ({
      id: uid('slide-git'),
      layout: 'git-topology',
      title: 'Divergencia e integración en el grafo Git',
      subtitle: 'Commits inmutables, ramas paralelas y fusión preservando historial.',
      notes: '### Grafo de ramas Git\n- Usa Shift + Rueda o Paso a paso para explicar cada fase de la rama.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.55 },
      gitData: {
        ...DEFAULT_GIT_DATA,
        commitLabels: [...DEFAULT_GIT_DATA.commitLabels],
        commitNotes: [...DEFAULT_GIT_DATA.commitNotes],
        phaseHints: [...DEFAULT_GIT_DATA.phaseHints],
      },
    }),
    createInsertElements: () => [
      {
        id: uid('svg-git-mini'),
        type: 'svg-graphic',
        label: 'Grafo de ramas Git',
        x: 200,
        y: 270,
        w: 1520,
        h: 580,
        svg: `<svg viewBox="0 0 1120 420" xmlns="http://www.w3.org/2000/svg">
  <text x="36" y="42" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">TOPOLOGÍA DAG GIT · main &amp; feature/cache</text>
  <line x1="120" y1="260" x2="980" y2="260" stroke="var(--accent)" stroke-width="4.5"/>
  <path d="M 320 260 C 400 260, 410 136, 490 136 L 710 136 C 790 136, 800 260, 880 260" fill="none" stroke="var(--accent-secondary)" stroke-width="4.5"/>
  <circle cx="140" cy="260" r="26" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="3.5"/>
  <text x="140" y="268" text-anchor="middle" fill="var(--text-primary)" font-size="18" font-family="var(--font-mono)" font-weight="700">C1</text>
  <circle cx="320" cy="260" r="26" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="3.5"/>
  <text x="320" y="268" text-anchor="middle" fill="var(--text-primary)" font-size="18" font-family="var(--font-mono)" font-weight="700">C2</text>
  <circle cx="510" cy="136" r="26" fill="var(--bg-surface)" stroke="var(--accent-secondary)" stroke-width="3.5"/>
  <text x="510" y="144" text-anchor="middle" fill="var(--accent-secondary)" font-size="18" font-family="var(--font-mono)" font-weight="700">F1</text>
  <circle cx="690" cy="136" r="26" fill="var(--bg-surface)" stroke="var(--accent-secondary)" stroke-width="3.5"/>
  <text x="690" y="144" text-anchor="middle" fill="var(--accent-secondary)" font-size="18" font-family="var(--font-mono)" font-weight="700">F2</text>
  <circle cx="610" cy="260" r="26" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="3.5"/>
  <text x="610" y="268" text-anchor="middle" fill="var(--text-primary)" font-size="18" font-family="var(--font-mono)" font-weight="700">C3</text>
  <circle cx="880" cy="260" r="30" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="4"/>
  <text x="880" y="268" text-anchor="middle" fill="var(--accent)" font-size="19" font-family="var(--font-mono)" font-weight="700">M1</text>
</svg>`,
      },
    ],
  },
  {
    id: 'weighted-graph-dijkstra',
    category: 'graphs-trees',
    name: 'Grafo dirigido ponderado (BFS / Dijkstra)',
    summary: 'Relajación de aristas ponderadas con distancias mínimas etiquetadas.',
    isDefault: false,
    createSlide: () => ({
      id: uid('slide-dijkstra'),
      layout: 'custom-scene',
      title: 'Camino mínimo con Dijkstra',
      subtitle: 'Relajación voraz de aristas con pesos no negativos',
      notes: '### Grafo ponderado\n- Destaca la ruta óptima `S → A → D → T` de costo acumulado 6.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.45 },
      elements: [
        {
          id: uid('title'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 80,
          w: 1688,
          h: 146,
          title: 'Grafo ponderado · Ruta mínima Dijkstra',
          content: 'Expansión ordenada por cola de prioridad relajando distancias acumuladas.',
          fontSize: 54,
        },
        {
          id: uid('svg-dijkstra'),
          type: 'svg-graphic',
          containerStyle: 'open',
          label: 'Grafo Dijkstra',
          x: 116,
          y: 266,
          w: 1688,
          h: 710,
          svg: WEIGHTED_GRAPH_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('svg-dijkstra'),
        type: 'svg-graphic',
        label: 'Grafo Dijkstra',
        x: 200,
        y: 260,
        w: 1520,
        h: 620,
        svg: WEIGHTED_GRAPH_SVG,
      },
    ],
  },
  {
    id: 'binary-search-tree',
    category: 'graphs-trees',
    name: 'Árbol Binario de Búsqueda (BST)',
    summary: 'Invariante izquierda < raíz < derecha con ruta de búsqueda resaltada.',
    isDefault: false,
    createSlide: () => ({
      id: uid('slide-bst'),
      layout: 'custom-scene',
      title: 'Árbol Binario de Búsqueda (BST)',
      subtitle: 'Búsqueda jerárquica en O(h) sobre nodos ordenados',
      notes: '### BST\n- Muestra cada bifurcación desde la raíz 50 hasta localizar la clave 37.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.45 },
      elements: [
        {
          id: uid('title'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 80,
          w: 1688,
          h: 146,
          title: 'Árbol Binario de Búsqueda (BST)',
          content: 'Cada comparación descarta un subárbol completo preservando orden total.',
          fontSize: 54,
        },
        {
          id: uid('svg-bst'),
          type: 'svg-graphic',
          containerStyle: 'open',
          label: 'Árbol BST',
          x: 116,
          y: 266,
          w: 1688,
          h: 710,
          svg: BST_TREE_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('svg-bst'),
        type: 'svg-graphic',
        label: 'Árbol BST',
        x: 200,
        y: 260,
        w: 1520,
        h: 620,
        svg: BST_TREE_SVG,
      },
    ],
  },

  // ---- 3. ALGORITMOS Y PSEUDOCÓDIGO ----
  {
    id: 'pseudocode-var-table',
    category: 'algorithms-pseudocode',
    name: 'Pseudocódigo + tabla de variables en vivo',
    summary: 'Ejecución paso a paso sincronizada entre código y tabla de estado.',
    isDefault: true,
    createSlide: () => ({
      id: uid('slide-pseudo'),
      layout: 'custom-scene',
      title: 'Pseudocódigo + tabla de variables',
      subtitle: 'Seguimiento determinista de invariantes en cada iteración',
      notes: '### Pseudocódigo + Tabla\n- Cada pulsación avanza simultáneamente la línea activa y la fila de la tabla.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.45 },
      elements: [
        {
          id: uid('title'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 78,
          w: 1688,
          h: 142,
          title: 'Traza algorítmica paso a paso',
          content: 'Sincronización directa entre el puntero de instrucción y la tabla de variables.',
          fontSize: 54,
        },
        {
          id: uid('code-pseudo'),
          type: 'code-stepper',
          label: 'Pseudocódigo',
          x: 116,
          y: 264,
          w: 760,
          h: 690,
          filename: 'sum_reduce.pseudo',
          steps: [
            { line: 'acc ← 0; i ← 0', annotation: 'Inicializa el acumulador y el índice de recorrido.' },
            { line: 'acc ← acc + arr[0]  // +12', annotation: 'Primera iteración: acc = 12, i avanza a 1.' },
            { line: 'acc ← acc + arr[1]  // +18', annotation: 'Segunda iteración: acc = 30, i avanza a 2.' },
            { line: 'acc ← acc + arr[2]; return acc', annotation: 'Cierra con acc = 55 cumpliendo el invariante.' },
          ],
        },
        {
          id: uid('svg-vartable'),
          type: 'svg-graphic',
          containerStyle: 'open',
          label: 'Tabla de Variables',
          x: 924,
          y: 264,
          w: 880,
          h: 690,
          svg: VAR_TABLE_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('code-pseudo'),
        type: 'code-stepper',
        label: 'Pseudocódigo',
        x: 116,
        y: 280,
        w: 760,
        h: 620,
        filename: 'sum_reduce.pseudo',
        steps: [
          { line: 'acc ← 0; i ← 0', annotation: 'Inicializa el acumulador y el índice.' },
          { line: 'acc ← acc + arr[0]', annotation: 'Primera acumulación (acc = 12).' },
          { line: 'acc ← acc + arr[1]', annotation: 'Segunda acumulación (acc = 30).' },
          { line: 'return acc  // 55', annotation: 'Retorna el resultado final en O(n).' },
        ],
      },
      {
        id: uid('svg-vartable'),
        type: 'svg-graphic',
        label: 'Tabla de Variables',
        x: 924,
        y: 280,
        w: 880,
        h: 620,
        svg: VAR_TABLE_SVG,
      },
    ],
  },
  {
    id: 'recursion-call-stack',
    category: 'algorithms-pseudocode',
    name: 'Traza recursiva / Pila de llamadas',
    summary: 'Apilamiento de marcos de activación hasta el caso base y retorno (unwind).',
    isDefault: false,
    createSlide: () => ({
      id: uid('slide-rec'),
      layout: 'custom-scene',
      title: 'Traza recursiva y pila de llamadas',
      subtitle: 'Marcos de activación y desenrollado tras el caso base',
      notes: '### Traza recursiva\n- Explica el costo espacial O(n) en el Call Stack.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.45 },
      elements: [
        {
          id: uid('title'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 80,
          w: 1688,
          h: 146,
          title: 'Recursión · Pila de llamadas',
          content: 'Cada invocación reserva un marco en el Stack hasta alcanzar el caso base.',
          fontSize: 54,
        },
        {
          id: uid('svg-rec'),
          type: 'svg-graphic',
          containerStyle: 'open',
          label: 'Pila Recursiva',
          x: 116,
          y: 266,
          w: 1688,
          h: 710,
          svg: RECURSION_STACK_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('svg-rec'),
        type: 'svg-graphic',
        label: 'Pila Recursiva',
        x: 200,
        y: 260,
        w: 1520,
        h: 620,
        svg: RECURSION_STACK_SVG,
      },
    ],
  },
  {
    id: 'sliding-window-algo',
    category: 'algorithms-pseudocode',
    name: 'Ventana deslizante (Sliding Window)',
    summary: 'Patrón algorítmico que reduce subarreglos de O(n·k) a tiempo lineal O(n).',
    isDefault: false,
    createSlide: () => ({
      id: uid('slide-sw'),
      layout: 'custom-scene',
      title: 'Patrón de Ventana Deslizante',
      subtitle: 'Actualización incremental en tiempo lineal',
      notes: '### Ventana deslizante\n- Resalta cómo se resta el elemento saliente y se suma el entrante en O(1).',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.45 },
      elements: [
        {
          id: uid('title'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 80,
          w: 1688,
          h: 146,
          title: 'Ventana Deslizante (Sliding Window)',
          content: 'Elimina recomputación redundante desplazando los límites izquierdo y derecho.',
          fontSize: 54,
        },
        {
          id: uid('svg-sw'),
          type: 'svg-graphic',
          containerStyle: 'open',
          label: 'Ventana Deslizante',
          x: 116,
          y: 266,
          w: 1688,
          h: 710,
          svg: SLIDING_WINDOW_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('svg-sw'),
        type: 'svg-graphic',
        label: 'Ventana Deslizante',
        x: 200,
        y: 270,
        w: 1520,
        h: 600,
        svg: SLIDING_WINDOW_SVG,
      },
    ],
  },

  // ---- 4. GRÁFICOS MATEMÁTICOS Y ESTADÍSTICOS ----
  {
    id: 'cartesian-integral-curve',
    category: 'math-stats',
    name: 'Plano cartesiano con función y área bajo la curva',
    summary: 'Integral definida sobre ejes cartesianos 100% SVG adaptados al tema.',
    isDefault: true,
    createSlide: () => ({
      id: uid('slide-calc'),
      layout: 'custom-scene',
      title: 'Área bajo la curva · Integral definida',
      subtitle: 'Visualización analítica pura sin librerías externas',
      notes: '### Plano cartesiano\n- Revela ejes, área sombreada en `[a, b]` y la curva principal `f(x)`.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.5 },
      elements: [
        {
          id: uid('title'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 80,
          w: 1688,
          h: 146,
          title: 'Integral definida sobre el plano cartesiano',
          content: 'Acumulación continua de f(x) entre los límites [a, b] con geometría SVG pura.',
          fontSize: 54,
        },
        {
          id: uid('svg-calc'),
          type: 'svg-graphic',
          containerStyle: 'open',
          label: 'Plano Cartesiano',
          x: 116,
          y: 266,
          w: 1688,
          h: 710,
          svg: CARTESIAN_INTEGRAL_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('svg-calc'),
        type: 'svg-graphic',
        label: 'Plano Cartesiano',
        x: 200,
        y: 260,
        w: 1520,
        h: 620,
        svg: CARTESIAN_INTEGRAL_SVG,
      },
    ],
  },
  {
    id: 'stats-bar-distribution',
    category: 'math-stats',
    name: 'Gráfico de barras / Distribución estadística',
    summary: 'Histograma de frecuencias con curva gaussiana superpuesta y media μ.',
    isDefault: false,
    createSlide: () => ({
      id: uid('slide-stats'),
      layout: 'custom-scene',
      title: 'Distribución estadística de latencias',
      subtitle: 'Histograma empírico y ajuste normal ±1σ',
      notes: '### Distribución estadística\n- Destaca la concentración de muestras alrededor de la media μ = 42ms.',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.5 },
      elements: [
        {
          id: uid('title'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 80,
          w: 1688,
          h: 146,
          title: 'Distribución y dispersión de latencias',
          content: 'Histograma vectorial estilizado directamente con los tokens semánticos activos.',
          fontSize: 54,
        },
        {
          id: uid('svg-stats'),
          type: 'svg-graphic',
          containerStyle: 'open',
          label: 'Distribución Estadística',
          x: 116,
          y: 266,
          w: 1688,
          h: 710,
          svg: STATS_DISTRIBUTION_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('svg-stats'),
        type: 'svg-graphic',
        label: 'Distribución Estadística',
        x: 200,
        y: 260,
        w: 1520,
        h: 620,
        svg: STATS_DISTRIBUTION_SVG,
      },
    ],
  },
  {
    id: 'asymptotic-bigo-comparison',
    category: 'math-stats',
    name: 'Comparativa de complejidad asintótica',
    summary: 'Curvas O(1), O(log n), O(n), O(n log n) y O(n²) en un plano unificado.',
    isDefault: false,
    createSlide: () => ({
      id: uid('slide-bigo'),
      layout: 'custom-scene',
      title: 'Comparativa de complejidad asintótica',
      subtitle: 'Órdenes de crecimiento T(n) al escalar el volumen de entrada',
      notes: '### Complejidad Big-O\n- Contrasta la estabilidad logarítmica frente a la explosión cuadrática O(n²).',
      animation: { ...DEFAULT_SLIDE_ANIMATION, playbackMode: 'step-by-step', durationSec: 0.5 },
      elements: [
        {
          id: uid('title'),
          type: 'text',
          label: 'Encabezado',
          x: 116,
          y: 80,
          w: 1688,
          h: 146,
          title: 'Crecimiento asintótico: O(1) hasta O(n²)',
          content: 'Impacto real del orden algorítmico cuando el tamaño de entrada crece.',
          fontSize: 54,
        },
        {
          id: uid('svg-bigo'),
          type: 'svg-graphic',
          containerStyle: 'open',
          label: 'Complejidad Asintótica',
          x: 116,
          y: 266,
          w: 1688,
          h: 710,
          svg: ASYMPTOTIC_BIGO_SVG,
        },
      ],
    }),
    createInsertElements: () => [
      {
        id: uid('svg-bigo'),
        type: 'svg-graphic',
        label: 'Complejidad Asintótica',
        x: 200,
        y: 260,
        w: 1520,
        h: 620,
        svg: ASYMPTOTIC_BIGO_SVG,
      },
    ],
  },
];
