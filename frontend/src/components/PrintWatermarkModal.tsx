import React, { useEffect, useId, useMemo, useRef } from 'react';
import {
  Printer,
  X,
  Type,
  Image as ImageIcon,
  Grid,
  Maximize2,
  Upload,
  Trash2,
} from 'lucide-react';
import {
  Language,
  WatermarkConfig,
  WatermarkDensity,
  WatermarkLayout,
  WatermarkMode,
} from '../types';
import { I18N } from '../i18n';
import { DEFAULT_WATERMARK_CONFIG, desktopBridge } from '../services/bridge';
import { buildWatermarkSvgHtml } from '../utils/watermarkRenderer';

interface PrintWatermarkModalProps {
  visible: boolean;
  language: Language;
  activeFileName: string;
  watermark: WatermarkConfig;
  onChangeWatermark: (next: WatermarkConfig) => void;
  onClose: () => void;
  onConfirmPrint: () => void;
}

const COLOR_OPTIONS = [
  { hex: '#52525b', key: 'wmColorCement' },
  { hex: '#9ca3af', key: 'wmColorSilver' },
  { hex: '#dc2626', key: 'wmColorRed' },
  { hex: '#2563eb', key: 'wmColorBlue' },
];

const ANGLE_PRESETS = [-45, -30, 0, 30];

