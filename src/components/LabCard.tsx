import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { ThemePalette } from '../types';

interface LabCardProps {
  title?: string;
  palette: ThemePalette;
  className?: string;
  children: React.ReactNode;
}

export const LabCard: React.FC<LabCardProps> = ({
  title,
  palette,
  className = '',
  children,
}) => {
  return (
    <section
      className={`rounded-[12px] border flex flex-col ${className}`}
      style={{
        backgroundColor: palette.panelBackground,
        borderColor: palette.cardBorderColor,
      }}
    >
      {title && (
        <div
          className="px-3 pt-1.5 pb-0.5 text-[11px] font-bold tracking-[0.04em] uppercase select-none shrink-0"
          style={{ color: palette.textAccentHeader }}
        >
          {title}
        </div>
      )}
      <div className="px-3 pb-2.5 pt-1 flex-1 flex flex-col min-h-0">{children}</div>
    </section>
  );
};

interface ThemeToggleSwitchProps {
  isDark: boolean;
  onToggle: () => void;
}

export const ThemeToggleSwitch: React.FC<ThemeToggleSwitchProps> = ({
  isDark,
  onToggle,
}) => {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label="Toggle Dark or Light Mode"
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className="relative w-[52px] h-[24px] rounded-full transition-colors duration-200 cursor-pointer border flex items-center px-1 shrink-0"
      style={{
        backgroundColor: isDark ? '#3E4148' : '#D2D7E2',
        borderColor: isDark ? '#585D66' : '#B8BECB',
      }}
    >
      <Sun
        size={12}
        className={`absolute left-1.5 transition-opacity ${
          isDark ? 'opacity-40 text-amber-300' : 'opacity-100 text-amber-500'
        }`}
      />
      <Moon
        size={12}
        className={`absolute right-1.5 transition-opacity ${
          isDark ? 'opacity-100 text-sky-300' : 'opacity-40 text-slate-600'
        }`}
      />
      <span
        className="w-[18px] h-[18px] rounded-full shadow-sm transition-transform duration-200 block"
        style={{
          backgroundColor: isDark ? '#1884F7' : '#FFFFFF',
          transform: isDark ? 'translateX(26px)' : 'translateX(0px)',
        }}
      />
    </button>
  );
};

interface CapsuleToggleSwitchProps {
  isOn: boolean;
  onClick: () => void;
}

export const CapsuleToggleSwitch: React.FC<CapsuleToggleSwitchProps> = ({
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
};
