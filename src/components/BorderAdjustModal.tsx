import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { ThemePalette } from '../types';

interface PhotoSlotState {
  zoom: number;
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
  isDualPhoto: boolean;
  currentStepIndex: number;
  totalSteps: number;
  onApply: (flattenedDataUrl: string) => void;
  onCancel: () => void;
}

export const BorderAdjustModal: React.FC<BorderAdjustModalProps> = ({
  open,
  palette,
  photoFileName,
  photoUrl,
  borderUrl,
  isDualPhoto,
  currentStepIndex,
  totalSteps,
  onApply,
  onCancel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoImgRef = useRef<HTMLImageElement | null>(null);
  const borderImgRef = useRef<HTMLImageElement | null>(null);
  const slotsRef = useRef<PhotoSlotState[]>([]);
  const draggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });

  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [ready, setReady] = useState(false);

  const CANVAS_W = 820;
  const CANVAS_H = 580;

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const photoImg = photoImgRef.current;
    const borderImg = borderImgRef.current;
    if (!canvas || !photoImg || !borderImg) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#141414';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const uiScale = Math.min(CANVAS_W / borderImg.width, CANVAS_H / borderImg.height);
    const drawW = borderImg.width * uiScale;
    const drawH = borderImg.height * uiScale;
    const offsetX = (CANVAS_W - drawW) / 2;
    const offsetY = (CANVAS_H - drawH) / 2;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(uiScale, uiScale);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, borderImg.width, borderImg.height);

    for (let i = 0; i < slotsRef.current.length; i++) {
      const p = slotsRef.current[i];
      ctx.save();
      ctx.beginPath();
      ctx.rect(p.clipX, p.clipY, p.clipW, p.clipH);
      ctx.clip();

      const photoW = photoImg.width * p.zoom;
      const photoH = photoImg.height * p.zoom;
      const photoX = p.clipX + (p.clipW - photoW) / 2 + p.panX / uiScale;
      const photoY = p.clipY + (p.clipH - photoH) / 2 + p.panY / uiScale;

      ctx.drawImage(photoImg, photoX, photoY, photoW, photoH);
      ctx.restore();
    }

    ctx.drawImage(borderImg, 0, 0, borderImg.width, borderImg.height);

    // Highlight active split side if dual
    if (isDualPhoto && slotsRef.current[activeIndex]) {
      const active = slotsRef.current[activeIndex];
      ctx.strokeStyle = 'rgba(24, 132, 247, 0.85)';
      ctx.lineWidth = 6 / uiScale;
      ctx.strokeRect(
        active.clipX + 3 / uiScale,
        active.clipY + 3 / uiScale,
        active.clipW - 6 / uiScale,
        active.clipH - 6 / uiScale
      );
    }

    ctx.restore();
  }, [activeIndex, isDualPhoto]);

  useEffect(() => {
    if (!open || !photoUrl || !borderUrl) return;
    setReady(false);
    setActiveIndex(0);

    const pImg = new Image();
    const bImg = new Image();
    let loadedCount = 0;

    const onBothLoaded = () => {
      loadedCount++;
      if (loadedCount < 2) return;

      photoImgRef.current = pImg;
      borderImgRef.current = bImg;

      const slots: PhotoSlotState[] = [];
      if (isDualPhoto) {
        if (bImg.width > bImg.height) {
          slots.push({
            zoom: 1,
            panX: 0,
            panY: 0,
            clipX: 0,
            clipY: 0,
            clipW: bImg.width / 2,
            clipH: bImg.height,
          });
          slots.push({
            zoom: 1,
            panX: 0,
            panY: 0,
            clipX: bImg.width / 2,
            clipY: 0,
            clipW: bImg.width / 2,
            clipH: bImg.height,
          });
        } else {
          slots.push({
            zoom: 1,
            panX: 0,
            panY: 0,
            clipX: 0,
            clipY: 0,
            clipW: bImg.width,
            clipH: bImg.height / 2,
          });
          slots.push({
            zoom: 1,
            panX: 0,
            panY: 0,
            clipX: 0,
            clipY: bImg.height / 2,
            clipW: bImg.width,
            clipH: bImg.height / 2,
          });
        }
      } else {
        slots.push({
          zoom: 1,
          panX: 0,
          panY: 0,
          clipX: 0,
          clipY: 0,
          clipW: bImg.width,
          clipH: bImg.height,
        });
      }

      for (const s of slots) {
        const rX = s.clipW / Math.max(1, pImg.width);
        const rY = s.clipH / Math.max(1, pImg.height);
        s.zoom = Math.max(rX, rY);
      }

      slotsRef.current = slots;
      setZoomPercent(Math.min(350, Math.max(10, Math.round(slots[0].zoom * 100))));
      setReady(true);
    };

    pImg.onload = onBothLoaded;
    bImg.onload = onBothLoaded;
    pImg.src = photoUrl;
    bImg.src = borderUrl;
  }, [open, photoUrl, borderUrl, isDualPhoto]);

  useEffect(() => {
    if (ready) drawCanvas();
  }, [ready, drawCanvas, zoomPercent]);

  if (!open) return null;

  const getCanvasPoint = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!borderImgRef.current) return;
    const pt = getCanvasPoint(e);
    draggingRef.current = true;
    lastMouseRef.current = pt;

    const bImg = borderImgRef.current;
    const uiScale = Math.min(CANVAS_W / bImg.width, CANVAS_H / bImg.height);
    const offsetX = (CANVAS_W - bImg.width * uiScale) / 2;
    const offsetY = (CANVAS_H - bImg.height * uiScale) / 2;
    const clickX = (pt.x - offsetX) / uiScale;
    const clickY = (pt.y - offsetY) / uiScale;

    for (let i = 0; i < slotsRef.current.length; i++) {
      const s = slotsRef.current[i];
      if (
        clickX >= s.clipX &&
        clickX <= s.clipX + s.clipW &&
        clickY >= s.clipY &&
        clickY <= s.clipY + s.clipH
      ) {
        setActiveIndex(i);
        setZoomPercent(Math.min(350, Math.max(10, Math.round(s.zoom * 100))));
        break;
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current || !slotsRef.current[activeIndex]) return;
    const pt = getCanvasPoint(e);
    slotsRef.current[activeIndex].panX += pt.x - lastMouseRef.current.x;
    slotsRef.current[activeIndex].panY += pt.y - lastMouseRef.current.y;
    lastMouseRef.current = pt;
    drawCanvas();
  };

  const handleMouseUp = () => {
    draggingRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!slotsRef.current[activeIndex]) return;
    const nextZoom = Math.min(
      350,
      Math.max(10, Math.round(slotsRef.current[activeIndex].zoom * 100) + (e.deltaY < 0 ? 10 : -10))
    );
    slotsRef.current[activeIndex].zoom = nextZoom / 100;
    setZoomPercent(nextZoom);
    drawCanvas();
  };

  const handleSliderChange = (val: number) => {
    if (!slotsRef.current[activeIndex]) return;
    slotsRef.current[activeIndex].zoom = val / 100;
    setZoomPercent(val);
    drawCanvas();
  };

  const handleApplyAndFlatten = () => {
    const photoImg = photoImgRef.current;
    const borderImg = borderImgRef.current;
    if (!photoImg || !borderImg) return;

    const out = document.createElement('canvas');
    out.width = borderImg.width;
    out.height = borderImg.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, out.width, out.height);

    const uiScale = Math.min(CANVAS_W / borderImg.width, CANVAS_H / borderImg.height);
    for (const p of slotsRef.current) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(p.clipX, p.clipY, p.clipW, p.clipH);
      ctx.clip();

      const photoW = photoImg.width * p.zoom;
      const photoH = photoImg.height * p.zoom;
      const photoX = p.clipX + (p.clipW - photoW) / 2 + p.panX / uiScale;
      const photoY = p.clipY + (p.clipH - photoH) / 2 + p.panY / uiScale;

      ctx.drawImage(photoImg, photoX, photoY, photoW, photoH);
      ctx.restore();
    }

    ctx.drawImage(borderImg, 0, 0, borderImg.width, borderImg.height);
    onApply(out.toDataURL('image/jpeg', 0.95));
  };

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
          className="px-4 py-2.5 border-b flex items-center justify-between"
          style={{
            backgroundColor: palette.winBarBg,
            borderColor: palette.cardBorderColor,
          }}
        >
          <h3 className="text-[13.5px] font-bold">
            Adjust Photo Border - {photoFileName} ({currentStepIndex + 1} of {totalSteps})
          </h3>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[12px] font-bold">
            {isDualPhoto
              ? `Click a side to select (Side ${activeIndex + 1}). Scroll Wheel to Zoom. Drag to Move.`
              : 'Scroll Mouse Wheel to Zoom. Click and Drag to Move.'}
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-[12px]">
              <span style={{ color: palette.textSecondary }}>Zoom:</span>
              <input
                type="range"
                min={10}
                max={350}
                value={zoomPercent}
                onChange={(e) => handleSliderChange(Number(e.target.value))}
                className="w-[150px] accent-[#1884F7]"
              />
              <span className="w-[42px] text-right font-mono font-bold">
                {zoomPercent}%
              </span>
            </div>

            <button
              type="button"
              onClick={handleApplyAndFlatten}
              className="px-4 h-[34px] rounded text-[12px] font-bold text-white cursor-pointer"
              style={{ backgroundColor: palette.accentTeal }}
            >
              Apply &amp; Print
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="px-4 h-[34px] rounded text-[12px] font-bold text-white cursor-pointer"
              style={{ backgroundColor: '#B43232' }}
            >
              Cancel
            </button>
          </div>
        </div>

        {/* Interactive Canvas */}
        <div className="px-4 pb-4">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onWheel={handleWheel}
            className="w-full aspect-[820/580] rounded border cursor-move bg-[#141414] block"
            style={{ borderColor: palette.cardBorderColor }}
          />
        </div>
      </div>
    </div>
  );
};
