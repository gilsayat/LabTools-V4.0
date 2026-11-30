import React, { useRef, useState } from 'react';
import { FolderOpen, X } from 'lucide-react';
import { AppConfig, BorderLayoutMode, CustomTemplateRecord, ThemePalette } from '../types';
import { getBorderLayoutLabel, resolveTemplateLayoutMode } from '../lib/configEngine';
import { invokeNative, isWebView2Host } from '../lib/desktopBridge';

interface TemplateManagerModalProps {
  open: boolean;
  palette: ThemePalette;
  config: AppConfig;
  onClose: () => void;
  onUpdateConfig: (updated: AppConfig) => void;
  onAlert: (title: string, message: string, variant?: 'info' | 'warning' | 'error') => void;
}

type SelectableLayoutMode = 'single' | 'dual-lr' | 'dual-tb' | 'quad';

const LAYOUT_OPTIONS: {
  mode: SelectableLayoutMode;
  title: string;
  subtitle: string;
}[] = [
  { mode: 'single', title: '1 Photo', subtitle: 'Single full frame' },
  { mode: 'dual-lr', title: '2 Photos (L / R)', subtitle: 'Left & Right split' },
  { mode: 'dual-tb', title: '2 Photos (T / B)', subtitle: 'Top & Bottom split' },
  { mode: 'quad', title: '4 Photos (2x2)', subtitle: 'TL, TR, BL, BR grid' },
];

