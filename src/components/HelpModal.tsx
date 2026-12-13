import React, { useEffect, useState } from 'react';
import {
  FolderDown,
  HelpCircle,
  History,
  Image as ImageIcon,
  Keyboard,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { ThemePalette } from '../types';
import { APP_TITLE } from '../lib/configEngine';
import { InteractiveBanana } from './InteractiveBanana';

const DEFAULT_BANANA_QUOTE =
  '1 banana a day means you’re counting down the cruises until sign-off with a fruit salad.';

const BLAST_QUOTES = [
  'BOOM! Instant fruit salad — sign-off countdown just jumped ahead by one cruise!',
  'Peels everywhere! Looks like someone REALLY wants that sign-off already!',
  'Banana down! Emergency fruit salad protocol engaged — hang in there till sign-off!',
  'KABOOM! 10 clicks later and that banana officially signed off before you did!',
];

interface HelpModalProps {
  open: boolean;
  palette: ThemePalette;
  onClose: () => void;
}

const GUIDE_SECTIONS: {
  title: string;
  icon: React.ReactNode;
  points: string[];
}[] = [
  {
    title: '1. First-Time & New Voyage Setup',
    icon: <RefreshCw size={14} />,
    points: [
      'Open Settings / Folders to confirm your Master Sync Folder (ActiveVoyage.txt), production folders, and Machine A–D hotfolders.',
      'Click Sync All Folders to publish shared network paths across all office PCs (v3.92 – v4.3 compatible) without overwriting each workstation’s local Machine, USB Drive, HybridShip, or Theme.',
      'Update the active Cruise/Voyage code at the start of a cruise inside Voyage Order History (Ctrl+H) — every synced workstation updates automatically.',
    ],
  },
  {
    title: '2. Searching & Queuing Photos',
    icon: <Search size={14} />,
    points: [
      'Type a Cabin No. (e.g. 1234), 7–8 digit Order ID, or space/comma-separated photo filenames and press Enter or click Find.',
      'Use Other Source to queue files from external folders, Import List to batch-import TXT/CSV/clipboard lists, or Check Orders to view all orders for a cabin.',
      'Drag and drop photos or folders directly onto LabTools, then use Select All / Unselect All and click any photo to inspect it in Live Preview.',
    ],
  },
  {
    title: '3. Print Dispatch, Auto 4W & Borders',
    icon: <Printer size={14} />,
    points: [
      'Select Machine (A–D) and confirm the green ● Online (Ready) indicator, enter Cabin, adjust Qty (− / +), and check Auto 4W to auto-include a 4-Wallets sheet.',
      'Choose a Size and Type (Manual Order, Package, Pre-Paid PKG, Onboard PKG) — both Size and Type support manual typing for custom requests — then click PRINT (Ctrl+P).',
      'Duplicate Print Guard automatically warns if the same Cabin + Size + Photo was already printed this voyage. Manage Media Sizes and Border PNG Templates inside Settings / Folders.',
    ],
  },
  {
    title: '4. USB Transfer & Copy To DL',
    icon: <FolderDown size={14} />,
    points: [
      'Enter the target USB drive letter (e.g. D) and Cabin No., then click Copy To USB to copy checked photos plus Copyright Release.jpg with live progress tracking.',
      'Click Copy To DL to copy checked photos directly to the Cabin Downloads hotfolder and trigger the Live Folder Monitor alert.',
    ],
  },
  {
    title: '5. Canvas Studio & HubApp Orders',
    icon: <ImageIcon size={14} />,
    points: [
      'NEXT CANVAS NO. automatically tracks and increments sequential canvas numbers across synced PCs.',
      'Check the photo(s), verify Cabin, pick 16x20 or 20x30 (or manually type a custom canvas size), enter Seller ID / Name (default FREE), and click Post Canvas Order.',
      'Double-click any incoming order in HUBAPP CANVAS ORDERS to auto-load Cabin, Size, Seller, and Photo for one-click posting.',
    ],
  },
  {
    title: '6. Live Monitors & Voyage History',
    icon: <History size={14} />,
    points: [
      'Watch LIVE FOLDER MONITOR for bold real-time incoming cabin order alerts. Double-click Live Preview to inspect a photo full-size.',
      'Double-click any row in CABIN ORDERS or Voyage Order History (Ctrl+H) to preview thumbnails, import selected photos into your queue, or run an Instant Reprint.',
      'Toggle HybridShip Mode in Settings / Folders on HybridShip voyages to automatically mirror printed photos to Cabin Downloads.',
    ],
  },
];

const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: 'Ctrl + F', action: 'Focus search box' },
  { keys: 'Enter', action: 'Run search immediately' },
  { keys: 'Ctrl + P', action: 'Dispatch PRINT job' },
  { keys: 'Ctrl + H', action: 'Open Voyage Order History' },
  { keys: 'F1', action: 'Open this Operator Guide' },
  { keys: 'Esc', action: 'Close active dialog' },
];

