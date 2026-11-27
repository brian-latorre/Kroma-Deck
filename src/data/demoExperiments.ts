import { ExperimentProposal } from '../types/presentation';

export function createDemoExperiments(): ExperimentProposal[] {
  return [
    {
      id: 'exp-asymmetric-cover',
      title: 'Portada Editorial Asimétrica 65/35',
      ruleChallenged:
        'Rompe la simetría centrada de portada moviendo el título a una columna izquierda de gran escala con un diagrama vectorial lateral.',
      rationale:
        'Incrementa la densidad visual en aperturas técnicas sin añadir cajas ni ruido cromático, conservando el 10% de acento.',
      createdAt: 'Propuesta IA · Demo 01',
      slide: {
        id: 'slide-exp-asymmetric',
        layout: 'custom-scene',
        title: 'Arquitectura Reactiva de Baja Latencia',
        subtitle: 'Composición editorial asimétrica 65/35',
        notes:
          '### Experimento IA — Portada Asimétrica\n- Evalúa romper la portada centrada usando un bloque tipográfico izquierdo y geometría SVG a la derecha.',
        animation: {
          playbackMode: 'auto',
          durationSec: 0.85,
          curve: 'smooth',
          loopActive: false,
          pdfKeyframe: 100,
        },
        elements: [
          {
            id: 'exp1-eyebrow',
            type: 'text',
            label: 'Etiqueta superior',
            x: 116,
            y: 132,
            w: 760,
            h: 64,
            content: 'PROPUESTA EXPERIMENTAL · COMPOSICIÓN 65/35',
            fontSize: 22,
            highlighted: true,
          },
          {
            id: 'exp1-headline',
            type: 'text',
            label: 'Titular Asimétrico',
            x: 116,
            y: 224,
            w: 1040,
            h: 360,
            title: 'Latencia determinista bajo carga extrema',
            content:
              'Un enfoque asimétrico que concentra la lectura a la izquierda y reserva el tercio derecho para una señal geométrica pura.',
            fontSize: 78,
          },
          {
            id: 'exp1-svg',
            type: 'svg-graphic',
            label: 'Malla Orbital Lateral',
            x: 1220,
            y: 164,
            w: 584,
            h: 740,
            containerStyle: 'outline',
            highlighted: true,
            svg: `<svg viewBox="0 0 520 660" xmlns="http://www.w3.org/2000/svg">
  <circle cx="260" cy="330" r="210" fill="none" stroke="var(--border-strong)" stroke-width="1.5" stroke-dasharray="8 8"/>
  <circle cx="260" cy="330" r="145" fill="none" stroke="var(--accent)" stroke-width="2.5"/>
  <circle cx="260" cy="330" r="72" fill="var(--bg-surface)" stroke="var(--accent-secondary)" stroke-width="2.5"/>
  <line x1="50" y1="330" x2="470" y2="330" stroke="var(--border-strong)" stroke-width="1.5"/>
  <line x1="260" y1="90" x2="260" y2="570" stroke="var(--border-strong)" stroke-width="1.5"/>
  <circle cx="405" cy="330" r="10" fill="var(--accent)"/>
  <circle cx="260" cy="185" r="10" fill="var(--accent-secondary)"/>
  <text x="260" y="338" text-anchor="middle" fill="var(--text-primary)" font-size="24" font-family="var(--font-mono)" font-weight="700">p99 &lt; 4ms</text>
  <text x="260" y="612" text-anchor="middle" fill="var(--text-secondary)" font-size="18" font-family="var(--font-mono)">ASIMETRÍA CONTROLADA · CAPA 1-3</text>
</svg>`,
          },
          {
            id: 'exp1-footer',
            type: 'container',
            label: 'Franja de Contexto',
            x: 116,
            y: 748,
            w: 1020,
            h: 156,
            title: 'Hipótesis visual',
            content:
              'Preserva contraste WCAG AA y todos los tokens de Capa 2 y Capa 3 mientras rompe la plantilla rígida de portada.',
            containerStyle: 'solid',
            fontSize: 28,
          },
        ],
      },
    },
    {
      id: 'exp-diagonal-code-trace',
      title: 'Traza Diagonal Sin Encabezado',
      ruleChallenged:
        'Elimina el encabezado superior estándar y posiciona el código paso a paso en escalón diagonal junto a su estado de pila.',
      rationale:
        'Maximiza el tamaño tipográfico del código en sesiones en vivo dedicando el 100% del área útil a la ejecución.',
      createdAt: 'Propuesta IA · Demo 02',
      slide: {
        id: 'slide-exp-diagonal',
        layout: 'custom-scene',
        title: 'Ejecución de Búsqueda Binaria',
        subtitle: 'Composición sin encabezado con escalón diagonal',
        notes:
          '### Experimento IA — Traza Diagonal\n- Prescinde del bloque título/subtítulo para priorizar código + invariantes visuales.',
        animation: {
          playbackMode: 'step-by-step',
          durationSec: 0.45,
          curve: 'smooth',
          loopActive: false,
          pdfKeyframe: 100,
        },
        elements: [
          {
            id: 'exp2-code',
            type: 'code-stepper',
            label: 'Búsqueda Binaria',
            x: 116,
            y: 112,
            w: 880,
            h: 560,
            filename: 'binary_search.py',
            steps: [
              { line: 'lo, hi = 0, len(arr) - 1', annotation: 'Invariante: el objetivo vive en [lo, hi].' },
              { line: 'mid = lo + (hi - lo) // 2', annotation: 'Calcula el pivote evitando desbordamiento.' },
              { line: 'if arr[mid] < target: lo = mid + 1', annotation: 'Descarta la mitad izquierda en O(1).' },
              { line: 'return mid', annotation: 'Converge en ⌈log₂(n)⌉ iteraciones.' },
            ],
          },
          {
            id: 'exp2-callout',
            type: 'container',
            label: 'Invariante Destacada',
            x: 1064,
            y: 112,
            w: 740,
            h: 224,
            title: 'Sin encabezado · Foco absoluto',
            content:
              'El espacio de búsqueda se reduce a la mitad en cada paso discreto: n → n/2 → n/4 → 1.',
            highlighted: true,
            containerStyle: 'solid',
            fontSize: 32,
          },
          {
            id: 'exp2-svg',
            type: 'svg-graphic',
            label: 'Reducción Logarítmica',
            x: 840,
            y: 416,
            w: 964,
            h: 540,
            svg: `<svg viewBox="0 0 900 480" xmlns="http://www.w3.org/2000/svg">
  <text x="32" y="44" fill="var(--text-secondary)" font-size="20" font-family="var(--font-mono)" font-weight="600">ESPACIO DE BÚSQUEDA ACTIVO</text>
  <g data-step="1">
    <rect x="32" y="76" width="836" height="68" rx="6" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="450" y="118" text-anchor="middle" fill="var(--text-primary)" font-size="22" font-family="var(--font-mono)">[0 .. 15] · n = 16 elementos</text>
  </g>
  <g data-step="2">
    <rect x="450" y="172" width="418" height="68" rx="6" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="659" y="214" text-anchor="middle" fill="var(--accent)" font-size="22" font-family="var(--font-mono)">[8 .. 15] · n/2 = 8</text>
  </g>
  <g data-step="3">
    <rect x="450" y="268" width="210" height="68" rx="6" fill="var(--bg-surface)" stroke="var(--accent-secondary)" stroke-width="2.5"/>
    <text x="555" y="310" text-anchor="middle" fill="var(--accent-secondary)" font-size="22" font-family="var(--font-mono)">[8 .. 11] · 4</text>
  </g>
  <g data-step="4">
    <rect x="555" y="364" width="105" height="68" rx="6" fill="var(--accent)" stroke="var(--accent)" stroke-width="2.5"/>
    <text x="607" y="406" text-anchor="middle" fill="var(--bg-canvas)" font-size="22" font-family="var(--font-mono)" font-weight="700">mid</text>
  </g>
</svg>`,
          },
        ],
      },
    },
  ];
}
