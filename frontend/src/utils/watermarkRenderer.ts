import { WatermarkConfig } from '../types';

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function getFormattedTodayDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Generates a self-contained, 100% offline vector SVG watermark overlay string
 * in A4 coordinate space (viewBox 0 0 800 1130).
 * Used identically by both the Live Mini A4 Preview in PrintWatermarkModal
 * and the @media print fixed page overlay in HybridEditor.
 */
export function buildWatermarkSvgHtml(
  wm: WatermarkConfig | undefined,
  fileName: string
): string {
  if (!wm || !wm.enabled) {
    return '';
  }

  const isImageMode = wm.mode === 'image';
  if (isImageMode && !wm.imageDataUrl) {
    return '';
  }

  const mainText = (wm.text || '').trim() || 'CONFIDENTIAL';
  const subParts: string[] = [];
  if (wm.includeDate) {
    subParts.push(getFormattedTodayDate());
  }
  if (wm.includeFilename && fileName.trim()) {
    subParts.push(fileName.trim());
  }
  const subText = subParts.join(' · ');

  const opacity = Math.max(0.03, Math.min(0.85, Number(wm.opacity) || 0.14));
  const rotate = Math.max(-180, Math.min(180, Number(wm.rotate) ?? -30));
  const scale = Math.max(0.4, Math.min(2.5, Number(wm.scale) || 1.0));
  const color = (wm.color || '#52525b').trim();

  const renderSingleStamp = (isCenteredLayout: boolean): string => {
    if (isImageMode) {
      const baseSize = isCenteredLayout ? 300 : 115;
      const size = Math.round(baseSize * scale);
      const half = Math.round(size / 2);
      return `<image href="${escapeXml(
        wm.imageDataUrl
      )}" x="${-half}" y="${-half}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" />`;
    }

    const baseFontSize = isCenteredLayout ? 54 : 25;
    const fontSize = Math.max(12, Math.round(baseFontSize * scale));
    const subFontSize = Math.max(
      10,
      Math.round((isCenteredLayout ? 20 : 12) * scale)
    );

    if (!subText) {
      return `<text x="0" y="0" text-anchor="middle" dominant-baseline="central" fill="${escapeXml(
        color
      )}" font-family="'Segoe UI', 'Microsoft JhengHei', sans-serif" font-weight="700" font-size="${fontSize}" letter-spacing="1.5">${escapeXml(
        mainText
      )}</text>`;
    }

    const mainY = -Math.round(subFontSize * 0.65);
    const subY = Math.round(fontSize * 0.68);
    return (
      `<text x="0" y="${mainY}" text-anchor="middle" dominant-baseline="central" fill="${escapeXml(
        color
      )}" font-family="'Segoe UI', 'Microsoft JhengHei', sans-serif" font-weight="700" font-size="${fontSize}" letter-spacing="1.5">${escapeXml(
        mainText
      )}</text>` +
      `<text x="0" y="${subY}" text-anchor="middle" dominant-baseline="central" fill="${escapeXml(
        color
      )}" font-family="'Segoe UI', 'Microsoft JhengHei', sans-serif" font-weight="600" font-size="${subFontSize}" letter-spacing="0.8">${escapeXml(
        subText
      )}</text>`
    );
  };

  if (wm.layout === 'center') {
    const stampInner = renderSingleStamp(true);
    return `<svg class="gomd-watermark-svg" viewBox="0 0 800 1130" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><g transform="translate(400, 565) rotate(${rotate})" opacity="${opacity}">${stampInner}</g></svg>`;
  }

  // Tiled Grid Layout (staggered brick grid across the A4 coordinate space)
  let stepX = 310;
  let stepY = 230;
  if (wm.density === 'compact') {
    stepX = 230;
    stepY = 165;
  } else if (wm.density === 'spacious') {
    stepX = 410;
    stepY = 310;
  }

  const stampInner = renderSingleStamp(false);
  const nodes: string[] = [];
  let rowIdx = 0;

  for (let y = 70; y <= 1100; y += stepY) {
    const xOffset = rowIdx % 2 === 1 ? Math.round(stepX / 2) : 0;
    for (let x = 80 - xOffset; x <= 780 + xOffset; x += stepX) {
      if (x < -40 || x > 840) continue;
      nodes.push(
        `<g transform="translate(${x}, ${y}) rotate(${rotate})">${stampInner}</g>`
      );
    }
    rowIdx += 1;
  }

  return `<svg class="gomd-watermark-svg" viewBox="0 0 800 1130" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><g opacity="${opacity}">${nodes.join(
    ''
  )}</g></svg>`;
}
