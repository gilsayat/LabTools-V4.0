import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, FolderOpen, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { BorderLayoutMode, CustomBorderSlot, CustomBorderSlotShape, ThemePalette } from '../types';

interface PhotoSlotState {
  label: string;
  shortLabel: string;
  shape: CustomBorderSlotShape;
  zoom: number;
  initialZoom: number;
  panX: number;
  panY: number;
  clipX: number;
  clipY: number;
  clipW: number;
  clipH: number;
}

interface BorderAdjustModalProps {
  open: boolean;
  palette: ThemePalette;
  photoFileName: string;
  photoUrl: string;
  borderUrl: string;
  borderPath?: string;
  layoutMode: BorderLayoutMode;
  customSlots?: CustomBorderSlot[];
  paperSize?: string;
  currentStepIndex: number;
  totalSteps: number;
  onApply: (flattenedDataUrl: string) => void;
  onCancel: () => void;
  onBrowseBorder?: () => void;
}

const MIN_ZOOM_PERCENT = 10;
const MAX_ZOOM_PERCENT = 400;

function clampZoomPercent(pct: number): number {
  const rounded = Math.round(pct * 2) / 2; // 0.5% precision
  return Math.min(MAX_ZOOM_PERCENT, Math.max(MIN_ZOOM_PERCENT, rounded));
}

