import React, { useEffect, useState } from 'react';
import { FolderOpen, X } from 'lucide-react';
import { AppConfig, ThemePalette } from '../types';
import { APP_TITLE } from '../lib/configEngine';
import { isWebView2Host, invokeNative } from '../lib/desktopBridge';
import { CapsuleToggleSwitch } from './LabCard';

interface SettingsModalProps {
  open: boolean;
  palette: ThemePalette;
  config: AppConfig;
  onClose: () => void;
  onSaveConfig: (updated: AppConfig, syncAllPcs: boolean) => void;
  onOpenMediaSizes: () => void;
  onOpenTemplates: () => void;
  onConfirm: (title: string, message: string, onYes: () => void, onNo?: () => void) => void;
  onAlert: (title: string, message: string, variant?: 'info' | 'warning' | 'error') => void;
}

const FOLDER_FIELDS: { key: keyof AppConfig; label: string; placeholder?: string }[] = [
  { key: 'MasterSyncFolder', label: 'Master Sync File/Folder:' },
  { key: 'PrintedFolder', label: 'Printed Folder:' },
  { key: 'OrdersFolder', label: 'Orders Folder:' },
  {
    key: 'IncomingOrdersFolder',
    label: 'Incoming Orders:',
    placeholder: 'Auto: <Orders Folder>\\Incoming',
  },
  { key: 'DownloadsFolder', label: 'Downloads Folder:' },
  { key: 'ToPrintFolder', label: 'To Print Folder:' },
  { key: 'BorderedPrintsFolder', label: 'Bordered Prints:' },
  { key: 'PrintshopFolder', label: 'Printshop Folder:' },
  { key: 'HubAppCanvasFolder', label: 'HubApp Canvas Order:' },
  { key: 'CopyrightFolder', label: 'Copyright Folder:' },
  { key: 'CCFolder', label: 'CC Folder:' },
  { key: 'MachineA', label: 'Machine A:' },
  { key: 'MachineB', label: 'Machine B:' },
  { key: 'MachineC', label: 'Machine C:' },
  { key: 'MachineD', label: 'Machine D:' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  palette,
  config,
  onClose,
  onSaveConfig,
  onOpenMediaSizes,
  onOpenTemplates,
  onConfirm,
  onAlert,
}) => {
  const [draft, setDraft] = useState<AppConfig>(config);
  const [showSyncTooltip, setShowSyncTooltip] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(config);
      setShowSyncTooltip(false);
    }
  }, [open, config]);

  if (!open) return null;

  const handleFieldChange = (key: keyof AppConfig, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleHybridShip = () => {
    if (!draft.HybridShip) {
      onConfirm(
        'HybridShip Confirmation',
        'Make sure to-print folder path is set in settings\n\nThis will turn on the auto copy of printed photos to To-Print folder, Sure ka ba?',
        () => {
          const next = { ...draft, HybridShip: true };
          setDraft(next);
          onSaveConfig(next, false);
        },
        () => {
          const next = { ...draft, HybridShip: false };
          setDraft(next);
          onSaveConfig(next, false);
        }
      );
    } else {
      const next = { ...draft, HybridShip: false };
      setDraft(next);
      onSaveConfig(next, false);
    }
  };

  const handleSyncFolders = () => {
    onConfirm(
      'Sync Folder Paths',
      'Do you want to sync all folder paths across all PCs (except Master Sync File/Folder)?',
      () => {
        const next = {
          ...draft,
          FolderSyncVersion: draft.FolderSyncVersion + 1,
        };
        setDraft(next);
        onSaveConfig(next, true);
        onAlert(
          'Folder Sync Complete',
          'All folder paths (except Master Sync File/Folder) have been synced across all PCs!',
          'info'
        );
      }
    );
  };

  const handleSave = () => {
    onSaveConfig(draft, false);
    onAlert(
      'Settings Saved',
      'Settings and HotFolder paths saved successfully!',
      'info'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
      <div
        className="w-full max-w-[690px] rounded-[12px] border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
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
            {APP_TITLE} - Settings &amp; HotFolder Paths
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Top Control Strip: Sync + Info + HybridShip Toggle */}
        <div
          className="px-5 py-3 border-b flex items-center justify-between gap-4"
          style={{ borderColor: palette.cardBorderColor }}
        >
          <div className="relative flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSyncFolders}
              title="Sync all folder paths across all PCs"
              className="px-4 h-[30px] rounded text-[12px] font-bold text-white cursor-pointer"
              style={{ backgroundColor: palette.accentBlue }}
            >
              Sync
            </button>
            <button
              type="button"
              onClick={() => setShowSyncTooltip((v) => !v)}
              onMouseEnter={() => setShowSyncTooltip(true)}
              onMouseLeave={() => setShowSyncTooltip(false)}
              className="w-[28px] h-[28px] rounded border text-[12.5px] font-bold italic cursor-help"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textAccentHeader,
              }}
            >
              i
            </button>
            {showSyncTooltip && (
              <div
                className="absolute left-0 top-9 z-20 px-2.5 py-1.5 rounded border text-[11.5px] whitespace-nowrap shadow-lg"
                style={{
                  backgroundColor: palette.winBarBg,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              >
                Sync all folder paths across all PCs (Sync v{draft.FolderSyncVersion})
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[13px] font-bold">HybridShip</span>
            <CapsuleToggleSwitch
              isOn={draft.HybridShip}
              onClick={handleToggleHybridShip}
            />
          </div>
        </div>

        {/* HotFolder Path Rows */}
        <div className="px-5 py-3 overflow-y-auto lab-scroll space-y-2 flex-1">
          {FOLDER_FIELDS.map(({ key, label, placeholder }) => {
            const desktopHost = isWebView2Host();
            return (
              <div
                key={key}
                className={
                  desktopHost
                    ? 'grid grid-cols-[155px_1fr_auto] items-center gap-2'
                    : 'grid grid-cols-[155px_1fr] items-center gap-2.5'
                }
              >
                <label className="text-[12px] font-medium truncate">{label}</label>
                <input
                  type="text"
                  value={String(draft[key] ?? '')}
                  placeholder={placeholder}
                  onChange={(e) => handleFieldChange(key, e.target.value)}
                  className="h-[27px] px-2.5 rounded border text-[12px] font-mono outline-none min-w-0"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                    color: palette.textPrimary,
                  }}
                />
                {desktopHost && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const selected = await invokeNative<string | null>('browseFolder', {
                          title: label.replace(/:$/, ''),
                          currentPath: String(draft[key] ?? ''),
                        });
                        if (selected) handleFieldChange(key, selected);
                      } catch {
                        // user cancelled or unavailable
                      }
                    }}
                    title={`Browse for ${label.replace(/:$/, '')}`}
                    className="h-[27px] px-2.5 rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90 shrink-0"
                    style={{
                      backgroundColor: palette.secondaryBackground,
                      borderColor: palette.cardBorderColor,
                      color: palette.textPrimary,
                    }}
                  >
                    <FolderOpen size={12} style={{ color: palette.textAccentHeader }} />
                    <span>Browse</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Actions */}
        <div
          className="px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: palette.navBarBg,
            borderColor: palette.cardBorderColor,
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenMediaSizes}
              className="px-3.5 h-[36px] rounded border text-[12px] font-bold cursor-pointer"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            >
              Manage Media Sizes
            </button>
            <button
              type="button"
              onClick={onOpenTemplates}
              className="px-3.5 h-[36px] rounded border text-[12px] font-bold cursor-pointer"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            >
              Manage Custom Borders
            </button>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="px-7 h-[36px] rounded text-[12.5px] font-bold text-white cursor-pointer"
            style={{ backgroundColor: palette.accentTeal }}
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
};
