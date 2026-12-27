import React, { useEffect, useMemo, useState } from 'react';
import { Download, Image as ImageIcon, Printer, RotateCcw, X } from 'lucide-react';
import { CanvasHistoryRecord, HistoryRecord, ThemePalette } from '../types';
import { APP_TITLE } from '../lib/configEngine';
import {
  buildBorderedCanvasHistoryXlsHtml,
  buildBorderedHistoryXlsHtml,
  triggerFileDownload,
} from '../lib/ticketEngine';

interface OrderHistoryModalProps {
  open: boolean;
  palette: ThemePalette;
  currentVoyage: string;
  records: HistoryRecord[];
  canvasRecords: CanvasHistoryRecord[];
  nextCanvasNumber: number;
  onClose: () => void;
  onSaveVoyage: (newVoyage: string) => void;
  onLoadPhotos: (record: HistoryRecord) => void;
  onViewOrderPhotos: (record: HistoryRecord) => void;
  onInstantReprint: (record: HistoryRecord) => void;
  onClearHistory: () => void;
  onLoadCanvasPhoto: (record: CanvasHistoryRecord) => void;
  onViewCanvasPhoto: (record: CanvasHistoryRecord) => void;
  onRepostCanvas: (record: CanvasHistoryRecord, useOriginalNumber: boolean) => void;
  onClearCanvasHistory: () => void;
  onAlert: (title: string, message: string, variant?: 'info' | 'warning' | 'error') => void;
  onConfirm: (title: string, message: string, onYes: () => void) => void;
}

type HistoryTab = 'print' | 'canvas';

function getCanvasRecordKey(r: CanvasHistoryRecord, idx: number): string {
  return `${r.CanvasNumber}_${r.Timestamp}_${r.PostedFileName}_${idx}`;
}