export const PrintWatermarkModal: React.FC<PrintWatermarkModalProps> = ({
  visible,
  language,
  activeFileName,
  watermark,
  onChangeWatermark,
  onClose,
  onConfirmPrint,
}) => {
  const t = I18N[language];
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pointerDownOutsideRef = useRef(false);
  const wm: WatermarkConfig = {
    ...DEFAULT_WATERMARK_CONFIG,
    ...watermark,
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (visible) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [visible]);

  const previewSvgHtml = useMemo(
    () => (visible ? buildWatermarkSvgHtml(wm, activeFileName) : ''),
    [visible, wm, activeFileName]
  );

  const updateWm = (partial: Partial<WatermarkConfig>) => {
    onChangeWatermark({
      ...wm,
      ...partial,
    });
  };

  const handlePickImage = async () => {
    const res = await desktopBridge.selectWatermarkImage();
    if (res && res.success && res.dataUrl) {
      updateWm({
        enabled: true,
        mode: 'image',
        imageDataUrl: res.dataUrl,
        imageName: res.name || 'watermark.png',
      });
    }
  };

  const textPresets =
    language === 'zh'
      ? [
          { label: t.wmPresetConfidential, value: '機密文件 CONFIDENTIAL' },
          { label: t.wmPresetDraft, value: '草稿 DRAFT' },
          { label: t.wmPresetDoNotCopy, value: '禁止翻印 DO NOT COPY' },
          { label: t.wmPresetInternal, value: '內部專用 INTERNAL' },
        ]
      : [
          { label: t.wmPresetConfidential, value: 'CONFIDENTIAL' },
          { label: t.wmPresetDraft, value: 'DRAFT' },
          { label: t.wmPresetDoNotCopy, value: 'DO NOT COPY' },
          { label: t.wmPresetInternal, value: 'INTERNAL USE ONLY' },
        ];

  const handleDialogKeyDown = (e: React.KeyboardEvent<HTMLDialogElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, a, textarea, select')) {
        return;
      }
      e.preventDefault();
      onConfirmPrint();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const dialog = dialogRef.current;
    if (!dialog || e.target !== dialog) {
      pointerDownOutsideRef.current = false;
      return;
    }
    const rect = dialog.getBoundingClientRect();
    pointerDownOutsideRef.current =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const dialog = dialogRef.current;
    if (!dialog || !pointerDownOutsideRef.current || e.target !== dialog) {
      pointerDownOutsideRef.current = false;
      return;
    }
    pointerDownOutsideRef.current = false;
    const rect = dialog.getBoundingClientRect();
    const outside =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom;
    if (outside) dialog.close();
  };

  return (
    <dialog
      ref={dialogRef}
      className="gomd-wm-dialog no-print"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={onClose}
      onKeyDown={handleDialogKeyDown}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      {visible && (
      <div className="gomd-wm-modal">
        {/* Modal Header */}
        <div className="gomd-wm-header">
          <div className="gomd-wm-title">
            <Printer size={17} aria-hidden="true" />
            <span id={titleId}>{t.printModalTitle}</span>
          </div>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => dialogRef.current?.close()}
            title={t.closeModal}
            aria-label={t.closeModal}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body: Left Controls + Right Mini A4 Live Preview */}
        <div className="gomd-wm-body">
          <div className="gomd-wm-controls">
            {/* Master Enable Switch */}
            <label className={`gomd-wm-enable-card ${wm.enabled ? 'is-active' : ''}`}>
              <div className="gomd-wm-enable-text">
                <span className="gomd-wm-enable-title">{t.wmEnableLabel}</span>
                <span className="gomd-wm-enable-sub">{t.wmEnableHint}</span>
              </div>
              <input
                type="checkbox"
                className="gomd-wm-toggle-checkbox"
                checked={wm.enabled}
                onChange={(e) => updateWm({ enabled: e.target.checked })}
              />
            </label>

            {/* Watermark Settings Group */}
            <div className={`gomd-wm-settings-group ${!wm.enabled ? 'is-dimmed' : ''}`}>
              {/* 1. Content Type Tabs (Text vs Image) */}
              <div className="gomd-wm-field">
                <label className="gomd-wm-label">{t.wmModeLabel}</label>
                <div className="gomd-wm-segmented">
                  <button
                    type="button"
                    className={`gomd-wm-seg-btn ${wm.mode === 'text' ? 'active' : ''}`}
                    onClick={() => updateWm({ enabled: true, mode: 'text' as WatermarkMode })}
                  >
                    <Type size={14} aria-hidden="true" />
                    <span>{t.wmModeText}</span>
                  </button>
                  <button
                    type="button"
                    className={`gomd-wm-seg-btn ${wm.mode === 'image' ? 'active' : ''}`}
                    onClick={() => updateWm({ enabled: true, mode: 'image' as WatermarkMode })}
                  >
                    <ImageIcon size={14} aria-hidden="true" />
                    <span>{t.wmModeImage}</span>
                  </button>
                </div>
              </div>

              {/* 2A. Text Mode Options */}
              {wm.mode === 'text' ? (
                <>
                  <div className="gomd-wm-field">
                    <label className="gomd-wm-label">{t.wmTextLabel}</label>
                    <input
                      type="text"
                      className="gomd-wm-text-input"
                      aria-label={t.wmTextLabel}
                      value={wm.text}
                      placeholder={t.wmTextPlaceholder}
                      onChange={(e) =>
                        updateWm({ enabled: true, text: e.target.value })
                      }
                    />
                    <div className="gomd-wm-presets">
                      <span className="gomd-wm-presets-label">{t.wmPresetsLabel}</span>
                      {textPresets.map((p) => (
                        <button
                          key={p.value}
                          type="button"
                          className={`gomd-wm-preset-chip ${
                            wm.text === p.value ? 'active' : ''
                          }`}
                          onClick={() => updateWm({ enabled: true, text: p.value })}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <div className="gomd-wm-checks-row">
                      <label className="gomd-wm-check-label">
                        <input
                          type="checkbox"
                          checked={wm.includeDate}
                          onChange={(e) =>
                            updateWm({ enabled: true, includeDate: e.target.checked })
                          }
                        />
                        <span>{t.wmIncludeDate}</span>
                      </label>
                      <label className="gomd-wm-check-label">
                        <input
                          type="checkbox"
                          checked={wm.includeFilename}
                          onChange={(e) =>
                            updateWm({ enabled: true, includeFilename: e.target.checked })
                          }
                        />
                        <span>{t.wmIncludeFilename}</span>
                      </label>
                    </div>
                  </div>

                  {/* Text Color Picker */}
                  <div className="gomd-wm-field">
                    <label className="gomd-wm-label">{t.wmColorLabel}</label>
                    <div className="gomd-wm-color-row">
                      {COLOR_OPTIONS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          className={`gomd-wm-color-swatch ${
                            wm.color.toLowerCase() === c.hex ? 'active' : ''
                          }`}
                          onClick={() => updateWm({ enabled: true, color: c.hex })}
                          title={t[c.key]}
                        >
                          <span
                            className="gomd-wm-color-dot"
                            style={{ backgroundColor: c.hex }}
                          />
                          <span>{t[c.key]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                /* 2B. Image Mode Options */
                <div className="gomd-wm-field">
                  <label className="gomd-wm-label">{t.wmImageLabel}</label>
                  <div className="gomd-wm-image-picker">
                    <button
                      type="button"
                      className="gomd-btn-cement gomd-wm-upload-btn"
                      onClick={handlePickImage}
                    >
                      <Upload size={14} aria-hidden="true" />
                      <span>{t.wmSelectImageBtn}</span>
                    </button>
                    {wm.imageDataUrl && (
                      <button
                        type="button"
                        className="gomd-wm-clear-btn"
                        onClick={() =>
                          updateWm({ imageDataUrl: '', imageName: '' })
                        }
                        title={t.wmClearImageBtn}
                        aria-label={t.wmClearImageBtn}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>{t.wmClearImageBtn}</span>
                      </button>
                    )}
                  </div>
                  {wm.imageDataUrl ? (
                    <div className="gomd-wm-image-info">
                      <img
                        src={wm.imageDataUrl}
                        alt={wm.imageName}
                        className="gomd-wm-image-thumb"
                      />
                      <span className="gomd-wm-image-name">{wm.imageName}</span>
                    </div>
                  ) : (
                    <div className="gomd-wm-image-empty">{t.wmNoImageSelected}</div>
                  )}
                </div>
              )}

              {/* 3. Layout Mode (Tiled Grid vs Single Centered) */}
              <div className="gomd-wm-field">
                <label className="gomd-wm-label">{t.wmLayoutLabel}</label>
                <div className="gomd-wm-segmented">
                  <button
                    type="button"
                    className={`gomd-wm-seg-btn ${wm.layout === 'tiled' ? 'active' : ''}`}
                    onClick={() =>
                      updateWm({ enabled: true, layout: 'tiled' as WatermarkLayout })
                    }
                  >
                    <Grid size={14} aria-hidden="true" />
                    <span>{t.wmLayoutTiled}</span>
                  </button>
                  <button
                    type="button"
                    className={`gomd-wm-seg-btn ${wm.layout === 'center' ? 'active' : ''}`}
                    onClick={() =>
                      updateWm({ enabled: true, layout: 'center' as WatermarkLayout })
                    }
                  >
                    <Maximize2 size={14} aria-hidden="true" />
                    <span>{t.wmLayoutCenter}</span>
                  </button>
                </div>
              </div>

              {/* 4. Tile Density (only when layout === 'tiled') */}
              {wm.layout === 'tiled' && (
                <div className="gomd-wm-field">
                  <label className="gomd-wm-label">{t.wmDensityLabel}</label>
                  <div className="gomd-wm-segmented compact">
                    {(
                      [
                        { id: 'compact', label: t.wmDensityCompact },
                        { id: 'normal', label: t.wmDensityNormal },
                        { id: 'spacious', label: t.wmDensitySpacious },
                      ] as Array<{ id: WatermarkDensity; label: string }>
                    ).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        className={`gomd-wm-seg-btn ${wm.density === d.id ? 'active' : ''}`}
                        onClick={() => updateWm({ enabled: true, density: d.id })}
                      >
                        <span>{d.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 5. Sliders: Opacity, Scale, Rotation */}
              <div className="gomd-wm-sliders-grid">
                <div className="gomd-wm-slider-row">
                  <div className="gomd-wm-slider-header">
                    <span>{t.wmOpacityLabel}</span>
                    <strong>{Math.round(wm.opacity * 100)}%</strong>
                  </div>
                  <input
                    type="range"
                    aria-label={t.wmOpacityLabel}
                    min={5}
                    max={50}
                    step={1}
                    value={Math.round(wm.opacity * 100)}
                    onChange={(e) =>
                      updateWm({
                        enabled: true,
                        opacity: Number(e.target.value) / 100,
                      })
                    }
                  />
                </div>

                <div className="gomd-wm-slider-row">
                  <div className="gomd-wm-slider-header">
                    <span>{t.wmScaleLabel}</span>
                    <strong>{Math.round(wm.scale * 100)}%</strong>
                  </div>
                  <input
                    type="range"
                    aria-label={t.wmScaleLabel}
                    min={50}
                    max={200}
                    step={5}
                    value={Math.round(wm.scale * 100)}
                    onChange={(e) =>
                      updateWm({
                        enabled: true,
                        scale: Number(e.target.value) / 100,
                      })
                    }
                  />
                </div>

                <div className="gomd-wm-slider-row full-span">
                  <div className="gomd-wm-slider-header">
                    <span>{t.wmRotateLabel}</span>
                    <div className="gomd-wm-angle-btns">
                      {ANGLE_PRESETS.map((ang) => (
                        <button
                          key={ang}
                          type="button"
                          className={`gomd-wm-angle-chip ${
                            wm.rotate === ang ? 'active' : ''
                          }`}
                          onClick={() => updateWm({ enabled: true, rotate: ang })}
                        >
                          {ang}°
                        </button>
                      ))}
                      <strong>{wm.rotate}°</strong>
                    </div>
                  </div>
                  <input
                    type="range"
                    aria-label={t.wmRotateLabel}
                    min={-90}
                    max={90}
                    step={5}
                    value={wm.rotate}
                    onChange={(e) =>
                      updateWm({
                        enabled: true,
                        rotate: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Live Mini A4 Preview */}
          <div className="gomd-wm-preview-col">
            <div className="gomd-wm-preview-header">
              <span>{t.wmPreviewTitle}</span>
              {!wm.enabled && (
                <span className="gomd-wm-disabled-pill">{t.wmPreviewDisabledBadge}</span>
              )}
            </div>
            <div className="gomd-wm-a4-stage">
              <div className="gomd-wm-a4-sheet">
                {/* Simulated Document Content Lines */}
                <div className="gomd-wm-mock-doc">
                  <div className="gomd-wm-mock-title">{activeFileName || 'Document.md'}</div>
                  <div className="gomd-wm-mock-line w-90" />
                  <div className="gomd-wm-mock-line w-75" />
                  <div className="gomd-wm-mock-alert">
                    <div className="gomd-wm-mock-line w-60" />
                    <div className="gomd-wm-mock-line w-85" />
                  </div>
                  <div className="gomd-wm-mock-line w-95" />
                  <div className="gomd-wm-mock-line w-80" />
                  <div className="gomd-wm-mock-code">
                    <div className="gomd-wm-mock-line w-50 light" />
                    <div className="gomd-wm-mock-line w-70 light" />
                  </div>
                  <div className="gomd-wm-mock-line w-90" />
                  <div className="gomd-wm-mock-line w-65" />
                </div>

                {/* Live SVG Watermark Overlay */}
                {wm.enabled && previewSvgHtml && (
                  <div
                    className="gomd-wm-a4-overlay"
                    dangerouslySetInnerHTML={{ __html: previewSvgHtml }}
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="gomd-wm-footer">
          <button
            type="button"
            className="gomd-wm-btn-secondary"
            onClick={() => dialogRef.current?.close()}
          >
            {t.wmCancelBtn}
          </button>
          <button
            type="button"
            className="gomd-wm-btn-primary"
            onClick={onConfirmPrint}
          >
            <Printer size={15} aria-hidden="true" />
            <span>{t.wmConfirmPrintBtn}</span>
          </button>
        </div>
      </div>
      )}
    </dialog>
  );
};