const LayoutMiniIcon: React.FC<{ mode: SelectableLayoutMode; active: boolean; color: string }> = ({
  mode,
  active,
  color,
}) => {
  const cellBg = active ? 'rgba(255,255,255,0.28)' : 'rgba(128,140,160,0.22)';
  const cellBorder = active ? '#FFFFFF' : color;

  if (mode === 'single') {
    return (
      <div
        className="w-[26px] h-[22px] rounded-[3px] border p-[2px] flex shrink-0"
        style={{ borderColor: cellBorder }}
      >
        <div className="w-full h-full rounded-[1px]" style={{ backgroundColor: cellBg }} />
      </div>
    );
  }
  if (mode === 'dual-lr') {
    return (
      <div
        className="w-[26px] h-[22px] rounded-[3px] border p-[2px] grid grid-cols-2 gap-[2px] shrink-0"
        style={{ borderColor: cellBorder }}
      >
        <div className="rounded-[1px]" style={{ backgroundColor: cellBg }} />
        <div className="rounded-[1px]" style={{ backgroundColor: cellBg }} />
      </div>
    );
  }
  if (mode === 'dual-tb') {
    return (
      <div
        className="w-[26px] h-[22px] rounded-[3px] border p-[2px] grid grid-rows-2 gap-[2px] shrink-0"
        style={{ borderColor: cellBorder }}
      >
        <div className="rounded-[1px]" style={{ backgroundColor: cellBg }} />
        <div className="rounded-[1px]" style={{ backgroundColor: cellBg }} />
      </div>
    );
  }
  return (
    <div
      className="w-[26px] h-[22px] rounded-[3px] border p-[2px] grid grid-cols-2 grid-rows-2 gap-[2px] shrink-0"
      style={{ borderColor: cellBorder }}
    >
      <div className="rounded-[1px]" style={{ backgroundColor: cellBg }} />
      <div className="rounded-[1px]" style={{ backgroundColor: cellBg }} />
      <div className="rounded-[1px]" style={{ backgroundColor: cellBg }} />
      <div className="rounded-[1px]" style={{ backgroundColor: cellBg }} />
    </div>
  );
};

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
  const [path, setPath] = useState('');
  const [layoutMode, setLayoutMode] = useState<SelectableLayoutMode>('single');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const isDesktop = isWebView2Host();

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
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAdd = () => {
    const cleanName = name.trim();
    const cleanPath = path.trim();
    if (!cleanName || !cleanPath) {
      onAlert('Required Fields', 'Name and PNG Path are required.', 'warning');
      return;
    }

    const nextRecord: CustomTemplateRecord = {
      Name: cleanName,
      Path: cleanPath,
      IsDual: layoutMode !== 'single',
      LayoutMode: layoutMode,
      ImageDataUrl: isDesktop ? undefined : imageDataUrl,
    };

    const nextTemplates = [
      ...config.CustomTemplates.filter(
        (t) => t.Name.toLowerCase() !== cleanName.toLowerCase()
      ),
      nextRecord,
    ];
    onUpdateConfig({ ...config, CustomTemplates: nextTemplates });
    setName('');
    setPath('');
    setLayoutMode('single');
    setImageDataUrl(undefined);
    setSelectedName(cleanName);
  };

  const handleRemove = () => {
    if (!selectedName) return;
    onUpdateConfig({
      ...config,
      CustomTemplates: config.CustomTemplates.filter(
        (t) => t.Name.toLowerCase() !== selectedName.toLowerCase()
      ),
    });
    setSelectedName('');
    setName('');
    setPath('');
    setLayoutMode('single');
    setImageDataUrl(undefined);
  };

  const toSelectableLayout = (mode: BorderLayoutMode): SelectableLayoutMode => {
    if (mode === 'dual-auto') return 'dual-lr';
    return mode;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div
        className="w-full max-w-[540px] rounded-[12px] border shadow-2xl overflow-hidden"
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
          <h3 className="text-[13.5px] font-bold">Custom Template Manager</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-[12px]" style={{ color: palette.textSecondary }}>
            Add custom border PNGs to inject them into the Print Size menu.
          </p>

          <div
            className="h-[125px] overflow-y-auto rounded border lab-scroll text-[12.5px]"
            style={{
              backgroundColor: palette.secondaryBackground,
              borderColor: palette.cardBorderColor,
            }}
          >
            {config.CustomTemplates.length === 0 ? (
              <div
                className="h-full flex items-center justify-center text-[12px]"
                style={{ color: palette.textSecondary }}
              >
                No custom border templates configured yet.
              </div>
            ) : (
              config.CustomTemplates.map((t) => {
                const isSelected = selectedName.toLowerCase() === t.Name.toLowerCase();
                const resolvedMode = resolveTemplateLayoutMode(t);
                return (
                  <div
                    key={t.Name}
                    onClick={() => {
                      setSelectedName(t.Name);
                      setName(t.Name);
                      setPath(t.Path);
                      setLayoutMode(toSelectableLayout(resolvedMode));
                      setImageDataUrl(t.ImageDataUrl);
                    }}
                    className="px-2.5 py-1.5 flex items-center justify-between gap-2 cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? palette.accentBlue : 'transparent',
                      color: isSelected ? '#FFFFFF' : palette.textPrimary,
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate">{t.Name}</div>
                      <div className="text-[10.5px] opacity-70 font-mono truncate">{t.Path}</div>
                    </div>
                    <span className="text-[11px] font-semibold opacity-90 shrink-0">
                      {getBorderLayoutLabel(resolvedMode)}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium block">
              Template Name (e.g. 8x10 Fall Border):
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-[29px] px-2.5 rounded border text-[12.5px] outline-none"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium block">PNG Border File Path:</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={path}
                onChange={(e) => {
                  setPath(e.target.value);
                  setImageDataUrl(undefined);
                }}
                placeholder="Select a transparent PNG file..."
                className="flex-1 h-[29px] px-2.5 rounded border text-[12px] font-mono outline-none min-w-0"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              />
              <button
                type="button"
                onClick={handleBrowseClick}
                className="px-3 h-[29px] rounded border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 shrink-0"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              >
                <FolderOpen size={13} style={{ color: palette.textAccentHeader }} />
                <span>Browse</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png"
                className="hidden"
                onChange={handleBrowserFileInput}
              />
            </div>
          </div>

          {/* 4-Option Photo Slot Layout Selector */}
          <div className="space-y-1.5 pt-0.5">
            <label className="text-[12px] font-medium block">Photo Slot Layout:</label>
            <div className="grid grid-cols-2 gap-2">
              {LAYOUT_OPTIONS.map((opt) => {
                const active = layoutMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => setLayoutMode(opt.mode)}
                    className="px-2.5 py-2 rounded border text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? palette.accentBlue : palette.secondaryBackground,
                      borderColor: active ? palette.accentBlue : palette.cardBorderColor,
                      color: active ? '#FFFFFF' : palette.textPrimary,
                    }}
                  >
                    <LayoutMiniIcon
                      mode={opt.mode}
                      active={active}
                      color={palette.textSecondary}
                    />
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold leading-tight truncate">
                        {opt.title}
                      </div>
                      <div
                        className="text-[10.5px] leading-tight truncate"
                        style={{
                          color: active ? 'rgba(255,255,255,0.85)' : palette.textSecondary,
                        }}
                      >
                        {opt.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAdd}
                className="px-4 h-[35px] rounded text-[12px] font-bold text-white cursor-pointer"
                style={{ backgroundColor: palette.accentTeal }}
              >
                Add / Update Template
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
