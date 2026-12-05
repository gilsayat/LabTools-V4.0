import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { CabinOrderInfo, ThemePalette } from '../types';
import { getFileNameFromPath } from '../lib/sampleData';

interface OrderPhotoViewerModalProps {
  order: CabinOrderInfo | null;
  palette: ThemePalette;
  resolvePreviewUrl: (path: string, cabinHint?: string) => string | undefined;
  onClose: () => void;
  onImportSelected: (order: CabinOrderInfo, selectedPaths: string[]) => void;
  onAlert: (title: string, message: string, variant?: 'info' | 'warning' | 'error') => void;
}

function deduplicateOrderPaths(paths: string[] | undefined): string[] {
  if (!paths || paths.length === 0) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const p of paths) {
    if (!p) continue;
    const key = getFileNameFromPath(p).trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(p);
  }
  return result;
}

function buildInitialCheckedMap(paths: string[]): Record<string, boolean> {
  const nextMap: Record<string, boolean> = {};
  for (const p of paths) {
    nextMap[p] = true;
  }
  return nextMap;
}

export const OrderPhotoViewerModal: React.FC<OrderPhotoViewerModalProps> = ({
  order,
  palette,
  resolvePreviewUrl,
  onClose,
  onImportSelected,
  onAlert,
}) => {
  const uniqueFilePaths = useMemo(
    () => deduplicateOrderPaths(order?.FilePaths),
    [order]
  );

  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() =>
    buildInitialCheckedMap(uniqueFilePaths)
  );
  const [activePath, setActivePath] = useState<string>(() => uniqueFilePaths[0] || '');
  const [previewErrorUrl, setPreviewErrorUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!order) return;
    setCheckedMap(buildInitialCheckedMap(uniqueFilePaths));
    setActivePath(uniqueFilePaths[0] || '');
    setPreviewErrorUrl(null);
  }, [order, uniqueFilePaths]);

  // Silently preload only the adjacent ±2 sibling photos around the active photo so stepping stays instant without RAM/SMB spikes on large packages
  useEffect(() => {
    if (!order || uniqueFilePaths.length <= 1) return;
    const currentIdx = Math.max(0, uniqueFilePaths.indexOf(activePath));
    const preloadIndices = new Set<number>();
    for (let offset = -2; offset <= 2; offset++) {
      const idx = currentIdx + offset;
      if (idx >= 0 && idx < uniqueFilePaths.length && idx !== currentIdx) {
        preloadIndices.add(idx);
      }
    }

    const preloaded: HTMLImageElement[] = [];
    for (const idx of preloadIndices) {
      const url = resolvePreviewUrl(uniqueFilePaths[idx], order.Cabin);
      if (!url) continue;
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      preloaded.push(img);
    }
    return () => {
      for (const img of preloaded) {
        img.src = '';
      }
    };
  }, [order, uniqueFilePaths, activePath, resolvePreviewUrl]);

  if (!order) return null;

  // Synchronous guard: never allow a path from a prior order to render even for a single frame
  const safeActivePath =
    activePath && uniqueFilePaths.includes(activePath)
      ? activePath
      : uniqueFilePaths[0] || '';

  const activePreviewUrl = safeActivePath
    ? resolvePreviewUrl(safeActivePath, order.Cabin)
    : undefined;
  const hasPreviewError = !!activePreviewUrl && previewErrorUrl === activePreviewUrl;

  const selectedPaths = uniqueFilePaths.filter((p) => checkedMap[p]);

  const handleImport = () => {
    if (selectedPaths.length === 0) {
      onAlert('No Selection', 'Please check at least one photo to import.', 'info');
      return;
    }
    onImportSelected(order, selectedPaths);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div
        className="w-full max-w-[720px] rounded-[12px] border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: palette.darkBackground,
          borderColor: palette.cardBorderColor,
          color: palette.textPrimary,
        }}
      >
        <div
          className="px-4 py-2.5 border-b flex items-center justify-between"
          style={{
            backgroundColor: palette.winBarBg,
            borderColor: palette.cardBorderColor,
          }}
        >
          <h3 className="text-[13.5px] font-bold">
            Order {order.OrderId} - Photos (Cabin {order.Cabin})
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="text-[12.5px] font-bold">
            Order {order.OrderId} &nbsp;•&nbsp; Cabin: {order.Cabin} &nbsp;•&nbsp; Size:{' '}
            {order.PrintSize || 'N/A'} &nbsp;•&nbsp; Total Photos: {uniqueFilePaths.length}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_270px] gap-4">
            {/* Left Photo Checklist */}
            <div className="flex flex-col gap-2.5">
              <div
                className="h-[290px] overflow-y-auto rounded border lab-scroll"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                }}
              >
                {uniqueFilePaths.map((p) => {
                  const fileName = getFileNameFromPath(p);
                  const isActive = safeActivePath === p;
                  return (
                    <div
                      key={p}
                      onClick={() => {
                        setActivePath(p);
                        setPreviewErrorUrl(null);
                      }}
                      className="px-3 py-1.5 flex items-center gap-2.5 cursor-pointer text-[12.5px]"
                      style={{
                        backgroundColor: isActive ? palette.accentBlue : 'transparent',
                        color: isActive ? '#FFFFFF' : palette.textPrimary,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={!!checkedMap[p]}
                        onChange={(e) => {
                          e.stopPropagation();
                          setCheckedMap((prev) => ({
                            ...prev,
                            [p]: e.target.checked,
                          }));
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="cursor-pointer"
                      />
                      <span className="truncate">{fileName}</span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const all: Record<string, boolean> = {};
                    uniqueFilePaths.forEach((p) => (all[p] = true));
                    setCheckedMap(all);
                  }}
                  className="px-3 h-[30px] rounded border text-[12px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                    color: palette.textPrimary,
                  }}
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const none: Record<string, boolean> = {};
                    uniqueFilePaths.forEach((p) => (none[p] = false));
                    setCheckedMap(none);
                  }}
                  className="px-3 h-[30px] rounded border text-[12px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                    color: palette.textPrimary,
                  }}
                >
                  Unselect All
                </button>
                <span
                  className="text-[12px] font-bold ml-1"
                  style={{ color: palette.statusGreen }}
                >
                  {selectedPaths.length} of {uniqueFilePaths.length} selected
                </span>
              </div>
            </div>

            {/* Right Image Preview */}
            <div className="flex flex-col gap-2">
              <div className="text-[12px] font-bold">Image Preview:</div>
              <div
                className="w-full h-[200px] rounded border bg-[#18191D] flex items-center justify-center overflow-hidden"
                style={{ borderColor: palette.cardBorderColor }}
              >
                {activePreviewUrl && !hasPreviewError ? (
                  <img
                    key={activePreviewUrl}
                    src={activePreviewUrl}
                    alt={getFileNameFromPath(safeActivePath)}
                    loading="eager"
                    decoding="async"
                    onError={() => setPreviewErrorUrl(activePreviewUrl)}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-[11.5px] text-slate-400 px-3 text-center">
                    No preview image available
                  </span>
                )}
              </div>
              <div
                className="text-[11.5px] break-all"
                style={{ color: palette.textSecondary }}
              >
                {safeActivePath ? getFileNameFromPath(safeActivePath) : 'Click any photo to preview.'}
              </div>
            </div>
          </div>

          {/* Bottom Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t" style={{ borderColor: palette.cardBorderColor }}>
            <button
              type="button"
              onClick={handleImport}
              className="px-5 h-[38px] rounded text-[12.5px] font-bold text-white cursor-pointer"
              style={{ backgroundColor: palette.accentTeal }}
            >
              Import Selected for Printing
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 h-[38px] rounded border text-[12.5px] font-semibold cursor-pointer"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
