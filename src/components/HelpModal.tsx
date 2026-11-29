import React from 'react';
import {
  FolderDown,
  HelpCircle,
  History,
  Keyboard,
  Printer,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { ThemePalette } from '../types';
import { APP_TITLE } from '../lib/configEngine';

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
    title: '1. Search & Photo Queue',
    icon: <Search size={14} />,
    points: [
      'Type a 4–5 digit Cabin (e.g. 7204), 7–8 digit Order ID (e.g. 2206840), or comma/space-separated photo filenames and press Enter or Find.',
      'Typing long photo lists automatically slides older text left so the active end stays visible—even after Alt-Tabbing back from another window.',
      'Every Find or Check Order IDs lookup automatically clears photos, cabin, seller, and previous orders from the last guest before loading the new task.',
      'Use Select Other Source, Drag & Drop, or Import CSV / Clipboard to add external files directly into the print queue.',
    ],
  },
  {
    title: '2. Check Order IDs & Cabin Orders',
    icon: <Sparkles size={14} />,
    points: [
      'Enter a cabin number in the search bar (or Cabin field) and click Check Order IDs to list every order for that cabin in the current voyage.',
      'Double-click any order in CABIN ORDERS to open the Order Photo Viewer, preview thumbnails, and import selected photos straight into the queue.',
    ],
  },
  {
    title: '3. Print Dispatch & Custom Borders',
    icon: <Printer size={14} />,
    points: [
      'Check the photos you want, verify Machine (A–D), Cabin, Qty, Auto 4W, Print Size, and Order Type, then click PRINT (or press Ctrl+P).',
      'Duplicate Print Guard automatically warns you if the same Cabin + Print Size + Photo was already printed during the current voyage.',
      'Selecting Porthole, Mini Porthole, or a Custom Border opens the interactive Border Adjuster to zoom, pan, and flatten before dispatch.',
    ],
  },
  {
    title: '4. USB Transfer, Canvas & HubApp',
    icon: <FolderDown size={14} />,
    points: [
      'Copy To USB copies checked photos plus Copyright Release.jpg to the chosen drive letter with a live 1–100% progress bar and status percentage.',
      'Copy To DL sends checked photos to Downloads and triggers the Digital Order Monitor alert.',
      'Watch NEXT CANVAS NO. above the Canvas inputs, enter Cabin, Size, and Seller, and click Post Canvas Order—or double-click incoming HUBAPP CANVAS ORDERS.',
    ],
  },
  {
    title: '5. Voyage History & Sync Settings',
    icon: <History size={14} />,
    points: [
      'Open Voyage Order History (Ctrl+H) to switch the active Cruise/Voyage code, view shift print totals per machine, export .XLS reports, or run an Instant Reprint.',
      'Double-click any order row in Voyage Order History to preview thumbnails and import selected photos straight into your print queue.',
      'Open Settings / Folders to manage HotFolders, network auto-Sync across lab PCs, Media Size rules, and Custom Borders.',
    ],
  },
];

const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: 'Ctrl + F', action: 'Focus search bar' },
  { keys: 'Enter', action: 'Run search' },
  { keys: 'Ctrl + P', action: 'Dispatch PRINT job' },
  { keys: 'Ctrl + H', action: 'Open Voyage Order History' },
  { keys: 'F1', action: 'Open this Help guide' },
  { keys: 'Esc', action: 'Close active dialog' },
];

export const HelpModal: React.FC<HelpModalProps> = ({ open, palette, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
      <div
        className="w-full max-w-[740px] rounded-[12px] border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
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
              {APP_TITLE} — Operator Quick-Start &amp; Help Guide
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
            Use this quick reference to search cabins and orders, dispatch prints and custom
            borders, copy digital orders to USB, and manage canvas orders smoothly on shift.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {GUIDE_SECTIONS.map((section) => (
              <div
                key={section.title}
                className="rounded-[8px] border p-3 space-y-1.5"
                style={{
                  backgroundColor: palette.panelBackground,
                  borderColor: palette.cardBorderColor,
                }}
              >
                <div
                  className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.03em]"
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

            {/* Keyboard Shortcuts Card */}
            <div
              className="rounded-[8px] border p-3 space-y-2"
              style={{
                backgroundColor: palette.panelBackground,
                borderColor: palette.cardBorderColor,
              }}
            >
              <div
                className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.03em]"
                style={{ color: palette.textAccentHeader }}
              >
                <Keyboard size={14} />
                <span>6. Keyboard Shortcuts</span>
              </div>
              <div className="space-y-1.5">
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
        </div>

        {/* Blended Dark Creator Footer Strip (Consistent Dark Surface in Both Themes) */}
        <div
          className="px-4 py-2 border-t flex items-center justify-between gap-3"
          style={{
            backgroundColor: '#0B0C0F',
            borderColor: palette.cardBorderColor,
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Feathered studio portrait seamlessly blended into #0B0C0F */}
            <div className="relative w-[48px] h-[48px] shrink-0 overflow-hidden select-none">
              <img
                src="/gil-portrait.jpg"
                alt="Gil Sayat"
                className="w-full h-full object-cover object-top"
                style={{
                  maskImage:
                    'radial-gradient(ellipse 68% 72% at 50% 44%, #000 54%, rgba(0,0,0,0.6) 76%, transparent 100%)',
                  WebkitMaskImage:
                    'radial-gradient(ellipse 68% 72% at 50% 44%, #000 54%, rgba(0,0,0,0.6) 76%, transparent 100%)',
                }}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 45%, transparent 48%, #0B0C0F 98%)',
                }}
              />
            </div>

            <div className="leading-tight min-w-0">
              <div className="text-[12px] font-bold text-slate-100 tracking-[0.01em]">
                Created by Gil
              </div>
              <div className="text-[10.5px] text-slate-400 truncate">
                {APP_TITLE} • Laboratory Workflow Automation
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 h-[30px] rounded-[5px] text-[12px] font-bold text-white cursor-pointer hover:opacity-95 shrink-0"
            style={{ backgroundColor: palette.accentBlue }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