function formatZoomPercent(pct: number): string {
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

function traceSlotPath(
  ctx: CanvasRenderingContext2D,
  slot: PhotoSlotState,
  inset = 0
): void {
  const x = slot.clipX + inset;
  const y = slot.clipY + inset;
  const w = Math.max(1, slot.clipW - inset * 2);
  const h = Math.max(1, slot.clipH - inset * 2);
  ctx.beginPath();
  if (slot.shape === 'ellipse') {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else {
    ctx.rect(x, y, w, h);
  }
}

function isPointInsideSlot(slot: PhotoSlotState, x: number, y: number): boolean {
  if (slot.shape === 'ellipse') {
    const rx = Math.max(1, slot.clipW / 2);
    const ry = Math.max(1, slot.clipH / 2);
    const dx = (x - (slot.clipX + rx)) / rx;
    const dy = (y - (slot.clipY + ry)) / ry;
    return dx * dx + dy * dy <= 1;
  }
  return (
    x >= slot.clipX &&
    x <= slot.clipX + slot.clipW &&
    y >= slot.clipY &&
    y <= slot.clipY + slot.clipH
  );
}

function buildSlotsForLayout(
  layoutMode: BorderLayoutMode,
  borderW: number,
  borderH: number,
  customSlots?: CustomBorderSlot[]
): PhotoSlotState[] {
  if (customSlots && customSlots.length > 0) {
    return customSlots.map((s, idx) => {
      const x = Math.max(0, Math.min(0.97, Number(s.x) || 0));
      const y = Math.max(0, Math.min(0.97, Number(s.y) || 0));
      const w = Math.max(0.03, Math.min(1 - x, Number(s.w) || 0.25));
      const h = Math.max(0.03, Math.min(1 - y, Number(s.h) || 0.25));
      const label = (s.label || `Slot ${idx + 1}`).trim();
      return {
        label,
        shortLabel: label.length <= 8 ? label : `${idx + 1}`,
        shape: s.shape === 'ellipse' ? 'ellipse' : 'rect',
        zoom: 1,
        initialZoom: 1,
        panX: 0,
        panY: 0,
        clipX: x * borderW,
        clipY: y * borderH,
        clipW: w * borderW,
        clipH: h * borderH,
      };
    });
  }

  const effectiveMode: Exclude<BorderLayoutMode, 'dual-auto' | 'custom'> =
    layoutMode === 'dual-auto'
      ? borderW > borderH
        ? 'dual-lr'
        : 'dual-tb'
      : layoutMode === 'custom'
      ? 'single'
      : layoutMode;

  if (effectiveMode === 'dual-lr') {
    const halfW = borderW / 2;
    return [
      {
        label: 'Left',
        shortLabel: 'Left',
        shape: 'rect',
        zoom: 1,
        initialZoom: 1,
        panX: 0,
        panY: 0,
        clipX: 0,
        clipY: 0,
        clipW: halfW,
        clipH: borderH,
      },
      {
        label: 'Right',
        shortLabel: 'Right',
        shape: 'rect',
        zoom: 1,
        initialZoom: 1,
        panX: 0,
        panY: 0,
        clipX: halfW,
        clipY: 0,
        clipW: halfW,
        clipH: borderH,
      },
    ];
  }

  if (effectiveMode === 'dual-tb') {
    const halfH = borderH / 2;
    return [
      {
        label: 'Top',
        shortLabel: 'Top',
        shape: 'rect',
        zoom: 1,
        initialZoom: 1,
        panX: 0,
        panY: 0,
        clipX: 0,
        clipY: 0,
        clipW: borderW,
        clipH: halfH,
      },
      {
        label: 'Bottom',
        shortLabel: 'Bottom',
        shape: 'rect',
        zoom: 1,
        initialZoom: 1,
        panX: 0,
        panY: 0,
        clipX: 0,
        clipY: halfH,
        clipW: borderW,
        clipH: halfH,
      },
    ];
  }

  if (effectiveMode === 'quad') {
    const halfW = borderW / 2;
    const halfH = borderH / 2;
    return [
      {
        label: 'Top-Left',
        shortLabel: 'TL',
        shape: 'rect',
        zoom: 1,
        initialZoom: 1,
        panX: 0,
        panY: 0,
        clipX: 0,
        clipY: 0,
        clipW: halfW,
        clipH: halfH,
      },
      {
        label: 'Top-Right',
        shortLabel: 'TR',
        shape: 'rect',
        zoom: 1,
        initialZoom: 1,
        panX: 0,
        panY: 0,
        clipX: halfW,
        clipY: 0,
        clipW: halfW,
        clipH: halfH,
      },
      {
        label: 'Bottom-Left',
        shortLabel: 'BL',
        shape: 'rect',
        zoom: 1,
        initialZoom: 1,
        panX: 0,
        panY: 0,
        clipX: 0,
        clipY: halfH,
        clipW: halfW,
        clipH: halfH,
      },
      {
        label: 'Bottom-Right',
        shortLabel: 'BR',
        shape: 'rect',
        zoom: 1,
        initialZoom: 1,
        panX: 0,
        panY: 0,
        clipX: halfW,
        clipY: halfH,
        clipW: halfW,
        clipH: halfH,
      },
    ];
  }

  return [
    {
      label: 'Photo',
      shortLabel: '1',
      shape: 'rect',
      zoom: 1,
      initialZoom: 1,
      panX: 0,
      panY: 0,
      clipX: 0,
      clipY: 0,
      clipW: borderW,
      clipH: borderH,
    },
  ];
}

export const BorderAdjustModal: React.FC<BorderAdjustModalProps> = ({
  open,
  palette,
  photoFileName,
  photoUrl,
  borderUrl,
  borderPath,
  layoutMode,
  customSlots,
  paperSize,
  currentStepIndex,
  totalSteps,
  onApply,
  onCancel,
  onBrowseBorder,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoImgRef = useRef<HTMLImageElement | null>(null);
  const borderImgRef = useRef<HTMLImageElement | null>(null);
  const slotsRef = useRef<PhotoSlotState[]>([]);
  const activeIndexRef = useRef(0);
  const draggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });

  const [activeIndex, setActiveIndex] = useState(0);
  const [slotLabels, setSlotLabels] = useState<{ label: string; shortLabel: string }[]>([]);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const CANVAS_W = 820;
  const CANVAS_H = 560;

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const photoImg = photoImgRef.current;
    const borderImg = borderImgRef.current;
    if (!canvas || !photoImg || !borderImg) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bW = borderImg.naturalWidth || borderImg.width;
    const bH = borderImg.naturalHeight || borderImg.height;
    const pW = photoImg.naturalWidth || photoImg.width;
    const pH = photoImg.naturalHeight || photoImg.height;
    if (bW <= 0 || bH <= 0 || pW <= 0 || pH <= 0) return;

    ctx.fillStyle = '#141414';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const uiScale = Math.min(CANVAS_W / bW, CANVAS_H / bH);
    const drawW = bW * uiScale;
    const drawH = bH * uiScale;
    const offsetX = (CANVAS_W - drawW) / 2;
    const offsetY = (CANVAS_H - drawH) / 2;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(uiScale, uiScale);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, bW, bH);

    for (let i = 0; i < slotsRef.current.length; i++) {
      const p = slotsRef.current[i];
      ctx.save();
      traceSlotPath(ctx, p, 0);
      ctx.clip();

      const photoW = pW * p.zoom;
      const photoH = pH * p.zoom;
      const photoX = p.clipX + (p.clipW - photoW) / 2 + p.panX / uiScale;
      const photoY = p.clipY + (p.clipH - photoH) / 2 + p.panY / uiScale;

      ctx.drawImage(photoImg, photoX, photoY, photoW, photoH);
      ctx.restore();
    }

    ctx.drawImage(borderImg, 0, 0, bW, bH);

    // Subtle divider & active slot contour highlight (supports rect & circle/oval zones)
    const showSlotContours =
      slotsRef.current.length > 1 ||
      (slotsRef.current.length === 1 &&
        (slotsRef.current[0].shape === 'ellipse' ||
          slotsRef.current[0].clipW < bW - 2 ||
          slotsRef.current[0].clipH < bH - 2));

    if (showSlotContours) {
      const curIdx = activeIndexRef.current;
      for (let i = 0; i < slotsRef.current.length; i++) {
        if (i === curIdx) continue;
        const s = slotsRef.current[i];
        ctx.save();
        traceSlotPath(ctx, s, 1 / uiScale);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2 / uiScale;
        ctx.stroke();
        ctx.restore();
      }

      const active = slotsRef.current[curIdx];
      if (active) {
        ctx.save();
        traceSlotPath(ctx, active, 2 / uiScale);
        ctx.strokeStyle = 'rgba(24, 132, 247, 0.94)';
        ctx.lineWidth = 4 / uiScale;
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }, []);

  const selectSlot = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= slotsRef.current.length) return;
      activeIndexRef.current = idx;
      setActiveIndex(idx);
      setZoomPercent(clampZoomPercent(slotsRef.current[idx].zoom * 100));
      drawCanvas();
    },
    [drawCanvas]
  );

  const adjustActiveZoomBy = useCallback(
    (deltaPercent: number) => {
      const slot = slotsRef.current[activeIndexRef.current];
      if (!slot) return;
      const nextZoom = clampZoomPercent(slot.zoom * 100 + deltaPercent);
      slot.zoom = nextZoom / 100;
      setZoomPercent(nextZoom);
      drawCanvas();
    },
    [drawCanvas]
  );

  const nudgeActivePanBy = useCallback(
    (dx: number, dy: number) => {
      const slot = slotsRef.current[activeIndexRef.current];
      if (!slot) return;
      slot.panX += dx;
      slot.panY += dy;
      drawCanvas();
    },
    [drawCanvas]
  );

  const resetActiveSlot = useCallback(() => {
    const slot = slotsRef.current[activeIndexRef.current];
    if (!slot) return;
    slot.zoom = slot.initialZoom;
    slot.panX = 0;
    slot.panY = 0;
    setZoomPercent(clampZoomPercent(slot.zoom * 100));
    drawCanvas();
  }, [drawCanvas]);

  const matchAllSlotsToActive = useCallback(() => {
    const active = slotsRef.current[activeIndexRef.current];
    if (!active || slotsRef.current.length <= 1) return;
    for (const s of slotsRef.current) {
      s.zoom = active.zoom;
      s.panX = active.panX;
      s.panY = active.panY;
    }
    drawCanvas();
  }, [drawCanvas]);

  const handleApplyAndFlatten = useCallback(() => {
    const photoImg = photoImgRef.current;
    const borderImg = borderImgRef.current;
    if (!photoImg || !borderImg) return;

    const bW = borderImg.naturalWidth || borderImg.width;
    const bH = borderImg.naturalHeight || borderImg.height;
    const pW = photoImg.naturalWidth || photoImg.width;
    const pH = photoImg.naturalHeight || photoImg.height;
    if (bW <= 0 || bH <= 0 || pW <= 0 || pH <= 0) return;

    const out = document.createElement('canvas');
    out.width = bW;
    out.height = bH;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, out.width, out.height);

    const uiScale = Math.min(CANVAS_W / bW, CANVAS_H / bH);
    for (const p of slotsRef.current) {
      ctx.save();
      traceSlotPath(ctx, p, 0);
      ctx.clip();

      const photoW = pW * p.zoom;
      const photoH = pH * p.zoom;
      const photoX = p.clipX + (p.clipW - photoW) / 2 + p.panX / uiScale;
      const photoY = p.clipY + (p.clipH - photoH) / 2 + p.panY / uiScale;

      ctx.drawImage(photoImg, photoX, photoY, photoW, photoH);
      ctx.restore();
    }

    ctx.drawImage(borderImg, 0, 0, bW, bH);
    const flattenedUrl = out.toDataURL('image/jpeg', 0.95);
    // Immediately release backing bitmap memory so back-to-back border jobs stay lean
    out.width = 0;
    out.height = 0;
    onApply(flattenedUrl);
  }, [onApply]);

  // Load Photo & Border PNG (and release high-res decoded bitmaps immediately when closed)
  useEffect(() => {
    if (!open || !photoUrl || !borderUrl) {
      photoImgRef.current = null;
      borderImgRef.current = null;
      slotsRef.current = [];
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }
    let cancelled = false;
    setReady(false);
    setLoadError(null);
    setActiveIndex(0);
    activeIndexRef.current = 0;

    const pImg = new Image();
    const bImg = new Image();
    pImg.decoding = 'async';
    bImg.decoding = 'async';
    let loadedCount = 0;

    const onBothLoaded = () => {
      if (cancelled) return;
      loadedCount++;
      if (loadedCount < 2) return;

      photoImgRef.current = pImg;
      borderImgRef.current = bImg;

      const bW = bImg.naturalWidth || bImg.width;
      const bH = bImg.naturalHeight || bImg.height;
      const pW = pImg.naturalWidth || pImg.width;
      const pH = pImg.naturalHeight || pImg.height;

      const slots = buildSlotsForLayout(layoutMode, bW, bH, customSlots);
      for (const s of slots) {
        const rX = s.clipW / Math.max(1, pW);
        const rY = s.clipH / Math.max(1, pH);
        const fitZoom = Math.max(rX, rY);
        s.zoom = fitZoom;
        s.initialZoom = fitZoom;
      }

      slotsRef.current = slots;
      setSlotLabels(slots.map((s) => ({ label: s.label, shortLabel: s.shortLabel })));
      setZoomPercent(clampZoomPercent(slots[0].zoom * 100));
      setReady(true);
    };

    pImg.onload = onBothLoaded;
    bImg.onload = onBothLoaded;
    pImg.onerror = () => {
      if (cancelled) return;
      setLoadError(`Could not load photo: ${photoFileName}`);
    };
    bImg.onerror = () => {
      if (cancelled) return;
      setLoadError(
        borderPath
          ? `Could not load border PNG:\n${borderPath}`
          : 'Could not load border PNG image.'
      );
    };

    pImg.src = photoUrl;
    bImg.src = borderUrl;

    return () => {
      cancelled = true;
      pImg.onload = null;
      pImg.onerror = null;
      bImg.onload = null;
      bImg.onerror = null;
    };
  }, [open, photoUrl, borderUrl, borderPath, photoFileName, layoutMode, customSlots]);

  useEffect(() => {
    if (ready) drawCanvas();
  }, [ready, drawCanvas, zoomPercent, activeIndex]);

  // Non-passive mouse wheel listener for smooth, fine-grained zoom without page scroll
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!ready) return;
      const step = e.shiftKey ? 5 : e.altKey ? 0.5 : 1;
      adjustActiveZoomBy(e.deltaY < 0 ? step : -step);
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [open, ready, adjustActiveZoomBy]);

  // Global window pointer tracking while dragging so dragging never cuts off at canvas edge
  useEffect(() => {
    if (!open) return;

    const getCanvasPointFromClient = (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      const scaleX = CANVAS_W / Math.max(1, rect.width);
      const scaleY = CANVAS_H / Math.max(1, rect.height);
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY,
      };
    };

    const onWindowMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current) return;
      const slot = slotsRef.current[activeIndexRef.current];
      if (!slot) return;
      const pt = getCanvasPointFromClient(e.clientX, e.clientY);
      slot.panX += pt.x - lastMouseRef.current.x;
      slot.panY += pt.y - lastMouseRef.current.y;
      lastMouseRef.current = pt;
      drawCanvas();
    };

    const onWindowMouseUp = () => {
      draggingRef.current = false;
    };

    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
    };
  }, [open, drawCanvas]);

  // Keyboard controls: Arrow keys (move), +/- (fine zoom), Tab/1-4 (slot switch), 0 (reset), Enter (apply)
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (!ready) return;

      const moveStep = e.shiftKey ? 10 : e.altKey ? 0.5 : 1;
      const zoomStep = e.shiftKey ? 5 : e.altKey ? 0.5 : 1;

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        nudgeActivePanBy(0, -moveStep);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        nudgeActivePanBy(0, moveStep);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        nudgeActivePanBy(-moveStep, 0);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        nudgeActivePanBy(moveStep, 0);
        return;
      }

      if (
        e.key === '+' ||
        e.key === '=' ||
        e.code === 'NumpadAdd'
      ) {
        e.preventDefault();
        adjustActiveZoomBy(zoomStep);
        return;
      }

      if (
        e.key === '-' ||
        e.key === '_' ||
        e.code === 'NumpadSubtract'
      ) {
        e.preventDefault();
        adjustActiveZoomBy(-zoomStep);
        return;
      }

      if (e.key === '0' || e.code === 'Numpad0') {
        e.preventDefault();
        resetActiveSlot();
        return;
      }

      if (e.key === 'Tab' && slotsRef.current.length > 1) {
        e.preventDefault();
        const dir = e.shiftKey ? -1 : 1;
        const nextIdx =
          (activeIndexRef.current + dir + slotsRef.current.length) % slotsRef.current.length;
        selectSlot(nextIdx);
        return;
      }

      if (slotsRef.current.length > 1 && /^[1-9]$/.test(e.key)) {
        const target = Number(e.key) - 1;
        if (target < slotsRef.current.length) {
          e.preventDefault();
          selectSlot(target);
        }
        return;
      }

      if (e.key === 'Enter' && !e.ctrlKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON') {
          e.preventDefault();
          handleApplyAndFlatten();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true });
    };
  }, [
    open,
    ready,
    nudgeActivePanBy,
    adjustActiveZoomBy,
    resetActiveSlot,
    selectSlot,
    handleApplyAndFlatten,
  ]);

  if (!open) return null;

  const getCanvasPoint = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const scaleX = CANVAS_W / Math.max(1, rect.width);
    const scaleY = CANVAS_H / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!borderImgRef.current || !ready) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const pt = getCanvasPoint(e);
    draggingRef.current = true;
    lastMouseRef.current = pt;

    const bImg = borderImgRef.current;
    const bW = bImg.naturalWidth || bImg.width;
    const bH = bImg.naturalHeight || bImg.height;
    const uiScale = Math.min(CANVAS_W / bW, CANVAS_H / bH);
    const offsetX = (CANVAS_W - bW * uiScale) / 2;
    const offsetY = (CANVAS_H - bH * uiScale) / 2;
    const clickX = (pt.x - offsetX) / uiScale;
    const clickY = (pt.y - offsetY) / uiScale;

    for (let i = 0; i < slotsRef.current.length; i++) {
      const s = slotsRef.current[i];
      if (isPointInsideSlot(s, clickX, clickY)) {
        selectSlot(i);
        break;
      }
    }
  };

  const handleSliderChange = (val: number) => {
    const slot = slotsRef.current[activeIndexRef.current];
    if (!slot) return;
    const clamped = clampZoomPercent(val);
    slot.zoom = clamped / 100;
    setZoomPercent(clamped);
    drawCanvas();
  };

  const hasMultipleSlots = slotLabels.length > 1;
  const activeSlotLabel = slotLabels[activeIndex]?.label || 'Photo';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div
        className="w-full max-w-[870px] rounded-[12px] border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: palette.darkBackground,
          borderColor: palette.cardBorderColor,
          color: palette.textPrimary,
        }}
      >
        {/* Title Bar */}
        <div
          className="px-4 py-2.5 border-b flex items-center justify-between gap-3"
          style={{
            backgroundColor: palette.winBarBg,
            borderColor: palette.cardBorderColor,
          }}
        >
          <div className="min-w-0 flex items-center gap-2.5">
            <h3 className="text-[13.5px] font-bold truncate">
              Adjust Photo Border - {photoFileName} ({currentStepIndex + 1} of {totalSteps})
            </h3>
            {paperSize && (
              <span
                className="text-[11px] font-mono font-bold shrink-0"
                style={{ color: palette.textAccentHeader }}
              >
                {paperSize}
              </span>
            )}
            {borderPath && (
              <span
                title={borderPath}
                className="text-[11px] font-mono truncate max-w-[240px] hidden sm:inline"
                style={{ color: palette.textSecondary }}
              >
                {borderPath.split(/[\\/]/).pop()}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Slot Selector (Multi-slot) or Hint */}
          <div className="flex flex-wrap items-center gap-2">
            {hasMultipleSlots ? (
              <div className="flex items-center gap-1">
                <span
                  className="text-[11.5px] font-semibold mr-0.5"
                  style={{ color: palette.textSecondary }}
                >
                  Slot:
                </span>
                {slotLabels.map((s, idx) => {
                  const isSelected = idx === activeIndex;
                  return (
                    <button
                      key={`${s.label}_${idx}`}
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        selectSlot(idx);
                      }}
                      title={`Select ${s.label} (Key ${idx + 1})`}
                      className="px-2 h-[27px] rounded border text-[11.5px] font-bold cursor-pointer"
                      style={{
                        backgroundColor: isSelected
                          ? palette.accentBlue
                          : palette.secondaryBackground,
                        borderColor: isSelected ? palette.accentBlue : palette.cardBorderColor,
                        color: isSelected ? '#FFFFFF' : palette.textPrimary,
                      }}
                    >
                      {s.shortLabel}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    matchAllSlotsToActive();
                  }}
                  title="Copy active slot zoom & position to all slots"
                  className="ml-1 px-2 h-[27px] rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                    color: palette.textPrimary,
                  }}
                >
                  <Copy size={11} />
                  <span>Match All</span>
                </button>
              </div>
            ) : (
              <span className="text-[12px] font-bold">
                Drag or Arrow Keys to Move • Scroll or +/- to Zoom
              </span>
            )}
          </div>

          {/* Right: Fine Zoom Controls + Reset + Apply / Cancel */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-[12px]">
              <span style={{ color: palette.textSecondary }}>Zoom:</span>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  adjustActiveZoomBy(e.shiftKey ? -5 : e.altKey ? -0.5 : -1);
                }}
                title="Zoom Out 1% (Hold Alt: 0.5%, Shift: 5%)"
                className="w-[26px] h-[26px] rounded border inline-flex items-center justify-center cursor-pointer hover:opacity-90"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              >
                <Minus size={12} />
              </button>
              <input
                type="range"
                min={MIN_ZOOM_PERCENT}
                max={MAX_ZOOM_PERCENT}
                step={0.5}
                value={zoomPercent}
                onChange={(e) => handleSliderChange(Number(e.target.value))}
                onMouseUp={(e) => e.currentTarget.blur()}
                onTouchEnd={(e) => e.currentTarget.blur()}
                className="w-[130px] accent-[#1884F7]"
              />
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  adjustActiveZoomBy(e.shiftKey ? 5 : e.altKey ? 0.5 : 1);
                }}
                title="Zoom In 1% (Hold Alt: 0.5%, Shift: 5%)"
                className="w-[26px] h-[26px] rounded border inline-flex items-center justify-center cursor-pointer hover:opacity-90"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              >
                <Plus size={12} />
              </button>
              <span className="w-[48px] text-right font-mono font-bold text-[11.5px]">
                {formatZoomPercent(zoomPercent)}
              </span>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                resetActiveSlot();
              }}
              title="Reset active slot framing (Key 0)"
              className="px-2.5 h-[32px] rounded border text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>

            <button
              type="button"
              disabled={!ready}
              onClick={handleApplyAndFlatten}
              className="px-4 h-[32px] rounded text-[12px] font-bold text-white cursor-pointer disabled:opacity-45"
              style={{ backgroundColor: palette.accentTeal }}
            >
              Apply &amp; Print
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 h-[32px] rounded text-[12px] font-bold text-white cursor-pointer"
              style={{ backgroundColor: '#B43232' }}
            >
              Cancel
            </button>
          </div>
        </div>

        {/* Interactive Canvas */}
        <div className="px-4 pb-2 relative">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onMouseDown={handleMouseDown}
            className="w-full aspect-[820/560] rounded border cursor-move bg-[#141414] block select-none"
            style={{ borderColor: palette.cardBorderColor }}
          />
          {loadError && (
            <div className="absolute inset-x-4 top-0 bottom-2 rounded flex flex-col items-center justify-center gap-3 bg-black/85 p-6 text-center">
              <div className="text-[13px] font-bold text-red-400">
                Unable to load border preview
              </div>
              <div className="text-[12px] font-mono whitespace-pre-wrap max-w-[560px] opacity-90">
                {loadError}
              </div>
              {onBrowseBorder && (
                <button
                  type="button"
                  onClick={onBrowseBorder}
                  className="px-4 h-[34px] rounded text-[12px] font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: palette.accentBlue }}
                >
                  <FolderOpen size={14} />
                  <span>Browse Border PNG...</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bottom Shortcut Legend */}
        <div
          className="px-4 py-1.5 border-t flex flex-wrap items-center justify-between gap-2 text-[11px]"
          style={{
            backgroundColor: palette.navBarBg,
            borderColor: palette.cardBorderColor,
            color: palette.textSecondary,
          }}
        >
          <span>
            {hasMultipleSlots ? `Active: ${activeSlotLabel} • ` : ''}
            Drag / Arrows: Move (1px) • Scroll / +/-: Zoom (1%) • Alt: 0.5x Fine • Shift: Fast
          </span>
          <span>
            {hasMultipleSlots ? `Tab / 1–${Math.min(9, slotLabels.length)}: Switch Slot • ` : ''}0: Reset • Enter: Apply • Esc: Cancel
          </span>
        </div>
      </div>
    </div>
  );
};