const WHATS_NEW_V43: { label: string; detail: string }[] = [
  {
    label: 'New App Logo & Animations',
    detail: 'Fresh teal GS + LT app icon, splash screen, and animated Live Preview.',
  },
  {
    label: 'Smarter Order & Photo Filtering',
    detail:
      'Hides duplicate photo results and duplicate Pixels orders, while keeping orders printed in LabTools or saved in History visible.',
  },
  {
    label: 'Better Order Detection',
    detail:
      'Catches new incoming orders automatically so Check Orders still finds them even after Pixels moves the files.',
  },
  {
    label: 'Custom Border Cutouts & Paper Size',
    detail:
      'Draw rectangle or circle/oval photo zones on any border PNG and choose the print size directly.',
  },
  {
    label: 'Auto USB Detection',
    detail:
      'Automatically selects a newly plugged-in USB drive and shows its letter and name in the status bar, while still letting you change it manually anytime.',
  },
  {
    label: 'Faster Previews & Smoother Performance',
    detail:
      'Quicker photo previews, faster USB copying, and smoother startup and shutdown.',
  },
  {
    label: 'Cleaner Inputs & General Fixes',
    detail:
      'Centered Qty box, numbers-only Cabin fields, more reliable post-print search, and stability fixes.',
  },
];

