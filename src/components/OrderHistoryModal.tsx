import React, { useEffect, useMemo, useState } from 'react';
import { Download, X } from 'lucide-react';
import { HistoryRecord, ThemePalette } from '../types';
import { APP_TITLE } from '../lib/configEngine';
import { buildBorderedHistoryXlsHtml, triggerFileDownload } from '../lib/ticketEngine';

interface OrderHistoryModalProps {
  open: boolean;
  palette: ThemePalette;
  currentVoyage: string;
  records: HistoryRecord[];
  onClose: () => void;
  onSaveVoyage: (newVoyage: string) => void;
  onLoadPhotos: (record: HistoryRecord) => void;
  onViewOrderPhotos: (record: HistoryRecord) => void;
  onInstantReprint: (record: HistoryRecord) => void;
  onClearHistory: () => void;
  onAlert: (title: string, message: string, variant?: 'info' | 'warning' | 'error') => void;
  onConfirm: (title: string, message: string, onYes: () => void) => void;
}

export const OrderHistoryModal: React.FC<OrderHistoryModalProps> = ({
  open,
  palette,
  currentVoyage,
  records,
  onClose,
  onSaveVoyage,
  onLoadPhotos,
  onViewOrderPhotos,
  onInstantReprint,
  onClearHistory,
  onAlert,
  onConfirm,
}) => {
  const [voyageInput, setVoyageInput] = useState(currentVoyage);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setVoyageInput(currentVoyage);
      setSelectedOrderId(null);
    }
  }, [open, currentVoyage]);

  const summary = useMemo(() => {
    let totalPrints = 0;
    const byMachine: Record<string, number> = {
      'Machine A': 0,
      'Machine B': 0,
      'Machine C': 0,
      'Machine D': 0,
    };
    for (const r of records) {
      const qty = Math.max(0, parseInt(r.Quantity, 10) || 0);
      totalPrints += qty;
      if (r.Machine in byMachine) {
        byMachine[r.Machine] += qty;
      }
    }
    return {
      totalOrders: records.length,
      totalPrints,
      byMachine,
    };
  }, [records]);

  if (!open) return null;

  const displayRecords = [...records].reverse();
  const selectedRecord =
    displayRecords.find((r) => r.OrderId === selectedOrderId) ?? null;

  const handleSaveVoyageClick = () => {
    const clean = voyageInput.trim().toUpperCase();
    if (!clean) return;
    onConfirm(
      'Confirm Cruise Update',
      `Do you want to change the current cruise to ${clean}?`,
      () => {
        onSaveVoyage(clean);
        setVoyageInput(clean);
      }
    );
  };

  const handleLoadClick = () => {
    if (!selectedRecord) {
      onAlert('No Order Selected', 'Please select an order from the list first.', 'info');
      return;
    }
    onLoadPhotos(selectedRecord);
    onClose();
  };

  const handleReprintClick = () => {
    if (!selectedRecord) {
      onAlert('No Order Selected', 'Please select an order from the list first.', 'info');
      return;
    }
    onConfirm(
      'Confirm Instant Reprint',
      'Are you sure you want to instantly reprint this entire order directly to the machine?',
      () => {
        onInstantReprint(selectedRecord);
      }
    );
  };

  const handleClearClick = () => {
    onConfirm(
      'Confirm Clear',
      'Are you sure you want to completely clear the order history for the current voyage? This cannot be undone.',
      () => {
        onClearHistory();
        setSelectedOrderId(null);
      }
    );
  };

  const handleExportXls = () => {
    const html = buildBorderedHistoryXlsHtml(currentVoyage, records);
    triggerFileDownload(
      html,
      `${currentVoyage} Print History.xls`,
      'application/vnd.ms-excel;charset=utf-8'
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
      <div
        className="w-full max-w-[740px] rounded-[12px] border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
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
            {APP_TITLE} - Voyage Order History
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 flex-1 flex flex-col gap-3 min-h-0">
          {/* Voyage Selector Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <label className="text-[12.5px] font-bold">Current Voyage Code:</label>
              <input
                type="text"
                value={voyageInput}
                onChange={(e) => setVoyageInput(e.target.value.toUpperCase())}
                className="w-[140px] h-[29px] px-2.5 rounded border text-[12.5px] font-bold uppercase outline-none"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              />
              <button
                type="button"
                onClick={handleSaveVoyageClick}
                className="px-3 h-[29px] rounded border text-[12px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              >
                Save Voyage
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportXls}
              className="inline-flex items-center gap-1.5 px-3 h-[29px] rounded text-[12px] font-bold text-white cursor-pointer"
              style={{ backgroundColor: palette.accentBlue }}
            >
              <Download size={13} />
              Export .XLS
            </button>
          </div>

          {/* Compact Voyage Production Summary Strip */}
          <div
            className="px-3 py-2 rounded border flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11.5px]"
            style={{
              backgroundColor: palette.panelBackground,
              borderColor: palette.cardBorderColor,
            }}
          >
            <div className="flex items-center gap-4">
              <div>
                <span style={{ color: palette.textSecondary }}>Orders: </span>
                <span
                  className="font-mono tabular-nums font-bold"
                  style={{ color: palette.textPrimary }}
                >
                  {summary.totalOrders}
                </span>
              </div>
              <div>
                <span style={{ color: palette.textSecondary }}>Total Prints: </span>
                <span
                  className="font-mono tabular-nums font-bold"
                  style={{ color: palette.textAccentHeader }}
                >
                  {summary.totalPrints}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
              {(['Machine A', 'Machine B', 'Machine C', 'Machine D'] as const).map((m) => (
                <span key={m} style={{ color: palette.textSecondary }}>
                  {m.replace('Machine ', 'M-')}:{' '}
                  <strong style={{ color: palette.textPrimary }}>
                    {summary.byMachine[m]}
                  </strong>
                </span>
              ))}
            </div>
          </div>

          {/* Audit Table */}
          <div
            className="flex-1 min-h-[300px] max-h-[370px] overflow-auto rounded border lab-scroll"
            style={{
              backgroundColor: palette.secondaryBackground,
              borderColor: palette.cardBorderColor,
            }}
          >
            <table className="w-full border-collapse text-left text-[12px]">
              <thead className="sticky top-0 z-10">
                <tr
                  style={{
                    backgroundColor: palette.navBarBg,
                    color: palette.textPrimary,
                  }}
                >
                  {['Date & Time', 'Order ID', 'Cabin No.', 'Machine', 'Print Size', 'Qty', 'Category'].map(
                    (col) => (
                      <th
                        key={col}
                        className="px-2.5 py-2 font-bold border-b text-[11.5px] whitespace-nowrap"
                        style={{ borderColor: palette.cardBorderColor }}
                      >
                        {col}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {displayRecords.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-[12.5px]"
                      style={{ color: palette.textSecondary }}
                    >
                      No print orders logged yet for voyage {currentVoyage}.
                    </td>
                  </tr>
                ) : (
                  displayRecords.map((rec) => {
                    const isSelected = rec.OrderId === selectedOrderId;
                    return (
                      <tr
                        key={`${rec.OrderId}_${rec.Timestamp}`}
                        onClick={() => setSelectedOrderId(rec.OrderId)}
                        onDoubleClick={() => onViewOrderPhotos(rec)}
                        title="Double-click to preview & select photos in this order"
                        className="cursor-pointer transition-colors"
                        style={{
                          backgroundColor: isSelected ? palette.accentBlue : 'transparent',
                          color: isSelected ? '#FFFFFF' : palette.textPrimary,
                        }}
                      >
                        <td
                          className="px-2.5 py-1.5 border-b whitespace-nowrap font-mono text-[11.5px]"
                          style={{ borderColor: palette.cardBorderColor }}
                        >
                          {rec.Timestamp}
                        </td>
                        <td
                          className="px-2.5 py-1.5 border-b whitespace-nowrap font-bold"
                          style={{ borderColor: palette.cardBorderColor }}
                        >
                          {rec.OrderId}
                        </td>
                        <td
                          className="px-2.5 py-1.5 border-b whitespace-nowrap"
                          style={{ borderColor: palette.cardBorderColor }}
                        >
                          {rec.Cabin}
                        </td>
                        <td
                          className="px-2.5 py-1.5 border-b whitespace-nowrap"
                          style={{ borderColor: palette.cardBorderColor }}
                        >
                          {rec.Machine}
                        </td>
                        <td
                          className="px-2.5 py-1.5 border-b whitespace-nowrap"
                          style={{ borderColor: palette.cardBorderColor }}
                        >
                          {rec.PrintSize}
                        </td>
                        <td
                          className="px-2.5 py-1.5 border-b whitespace-nowrap text-center font-semibold"
                          style={{ borderColor: palette.cardBorderColor }}
                        >
                          {rec.Quantity}
                        </td>
                        <td
                          className="px-2.5 py-1.5 border-b whitespace-nowrap"
                          style={{ borderColor: palette.cardBorderColor }}
                        >
                          {rec.Category}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {selectedRecord ? (
            <div
              className="px-3 py-1.5 rounded border text-[11.5px] flex items-center justify-between gap-2"
              style={{
                backgroundColor: palette.panelBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textSecondary,
              }}
            >
              <div className="truncate">
                <span className="font-bold" style={{ color: palette.textAccentHeader }}>
                  Files ({selectedRecord.OrderId}):{' '}
                </span>
                {selectedRecord.FilesRaw}
              </div>
              <span className="text-[10.5px] shrink-0 opacity-85">
                Double-click row to preview
              </span>
            </div>
          ) : (
            <div
              className="text-[11px] px-1"
              style={{ color: palette.textSecondary }}
            >
              Tip: Double-click any order row above to view its photos with live preview.
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLoadClick}
                className="px-3.5 h-[33px] rounded border text-[12px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              >
                Load / Select Photos
              </button>
              <button
                type="button"
                onClick={handleReprintClick}
                className="px-3.5 h-[33px] rounded text-[12px] font-bold text-white cursor-pointer"
                style={{ backgroundColor: palette.accentTeal }}
              >
                Instant Reprint Order
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearClick}
                className="px-4 h-[33px] rounded text-[12px] font-bold text-white cursor-pointer"
                style={{ backgroundColor: '#B43232' }}
              >
                Clear
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 h-[33px] rounded border text-[12px] font-semibold cursor-pointer"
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
    </div>
  );
};
