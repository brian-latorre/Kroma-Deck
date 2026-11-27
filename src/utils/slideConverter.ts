import {
  CustomSceneElement,
  DEFAULT_SLIDE_ANIMATION,
  Slide,
} from '../types/presentation';
import { DEFAULT_SCENE_3D_CONFIG } from '../components/Scene3DRenderer';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

/**
 * Unlocks any structured/rigid slide template into a 100% free Canva-style `custom-scene`
 * while preserving the slide's visual content, hierarchy, and approximate positions on 1920x1080.
 */
export function convertSlideToCustomScene(slide: Slide): Slide {
  if (slide.layout === 'custom-scene') {
    return {
      ...slide,
      elements: slide.elements ?? [],
    };
  }

  const offsets = slide.blockOffsets ?? {};
  const styles = slide.elementStyles ?? {};
  const elements: CustomSceneElement[] = [];

  const pushHeader = (y = 84, h = 152) => {
    const off = offsets['header'] ?? { x: 0, y: 0 };
    const st = styles['header'];
    elements.push({
      id: makeId('el-header'),
      type: 'text',
      label: 'Encabezado',
      x: Math.round(116 + off.x),
      y: Math.round(y + off.y),
      w: 1620,
      h,
      zIndex: 10,
      title: slide.title,
      content: slide.subtitle,
      fontSize: 54,
      align: 'left',
      highlighted: st?.highlighted,
      accentColor: st?.accentColor,
      containerStyle: st?.containerStyle ?? 'open',
    });
  };

  switch (slide.layout) {
    case 'cover-centered': {
      const mainOff = offsets['cover-main'] ?? { x: 0, y: 0 };
      const badgeOff = offsets['cover-badge'] ?? { x: 0, y: 0 };
      elements.push({
        id: makeId('el-cover-title'),
        type: 'text',
        label: 'Título de Portada',
        x: Math.round(240 + mainOff.x),
        y: Math.round(310 + mainOff.y),
        w: 1440,
        h: 340,
        zIndex: 10,
        title: slide.title,
        content: slide.subtitle,
        fontSize: 78,
        align: 'center',
        highlighted: styles['cover-main']?.highlighted,
        accentColor: styles['cover-main']?.accentColor,
        containerStyle: styles['cover-main']?.containerStyle ?? 'open',
      });
      if (slide.badge) {
        elements.push({
          id: makeId('el-cover-badge'),
          type: 'container',
          label: 'Identificador',
          x: Math.round(640 + badgeOff.x),
          y: Math.round(860 + badgeOff.y),
          w: 640,
          h: 96,
          zIndex: 12,
          title: slide.badge,
          content: '',
          fontSize: 24,
          align: 'center',
          highlighted: styles['cover-badge']?.highlighted,
          accentColor: styles['cover-badge']?.accentColor,
          containerStyle: styles['cover-badge']?.containerStyle ?? 'solid',
        });
      }
      break;
    }

    case 'layered-architecture': {
      pushHeader(84, 152);
      const layers = (slide.layers ?? []).slice(0, 3);
      layers.forEach((layer, idx) => {
        const cardOff = offsets[`layer-card-${idx}`] ?? { x: 0, y: 0 };
        const st = styles[`layer-card-${idx}`];
        const y = 300 + idx * 212;
        elements.push({
          id: makeId(`el-layer-${idx}`),
          type: 'container',
          label: layer.tag || `Capa 0${idx + 1}`,
          x: Math.round(116 + cardOff.x),
          y: Math.round(y + cardOff.y),
          w: 520,
          h: 172,
          zIndex: 10 + idx,
          revealStep: idx + 1,
          title: `${layer.tag} · ${layer.title}`,
          content: '',
          fontSize: 28,
          highlighted: st?.highlighted ?? layer.highlighted,
          accentColor: st?.accentColor,
          containerStyle: st?.containerStyle ?? 'solid',
        });
        elements.push({
          id: makeId(`el-layer-desc-${idx}`),
          type: 'text',
          label: `Descripción 0${idx + 1}`,
          x: 720,
          y,
          w: 1080,
          h: 172,
          zIndex: 10 + idx,
          revealStep: idx + 1,
          title: layer.title,
          content: layer.description,
          fontSize: 28,
          align: 'left',
          containerStyle: 'open',
        });
      });
      break;
    }

    case 'code-memory': {
      pushHeader(84, 152);
      const termOff = offsets['code-terminal'] ?? { x: 0, y: 0 };
      const heapOff = offsets['heap-diagram'] ?? { x: 0, y: 0 };
      elements.push({
        id: makeId('el-code'),
        type: 'code-stepper',
        label: 'Código Paso a Paso',
        x: Math.round(116 + termOff.x),
        y: Math.round(284 + termOff.y),
        w: 760,
        h: 620,
        zIndex: 10,
        filename: slide.codeFilename ?? 'snippet.py',
        steps: (slide.codeSteps ?? []).map((st) => ({
          line: st.line,
          annotation: st.caption,
        })),
      });
      elements.push({
        id: makeId('el-memory-note'),
        type: 'container',
        label: 'Panel Memoria / Notas',
        x: Math.round(924 + heapOff.x),
        y: Math.round(284 + heapOff.y),
        w: 880,
        h: 620,
        zIndex: 11,
        title: slide.codeDiagram?.heapTitle ?? 'Estado de Memoria',
        content: (slide.codeSteps ?? [])
          .map((s, i) => `${i + 1}. ${s.caption}`)
          .join('\n'),
        fontSize: 28,
        containerStyle: 'outline',
      });
      break;
    }

    case 'open-flow': {
      pushHeader(84, 152);
      const stages = (slide.stages ?? []).slice(0, 4);
      const colW = 390;
      const gap = 42;
      stages.forEach((st, idx) => {
        const off = offsets[`flow-stage-${idx}`] ?? { x: 0, y: 0 };
        const styleOvr = styles[`flow-stage-${idx}`];
        elements.push({
          id: makeId(`el-stage-${idx}`),
          type: 'container',
          label: `Etapa ${st.number}`,
          x: Math.round(116 + idx * (colW + gap) + off.x),
          y: Math.round(330 + off.y),
          w: colW,
          h: 480,
          zIndex: 10 + idx,
          revealStep: idx + 1,
          title: `${st.number} · ${st.title}`,
          content: st.description,
          fontSize: 30,
          highlighted: styleOvr?.highlighted ?? st.highlighted,
          accentColor: styleOvr?.accentColor,
          containerStyle: styleOvr?.containerStyle ?? 'solid',
        });
      });
      break;
    }

    case 'geometry-3d': {
      const infoOff = offsets['geo-info'] ?? { x: 0, y: 0 };
      const visOff = offsets['geo-visual'] ?? { x: 0, y: 0 };
      elements.push({
        id: makeId('el-geo-text'),
        type: 'text',
        label: 'Texto 3D',
        x: Math.round(116 + infoOff.x),
        y: Math.round(220 + infoOff.y),
        w: 760,
        h: 560,
        zIndex: 10,
        title: slide.title,
        content: `${slide.subtitle}\n\n${slide.geometry3dData?.caption ?? ''}`.trim(),
        fontSize: 52,
        align: 'left',
        containerStyle: 'open',
      });
      elements.push({
        id: makeId('el-scene3d'),
        type: 'scene-3d',
        label: 'Escena 3D',
        x: Math.round(920 + visOff.x),
        y: Math.round(180 + visOff.y),
        w: 880,
        h: 720,
        zIndex: 11,
        containerStyle: 'open',
        scene3d: JSON.parse(JSON.stringify(DEFAULT_SCENE_3D_CONFIG)),
      });
      break;
    }

    case 'video-stage': {
      const showHeader = slide.videoData?.showHeader !== false;
      if (showHeader) {
        pushHeader(72, 136);
      }
      const frameW = Math.min(1688, slide.videoData?.frameWidth ?? 1380);
      const frameH = Math.min(
        showHeader ? 740 : 860,
        slide.videoData?.frameHeight ?? (showHeader ? 720 : 840)
      );
      const vidOff = offsets['video-frame'] ?? { x: 0, y: 0 };
      const baseY = showHeader ? 236 : Math.round((1080 - frameH) / 2);
      const rawSrc = slide.videoData?.src ?? '';
      elements.push({
        id: makeId('el-video'),
        type: 'video',
        label: 'Marco de Video / Manim',
        x: Math.round((1920 - frameW) / 2 + vidOff.x),
        y: Math.max(showHeader ? 228 : 48, Math.round(baseY + vidOff.y)),
        w: frameW,
        h: frameH,
        zIndex: 10,
        assetId: slide.videoData?.assetId,
        videoSourceType: slide.videoData?.sourceType ?? 'manim',
        videoSrc: rawSrc.startsWith('blob:') ? '' : rawSrc,
        videoFilename: slide.videoData?.filename ?? 'video.mp4',
        videoFps: slide.videoData?.fps ?? 30,
        manimCode: slide.videoData?.manimCode,
        manimQuality: slide.videoData?.manimQuality ?? 'low',
        manimClipName: slide.videoData?.manimClipName,
      });
      break;
    }

    case 'closing-statement': {
      const mainOff = offsets['closing-main'] ?? { x: 0, y: 0 };
      const ptsOff = offsets['closing-points'] ?? { x: 0, y: 0 };
      elements.push({
        id: makeId('el-closing-main'),
        type: 'text',
        label: 'Mensaje de Cierre',
        x: Math.round(116 + mainOff.x),
        y: Math.round(160 + mainOff.y),
        w: 1620,
        h: 320,
        zIndex: 10,
        title: slide.closingData?.statement || slide.title,
        content: slide.closingData?.eyebrow || slide.subtitle,
        fontSize: 64,
        align: 'left',
        containerStyle: 'open',
      });
      elements.push({
        id: makeId('el-closing-points'),
        type: 'container',
        label: 'Claves Finales',
        x: Math.round(116 + ptsOff.x),
        y: Math.round(540 + ptsOff.y),
        w: 1620,
        h: 360,
        zIndex: 11,
        title: slide.closingData?.reference || 'Conclusiones',
        content: (slide.closingData?.takeaways ?? []).map((t) => `• ${t}`).join('\n'),
        fontSize: 28,
        containerStyle: 'outline',
      });
      break;
    }

    case 'git-topology':
    default: {
      pushHeader(84, 152);
      elements.push({
        id: makeId('el-git-summary'),
        type: 'container',
        label: 'Topología Libre',
        x: 116,
        y: 284,
        w: 1688,
        h: 640,
        zIndex: 10,
        title: `${slide.gitData?.mainLabel ?? 'main'} → ${slide.gitData?.featureLabel ?? 'feature'}`,
        content: (slide.gitData?.phaseHints ?? []).map((h, i) => `0${i + 1}. ${h}`).join('\n'),
        fontSize: 30,
        containerStyle: 'outline',
      });
      break;
    }
  }

  return {
    ...slide,
    layout: 'custom-scene',
    blockOffsets: {},
    connectorOverrides: {},
    animation: {
      ...DEFAULT_SLIDE_ANIMATION,
      ...(slide.animation ?? {}),
      playbackMode: slide.animation?.playbackMode ?? 'auto',
    },
    elements,
  };
}
