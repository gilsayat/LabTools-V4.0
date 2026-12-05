import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Circle,
  Copy,
  FolderOpen,
  Image as ImageIcon,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppConfig,
  BorderLayoutMode,
  CustomBorderSlot,
  CustomBorderSlotShape,
  CustomTemplateRecord,
  ThemePalette,
} from '../types';
import {
  DEFAULT_MEDIA_SIZES,
  getBorderLayoutLabel,
  resolveTemplateLayoutMode,
  resolveTemplatePaperSize,
} from '../lib/configEngine';
import { invokeNative, isWebView2Host } from '../lib/desktopBridge';
import { EditableComboBox } from './LabCard';

interface TemplateManagerModalProps {
  open: boolean;
  palette: ThemePalette;
  config: AppConfig;
  onClose: () => void;
  onUpdateConfig: (updated: AppConfig) => void;
  onAlert: (title: string, message: string, variant?: 'info' | 'warning' | 'error') => void;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragSession {
  mode: 'move' | 'resize' | 'draw';
  slotId: string;
  handle?: ResizeHandle;
  startClientX: number;
  startClientY: number;
  stageRect: DOMRect;
  originSlot: CustomBorderSlot;
  drawStartX: number;
  drawStartY: number;
}

const MIN_SLOT_NORM = 0.03;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function roundNorm(v: number): number {
  return Math.round(v * 10000) / 10000;
}

function makeSlotId(): string {
  return `slot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function buildPresetSlots(preset: 'single' | 'dual-lr' | 'dual-tb' | 'quad'): CustomBorderSlot[] {
  if (preset === 'dual-lr') {
    return [
      { id: makeSlotId(), label: 'Left', shape: 'rect', x: 0, y: 0, w: 0.5, h: 1 },
      { id: makeSlotId(), label: 'Right', shape: 'rect', x: 0.5, y: 0, w: 0.5, h: 1 },
    ];
  }
  if (preset === 'dual-tb') {
    return [
      { id: makeSlotId(), label: 'Top', shape: 'rect', x: 0, y: 0, w: 1, h: 0.5 },
      { id: makeSlotId(), label: 'Bottom', shape: 'rect', x: 0, y: 0.5, w: 1, h: 0.5 },
    ];
  }
  if (preset === 'quad') {
    return [
      { id: makeSlotId(), label: 'Top-Left', shape: 'rect', x: 0, y: 0, w: 0.5, h: 0.5 },
      { id: makeSlotId(), label: 'Top-Right', shape: 'rect', x: 0.5, y: 0, w: 0.5, h: 0.5 },
      { id: makeSlotId(), label: 'Bottom-Left', shape: 'rect', x: 0, y: 0.5, w: 0.5, h: 0.5 },
      { id: makeSlotId(), label: 'Bottom-Right', shape: 'rect', x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
    ];
  }
  return [{ id: makeSlotId(), label: 'Photo 1', shape: 'rect', x: 0, y: 0, w: 1, h: 1 }];
}

function slotsFromTemplate(tpl: CustomTemplateRecord): CustomBorderSlot[] {
  if (tpl.Slots && tpl.Slots.length > 0) {
    return tpl.Slots.map((s, idx) => ({
      id: s.id || makeSlotId(),
      label: (s.label || `Slot ${idx + 1}`).trim(),
      shape: s.shape === 'ellipse' ? 'ellipse' : 'rect',
      x: clamp(Number(s.x) || 0, 0, 1 - MIN_SLOT_NORM),
      y: clamp(Number(s.y) || 0, 0, 1 - MIN_SLOT_NORM),
      w: clamp(Number(s.w) || 0.25, MIN_SLOT_NORM, 1),
      h: clamp(Number(s.h) || 0.25, MIN_SLOT_NORM, 1),
    }));
  }
  const mode = resolveTemplateLayoutMode(tpl);
  if (mode === 'dual-lr' || mode === 'dual-auto') return buildPresetSlots('dual-lr');
  if (mode === 'dual-tb') return buildPresetSlots('dual-tb');
  if (mode === 'quad') return buildPresetSlots('quad');
  return buildPresetSlots('single');
}

function guessAspectRatioFromPaperSize(paperSize: string): number {
  const m = paperSize.match(/(\d+(?:\.\d+)?)\s*[xX×]\s*(\d+(?:\.\d+)?)/);
  if (m) {
    const a = parseFloat(m[1]);
    const b = parseFloat(m[2]);
    if (a > 0 && b > 0) return a / b;
  }
  return 0.8; // default 8x10 portrait
}

const CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundColor: '#2B2F38',
  backgroundImage:
    'linear-gradient(45deg, #3A404D 25%, transparent 25%), linear-gradient(-45deg, #3A404D 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #3A404D 75%), linear-gradient(-45deg, transparent 75%, #3A404D 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
};

const HANDLE_DEFS: { handle: ResizeHandle; className: string; cursor: string }[] = [
  { handle: 'nw', className: '-top-1.5 -left-1.5', cursor: 'nwse-resize' },
  { handle: 'n', className: '-top-1.5 left-1/2 -translate-x-1/2', cursor: 'ns-resize' },
  { handle: 'ne', className: '-top-1.5 -right-1.5', cursor: 'nesw-resize' },
  { handle: 'e', className: 'top-1/2 -right-1.5 -translate-y-1/2', cursor: 'ew-resize' },
  { handle: 'se', className: '-bottom-1.5 -right-1.5', cursor: 'nwse-resize' },
  { handle: 's', className: '-bottom-1.5 left-1/2 -translate-x-1/2', cursor: 'ns-resize' },
  { handle: 'sw', className: '-bottom-1.5 -left-1.5', cursor: 'nesw-resize' },
  { handle: 'w', className: 'top-1/2 -left-1.5 -translate-y-1/2', cursor: 'ew-resize' },
];

export const TemplateManagerModal: React.FC<TemplateManagerModalProps> = ({
  open,
  palette,
  config,
  onClose,
  onUpdateConfig,
  onAlert,
}) => {
  const [selectedName, setSelectedName] = useState('');
  const [name, setName] = useState('');
  const [paperSize, setPaperSize] = useState('8x10');
  const [path, setPath] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [slots, setSlots] = useState<CustomBorderSlot[]>(() => buildPresetSlots('single'));
  const [activeSlotId, setActiveSlotId] = useState<string>('');
  const [drawShapeMode, setDrawShapeMode] = useState<CustomBorderSlotShape>('rect');
  const [previewOverlayAlpha, setPreviewOverlayAlpha] = useState(1);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);

  const isDesktop = isWebView2Host();

  // Keep activeSlotId pointing at a valid slot whenever slots change
  const effectiveActiveSlotId = useMemo(() => {
    if (slots.length === 0) return '';
    if (activeSlotId && slots.some((s) => s.id === activeSlotId)) return activeSlotId;
    return slots[0].id;
  }, [slots, activeSlotId]);

  const activeSlot = useMemo(
    () => slots.find((s) => s.id === effectiveActiveSlotId) ?? null,
    [slots, effectiveActiveSlotId]
  );

  // Build paper size options prioritizing standard sheet sizes from config.MediaSizes
  const paperSizeOptions = useMemo(() => {
    const base = ['8x10', '4x8', '5x7', '4x6', '2-5x7'];
    const all = [...base, ...(config.MediaSizes || []), ...DEFAULT_MEDIA_SIZES];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const s of all) {
      const clean = s.trim();
      if (!clean) continue;
      const lower = clean.toLowerCase();
      if (lower.includes('porthole')) continue;
      if (!seen.has(lower)) {
        seen.add(lower);
        out.push(clean);
      }
    }
    return out;
  }, [config.MediaSizes]);

  const stageAspectRatio = useMemo(() => {
    if (naturalSize && naturalSize.w > 0 && naturalSize.h > 0) {
      return naturalSize.w / naturalSize.h;
    }
    return guessAspectRatioFromPaperSize(paperSize);
  }, [naturalSize, paperSize]);

  const updateSlotById = useCallback(
    (slotId: string, updater: (s: CustomBorderSlot) => CustomBorderSlot) => {
      setSlots((prev) => prev.map((s) => (s.id === slotId ? updater(s) : s)));
    },
    []
  );

  // Window pointer tracking for dragging / resizing / drawing photo zones smoothly
  useEffect(() => {
    if (!open) return;

    const onMouseMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const { stageRect } = drag;
      const sw = Math.max(1, stageRect.width);
      const sh = Math.max(1, stageRect.height);

      if (drag.mode === 'move') {
        const dx = (e.clientX - drag.startClientX) / sw;
        const dy = (e.clientY - drag.startClientY) / sh;
        const nextX = clamp(drag.originSlot.x + dx, 0, 1 - drag.originSlot.w);
        const nextY = clamp(drag.originSlot.y + dy, 0, 1 - drag.originSlot.h);
        updateSlotById(drag.slotId, (s) => ({
          ...s,
          x: roundNorm(nextX),
          y: roundNorm(nextY),
        }));
        return;
      }

      if (drag.mode === 'draw') {
        const curX = clamp((e.clientX - stageRect.left) / sw, 0, 1);
        const curY = clamp((e.clientY - stageRect.top) / sh, 0, 1);
        let x1 = Math.min(drag.drawStartX, curX);
        let y1 = Math.min(drag.drawStartY, curY);
        let w = Math.max(MIN_SLOT_NORM, Math.abs(curX - drag.drawStartX));
        let h = Math.max(MIN_SLOT_NORM, Math.abs(curY - drag.drawStartY));

        if (e.shiftKey) {
          // Lock 1:1 visual circle/square in screen pixels
          const pxSize = Math.max(w * sw, h * sh);
          w = clamp(pxSize / sw, MIN_SLOT_NORM, 1);
          h = clamp(pxSize / sh, MIN_SLOT_NORM, 1);
          if (curX < drag.drawStartX) x1 = Math.max(0, drag.drawStartX - w);
          if (curY < drag.drawStartY) y1 = Math.max(0, drag.drawStartY - h);
        }

        w = Math.min(w, 1 - x1);
        h = Math.min(h, 1 - y1);

        updateSlotById(drag.slotId, (s) => ({
          ...s,
          x: roundNorm(x1),
          y: roundNorm(y1),
          w: roundNorm(Math.max(MIN_SLOT_NORM, w)),
          h: roundNorm(Math.max(MIN_SLOT_NORM, h)),
        }));
        return;
      }

      if (drag.mode === 'resize' && drag.handle) {
        const dx = (e.clientX - drag.startClientX) / sw;
        const dy = (e.clientY - drag.startClientY) / sh;
        const o = drag.originSlot;
        let left = o.x;
        let right = o.x + o.w;
        let top = o.y;
        let bottom = o.y + o.h;
        const hdl = drag.handle;

        if (hdl.includes('w')) left = clamp(o.x + dx, 0, right - MIN_SLOT_NORM);
        if (hdl.includes('e')) right = clamp(o.x + o.w + dx, left + MIN_SLOT_NORM, 1);
        if (hdl.includes('n')) top = clamp(o.y + dy, 0, bottom - MIN_SLOT_NORM);
        if (hdl.includes('s')) bottom = clamp(o.y + o.h + dy, top + MIN_SLOT_NORM, 1);

        let nextW = right - left;
        let nextH = bottom - top;

        // Hold Shift on corner handles to lock 1:1 visual square/circle
        if (e.shiftKey && hdl.length === 2) {
          const pxSide = Math.max(nextW * sw, nextH * sh);
          nextW = clamp(pxSide / sw, MIN_SLOT_NORM, 1);
          nextH = clamp(pxSide / sh, MIN_SLOT_NORM, 1);
          if (hdl.includes('w')) left = Math.max(0, right - nextW);
          if (hdl.includes('n')) top = Math.max(0, bottom - nextH);
          nextW = Math.min(nextW, 1 - left);
          nextH = Math.min(nextH, 1 - top);
        }

        updateSlotById(drag.slotId, (s) => ({
          ...s,
          x: roundNorm(left),
          y: roundNorm(top),
          w: roundNorm(Math.max(MIN_SLOT_NORM, nextW)),
          h: roundNorm(Math.max(MIN_SLOT_NORM, nextH)),
        }));
      }
    };

    const onMouseUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [open, updateSlotById]);

  // Keyboard precision nudging for active zone when not editing text fields
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!activeSlot) return;

      const step = e.shiftKey ? 0.015 : 0.0025;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        updateSlotById(activeSlot.id, (s) => ({
          ...s,
          x: roundNorm(clamp(s.x - step, 0, 1 - s.w)),
        }));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        updateSlotById(activeSlot.id, (s) => ({
          ...s,
          x: roundNorm(clamp(s.x + step, 0, 1 - s.w)),
        }));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateSlotById(activeSlot.id, (s) => ({
          ...s,
          y: roundNorm(clamp(s.y - step, 0, 1 - s.h)),
        }));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateSlotById(activeSlot.id, (s) => ({
          ...s,
          y: roundNorm(clamp(s.y + step, 0, 1 - s.h)),
        }));
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (slots.length > 1) {
          e.preventDefault();
          setSlots((prev) => prev.filter((s) => s.id !== activeSlot.id));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, activeSlot, slots.length, updateSlotById]);

  if (!open) return null;

  const resetEditorToNew = () => {
    setSelectedName('');
    setName('');
    setPaperSize('8x10');
    setPath('');
    setImageDataUrl(undefined);
    setNaturalSize(null);
    const fresh = buildPresetSlots('single');
    setSlots(fresh);
    setActiveSlotId(fresh[0].id);
  };

  const handleBrowseClick = async () => {
    if (isDesktop) {
      try {
        const picked = await invokeNative<{ path: string; previewUrl: string } | null>(
          'browseBorderPng',
          {
            title: 'Select Transparent Border PNG',
            currentPath: path,
          }
        );
        if (picked && picked.path) {
          setPath(picked.path);
          setImageDataUrl(picked.previewUrl);
          setNaturalSize(null);
        }
      } catch (err) {
        onAlert(
          'Browse Error',
          err instanceof Error ? err.message : 'Unable to open file picker.',
          'error'
        );
      }
      return;
    }
    fileRef.current?.click();
  };

  const handleBrowserFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPath(`Z:\\PhotoLab\\Borders\\Custom\\${file.name}`);
    setNaturalSize(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddZone = (shape: CustomBorderSlotShape) => {
    const idx = slots.length + 1;
    // Default new zone size: compact enough to drop right over a cutout (and visually square if circle)
    let w = 0.34;
    let h = 0.28;
    if (shape === 'ellipse') {
      const ar = stageAspectRatio;
      if (ar < 1) {
        w = 0.32;
        h = clamp(w * ar, 0.08, 0.45);
      } else {
        h = 0.32;
        w = clamp(h / ar, 0.08, 0.45);
      }
    }
    const offset = ((slots.length % 4) * 0.04);
    const x = clamp(0.15 + offset, 0, 1 - w);
    const y = clamp(0.55 - h / 2 + offset, 0, 1 - h);
    const newSlot: CustomBorderSlot = {
      id: makeSlotId(),
      label: `Slot ${idx}`,
      shape,
      x: roundNorm(x),
      y: roundNorm(y),
      w: roundNorm(w),
      h: roundNorm(h),
    };
    setSlots((prev) => [...prev, newSlot]);
    setActiveSlotId(newSlot.id);
    setDrawShapeMode(shape);
  };

  const handleDuplicateSlot = (slot: CustomBorderSlot) => {
    const nextX =
      slot.x + slot.w + 0.04 <= 1
        ? slot.x + slot.w + 0.04
        : clamp(slot.x + 0.04, 0, 1 - slot.w);
    const nextY =
      nextX !== slot.x + slot.w + 0.04
        ? clamp(slot.y + 0.04, 0, 1 - slot.h)
        : slot.y;
    const copy: CustomBorderSlot = {
      ...slot,
      id: makeSlotId(),
      label: `Slot ${slots.length + 1}`,
      x: roundNorm(nextX),
      y: roundNorm(nextY),
    };
    setSlots((prev) => [...prev, copy]);
    setActiveSlotId(copy.id);
  };

  const handleDeleteSlot = (slotId: string) => {
    if (slots.length <= 1) {
      onAlert(
        'At Least One Zone Required',
        'A border template must have at least one photo zone.',
        'info'
      );
      return;
    }
    setSlots((prev) => prev.filter((s) => s.id !== slotId));
  };

  const handleApplyPreset = (preset: 'single' | 'dual-lr' | 'dual-tb' | 'quad') => {
    const next = buildPresetSlots(preset);
    setSlots(next);
    setActiveSlotId(next[0].id);
  };

  const handleMakePerfectCircle = () => {
    if (!activeSlot) return;
    const ar = stageAspectRatio;
    const cx = activeSlot.x + activeSlot.w / 2;
    const cy = activeSlot.y + activeSlot.h / 2;
    // Match visual diameter to the smaller visual dimension so it stays cleanly inside bounds
    const visualW = activeSlot.w * ar;
    const visualH = activeSlot.h;
    const side = Math.min(visualW, visualH);
    let nextW = clamp(side / ar, MIN_SLOT_NORM, 1);
    let nextH = clamp(side, MIN_SLOT_NORM, 1);
    const nextX = clamp(cx - nextW / 2, 0, 1 - nextW);
    const nextY = clamp(cy - nextH / 2, 0, 1 - nextH);
    nextW = Math.min(nextW, 1 - nextX);
    nextH = Math.min(nextH, 1 - nextY);
    updateSlotById(activeSlot.id, (s) => ({
      ...s,
      shape: 'ellipse',
      x: roundNorm(nextX),
      y: roundNorm(nextY),
      w: roundNorm(nextW),
      h: roundNorm(nextH),
    }));
  };

  const handleStageMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (e.target !== e.currentTarget) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const startX = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    const startY = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);

    const newSlot: CustomBorderSlot = {
      id: makeSlotId(),
      label: `Slot ${slots.length + 1}`,
      shape: drawShapeMode,
      x: roundNorm(clamp(startX, 0, 1 - MIN_SLOT_NORM)),
      y: roundNorm(clamp(startY, 0, 1 - MIN_SLOT_NORM)),
      w: MIN_SLOT_NORM,
      h: MIN_SLOT_NORM,
    };
    setSlots((prev) => [...prev, newSlot]);
    setActiveSlotId(newSlot.id);
    dragRef.current = {
      mode: 'draw',
      slotId: newSlot.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      stageRect: rect,
      originSlot: newSlot,
      drawStartX: startX,
      drawStartY: startY,
    };
  };

  const startSlotDrag = (
    e: React.MouseEvent,
    slot: CustomBorderSlot,
    mode: 'move' | 'resize',
    handle?: ResizeHandle
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    setActiveSlotId(slot.id);
    dragRef.current = {
      mode,
      slotId: slot.id,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      stageRect: stage.getBoundingClientRect(),
      originSlot: { ...slot },
      drawStartX: slot.x,
      drawStartY: slot.y,
    };
  };

  const handleSaveTemplate = () => {
    const cleanName = name.trim();
    const cleanPath = path.trim();
    const cleanPaperSize = paperSize.trim() || '8x10';
    if (!cleanName || !cleanPath) {
      onAlert('Required Fields', 'Template Name and PNG Border Path are required.', 'warning');
      return;
    }
    if (slots.length === 0) {
      onAlert(
        'Missing Photo Zone',
        'Please place at least one photo zone on the border canvas.',
        'warning'
      );
      return;
    }

    const sanitizedSlots: CustomBorderSlot[] = slots.map((s, idx) => {
      const w = roundNorm(clamp(s.w, MIN_SLOT_NORM, 1));
      const h = roundNorm(clamp(s.h, MIN_SLOT_NORM, 1));
      const x = roundNorm(clamp(s.x, 0, 1 - w));
      const y = roundNorm(clamp(s.y, 0, 1 - h));
      return {
        id: s.id || makeSlotId(),
        label: (s.label || `Slot ${idx + 1}`).trim(),
        shape: s.shape === 'ellipse' ? 'ellipse' : 'rect',
        x,
        y,
        w,
        h,
      };
    });

    const layoutMode: BorderLayoutMode = 'custom';
    const nextRecord: CustomTemplateRecord = {
      Name: cleanName,
      Path: cleanPath,
      IsDual: sanitizedSlots.length > 1,
      LayoutMode: layoutMode,
      PaperSize: cleanPaperSize,
      Slots: sanitizedSlots,
      ImageDataUrl: isDesktop ? undefined : imageDataUrl,
    };

    const nextTemplates = [
      ...config.CustomTemplates.filter(
        (t) => t.Name.toLowerCase() !== cleanName.toLowerCase()
      ),
      nextRecord,
    ];
    onUpdateConfig({ ...config, CustomTemplates: nextTemplates });
    setSelectedName(cleanName);
    onAlert(
      'Template Saved',
      `"${cleanName}" (${cleanPaperSize}, ${sanitizedSlots.length} photo ${
        sanitizedSlots.length === 1 ? 'zone' : 'zones'
      }) is now ready in the Print Size menu.`,
      'info'
    );
  };

  const handleRemove = () => {
    if (!selectedName) return;
    onUpdateConfig({
      ...config,
      CustomTemplates: config.CustomTemplates.filter(
        (t) => t.Name.toLowerCase() !== selectedName.toLowerCase()
      ),
    });
    resetEditorToNew();
  };

  const updateNumericField = (
    field: 'x' | 'y' | 'w' | 'h',
    rawPercent: string
  ) => {
    if (!activeSlot) return;
    const parsed = parseFloat(rawPercent);
    if (!Number.isFinite(parsed)) return;
    const norm = clamp(parsed / 100, 0, 1);
    updateSlotById(activeSlot.id, (s) => {
      if (field === 'x') {
        return { ...s, x: roundNorm(clamp(norm, 0, 1 - s.w)) };
      }
      if (field === 'y') {
        return { ...s, y: roundNorm(clamp(norm, 0, 1 - s.h)) };
      }
      if (field === 'w') {
        const w = clamp(norm, MIN_SLOT_NORM, 1);
        return { ...s, w: roundNorm(w), x: roundNorm(clamp(s.x, 0, 1 - w)) };
      }
      const h = clamp(norm, MIN_SLOT_NORM, 1);
      return { ...s, h: roundNorm(h), y: roundNorm(clamp(s.y, 0, 1 - h)) };
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
      <div
        className="w-full max-w-[920px] max-h-[94vh] rounded-[12px] border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: palette.darkBackground,
          borderColor: palette.cardBorderColor,
          color: palette.textPrimary,
        }}
      >
        {/* Title Bar */}
        <div
          className="px-4 py-2.5 border-b flex items-center justify-between shrink-0"
          style={{
            backgroundColor: palette.winBarBg,
            borderColor: palette.cardBorderColor,
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <ImageIcon size={15} style={{ color: palette.textAccentHeader }} />
            <h3 className="text-[13.5px] font-bold truncate">
              Custom Border Template &amp; Photo Zone Designer
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Main Scrollable Content */}
        <div className="p-3.5 overflow-y-auto lab-scroll flex-1 space-y-3">
          {/* Top Row: Saved Templates List + Template Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-3">
            {/* Saved Templates Sidebar */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[11px] font-bold uppercase tracking-[0.04em]"
                  style={{ color: palette.textSecondary }}
                >
                  Saved Templates ({config.CustomTemplates.length})
                </span>
                <button
                  type="button"
                  onClick={resetEditorToNew}
                  className="px-2 h-[22px] rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                    color: palette.textPrimary,
                  }}
                >
                  <Plus size={11} />
                  <span>New</span>
                </button>
              </div>
              <div
                className="h-[104px] overflow-y-auto rounded border lab-scroll text-[12px]"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                }}
              >
                {config.CustomTemplates.length === 0 ? (
                  <div
                    className="h-full flex items-center justify-center text-[11.5px] px-3 text-center"
                    style={{ color: palette.textSecondary }}
                  >
                    No custom border templates saved yet.
                  </div>
                ) : (
                  config.CustomTemplates.map((t) => {
                    const isSelected = selectedName.toLowerCase() === t.Name.toLowerCase();
                    const resolvedMode = resolveTemplateLayoutMode(t);
                    const tplPaper = resolveTemplatePaperSize(t);
                    return (
                      <div
                        key={t.Name}
                        onClick={() => {
                          setSelectedName(t.Name);
                          setName(t.Name);
                          setPaperSize(tplPaper);
                          setPath(t.Path);
                          setImageDataUrl(t.ImageDataUrl);
                          setNaturalSize(null);
                          const loadedSlots = slotsFromTemplate(t);
                          setSlots(loadedSlots);
                          setActiveSlotId(loadedSlots[0]?.id || '');
                        }}
                        className="px-2.5 py-1.5 flex items-center justify-between gap-2 cursor-pointer border-b last:border-b-0"
                        style={{
                          backgroundColor: isSelected ? palette.accentBlue : 'transparent',
                          borderColor: palette.cardBorderColor,
                          color: isSelected ? '#FFFFFF' : palette.textPrimary,
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold truncate">{t.Name}</div>
                          <div className="text-[10.5px] opacity-75 font-mono truncate">
                            {tplPaper} · {getBorderLayoutLabel(resolvedMode, t.Slots?.length)}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Template Name + Paper Size + Border PNG Path */}
            <div className="flex flex-col justify-between gap-2 min-w-0">
              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_165px] gap-2">
                <div className="space-y-1 min-w-0">
                  <label className="text-[11.5px] font-semibold block">
                    Template Name (appears in Print Size menu):
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Locket Lanyard 4x8"
                    className="w-full h-[30px] px-2.5 rounded border text-[12.5px] outline-none focus:ring-1 focus:ring-[#1884F7]"
                    style={{
                      backgroundColor: palette.secondaryBackground,
                      borderColor: palette.cardBorderColor,
                      color: palette.textPrimary,
                    }}
                  />
                </div>

                <div className="space-y-1 min-w-0">
                  <label className="text-[11.5px] font-semibold block">
                    Paper / Print Size:
                  </label>
                  <EditableComboBox
                    value={paperSize}
                    options={paperSizeOptions}
                    onChange={setPaperSize}
                    palette={palette}
                    placeholder="e.g. 4x8, 8x10"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold block">
                  Transparent Border PNG File:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={path}
                    onChange={(e) => {
                      setPath(e.target.value);
                      setImageDataUrl(undefined);
                      setNaturalSize(null);
                    }}
                    placeholder="Select a transparent PNG overlay..."
                    className="flex-1 h-[30px] px-2.5 rounded border text-[12px] font-mono outline-none min-w-0"
                    style={{
                      backgroundColor: palette.secondaryBackground,
                      borderColor: palette.cardBorderColor,
                      color: palette.textPrimary,
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleBrowseClick}
                    className="px-3 h-[30px] rounded border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 shrink-0 whitespace-nowrap"
                    style={{
                      backgroundColor: palette.secondaryBackground,
                      borderColor: palette.cardBorderColor,
                      color: palette.textPrimary,
                    }}
                  >
                    <FolderOpen size={13} style={{ color: palette.textAccentHeader }} />
                    <span>Browse PNG</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/*"
                    className="hidden"
                    onChange={handleBrowserFileInput}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Visual Interactive Photo-Zone Designer */}
          <div
            className="rounded-[10px] border p-3 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_275px] gap-3"
            style={{
              backgroundColor: palette.panelBackground,
              borderColor: palette.cardBorderColor,
            }}
          >
            {/* Left: Interactive Border Canvas */}
            <div className="flex flex-col gap-2 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="text-[11.5px] font-bold uppercase tracking-[0.03em]"
                  style={{ color: palette.textAccentHeader }}
                >
                  Photo Placement Zones ({slots.length})
                </span>
                <div className="flex items-center gap-2 text-[11px]" style={{ color: palette.textSecondary }}>
                  <span>PNG Opacity:</span>
                  <input
                    type="range"
                    min={25}
                    max={100}
                    value={Math.round(previewOverlayAlpha * 100)}
                    onChange={(e) => setPreviewOverlayAlpha(Number(e.target.value) / 100)}
                    className="w-[74px] accent-[#1884F7]"
                    title="Fade border PNG slightly to inspect zone edges underneath"
                  />
                  <span className="font-mono tabular-nums w-[32px] text-right">
                    {Math.round(previewOverlayAlpha * 100)}%
                  </span>
                </div>
              </div>

              {/* Centered Aspect-Locked Border Stage */}
              <div
                className="w-full h-[355px] rounded border bg-[#14161B] flex items-center justify-center p-2.5 overflow-hidden select-none"
                style={{ borderColor: palette.cardBorderColor }}
              >
                <div
                  ref={stageRef}
                  onMouseDown={handleStageMouseDown}
                  className="relative max-w-full max-h-full shadow-lg cursor-crosshair"
                  style={{
                    ...CHECKERBOARD_STYLE,
                    aspectRatio: String(stageAspectRatio),
                    height: stageAspectRatio <= 1.25 ? '100%' : 'auto',
                    width: stageAspectRatio > 1.25 ? '100%' : 'auto',
                  }}
                >
                  {/* Layer 1: Photo-zone fill previews UNDER the transparent PNG cutouts */}
                  {slots.map((slot, idx) => {
                    const isSelected = slot.id === effectiveActiveSlotId;
                    const isEllipse = slot.shape === 'ellipse';
                    return (
                      <div
                        key={`fill_${slot.id}`}
                        className="absolute pointer-events-none"
                        style={{
                          left: `${slot.x * 100}%`,
                          top: `${slot.y * 100}%`,
                          width: `${slot.w * 100}%`,
                          height: `${slot.h * 100}%`,
                          borderRadius: isEllipse ? '9999px' : '2px',
                          backgroundColor: isSelected
                            ? 'rgba(24, 132, 247, 0.42)'
                            : 'rgba(15, 157, 138, 0.34)',
                        }}
                      >
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="text-[10px] font-mono font-bold text-white/90 drop-shadow">
                            {idx + 1}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {/* Layer 2: Actual Border PNG overlay (transparent areas reveal blue photo zones!) */}
                  {imageDataUrl ? (
                    <img
                      src={imageDataUrl}
                      alt="Border template preview"
                      draggable={false}
                      onLoad={(e) => {
                        const img = e.currentTarget;
                        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                          setNaturalSize({
                            w: img.naturalWidth,
                            h: img.naturalHeight,
                          });
                        }
                      }}
                      className="w-full h-full object-fill block pointer-events-none select-none relative z-10"
                      style={{ opacity: previewOverlayAlpha }}
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none z-10">
                      <ImageIcon size={24} className="text-slate-400/70 mb-1.5" />
                      <span className="text-[11.5px] font-semibold text-slate-200/90">
                        Browse a Border PNG to align zones visually
                      </span>
                      <span className="text-[10.5px] text-slate-400 mt-0.5">
                        Sheet preview ratio: {paperSize || '8x10'}
                      </span>
                    </div>
                  )}

                  {/* Layer 3: Interactive zone outlines, labels & 8 resize handles ON TOP of PNG */}
                  {slots.map((slot, idx) => {
                    const isSelected = slot.id === effectiveActiveSlotId;
                    const isEllipse = slot.shape === 'ellipse';
                    return (
                      <div
                        key={slot.id}
                        onMouseDown={(e) => startSlotDrag(e, slot, 'move')}
                        className="absolute z-20 cursor-move"
                        style={{
                          left: `${slot.x * 100}%`,
                          top: `${slot.y * 100}%`,
                          width: `${slot.w * 100}%`,
                          height: `${slot.h * 100}%`,
                        }}
                      >
                        {/* Shape contour outline */}
                        <div
                          className="w-full h-full pointer-events-none"
                          style={{
                            borderRadius: isEllipse ? '9999px' : '2px',
                            border: isSelected
                              ? '2px solid #22D3EE'
                              : '1.5px dashed rgba(255, 255, 255, 0.78)',
                            boxShadow: isSelected
                              ? '0 0 0 1px rgba(0, 0, 0, 0.75), inset 0 0 0 1px rgba(0, 0, 0, 0.45)'
                              : '0 0 0 1px rgba(0, 0, 0, 0.55)',
                          }}
                        />

                        {/* Compact corner label */}
                        <div
                          className="absolute left-1 top-1 px-1 py-0.2 rounded text-[9.5px] font-bold leading-tight pointer-events-none whitespace-nowrap"
                          style={{
                            backgroundColor: isSelected
                              ? 'rgba(24, 132, 247, 0.92)'
                              : 'rgba(15, 23, 42, 0.82)',
                            color: '#FFFFFF',
                          }}
                        >
                          {idx + 1}: {slot.label}
                        </div>

                        {/* 8 Resize Handles for Active Zone */}
                        {isSelected &&
                          HANDLE_DEFS.map((h) => (
                            <div
                              key={h.handle}
                              onMouseDown={(e) => startSlotDrag(e, slot, 'resize', h.handle)}
                              className={`absolute w-[9px] h-[9px] rounded-[2px] bg-white border-[1.5px] border-[#0EA5E9] shadow ${h.className}`}
                              style={{ cursor: h.cursor }}
                            />
                          ))}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="text-[11px] leading-snug" style={{ color: palette.textSecondary }}>
                Drag a zone to move, drag white handles to resize (hold <strong>Shift</strong> on a corner for a perfect circle/square), drag empty canvas to draw a new zone, or use Arrow keys to nudge.
              </div>
            </div>

            {/* Right: Zone Toolbar, List & Fine Inspector */}
            <div className="flex flex-col gap-2.5 min-w-0">
              {/* Add Zone Buttons */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddZone('rect')}
                    className="h-[30px] px-2 rounded border text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 whitespace-nowrap"
                    style={{
                      backgroundColor:
                        drawShapeMode === 'rect' ? palette.accentBlue : palette.secondaryBackground,
                      borderColor:
                        drawShapeMode === 'rect' ? palette.accentBlue : palette.cardBorderColor,
                      color: drawShapeMode === 'rect' ? '#FFFFFF' : palette.textPrimary,
                    }}
                  >
                    <Square size={12} />
                    <span>+ Rect Zone</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddZone('ellipse')}
                    className="h-[30px] px-2 rounded border text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 whitespace-nowrap"
                    style={{
                      backgroundColor:
                        drawShapeMode === 'ellipse'
                          ? palette.accentBlue
                          : palette.secondaryBackground,
                      borderColor:
                        drawShapeMode === 'ellipse' ? palette.accentBlue : palette.cardBorderColor,
                      color: drawShapeMode === 'ellipse' ? '#FFFFFF' : palette.textPrimary,
                    }}
                  >
                    <Circle size={12} />
                    <span>+ Circle / Oval</span>
                  </button>
                </div>

                {/* Quick Starter Presets */}
                <div className="flex items-center gap-1">
                  <span
                    className="text-[10.5px] font-semibold shrink-0 mr-0.5"
                    style={{ color: palette.textSecondary }}
                  >
                    Presets:
                  </span>
                  {(
                    [
                      ['single', 'Full'],
                      ['dual-lr', 'L | R'],
                      ['dual-tb', 'T / B'],
                      ['quad', '2x2'],
                    ] as const
                  ).map(([presetKey, label]) => (
                    <button
                      key={presetKey}
                      type="button"
                      onClick={() => handleApplyPreset(presetKey)}
                      className="flex-1 h-[24px] rounded border text-[10.5px] font-semibold cursor-pointer hover:opacity-90 whitespace-nowrap"
                      style={{
                        backgroundColor: palette.secondaryBackground,
                        borderColor: palette.cardBorderColor,
                        color: palette.textPrimary,
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Zone List */}
              <div
                className="h-[118px] overflow-y-auto rounded border lab-scroll text-[11.5px]"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                }}
              >
                {slots.map((slot, idx) => {
                  const isSelected = slot.id === effectiveActiveSlotId;
                  return (
                    <div
                      key={slot.id}
                      onClick={() => setActiveSlotId(slot.id)}
                      className="px-2 py-1.5 flex items-center justify-between gap-1.5 cursor-pointer border-b last:border-b-0"
                      style={{
                        backgroundColor: isSelected ? palette.accentBlue : 'transparent',
                        borderColor: palette.cardBorderColor,
                        color: isSelected ? '#FFFFFF' : palette.textPrimary,
                      }}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        {slot.shape === 'ellipse' ? (
                          <Circle size={12} className="shrink-0" />
                        ) : (
                          <Square size={12} className="shrink-0" />
                        )}
                        <span className="font-semibold truncate">
                          {idx + 1}. {slot.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDuplicateSlot(slot);
                          }}
                          title="Duplicate zone with exact same dimensions"
                          className="p-1 rounded hover:bg-black/20 cursor-pointer"
                        >
                          <Copy size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSlot(slot.id);
                          }}
                          title="Remove zone"
                          className="p-1 rounded hover:bg-black/20 cursor-pointer"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Active Zone Precision Inspector */}
              {activeSlot && (
                <div
                  className="rounded border p-2.5 space-y-2"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-bold uppercase tracking-[0.03em]"
                      style={{ color: palette.textAccentHeader }}
                    >
                      Selected Zone
                    </span>
                    <button
                      type="button"
                      onClick={handleMakePerfectCircle}
                      className="text-[10.5px] font-semibold underline cursor-pointer"
                      style={{ color: palette.textAccentHeader }}
                      title="Match width and height in real PNG pixels for a perfect circle"
                    >
                      Make 1:1 Circle
                    </button>
                  </div>

                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5 items-center">
                    <input
                      type="text"
                      value={activeSlot.label}
                      onChange={(e) =>
                        updateSlotById(activeSlot.id, (s) => ({
                          ...s,
                          label: e.target.value,
                        }))
                      }
                      placeholder="Slot label"
                      className="h-[26px] px-2 rounded border text-[11.5px] outline-none min-w-0"
                      style={{
                        backgroundColor: palette.darkBackground,
                        borderColor: palette.cardBorderColor,
                        color: palette.textPrimary,
                      }}
                    />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateSlotById(activeSlot.id, (s) => ({ ...s, shape: 'rect' }))
                        }
                        title="Rectangle mask"
                        className="px-2 h-[26px] rounded border text-[11px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor:
                            activeSlot.shape === 'rect'
                              ? palette.accentBlue
                              : palette.darkBackground,
                          borderColor:
                            activeSlot.shape === 'rect'
                              ? palette.accentBlue
                              : palette.cardBorderColor,
                          color:
                            activeSlot.shape === 'rect' ? '#FFFFFF' : palette.textPrimary,
                        }}
                      >
                        Rect
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSlotById(activeSlot.id, (s) => ({ ...s, shape: 'ellipse' }))
                        }
                        title="Circle / Oval mask"
                        className="px-2 h-[26px] rounded border text-[11px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor:
                            activeSlot.shape === 'ellipse'
                              ? palette.accentBlue
                              : palette.darkBackground,
                          borderColor:
                            activeSlot.shape === 'ellipse'
                              ? palette.accentBlue
                              : palette.cardBorderColor,
                          color:
                            activeSlot.shape === 'ellipse' ? '#FFFFFF' : palette.textPrimary,
                        }}
                      >
                        Circle
                      </button>
                    </div>
                  </div>

                  {/* Numeric % coordinates for exact matching */}
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    {(
                      [
                        ['x', 'Left %', activeSlot.x],
                        ['y', 'Top %', activeSlot.y],
                        ['w', 'Width %', activeSlot.w],
                        ['h', 'Height %', activeSlot.h],
                      ] as const
                    ).map(([field, label, val]) => (
                      <label key={field} className="flex items-center justify-between gap-1.5">
                        <span style={{ color: palette.textSecondary }}>{label}</span>
                        <input
                          type="number"
                          step="0.5"
                          min={field === 'w' || field === 'h' ? 3 : 0}
                          max={100}
                          value={Number((val * 100).toFixed(1))}
                          onChange={(e) => updateNumericField(field, e.target.value)}
                          className="w-[62px] h-[24px] px-1.5 rounded border text-[11px] font-mono tabular-nums text-right outline-none"
                          style={{
                            backgroundColor: palette.darkBackground,
                            borderColor: palette.cardBorderColor,
                            color: palette.textPrimary,
                          }}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveTemplate}
                className="px-4 h-[35px] rounded text-[12px] font-bold text-white cursor-pointer hover:opacity-95"
                style={{ backgroundColor: palette.accentTeal }}
              >
                Save / Update Template
              </button>
              <button
                type="button"
                onClick={handleRemove}
                disabled={!selectedName}
                className="px-3.5 h-[35px] rounded text-[12px] font-semibold text-white disabled:opacity-40 cursor-pointer"
                style={{ backgroundColor: '#B43232' }}
              >
                Remove Selected
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 h-[35px] rounded border text-[12px] font-semibold cursor-pointer"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