export const OrderHistoryModal: React.FC<OrderHistoryModalProps> = ({
  open,
  palette,
  currentVoyage,
  records,
  canvasRecords,
  nextCanvasNumber,
  onClose,
  onSaveVoyage,
  onLoadPhotos,
  onViewOrderPhotos,
  onInstantReprint,
  onClearHistory,
  onLoadCanvasPhoto,
  onViewCanvasPhoto,
  onRepostCanvas,
  onClearCanvasHistory,
  onAlert,
  onConfirm,
}) => {
  const [activeTab, setActiveTab] = useState<HistoryTab>('print');
  const [voyageInput, setVoyageInput] = useState(currentVoyage);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedCanvasKey, setSelectedCanvasKey] = useState<string | null>(null);
  const [repostTarget, setRepostTarget] = useState<CanvasHistoryRecord | null>(null);

  useEffect(() => {
    if (open) {
      setVoyageInput(currentVoyage);
      setSelectedOrderId(null);
      setSelectedCanvasKey(null);
      setRepostTarget(null);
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

  const canvasSummary = useMemo(() => {
    let missingCount = 0;
    let manualCount = 0;
    let hubAppCount = 0;
    for (const r of canvasRecords) {
      if (r.ExistsInPrintshop === false) missingCount++;
      if ((r.SourceType || '').toLowerCase().includes('hubapp')) {
        hubAppCount++;
      } else {
        manualCount++;
      }
    }
    return {
      totalPosted: canvasRecords.length,
      missingCount,
      manualCount,
      hubAppCount,
    };
  }, [canvasRecords]);

  if (!open) return null;

  const displayRecords = [...records].reverse();
  const selectedRecord =
    displayRecords.find((r) => r.OrderId === selectedOrderId) ?? null;

  const displayCanvasRecords = [...canvasRecords].reverse();
  const selectedCanvasRecord =
    displayCanvasRecords.find(
      (r, idx) => getCanvasRecordKey(r, idx) === selectedCanvasKey
    ) ?? null;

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
    if (activeTab === 'canvas') {
      onConfirm(
        'Confirm Clear Canvas History',
        'Are you sure you want to completely clear the posted canvas history for the current voyage? This cannot be undone.',
        () => {
          onClearCanvasHistory();
          setSelectedCanvasKey(null);
          setRepostTarget(null);
        }
      );
      return;
    }

    onConfirm(
      'Confirm Clear',
      'Are you sure you want to completely clear the order history for the current voyage? This cannot be undone.',
      () => {
        onClearHistory();
        setSelectedOrderId(null);
      }
    );
  };

  const handleLoadCanvasClick = () => {
    if (!selectedCanvasRecord) {
      onAlert('No Canvas Selected', 'Please select a posted canvas order from the list first.', 'info');
      return;
    }
    onLoadCanvasPhoto(selectedCanvasRecord);
    onClose();
  };

  const handleRepostCanvasClick = () => {
    if (!selectedCanvasRecord) {
      onAlert('No Canvas Selected', 'Please select a posted canvas order from the list first.', 'info');
      return;
    }
    setRepostTarget(selectedCanvasRecord);
  };

  const handleExportXls = () => {
    if (activeTab === 'canvas') {
      const html = buildBorderedCanvasHistoryXlsHtml(currentVoyage, canvasRecords);
      triggerFileDownload(
        html,
        `${currentVoyage} Canvas History.xls`,
        'application/vnd.ms-excel;charset=utf-8'
      );
      return;
    }
    const html = buildBorderedHistoryXlsHtml(currentVoyage, records);
    triggerFileDownload(
      html,
      `${currentVoyage} Print History.xls`,
      'application/vnd.ms-excel;charset=utf-8'
    );
  };

  const nextNumFormatted = String(Math.max(1, nextCanvasNumber)).padStart(3, '0');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
      <div
        className="relative w-full max-w-[790px] rounded-[12px] border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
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

          {/* Segmented History Tabs: Print Orders | Posted Canvas */}
          <div
            className="flex items-center gap-1.5 p-1 rounded-[8px] border"
            style={{
              backgroundColor: palette.secondaryBackground,
              borderColor: palette.cardBorderColor,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setActiveTab('print');
                setRepostTarget(null);
              }}
              className="flex-1 h-[30px] px-3 rounded-[6px] text-[12px] font-bold cursor-pointer transition-colors inline-flex items-center justify-center gap-2"
              style={{
                backgroundColor: activeTab === 'print' ? palette.accentBlue : 'transparent',
                color: activeTab === 'print' ? '#FFFFFF' : palette.textSecondary,
              }}
            >
              <Printer size={13} />
              <span>Print Orders</span>
              <span className="font-mono tabular-nums text-[11px] opacity-85">
                ({records.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('canvas');
                setRepostTarget(null);
              }}
              className="flex-1 h-[30px] px-3 rounded-[6px] text-[12px] font-bold cursor-pointer transition-colors inline-flex items-center justify-center gap-2"
              style={{
                backgroundColor: activeTab === 'canvas' ? palette.accentBlue : 'transparent',
                color: activeTab === 'canvas' ? '#FFFFFF' : palette.textSecondary,
              }}
            >
              <ImageIcon size={13} />
              <span>Posted Canvas</span>
              <span className="font-mono tabular-nums text-[11px] opacity-85">
                ({canvasRecords.length})
              </span>
              {canvasSummary.missingCount > 0 && (
                <span
                  className="text-[10.5px] font-mono font-bold px-1.5 py-0.5 rounded"
                  style={{
                    backgroundColor:
                      activeTab === 'canvas'
                        ? 'rgba(255, 255, 255, 0.2)'
                        : 'rgba(245, 158, 11, 0.18)',
                    color: activeTab === 'canvas' ? '#FFFFFF' : '#F59E0B',
                  }}
                >
                  {canvasSummary.missingCount} missing
                </span>
              )}
            </button>
          </div>

          {activeTab === 'print' ? (
            <>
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

              {/* Print Audit Table */}
              <div
                className="flex-1 min-h-[280px] max-h-[350px] overflow-auto rounded border lab-scroll"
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
            </>
          ) : (
            <>
              {/* Compact Posted Canvas Summary Strip */}
              <div
                className="px-3 py-2 rounded border flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11.5px]"
                style={{
                  backgroundColor: palette.panelBackground,
                  borderColor: palette.cardBorderColor,
                }}
              >
                <div className="flex items-center gap-4">
                  <div>
                    <span style={{ color: palette.textSecondary }}>Total Posted: </span>
                    <span
                      className="font-mono tabular-nums font-bold"
                      style={{ color: palette.textPrimary }}
                    >
                      {canvasSummary.totalPosted}
                    </span>
                  </div>
                  <div>
                    <span style={{ color: palette.textSecondary }}>Missing from Printshop: </span>
                    <span
                      className="font-mono tabular-nums font-bold"
                      style={{
                        color:
                          canvasSummary.missingCount > 0 ? '#F59E0B' : palette.statusGreen,
                      }}
                    >
                      {canvasSummary.missingCount}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                  <span style={{ color: palette.textSecondary }}>
                    Manual:{' '}
                    <strong style={{ color: palette.textPrimary }}>
                      {canvasSummary.manualCount}
                    </strong>
                  </span>
                  <span style={{ color: palette.textSecondary }}>
                    HubApp:{' '}
                    <strong style={{ color: palette.textPrimary }}>
                      {canvasSummary.hubAppCount}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Posted Canvas History Table */}
              <div
                className="flex-1 min-h-[280px] max-h-[350px] overflow-auto rounded border lab-scroll"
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
                      {[
                        'Date & Time',
                        'Canvas No.',
                        'Cabin',
                        'Size',
                        'Photo File',
                        'Seller',
                        'Source',
                        'Status',
                      ].map((col) => (
                        <th
                          key={col}
                          className="px-2.5 py-2 font-bold border-b text-[11.5px] whitespace-nowrap"
                          style={{ borderColor: palette.cardBorderColor }}
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {displayCanvasRecords.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="px-4 py-12 text-center text-[12.5px]"
                          style={{ color: palette.textSecondary }}
                        >
                          No posted canvas orders logged yet for voyage {currentVoyage}.
                        </td>
                      </tr>
                    ) : (
                      displayCanvasRecords.map((rec, idx) => {
                        const rowKey = getCanvasRecordKey(rec, idx);
                        const isSelected = rowKey === selectedCanvasKey;
                        const isMissing = rec.ExistsInPrintshop === false;
                        return (
                          <tr
                            key={rowKey}
                            onClick={() => setSelectedCanvasKey(rowKey)}
                            onDoubleClick={() => onViewCanvasPhoto(rec)}
                            title="Double-click to preview original photo"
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
                              className="px-2.5 py-1.5 border-b whitespace-nowrap font-mono font-bold"
                              style={{ borderColor: palette.cardBorderColor }}
                            >
                              #{rec.CanvasNumber}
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
                              {rec.Size}
                            </td>
                            <td
                              className="px-2.5 py-1.5 border-b whitespace-nowrap max-w-[165px] truncate"
                              style={{ borderColor: palette.cardBorderColor }}
                              title={rec.PhotoName}
                            >
                              {rec.PhotoName}
                            </td>
                            <td
                              className="px-2.5 py-1.5 border-b whitespace-nowrap"
                              style={{ borderColor: palette.cardBorderColor }}
                            >
                              {rec.Seller}
                            </td>
                            <td
                              className="px-2.5 py-1.5 border-b whitespace-nowrap text-[11px]"
                              style={{ borderColor: palette.cardBorderColor }}
                            >
                              {rec.SourceType || 'Manual'}
                            </td>
                            <td
                              className="px-2.5 py-1.5 border-b whitespace-nowrap font-semibold text-[11px]"
                              style={{
                                borderColor: palette.cardBorderColor,
                                color: isSelected
                                  ? '#FFFFFF'
                                  : isMissing
                                  ? '#F59E0B'
                                  : palette.statusGreen,
                              }}
                            >
                              {isMissing ? 'Missing' : 'In Printshop'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {selectedCanvasRecord ? (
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
                      Posted File:{' '}
                    </span>
                    {selectedCanvasRecord.PostedFileName || selectedCanvasRecord.PhotoName}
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
                  Tip: Select any row and click Re-Post Canvas to recover a deleted file into Printshop.
                </div>
              )}

              {/* Canvas Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoadCanvasClick}
                    className="px-3.5 h-[33px] rounded border text-[12px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: palette.secondaryBackground,
                      borderColor: palette.cardBorderColor,
                      color: palette.textPrimary,
                    }}
                  >
                    Load Photo
                  </button>
                  <button
                    type="button"
                    onClick={handleRepostCanvasClick}
                    className="inline-flex items-center gap-1.5 px-3.5 h-[33px] rounded text-[12px] font-bold text-white cursor-pointer"
                    style={{ backgroundColor: palette.accentTeal }}
                  >
                    <RotateCcw size={13} />
                    <span>Re-Post Canvas</span>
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
            </>
          )}
        </div>

        {/* Re-Post Choice Dialog (Original Canvas No. vs Next New Canvas No.) */}
        {repostTarget && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/65 p-4">
            <div
              className="w-full max-w-[430px] rounded-[11px] border shadow-2xl overflow-hidden"
              style={{
                backgroundColor: palette.panelBackground,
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
                <span className="text-[13px] font-bold">Re-Post Canvas to Printshop</span>
                <button
                  type="button"
                  onClick={() => setRepostTarget(null)}
                  className="p-1 rounded hover:bg-white/10 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="p-4 space-y-3 text-[12px]">
                <p style={{ color: palette.textSecondary }}>
                  Choose which Canvas No. to use when restoring{' '}
                  <strong style={{ color: palette.textPrimary }}>
                    {repostTarget.PhotoName}
                  </strong>{' '}
                  (Cabin {repostTarget.Cabin} • {repostTarget.Size} • {repostTarget.Seller}) back
                  into Printshop:
                </p>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = repostTarget;
                      setRepostTarget(null);
                      onRepostCanvas(target, true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-[8px] text-left text-white font-semibold cursor-pointer hover:opacity-95 flex items-center justify-between gap-2"
                    style={{ backgroundColor: palette.accentTeal }}
                  >
                    <span>Keep Original Canvas No.</span>
                    <span className="font-mono font-bold text-[12.5px]">
                      #{repostTarget.CanvasNumber}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = repostTarget;
                      setRepostTarget(null);
                      onRepostCanvas(target, false);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-[8px] text-left text-white font-semibold cursor-pointer hover:opacity-95 flex items-center justify-between gap-2"
                    style={{ backgroundColor: palette.accentBlue }}
                  >
                    <span>Use Next New Canvas No.</span>
                    <span className="font-mono font-bold text-[12.5px]">
                      #{nextNumFormatted}
                    </span>
                  </button>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setRepostTarget(null)}
                    className="px-3.5 h-[30px] rounded border text-[12px] font-semibold cursor-pointer"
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
        )}
      </div>
    </div>
  );
};
