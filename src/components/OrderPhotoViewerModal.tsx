import React, { useEffect, useState } from 'react';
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

export const OrderPhotoViewerModal: React.FC<OrderPhotoViewerModalProps> = ({
  order,
  palette,
  resolvePreviewUrl,
  onClose,
  onImportSelected,
  onAlert,
}) => {
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [activePath, setActivePath] = useState<string>('');
  const [previewError, setPreviewError] = useState<boolean>(false);

  useEffect(() => {
    if (order) {
      const nextMap: Record<string, boolean> = {};
      order.FilePaths.forEach((p) => {
        nextMap[p] = true;
      });
      setCheckedMap(nextMap);
      setActivePath(order.FilePaths[0] || '');
      setPreviewError(false);
    }
  }, [order]);

  const activePreviewUrl = order && activePath ? resolvePreviewUrl(activePath, order.Cabin) : undefined;

  useEffect(() => {
    setPreviewError(false);
  }, [activePreviewUrl]);

  if (!order) return null;

  const selectedPaths = order.FilePaths.filter((p) => checkedMap[p]);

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
            {order.PrintSize || 'N/A'} &nbsp;•&nbsp; Total Photos: {order.FilePaths.length}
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
                {order.FilePaths.map((p) => {
                  const fileName = getFileNameFromPath(p);
                  const isActive = activePath === p;
                  return (
                    <div
                      key={p}
                      onClick={() => setActivePath(p)}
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
                    order.FilePaths.forEach((p) => (all[p] = true));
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
                    order.FilePaths.forEach((p) => (none[p] = false));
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
                  {selectedPaths.length} of {order.FilePaths.length} selected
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
                {activePreviewUrl && !previewError ? (
                  <img
                    src={activePreviewUrl}
                    alt={getFileNameFromPath(activePath)}
                    onError={() => setPreviewError(true)}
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
                {activePath ? getFileNameFromPath(activePath) : 'Click any photo to preview.'}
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
