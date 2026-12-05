import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Moon, Sun } from 'lucide-react';
import { ThemePalette } from '../types';

interface LabCardProps {
  title?: string;
  rightBadge?: React.ReactNode;
  palette: ThemePalette;
  className?: string;
  children: React.ReactNode;
}

export const LabCard: React.FC<LabCardProps> = React.memo(({
  title,
  rightBadge,
  palette,
  className = '',
  children,
}) => {
  return (
    <section
      className={`rounded-[12px] border flex flex-col shadow-sm ${className}`}
      style={{
        backgroundColor: palette.panelBackground,
        borderColor: palette.cardBorderColor,
      }}
    >
      {(title || rightBadge) && (
        <div className="px-3 pt-2 pb-0.5 flex items-center justify-between gap-2 select-none shrink-0">
          {title ? (
            <div
              className="text-[11px] font-bold tracking-[0.04em] uppercase truncate"
              style={{ color: palette.textAccentHeader }}
            >
              {title}
            </div>
          ) : (
            <span />
          )}
          {rightBadge && <div className="shrink-0">{rightBadge}</div>}
        </div>
      )}
      <div className="px-3 pb-2.5 pt-1 flex-1 flex flex-col min-h-0">{children}</div>
    </section>
  );
});

interface EditableComboBoxProps {
  value: string;
  options: string[];
  onChange: (val: string) => void;
  palette: ThemePalette;
  placeholder?: string;
  className?: string;
  heightClass?: string;
}

export const EditableComboBox: React.FC<EditableComboBoxProps> = React.memo(({
  value,
  options,
  onChange,
  palette,
  placeholder,
  className = '',
  heightClass = 'h-[30px]',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative min-w-0 ${className}`}>
      <div
        className={`flex items-center rounded-[7px] border overflow-hidden focus-within:ring-1 focus-within:ring-[#1884F7] ${heightClass}`}
        style={{
          backgroundColor: palette.secondaryBackground,
          borderColor: palette.cardBorderColor,
        }}
      >
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 min-w-0 h-full px-2 bg-transparent text-[12.5px] font-medium outline-none"
          style={{ color: palette.textPrimary }}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Toggle preset options"
          className="h-full px-1.5 flex items-center justify-center cursor-pointer hover:bg-black/10 shrink-0"
          style={{ color: palette.textSecondary }}
        >
          <ChevronDown size={13} />
        </button>
      </div>

      {open && (
        <div
          className="absolute left-0 right-0 mt-1 rounded-[8px] border shadow-xl z-50 max-h-[190px] overflow-y-auto lab-scroll py-1"
          style={{
            backgroundColor: palette.panelBackground,
            borderColor: palette.cardBorderColor,
          }}
        >
          {options.map((opt) => {
            const active = opt.toLowerCase() === value.trim().toLowerCase();
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className="w-full text-left px-2.5 py-1.5 text-[12px] font-medium cursor-pointer transition-colors block truncate"
                style={{
                  backgroundColor: active ? palette.accentBlue : 'transparent',
                  color: active ? '#FFFFFF' : palette.textPrimary,
                }}
              >
                {opt}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

interface ThemeToggleSwitchProps {
  isDark: boolean;
  onToggle: () => void;
}

export const ThemeToggleSwitch: React.FC<ThemeToggleSwitchProps> = React.memo(({
  isDark,
  onToggle,
}) => {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label="Toggle Dark or Light Mode"
      title={isDark ? 'Switch to Daylight Light' : 'Switch to Slate Dark'}
      className="relative w-[48px] h-[22px] rounded-full transition-colors duration-200 cursor-pointer border flex items-center px-1 shrink-0"
      style={{
        backgroundColor: isDark ? '#1884F7' : '#CBD3E0',
        borderColor: isDark ? '#38BDF8' : '#B4BFCF',
      }}
    >
      <Sun
        size={11}
        className={`absolute left-1.5 transition-opacity ${
          isDark ? 'opacity-45 text-amber-200' : 'opacity-100 text-amber-600'
        }`}
      />
      <Moon
        size={11}
        className={`absolute right-1.5 transition-opacity ${
          isDark ? 'opacity-100 text-white' : 'opacity-40 text-slate-600'
        }`}
      />
      <span
        className="w-[16px] h-[16px] rounded-full bg-white shadow-sm transition-transform duration-200 block"
        style={{
          transform: isDark ? 'translateX(24px)' : 'translateX(0px)',
        }}
      />
    </button>
  );
});

interface CapsuleToggleSwitchProps {
  isOn: boolean;
  onClick: () => void;
}

export const CapsuleToggleSwitch: React.FC<CapsuleToggleSwitchProps> = React.memo(({
  isOn,
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative w-[76px] h-[30px] rounded-full transition-colors duration-200 cursor-pointer flex items-center px-2 font-bold text-[11px] select-none shrink-0"
      style={{
        backgroundColor: isOn ? '#22B14C' : '#585C64',
        color: '#FFFFFF',
      }}
    >
      <span
        className={`w-full text-center transition-all ${
          isOn ? 'pr-5 text-left pl-1' : 'pl-5 text-right pr-1'
        }`}
      >
        {isOn ? 'ON' : 'OFF'}
      </span>
      <span
        className="absolute top-[3px] w-[24px] h-[24px] rounded-full bg-white shadow transition-transform duration-200"
        style={{
          left: '3px',
          transform: isOn ? 'translateX(46px)' : 'translateX(0px)',
        }}
      />
    </button>
  );
});
