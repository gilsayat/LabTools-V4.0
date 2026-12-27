import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Download, HelpCircle, Info, XCircle } from 'lucide-react';
import { ModalPromptConfig, ThemePalette } from '../types';
import { triggerFileDownload } from '../lib/ticketEngine';

interface PromptDialogProps {
  prompt: ModalPromptConfig | null;
  palette: ThemePalette;
  onClose: () => void;
}

export const PromptDialog: React.FC<PromptDialogProps> = ({
  prompt,
  palette,
  onClose,
}) => {
  const [optionChecked, setOptionChecked] = useState<boolean>(
    prompt?.checkboxOption?.defaultChecked ?? false
  );

  useEffect(() => {
    setOptionChecked(prompt?.checkboxOption?.defaultChecked ?? false);
  }, [prompt]);

  if (!prompt) return null;

  const icon =
    prompt.variant === 'error' ? (
      <XCircle size={22} className="text-red-400 shrink-0" />
    ) : prompt.variant === 'warning' ? (
      <AlertTriangle size={22} className="text-amber-400 shrink-0" />
    ) : prompt.variant === 'confirm' ? (
      <HelpCircle size={22} className="text-sky-400 shrink-0" />
    ) : prompt.variant === 'success' || prompt.ticketPreview ? (
      <CheckCircle2 size={22} className="text-emerald-400 shrink-0" />
    ) : (
      <Info size={22} className="text-sky-400 shrink-0" />
    );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4">
      <div
        className="w-full max-w-[490px] rounded-[12px] border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: palette.darkBackground,
          borderColor: palette.cardBorderColor,
          color: palette.textPrimary,
        }}
      >
        <div
          className="px-4 py-3 border-b flex items-center gap-2.5"
          style={{
            backgroundColor: palette.winBarBg,
            borderColor: palette.cardBorderColor,
          }}
        >
          {icon}
          <h3 className="text-[14px] font-bold tracking-tight">{prompt.title}</h3>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-[13px] whitespace-pre-line leading-relaxed">
            {prompt.message}
          </p>

          {prompt.checkboxOption && (
            <label
              className="flex items-start gap-3 px-3 py-2.5 min-h-[44px] rounded-[8px] border cursor-pointer select-none transition-colors duration-150 focus-within:ring-2 focus-within:ring-[#00A884]/60"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: optionChecked ? palette.accentTeal : palette.cardBorderColor,
              }}
            >
              <input
                type="checkbox"
                checked={optionChecked}
                onChange={(e) => setOptionChecked(e.target.checked)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className="mt-[1px] w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center shrink-0 transition-colors duration-150"
                style={{
                  backgroundColor: optionChecked ? palette.accentTeal : 'transparent',
                  borderColor: optionChecked ? palette.accentTeal : palette.textSecondary,
                }}
              >
                {optionChecked && <Check size={12} strokeWidth={3} className="text-white" />}
              </span>
              <span className="flex flex-col min-w-0">
                <span
                  className="text-[12.5px] font-semibold leading-snug"
                  style={{ color: palette.textPrimary }}
                >
                  {prompt.checkboxOption.label}
                </span>
                {prompt.checkboxOption.description && (
                  <span
                    className="text-[11.5px] leading-snug mt-0.5"
                    style={{ color: palette.textSecondary }}
                  >
                    {prompt.checkboxOption.description}
                  </span>
                )}
              </span>
            </label>
          )}

          {prompt.ticketPreview && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: palette.textAccentHeader }}
                >
                  Generated Pixels Order Ticket ({prompt.ticketFileName})
                </span>
                {prompt.ticketFileName && (
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        prompt.ticketPreview!,
                        prompt.ticketFileName!,
                        'text/plain;charset=utf-8'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-bold text-white cursor-pointer"
                    style={{ backgroundColor: palette.accentBlue }}
                  >
                    <Download size={12} />
                    Download .txt
                  </button>
                )}
              </div>
              <pre
                className="p-2.5 rounded border text-[11px] font-mono max-h-[180px] overflow-auto lab-scroll whitespace-pre-wrap"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              >
                {prompt.ticketPreview}
              </pre>
            </div>
          )}
        </div>

        <div
          className="px-4 py-3 border-t flex items-center justify-end gap-2"
          style={{
            backgroundColor: palette.navBarBg,
            borderColor: palette.cardBorderColor,
          }}
        >
          {prompt.variant === 'confirm' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  prompt.onCancel?.();
                  onClose();
                }}
                className="px-4 py-1.5 rounded text-[12px] font-semibold border cursor-pointer"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                  color: palette.textPrimary,
                }}
              >
                {prompt.cancelLabel || 'No'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = prompt.onConfirm;
                  const checkedSnapshot = optionChecked;
                  onClose();
                  fn?.(checkedSnapshot);
                }}
                className="px-4 py-1.5 rounded text-[12px] font-bold text-white cursor-pointer"
                style={{ backgroundColor: palette.accentTeal }}
              >
                {prompt.confirmLabel || 'Yes'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                const fn = prompt.onConfirm;
                const checkedSnapshot = optionChecked;
                onClose();
                fn?.(checkedSnapshot);
              }}
              className="px-5 py-1.5 rounded text-[12px] font-bold text-white cursor-pointer"
              style={{ backgroundColor: palette.accentBlue }}
            >
              OK
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