export const HelpModal: React.FC<HelpModalProps> = ({ open, palette, onClose }) => {
  const [isBananaBlasted, setIsBananaBlasted] = useState(false);
  const [blastQuoteIndex, setBlastQuoteIndex] = useState(-1);

  useEffect(() => {
    if (!open) {
      setIsBananaBlasted(false);
    }
  }, [open]);

  if (!open) return null;

  const activeQuote =
    isBananaBlasted && blastQuoteIndex >= 0
      ? BLAST_QUOTES[blastQuoteIndex % BLAST_QUOTES.length]
      : DEFAULT_BANANA_QUOTE;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
      <div
        className="w-full max-w-[780px] rounded-[12px] border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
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
          <div className="flex items-center gap-2">
            <HelpCircle size={15} style={{ color: palette.textAccentHeader }} />
            <h3 className="text-[13.5px] font-bold">
              {APP_TITLE} — Operator Guide &amp; Quick Reference
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Quick-Start Body */}
        <div className="p-4 overflow-y-auto lab-scroll flex-1 space-y-3">
          <p
            className="text-[12px] leading-relaxed"
            style={{ color: palette.textSecondary }}
          >
            Welcome to <strong style={{ color: palette.textPrimary }}>{APP_TITLE}</strong>.
            Follow this step-by-step guide to configure voyage sync, search cabins and orders,
            dispatch prints and custom borders, copy digital orders to USB/DL, and post canvas orders smoothly on shift.
          </p>

          {/* What's New in v4.3 Summary Card */}
          <div
            className="rounded-[10px] border p-3 space-y-1.5"
            style={{
              backgroundColor: palette.isDark
                ? 'rgba(24, 132, 247, 0.08)'
                : 'rgba(24, 132, 247, 0.05)',
              borderColor: palette.isDark
                ? 'rgba(115, 218, 255, 0.28)'
                : 'rgba(0, 108, 163, 0.24)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.03em]"
                style={{ color: palette.textAccentHeader }}
              >
                <Sparkles size={14} />
                <span>What&apos;s New in v4.3</span>
              </div>
              <span
                className="text-[10.5px] font-mono tabular-nums"
                style={{ color: palette.textSecondary }}
              >
                Updated from v4.2
              </span>
            </div>
            <ul
              className="space-y-1 text-[11.5px] leading-snug list-disc pl-4"
              style={{ color: palette.textPrimary }}
            >
              {WHATS_NEW_V43.map((item) => (
                <li key={item.label} className="opacity-95">
                  <strong className="font-semibold">{item.label}:</strong>{' '}
                  <span style={{ color: palette.textSecondary }}>{item.detail}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {GUIDE_SECTIONS.map((section) => (
              <div
                key={section.title}
                className="rounded-[10px] border p-3 space-y-1.5"
                style={{
                  backgroundColor: palette.panelBackground,
                  borderColor: palette.cardBorderColor,
                }}
              >
                <div
                  className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.03em]"
                  style={{ color: palette.textAccentHeader }}
                >
                  {section.icon}
                  <span>{section.title}</span>
                </div>
                <ul
                  className="space-y-1 text-[11.5px] leading-snug list-disc pl-4"
                  style={{ color: palette.textPrimary }}
                >
                  {section.points.map((pt, i) => (
                    <li key={i} className="opacity-95">
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Section 7: Keyboard Shortcuts Card */}
          <div
            className="rounded-[10px] border p-3 space-y-2"
            style={{
              backgroundColor: palette.panelBackground,
              borderColor: palette.cardBorderColor,
            }}
          >
            <div
              className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.03em]"
              style={{ color: palette.textAccentHeader }}
            >
              <Keyboard size={14} />
              <span>7. Keyboard Shortcuts</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
              {SHORTCUTS.map((sc) => (
                <div
                  key={sc.keys}
                  className="flex items-center justify-between gap-2 text-[11.5px]"
                >
                  <kbd
                    className="px-2 py-0.5 rounded border font-mono text-[11px] font-bold"
                    style={{
                      backgroundColor: palette.secondaryBackground,
                      borderColor: palette.cardBorderColor,
                      color: palette.textPrimary,
                    }}
                  >
                    {sc.keys}
                  </kbd>
                  <span style={{ color: palette.textSecondary }}>{sc.action}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Clean Dark Creator Footer Strip */}
        <div
          className="px-4 py-1.5 border-t flex items-center justify-between gap-3"
          style={{
            backgroundColor: '#000000',
            borderColor: palette.cardBorderColor,
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="relative w-[56px] h-[54px] overflow-hidden shrink-0 select-none"
              style={{
                WebkitMaskImage:
                  'radial-gradient(ellipse 62% 66% at 50% 42%, #000 40%, rgba(0,0,0,0.5) 68%, transparent 95%)',
                maskImage:
                  'radial-gradient(ellipse 62% 66% at 50% 42%, #000 40%, rgba(0,0,0,0.5) 68%, transparent 95%)',
              }}
            >
              <img
                src="/gil-portrait.jpg"
                alt="Gil Sayat"
                className="w-full h-full object-cover object-top scale-105"
              />
            </div>

            <div className="leading-tight min-w-0">
              <div className="text-[12px] font-bold text-slate-100 tracking-[0.01em]">
                Created by Gil Sayat • Inspired by Hassan / MTP
              </div>
              <div className="text-[10.5px] text-slate-400 truncate">
                {APP_TITLE} • Photo Lab Workstation
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 max-w-[340px] text-right shrink-0">
            <div className="shrink-0">
              <InteractiveBanana
                onExplode={() => {
                  setBlastQuoteIndex((prev) => (prev + 1) % BLAST_QUOTES.length);
                  setIsBananaBlasted(true);
                }}
                onRespawn={() => {
                  setIsBananaBlasted(false);
                }}
              />
            </div>
            <p
              className={`text-[11px] leading-snug italic transition-colors duration-200 ${
                isBananaBlasted
                  ? 'text-orange-300 font-semibold'
                  : 'text-amber-200/90 font-medium'
              }`}
            >
              {activeQuote}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
