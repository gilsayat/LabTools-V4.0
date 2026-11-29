import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AppConfig, MediaSizeRule, ThemePalette } from '../types';
import { DEFAULT_MEDIA_SIZES, getEffectiveRule } from '../lib/configEngine';

interface MediaSizeManagerModalProps {
  open: boolean;
  palette: ThemePalette;
  config: AppConfig;
  onClose: () => void;
  onUpdateConfig: (updated: AppConfig) => void;
  onAlert: (title: string, message: string, variant?: 'info' | 'warning' | 'error') => void;
  onConfirm: (title: string, message: string, onYes: () => void) => void;
}

export const MediaSizeManagerModal: React.FC<MediaSizeManagerModalProps> = ({
  open,
  palette,
  config,
  onClose,
  onUpdateConfig,
  onAlert,
  onConfirm,
}) => {
  const [selectedName, setSelectedName] = useState<string>('');
  const [nameInput, setNameInput] = useState('');
  const [isMultiBlock, setIsMultiBlock] = useState(false);
  const [block1Size, setBlock1Size] = useState('');
  const [block1PrintName, setBlock1PrintName] = useState('');
  const [block2Size, setBlock2Size] = useState('');
  const [block2PrintName, setBlock2PrintName] = useState('');

  useEffect(() => {
    if (open) {
      setSelectedName('');
      setNameInput('');
      setIsMultiBlock(false);
      setBlock1Size('');
      setBlock1PrintName('');
      setBlock2Size('');
      setBlock2PrintName('');
    }
  }, [open]);

  if (!open) return null;

  const sizes = config.MediaSizes.length > 0 ? config.MediaSizes : DEFAULT_MEDIA_SIZES;

  const handleSelectSize = (size: string) => {
    setSelectedName(size);
    const rule = getEffectiveRule(config, size);
    setNameInput(size);
    setIsMultiBlock(rule.IsMultiBlock);
    setBlock1Size(rule.Block1Size);
    setBlock1PrintName(rule.Block1PrintName);
    setBlock2Size(rule.Block2Size);
    setBlock2PrintName(rule.Block2PrintName);
  };

  const handleNameChange = (val: string) => {
    setNameInput(val);
    const trimmed = val.trim();
    if (!trimmed) {
      setBlock1Size('');
      setBlock1PrintName('');
      return;
    }
    const autoRule = getEffectiveRule(config, trimmed);
    setIsMultiBlock(autoRule.IsMultiBlock);
    setBlock1Size(autoRule.Block1Size);
    setBlock1PrintName(autoRule.Block1PrintName);
    setBlock2Size(autoRule.Block2Size);
    setBlock2PrintName(autoRule.Block2PrintName);
  };

  const handleModeChange = (multi: boolean) => {
    setIsMultiBlock(multi);
    if (multi && !block2Size.trim()) {
      setBlock2Size('4-Wallets (vert)');
      setBlock2PrintName('4-Wallets (vert)');
    }
  };

  const handleAddOrSave = () => {
    const name = nameInput.trim();
    if (!name) {
      onAlert('Missing Name', 'Please enter a Dropdown Name for the media size.', 'warning');
      return;
    }

    const b1Size = block1Size.trim() || name;
    const b1Print = block1PrintName.trim() || b1Size;
    const b2Size = block2Size.trim();
    const b2Print = block2PrintName.trim() || b2Size;

    if (isMultiBlock && !b2Size) {
      onAlert(
        'Missing Block 2',
        'Please enter the Block 2 Size (e.g. 4-Wallets (vert)) for Multi-Block output.',
        'warning'
      );
      return;
    }

    const nextSizes = sizes.some((s) => s.toLowerCase() === name.toLowerCase())
      ? [...sizes]
      : [...sizes, name];

    const newRule: MediaSizeRule = {
      Name: name,
      IsMultiBlock: isMultiBlock,
      Block1Size: b1Size,
      Block1PrintName: b1Print,
      Block2Size: isMultiBlock ? b2Size : '',
      Block2PrintName: isMultiBlock ? b2Print : '',
    };

    const nextRules = [
      ...config.MediaSizeRules.filter(
        (r) => r.Name.toLowerCase() !== name.toLowerCase()
      ),
      newRule,
    ];

    onUpdateConfig({
      ...config,
      MediaSizes: nextSizes,
      MediaSizeRules: nextRules,
    });
    setSelectedName(name);
  };

  const handleRemove = () => {
    if (!selectedName) return;
    onUpdateConfig({
      ...config,
      MediaSizes: sizes.filter(
        (s) => s.toLowerCase() !== selectedName.toLowerCase()
      ),
      MediaSizeRules: config.MediaSizeRules.filter(
        (r) => r.Name.toLowerCase() !== selectedName.toLowerCase()
      ),
    });
    setSelectedName('');
  };

  const handleReset = () => {
    onConfirm(
      'Confirm Reset',
      'Reset media sizes and block rules to factory defaults?',
      () => {
        onUpdateConfig({
          ...config,
          MediaSizes: [...DEFAULT_MEDIA_SIZES],
          MediaSizeRules: [],
        });
        setSelectedName('');
      }
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div
        className="w-full max-w-[630px] rounded-[12px] border shadow-2xl overflow-hidden flex flex-col"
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
          <h3 className="text-[13.5px] font-bold">Manage Media Print Sizes</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="text-[12px] font-bold">
            Current Media Sizes in Dropdown (Click any size to inspect or edit its order ticket blocks):
          </div>

          <div
            className="h-[175px] overflow-y-auto rounded border font-mono text-[12px] lab-scroll"
            style={{
              backgroundColor: palette.secondaryBackground,
              borderColor: palette.cardBorderColor,
            }}
          >
            {sizes.map((size) => {
              const rule = getEffectiveRule(config, size);
              const tag = rule.IsMultiBlock
                ? `[2-Blocks: ${rule.Block1Size} + ${rule.Block2Size}]`
                : size.toLowerCase().includes('combo')
                ? '[1-Page Combo]'
                : '[Single]';
              const isSelected = selectedName.toLowerCase() === size.toLowerCase();

              return (
                <div
                  key={size}
                  onClick={() => handleSelectSize(size)}
                  className="px-2.5 py-1 flex items-center justify-between cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? palette.accentBlue : 'transparent',
                    color: isSelected ? '#FFFFFF' : palette.textPrimary,
                  }}
                >
                  <span className="truncate pr-2">{size}</span>
                  <span
                    className="text-[11px] shrink-0"
                    style={{
                      color: isSelected ? '#E5F2FF' : palette.textAccentHeader,
                    }}
                  >
                    {tag}
                  </span>
                </div>
              );
            })}
          </div>

          <div
            className="text-[12.5px] font-bold pt-1"
            style={{ color: palette.canvasHeaderText }}
          >
            Add / Edit Media Size &amp; Order Ticket Format:
          </div>

          <div className="grid grid-cols-[115px_1fr] items-center gap-2">
            <label className="text-[12px]">Dropdown Name:</label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. 8x10 and 4W on (10in)"
              className="h-[28px] px-2.5 rounded border text-[12.5px] outline-none"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            />
          </div>

          <div className="grid grid-cols-[115px_1fr] items-center gap-2">
            <label className="text-[12px]">Ticket Output:</label>
            <div className="flex flex-wrap items-center gap-4 text-[12px]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={!isMultiBlock}
                  onChange={() => handleModeChange(false)}
                />
                Single Block (&quot;Combo&quot; / 1 Paper)
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={isMultiBlock}
                  onChange={() => handleModeChange(true)}
                />
                Multi-Block (&quot;and&quot; / Split into 2 Orders)
              </label>
            </div>
          </div>

          {/* Block 1 */}
          <div className="grid grid-cols-[75px_42px_1fr_76px_1fr] items-center gap-1.5 text-[12px]">
            <span className="font-bold" style={{ color: palette.statusGreen }}>
              Block 1 -&gt;
            </span>
            <span>Size=</span>
            <input
              type="text"
              value={block1Size}
              onChange={(e) => setBlock1Size(e.target.value)}
              className="h-[27px] px-2 rounded border text-[12px] outline-none"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            />
            <span className="text-right pr-1">PrintName=</span>
            <input
              type="text"
              value={block1PrintName}
              onChange={(e) => setBlock1PrintName(e.target.value)}
              className="h-[27px] px-2 rounded border text-[12px] outline-none"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            />
          </div>

          {/* Block 2 */}
          <div
            className={`grid grid-cols-[75px_42px_1fr_76px_1fr] items-center gap-1.5 text-[12px] ${
              isMultiBlock ? 'opacity-100' : 'opacity-45'
            }`}
          >
            <span className="font-bold" style={{ color: palette.statusGreen }}>
              Block 2 -&gt;
            </span>
            <span>Size=</span>
            <input
              type="text"
              disabled={!isMultiBlock}
              value={block2Size}
              onChange={(e) => setBlock2Size(e.target.value)}
              className="h-[27px] px-2 rounded border text-[12px] outline-none"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            />
            <span className="text-right pr-1">PrintName=</span>
            <input
              type="text"
              disabled={!isMultiBlock}
              value={block2PrintName}
              onChange={(e) => setBlock2PrintName(e.target.value)}
              className="h-[27px] px-2 rounded border text-[12px] outline-none"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            />
          </div>

          <p className="text-[11.5px] italic" style={{ color: palette.textSecondary }}>
            Tip: Names with &quot;Combo&quot; stay on 1 block. Names with &quot;and&quot; automatically split into 2 blocks.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddOrSave}
                className="px-4 h-[36px] rounded text-[12px] font-bold text-white cursor-pointer"
                style={{ backgroundColor: palette.accentTeal }}
              >
                + Add / Save Size
              </button>
              <button
                type="button"
                onClick={handleRemove}
                disabled={!selectedName}
                className="px-3.5 h-[36px] rounded text-[12px] font-semibold text-white disabled:opacity-40 cursor-pointer"
                style={{ backgroundColor: '#B43232' }}
              >
                Remove Selected
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="px-3.5 h-[36px] rounded border text-[12px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              >
                Reset Defaults
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-6 h-[36px] rounded text-[12px] font-bold text-white cursor-pointer"
              style={{ backgroundColor: palette.accentBlue }}
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
