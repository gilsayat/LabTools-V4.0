import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AppConfig, CustomTemplateRecord, ThemePalette } from '../types';

interface TemplateManagerModalProps {
  open: boolean;
  palette: ThemePalette;
  config: AppConfig;
  onClose: () => void;
  onUpdateConfig: (updated: AppConfig) => void;
  onAlert: (title: string, message: string, variant?: 'info' | 'warning' | 'error') => void;
}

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
  const [isDual, setIsDual] = useState(false);
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleBrowsePng = (e: React.ChangeEvent<HTMLInputElement>) => {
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
      onAlert('Required Fields', 'Name and Path are required.', 'warning');
      return;
    }
    const nextRecord: CustomTemplateRecord = {
      Name: cleanName,
      Path: cleanPath,
      IsDual: isDual,
      ImageDataUrl: imageDataUrl,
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
    setIsDual(false);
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
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div
        className="w-full max-w-[510px] rounded-[12px] border shadow-2xl overflow-hidden"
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
            className="h-[130px] overflow-y-auto rounded border lab-scroll text-[12.5px]"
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
                return (
                  <div
                    key={t.Name}
                    onClick={() => {
                      setSelectedName(t.Name);
                      setName(t.Name);
                      setPath(t.Path);
                      setIsDual(t.IsDual);
                      setImageDataUrl(t.ImageDataUrl);
                    }}
                    className="px-2.5 py-1.5 flex items-center justify-between cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? palette.accentBlue : 'transparent',
                      color: isSelected ? '#FFFFFF' : palette.textPrimary,
                    }}
                  >
                    <span className="font-medium truncate">{t.Name}</span>
                    <span className="text-[11px] opacity-80">
                      {t.IsDual ? '2-Photo Split' : 'Single'}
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
              className="w-full h-[28px] px-2.5 rounded border text-[12.5px] outline-none"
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
                onChange={(e) => setPath(e.target.value)}
                placeholder="Select a transparent PNG file..."
                className="flex-1 h-[28px] px-2.5 rounded border text-[12px] font-mono outline-none"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 h-[28px] rounded border text-[12px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              >
                Browse
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png"
                className="hidden"
                onChange={handleBrowsePng}
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-[12px] cursor-pointer pt-0.5">
            <input
              type="checkbox"
              checked={isDual}
              onChange={(e) => setIsDual(e.target.checked)}
            />
            This is a 2-Photo Split Border (like Mini Porthole)
          </label>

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
