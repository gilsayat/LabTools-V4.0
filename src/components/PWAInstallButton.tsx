import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { ThemePalette } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  palette: ThemePalette;
  compact?: boolean;
  showWhenUnavailable?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  palette,
  compact = false,
  showWhenUnavailable = false,
}) => {
  const { canInstall, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (!canInstall && !isIOS) {
    if (!showWhenUnavailable) return null;
    return (
      <span
        className="text-[11.5px] font-medium"
        style={{ color: palette.textSecondary }}
      >
        Offline cache active — use your browser&apos;s address-bar Install icon to pin as a standalone app.
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isIOS && !canInstall) {
            setShowIOSGuide(true);
          } else {
            void install();
          }
        }}
        title="Install LabTools as a standalone offline desktop/tablet app"
        className={`inline-flex items-center gap-1.5 rounded-[5px] text-white font-bold cursor-pointer transition-opacity hover:opacity-95 whitespace-nowrap ${
          compact ? 'px-2.5 h-[28px] text-[11.5px]' : 'px-3.5 h-[32px] text-[12px]'
        }`}
        style={{ backgroundColor: palette.accentTeal }}
      >
        <Download size={13} />
        <span>Install App</span>
      </button>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div
            className="w-full max-w-[380px] rounded-[10px] border shadow-2xl overflow-hidden"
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
              <h3 className="text-[13px] font-bold">Install LabTools on iPad / iOS</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="p-4 space-y-2.5 text-[12.5px] leading-relaxed">
              <p style={{ color: palette.textSecondary }}>
                Add LabTools to your Home Screen for full-screen standalone offline use:
              </p>
              <ol className="list-decimal list-inside space-y-1.5 font-medium">
                <li>Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> in the top-right corner.</li>
              </ol>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="px-4 h-[30px] rounded text-[12px] font-bold text-white cursor-pointer"
                  style={{ backgroundColor: palette.accentBlue }}
                >
                  Got It
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
