import React, { useRef, useState } from 'react';
import { ClipboardPaste, FileSpreadsheet, X } from 'lucide-react';
import { ThemePalette } from '../types';

interface ImportListModalProps {
  open: boolean;
  palette: ThemePalette;
  onClose: () => void;
  onImportRawText: (rawText: string) => void;
}

export const ImportListModal: React.FC<ImportListModalProps> = ({
  open,
  palette,
  onClose,
  onImportRawText,
}) => {
  const [text, setText] = useState('');
  const [clipboardError, setClipboardError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleReadClipboard = async () => {
    setClipboardError('');
    try {
      const clip = await navigator.clipboard.readText();
      if (clip.trim()) {
        setText(clip);
      } else {
        setClipboardError('Clipboard is empty. Paste file names directly below.');
      }
    } catch {
      setClipboardError('Browser blocked automatic clipboard read — press Ctrl+V inside the box below.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSubmit = () => {
    if (!text.trim()) return;
    onImportRawText(text);
    setText('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
      <div
        className="w-full max-w-[520px] rounded-[12px] border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: palette.darkBackground,
          borderColor: palette.cardBorderColor,
          color: palette.textPrimary,
        }}
      >
        <div
          className="px-4 py-3 border-b flex items-center justify-between"
          style={{
            backgroundColor: palette.winBarBg,
            borderColor: palette.cardBorderColor,
          }}
        >
          <h3 className="text-[13.5px] font-bold">Import CSV / Clipboard Photo List</h3>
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
            Paste photo filenames copied from Excel (one per line, comma, or tab-separated) or load a CSV / TXT file. Matching photos are resolved from the Printed folder.
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReadClipboard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-[12px] font-bold text-white cursor-pointer"
              style={{ backgroundColor: palette.accentBlue }}
            >
              <ClipboardPaste size={14} />
              Read Clipboard
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-[12px] font-semibold border cursor-pointer"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            >
              <FileSpreadsheet size={14} />
              Browse CSV / TXT
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,.tsv"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {clipboardError && (
            <p className="text-[11.5px] text-amber-400">{clipboardError}</p>
          )}

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            placeholder={'P104829101.jpg\nP104829102.jpg\nP104829103.jpg'}
            className="w-full p-2.5 rounded border text-[12.5px] font-mono outline-none resize-none"
            style={{
              backgroundColor: palette.secondaryBackground,
              borderColor: palette.cardBorderColor,
              color: palette.textPrimary,
            }}
          />
        </div>

        <div
          className="px-4 py-3 border-t flex items-center justify-end gap-2"
          style={{
            backgroundColor: palette.navBarBg,
            borderColor: palette.cardBorderColor,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded text-[12px] font-semibold border cursor-pointer"
            style={{
              backgroundColor: palette.secondaryBackground,
              borderColor: palette.cardBorderColor,
              color: palette.textPrimary,
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!text.trim()}
            className="px-4 py-1.5 rounded text-[12px] font-bold text-white disabled:opacity-40 cursor-pointer"
            style={{ backgroundColor: palette.accentTeal }}
          >
            Resolve &amp; Import
          </button>
        </div>
      </div>
    </div>
  );
};
