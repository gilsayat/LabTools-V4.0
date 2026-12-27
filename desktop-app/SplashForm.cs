using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace LabTools
{
    /// <summary>
    /// Ultra-lightweight, zero-allocation-per-frame transparent floating splash window.
    /// Pre-renders Stage 1 and Stage 2 badges and typography once into cached bitmaps and
    /// composites frames directly into a persistent Win32 CreateDIBSection (no per-frame
    /// GetHbitmap/Font/PathGradientBrush churn). During Stage 3 (1.0s closing dock), shrinks
    /// the layered surface to a tiny 136x136 badge window and glides it across screen via
    /// atomic UpdateLayeredWindow positioning directly into the upper-left app header icon.
    /// </summary>
    public sealed class SplashForm : Form
    {
        private const int LogicalWidth = 340;
        private const int LogicalHeight = 236;
        private const int DockLogicalSize = 136;
        private const float BadgeCenterY = -34f;
        private const float BadgeLogicalSize = 108f;

        // Clean, lightweight 3-stage timeline:
        //   0..860ms     : Stage 1 (pixels / Created by Gil) crisp entrance & hold
        //   860..1020ms  : Stage 1 smooth fade-out
        //   1020..2260ms : Stage 2 (Lab Tools v4.4 + single crisp teal ring pulse)
        //   2260..3260ms : Stage 3 (1.0s closing dock — smooth shrink & glide to upper-left header logo)
        private const double Stage1FadeStartMs = 860.0;
        private const double Stage1FadeEndMs = 1020.0;
        private const double Stage2StartMs = 1020.0;
        private const double Stage2FadeInMs = 220.0;
        private const double MinDisplayMs = 2260.0;
        private const double MaxWaitMs = 6500.0;
        private const double FadeOutDurationMs = 180.0;

        private const double DockDurationMs = 1000.0;
        private const double DockTextFadeMs = 105.0;
        private const double DockGlideStartMs = 110.0;
        private const double DockGlideDurationMs = 650.0;
        private const double DockMainRevealAtMs = 340.0;
        private const double DockHandoffStartMs = 800.0;

        private const int WS_EX_LAYERED = 0x00080000;
        private const int WS_EX_TOPMOST = 0x00000008;
        private const int WS_EX_TOOLWINDOW = 0x00000080;
        private const int ULW_ALPHA = 0x02;
        private const byte AC_SRC_OVER = 0x00;
        private const byte AC_SRC_ALPHA = 0x01;
        private const uint BI_RGB = 0;
        private const uint DIB_RGB_COLORS = 0;

        [StructLayout(LayoutKind.Sequential)]
        private struct POINT
        {
            public int x;
            public int y;
            public POINT(int x, int y) { this.x = x; this.y = y; }
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct SIZE
        {
            public int cx;
            public int cy;
            public SIZE(int cx, int cy) { this.cx = cx; this.cy = cy; }
        }

        [StructLayout(LayoutKind.Sequential, Pack = 1)]
        private struct BLENDFUNCTION
        {
            public byte BlendOp;
            public byte BlendFlags;
            public byte SourceConstantAlpha;
            public byte AlphaFormat;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct BITMAPINFOHEADER
        {
            public uint biSize;
            public int biWidth;
            public int biHeight;
            public ushort biPlanes;
            public ushort biBitCount;
            public uint biCompression;
            public uint biSizeImage;
            public int biXPelsPerMeter;
            public int biYPelsPerMeter;
            public uint biClrUsed;
            public uint biClrImportant;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct BITMAPINFO
        {
            public BITMAPINFOHEADER bmiHeader;
            public uint bmiColors;
        }

        [DllImport("user32.dll", ExactSpelling = true, SetLastError = true)]
        private static extern bool UpdateLayeredWindow(
            IntPtr hwnd,
            IntPtr hdcDst,
            ref POINT pptDst,
            ref SIZE psize,
            IntPtr hdcSrc,
            ref POINT pptSrc,
            int crKey,
            ref BLENDFUNCTION pblend,
            int dwFlags
        );

        [DllImport("user32.dll", ExactSpelling = true, SetLastError = true)]
        private static extern IntPtr GetDC(IntPtr hWnd);

        [DllImport("user32.dll", ExactSpelling = true, SetLastError = true)]
        private static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);

        [DllImport("gdi32.dll", ExactSpelling = true, SetLastError = true)]
        private static extern IntPtr CreateCompatibleDC(IntPtr hDC);

        [DllImport("gdi32.dll", ExactSpelling = true, SetLastError = true)]
        private static extern bool DeleteDC(IntPtr hdc);

        [DllImport("gdi32.dll", ExactSpelling = true, SetLastError = true)]
        private static extern IntPtr SelectObject(IntPtr hDC, IntPtr hObject);

        [DllImport("gdi32.dll", ExactSpelling = true, SetLastError = true)]
        private static extern bool DeleteObject(IntPtr hObject);

        [DllImport("gdi32.dll", ExactSpelling = true, SetLastError = true)]
        private static extern IntPtr CreateDIBSection(
            IntPtr hdc,
            ref BITMAPINFO pbmi,
            uint usage,
            out IntPtr ppvBits,
            IntPtr hSection,
            uint offset
        );

        private readonly Stopwatch _clock = new Stopwatch();
        private readonly System.Windows.Forms.Timer _frameTimer;
        private double _lastClockMs;
        private double _animMs;
        private bool _appReady;
        private bool _revealFired;
        private bool _fadingOut;
        private double _fadeOutStartMs;
        private bool _skipRequested;

        private float _dpiScale = 1.0f;
        private int _pixelWidth = LogicalWidth;
        private int _pixelHeight = LogicalHeight;

        // Persistent zero-allocation DIB surface for UpdateLayeredWindow
        private IntPtr _memDc = IntPtr.Zero;
        private IntPtr _dibHBitmap = IntPtr.Zero;
        private IntPtr _oldBitmap = IntPtr.Zero;
        private IntPtr _dibBits = IntPtr.Zero;
        private Bitmap? _dibBitmap;
        private int _dibWidth;
        private int _dibHeight;

        // Pre-rendered static sprite caches (created ONCE at startup — zero per-frame GDI+ churn)
        private Bitmap? _stage1BadgeCache;
        private Bitmap? _stage1TextCache;
        private Bitmap? _stage2BadgeCache;
        private Bitmap? _stage2TextCache;
        private readonly ImageAttributes _alphaAttrs = new ImageAttributes();

        // Stage 3 lightweight moving-window dock state
        private Func<Rectangle>? _getMainBounds;
        private Func<Rectangle>? _getLogoTargetRect;
        private bool _docking;
        private bool _dockWindowShrunk;
        private double _dockStartMs;
        private float _dockStartCenterScreenX;
        private float _dockStartCenterScreenY;
        private float _dockTargetCenterScreenX;
        private float _dockTargetCenterScreenY;
        private float _dockStartSizePx;
        private float _dockTargetSizePx;
        private int _dockPixelSize;

        public event Action<bool>? ReadyToRevealMain;

        public void SetDockTargetProvider(Func<Rectangle> getMainBounds, Func<Rectangle> getLogoTargetRect)
        {
            _getMainBounds = getMainBounds;
            _getLogoTargetRect = getLogoTargetRect;
        }

        public SplashForm()
        {
            FormBorderStyle = FormBorderStyle.None;
            AutoScaleMode = AutoScaleMode.None;
            StartPosition = FormStartPosition.Manual;
            ShowInTaskbar = false;
            TopMost = true;
            Cursor = Cursors.Hand;

            ApplyDpiBounds();
            BuildStaticCaches();

            MouseDown += (_, _) =>
            {
                _skipRequested = true;
                if (!_revealFired)
                {
                    _revealFired = true;
                    ReadyToRevealMain?.Invoke(true);
                }
                else
                {
                    BeginFadeOut();
                }
            };

            _frameTimer = new System.Windows.Forms.Timer { Interval = 16 };
            _frameTimer.Tick += OnFrameTick;

            Shown += (_, _) =>
            {
                ApplyDpiBounds();
                _clock.Restart();
                _lastClockMs = 0;
                _animMs = 0;
                RenderMainStageFrame(0, 0.04f);
                _frameTimer.Start();
            };

            FormClosed += (_, _) =>
            {
                _frameTimer.Stop();
                _frameTimer.Dispose();
                DisposeDibSurface();
                _stage1BadgeCache?.Dispose();
                _stage1TextCache?.Dispose();
                _stage2BadgeCache?.Dispose();
                _stage2TextCache?.Dispose();
                _alphaAttrs.Dispose();
            };
        }

        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams cp = base.CreateParams;
                cp.ExStyle |= WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TOOLWINDOW;
                return cp;
            }
        }

        protected override bool ShowWithoutActivation => true;

        public void NotifyAppReady()
        {
            if (IsDisposed) return;
            if (InvokeRequired)
            {
                try { BeginInvoke(new Action(NotifyAppReady)); } catch { }
                return;
            }
            _appReady = true;
            TryTriggerReveal();
        }

        public void BeginFadeOut()
        {
            if (IsDisposed || _fadingOut) return;
            if (InvokeRequired)
            {
                try { BeginInvoke(new Action(BeginFadeOut)); } catch { }
                return;
            }
            _fadingOut = true;
            _fadeOutStartMs = _animMs;
        }

        public void SafeClose()
        {
            if (IsDisposed) return;
            if (InvokeRequired)
            {
                try { BeginInvoke(new Action(SafeClose)); } catch { }
                return;
            }
            _frameTimer.Stop();
            Close();
        }

        private void ApplyDpiBounds()
        {
            float nextDpi = Program.GetEffectiveDpiScale(this);
            bool dpiChanged = Math.Abs(nextDpi - _dpiScale) > 0.01f;
            _dpiScale = nextDpi;
            _pixelWidth = Math.Max(220, (int)Math.Round(LogicalWidth * _dpiScale));
            _pixelHeight = Math.Max(160, (int)Math.Round(LogicalHeight * _dpiScale));

            Screen screen = Screen.PrimaryScreen ?? Screen.AllScreens[0];
            Rectangle wa = screen.WorkingArea;

            Size = new Size(_pixelWidth, _pixelHeight);
            Location = new Point(
                wa.Left + (wa.Width - _pixelWidth) / 2,
                wa.Top + (wa.Height - _pixelHeight) / 2
            );

            if (dpiChanged && _stage1BadgeCache != null)
            {
                BuildStaticCaches();
            }
        }

        private void OnFrameTick(object? sender, EventArgs e)
        {
            if (IsDisposed || !IsHandleCreated) return;

            double nowMs = _clock.Elapsed.TotalMilliseconds;
            double rawDt = nowMs - _lastClockMs;
            _lastClockMs = nowMs;
            // Clamp single-frame stalls (e.g. WebView2 cold-start hiccup) so frames never visibly jump
            double clampedDt = Math.Max(0.0, Math.Min(32.0, rawDt));
            _animMs += clampedDt;

            if (_fadingOut)
            {
                float fadeT = ClampFloat((float)((_animMs - _fadeOutStartMs) / FadeOutDurationMs), 0f, 1f);
                float masterAlpha = 1f - EaseOutCubic(fadeT);
                if (_docking)
                {
                    RenderDockFrame(_animMs, masterAlpha);
                }
                else
                {
                    RenderMainStageFrame(_animMs, masterAlpha);
                }
                if (fadeT >= 1f)
                {
                    _frameTimer.Stop();
                    Close();
                }
                return;
            }

            if (_docking)
            {
                double dockMs = _animMs - _dockStartMs;
                if (!_revealFired && dockMs >= DockMainRevealAtMs)
                {
                    _revealFired = true;
                    ReadyToRevealMain?.Invoke(false);
                }

                RenderDockFrame(_animMs, 1f);

                if (dockMs >= DockDurationMs)
                {
                    if (!_revealFired)
                    {
                        _revealFired = true;
                        ReadyToRevealMain?.Invoke(false);
                    }
                    _frameTimer.Stop();
                    Close();
                }
                return;
            }

            float entryT = ClampFloat((float)(_animMs / 180.0), 0f, 1f);
            RenderMainStageFrame(_animMs, EaseOutCubic(entryT));
            TryTriggerReveal();
        }

        private void TryTriggerReveal()
        {
            if (_revealFired || _docking) return;

            if (_skipRequested && _appReady && _animMs >= 160.0)
            {
                _revealFired = true;
                ReadyToRevealMain?.Invoke(true);
                return;
            }

            bool readyNormally = _appReady && _animMs >= MinDisplayMs;
            bool timedOut = _clock.Elapsed.TotalMilliseconds >= MaxWaitMs;

            if (readyNormally || timedOut)
            {
                BeginDockTransition();
            }
        }

        private void BeginDockTransition()
        {
            if (_docking || _fadingOut || IsDisposed || !IsHandleCreated) return;

            Rectangle targetLogoRect;
            try
            {
                if (_getLogoTargetRect == null)
                {
                    _revealFired = true;
                    ReadyToRevealMain?.Invoke(true);
                    return;
                }
                _ = _getMainBounds?.Invoke();
                targetLogoRect = _getLogoTargetRect();
            }
            catch
            {
                _revealFired = true;
                ReadyToRevealMain?.Invoke(true);
                return;
            }

            _dockStartCenterScreenX = Left + _pixelWidth / 2f;
            _dockStartCenterScreenY = Top + _pixelHeight / 2f + BadgeCenterY * _dpiScale;
            _dockTargetCenterScreenX = targetLogoRect.Left + targetLogoRect.Width / 2f;
            _dockTargetCenterScreenY = targetLogoRect.Top + targetLogoRect.Height / 2f;
            _dockStartSizePx = BadgeLogicalSize * _dpiScale;
            _dockTargetSizePx = Math.Max(14f, targetLogoRect.Width);
            _dockPixelSize = Math.Max(96, (int)Math.Round(DockLogicalSize * _dpiScale));

            _dockStartMs = _animMs;
            _dockWindowShrunk = false;
            _docking = true;

            RenderDockFrame(_animMs, 1f);
        }

        private void RenderMainStageFrame(double animMs, float masterOpacity)
        {
            if (!EnsureDibSurface(_pixelWidth, _pixelHeight) || _dibBitmap == null) return;

            using (Graphics g = Graphics.FromImage(_dibBitmap))
            {
                g.Clear(Color.Transparent);
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.InterpolationMode = InterpolationMode.HighQualityBilinear;
                g.CompositingQuality = CompositingQuality.HighSpeed;

                float cx = _pixelWidth / 2f;
                float badgeCy = _pixelHeight / 2f + BadgeCenterY * _dpiScale;
                float textCenterY = _pixelHeight / 2f + 62f * _dpiScale;

                if (animMs < Stage1FadeEndMs)
                {
                    float fadeOutT = ClampFloat((float)((animMs - Stage1FadeStartMs) / (Stage1FadeEndMs - Stage1FadeStartMs)), 0f, 1f);
                    float s1Alpha = 1f - EaseInOutCubic(fadeOutT);
                    if (s1Alpha > 0.01f)
                    {
                        float snapT = ClampFloat((float)(animMs / 340.0), 0f, 1f);
                        float scale = (0.88f + 0.12f * EaseOutBack(snapT)) * (1f - 0.04f * fadeOutT);
                        DrawCachedSprite(g, _stage1BadgeCache, cx, badgeCy, scale, s1Alpha);

                        float textT = EaseOutCubic(ClampFloat((float)((animMs - 60.0) / 280.0), 0f, 1f));
                        float textDy = (1f - textT) * 8f * _dpiScale;
                        DrawCachedSprite(g, _stage1TextCache, cx, textCenterY + textDy, 1f, s1Alpha * textT);
                    }
                }
                else
                {
                    double s2Ms = animMs - Stage2StartMs;

                    // Single lightweight expanding teal pulse ring on transition
                    float pulseT = (float)(s2Ms / 440.0);
                    if (pulseT > 0f && pulseT < 1f)
                    {
                        float pEased = EaseOutCubic(pulseT);
                        float pAlpha = (pulseT < 0.25f ? pulseT / 0.25f : 1f - (pulseT - 0.25f) / 0.75f) * 0.72f;
                        if (pAlpha > 0.02f)
                        {
                            float r = (44f + pEased * 44f) * _dpiScale;
                            using var ringPen = new Pen(Color.FromArgb(ClampAlpha(pAlpha * 225f), 94, 234, 212), 2.0f * _dpiScale);
                            g.DrawEllipse(ringPen, cx - r, badgeCy - r, r * 2f, r * 2f);
                        }
                    }

                    float s2Alpha = EaseOutCubic(ClampFloat((float)(s2Ms / Stage2FadeInMs), 0f, 1f));
                    if (s2Alpha > 0.01f)
                    {
                        float snapT = ClampFloat((float)(s2Ms / 360.0), 0f, 1f);
                        float scale = 0.88f + 0.12f * EaseOutBack(snapT);
                        DrawCachedSprite(g, _stage2BadgeCache, cx, badgeCy, scale, s2Alpha);

                        float textT = EaseOutCubic(ClampFloat((float)((s2Ms - 60.0) / 280.0), 0f, 1f));
                        float textDy = (1f - textT) * 8f * _dpiScale;
                        DrawCachedSprite(g, _stage2TextCache, cx, textCenterY + textDy, 1f, s2Alpha * textT);
                    }
                }
            }

            PushLayeredFrame(Left, Top, (byte)ClampInt((int)Math.Round(masterOpacity * 255f), 0, 255));
        }

        private void RenderDockFrame(double animMs, float masterOpacity)
        {
            double dockMs = Math.Max(0.0, animMs - _dockStartMs);

            // Phase 3A (0..110ms): Fade out Stage 2 title cleanly on the existing centered canvas (zero jump)
            if (!_dockWindowShrunk && dockMs < DockGlideStartMs)
            {
                if (!EnsureDibSurface(_pixelWidth, _pixelHeight) || _dibBitmap == null) return;
                float textFade = 1f - EaseOutCubic(ClampFloat((float)(dockMs / DockTextFadeMs), 0f, 1f));

                using (Graphics g = Graphics.FromImage(_dibBitmap))
                {
                    g.Clear(Color.Transparent);
                    g.InterpolationMode = InterpolationMode.HighQualityBilinear;
                    g.CompositingQuality = CompositingQuality.HighSpeed;

                    float cx = _pixelWidth / 2f;
                    float badgeCy = _pixelHeight / 2f + BadgeCenterY * _dpiScale;
                    float textCenterY = _pixelHeight / 2f + 62f * _dpiScale;

                    DrawCachedSprite(g, _stage2BadgeCache, cx, badgeCy, 1f, 1f);
                    if (textFade > 0.02f)
                    {
                        DrawCachedSprite(g, _stage2TextCache, cx, textCenterY, 1f, textFade);
                    }
                }

                PushLayeredFrame(Left, Top, (byte)ClampInt((int)Math.Round(masterOpacity * 255f), 0, 255));
                return;
            }

            // Phase 3B (110..1000ms): Ultra-lightweight 136x136 floating badge window moved by hardware DWM
            _dockWindowShrunk = true;
            if (!EnsureDibSurface(_dockPixelSize, _dockPixelSize) || _dibBitmap == null) return;

            float glideT = ClampFloat((float)((dockMs - DockGlideStartMs) / DockGlideDurationMs), 0f, 1f);
            float eased = EaseInOutCubic(glideT);

            float arcLiftPx = (float)Math.Sin(glideT * Math.PI) * (12f * _dpiScale);
            float screenCx = _dockStartCenterScreenX + (_dockTargetCenterScreenX - _dockStartCenterScreenX) * eased;
            float screenCy = _dockStartCenterScreenY + (_dockTargetCenterScreenY - _dockStartCenterScreenY) * eased - arcLiftPx;
            float curSizePx = _dockStartSizePx + (_dockTargetSizePx - _dockStartSizePx) * eased;
            float spriteScale = Math.Max(0.12f, curSizePx / _dockStartSizePx);

            float handoffT = ClampFloat((float)((dockMs - DockHandoffStartMs) / (DockDurationMs - DockHandoffStartMs)), 0f, 1f);
            float badgeAlpha = 1f - EaseOutCubic(handoffT);

            int winLeft = (int)Math.Round(screenCx - _dockPixelSize / 2f);
            int winTop = (int)Math.Round(screenCy - _dockPixelSize / 2f);
            float localCx = screenCx - winLeft;
            float localCy = screenCy - winTop;

            using (Graphics g = Graphics.FromImage(_dibBitmap))
            {
                g.Clear(Color.Transparent);
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.CompositingQuality = CompositingQuality.HighSpeed;

                if (badgeAlpha > 0.01f)
                {
                    DrawCachedSprite(g, _stage2BadgeCache, localCx, localCy, spriteScale, badgeAlpha);
                }

                // Brief crisp arrival ring right as badge settles onto upper-left icon
                float pulseT = (float)((dockMs - (DockGlideStartMs + DockGlideDurationMs - 30.0)) / 200.0);
                if (pulseT > 0f && pulseT < 1f)
                {
                    float pEased = EaseOutCubic(pulseT);
                    float pAlpha = (pulseT < 0.25f ? pulseT / 0.25f : 1f - (pulseT - 0.25f) / 0.75f) * 0.75f;
                    if (pAlpha > 0.02f)
                    {
                        float r = (_dockTargetSizePx * 0.55f) + pEased * (11f * _dpiScale);
                        using var pen = new Pen(Color.FromArgb(ClampAlpha(pAlpha * 225f), 94, 234, 212), 1.5f * _dpiScale);
                        g.DrawEllipse(pen, localCx - r, localCy - r, r * 2f, r * 2f);
                    }
                }
            }

            // Atomic move + surface update in one single UpdateLayeredWindow call (no Size/Location thrash!)
            PushLayeredFrame(winLeft, winTop, (byte)ClampInt((int)Math.Round(masterOpacity * 255f), 0, 255));
        }

        private void DrawCachedSprite(Graphics g, Bitmap? sprite, float centerX, float centerY, float scale, float alpha)
        {
            if (sprite == null || alpha <= 0.01f || scale <= 0.01f) return;

            float w = sprite.Width * scale;
            float h = sprite.Height * scale;
            float x = centerX - w / 2f;
            float y = centerY - h / 2f;

            if (alpha >= 0.995f)
            {
                g.DrawImage(sprite, x, y, w, h);
                return;
            }

            var cm = new ColorMatrix { Matrix33 = ClampFloat(alpha, 0f, 1f) };
            _alphaAttrs.SetColorMatrix(cm, ColorMatrixFlag.Default, ColorAdjustType.Bitmap);
            g.DrawImage(
                sprite,
                new PointF[]
                {
                    new PointF(x, y),
                    new PointF(x + w, y),
                    new PointF(x, y + h)
                },
                new RectangleF(0f, 0f, sprite.Width, sprite.Height),
                GraphicsUnit.Pixel,
                _alphaAttrs
            );
        }

        private void BuildStaticCaches()
        {
            _stage1BadgeCache?.Dispose();
            _stage1TextCache?.Dispose();
            _stage2BadgeCache?.Dispose();
            _stage2TextCache?.Dispose();

            _stage1BadgeCache = RenderStage1BadgeCache(_dpiScale);
            _stage1TextCache = RenderStage1TextCache(_dpiScale);

            using Bitmap? embedded = TryLoadEmbeddedBadgeBitmap();
            _stage2BadgeCache = RenderStage2BadgeCache(_dpiScale, embedded);
            _stage2TextCache = RenderStage2TextCache(_dpiScale);
        }

        private static Bitmap RenderStage1BadgeCache(float dpiScale)
        {
            int pad = 16;
            int logicalCanvas = (int)BadgeLogicalSize + pad * 2;
            int px = Math.Max(64, (int)Math.Round(logicalCanvas * dpiScale));
            var bmp = new Bitmap(px, px, PixelFormat.Format32bppArgb);
            bmp.SetResolution(96f, 96f);

            using Graphics g = Graphics.FromImage(bmp);
            g.Clear(Color.Transparent);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
            g.ScaleTransform(dpiScale, dpiScale);
            g.TranslateTransform(logicalCanvas / 2f, logicalCanvas / 2f);

            float half = BadgeLogicalSize / 2f;
            RectangleF shadowRect = new RectangleF(-half + 1f, -half + 5f, BadgeLogicalSize, BadgeLogicalSize);
            using (GraphicsPath shadowPath = CreateRoundedRect(shadowRect, 24f))
            using (var shadowBrush = new SolidBrush(Color.FromArgb(90, 0, 0, 0)))
            {
                g.FillPath(shadowBrush, shadowPath);
            }

            RectangleF outerRect = new RectangleF(-half, -half, BadgeLogicalSize, BadgeLogicalSize);
            using (GraphicsPath outerPath = CreateRoundedRect(outerRect, 24f))
            using (var rimBrush = new LinearGradientBrush(
                outerRect,
                Color.FromArgb(96, 165, 250),
                Color.FromArgb(34, 211, 238),
                45f))
            {
                rimBrush.InterpolationColors = new ColorBlend
                {
                    Positions = new[] { 0.0f, 0.35f, 0.68f, 1.0f },
                    Colors = new[]
                    {
                        Color.FromArgb(96, 165, 250),
                        Color.FromArgb(192, 132, 252),
                        Color.FromArgb(251, 146, 60),
                        Color.FromArgb(34, 211, 238)
                    }
                };
                g.FillPath(rimBrush, outerPath);
            }

            RectangleF innerRect = new RectangleF(-half + 2.5f, -half + 2.5f, BadgeLogicalSize - 5f, BadgeLogicalSize - 5f);
            using (GraphicsPath innerPath = CreateRoundedRect(innerRect, 21.5f))
            {
                using (var innerBrush = new LinearGradientBrush(
                    innerRect,
                    Color.FromArgb(28, 32, 46),
                    Color.FromArgb(16, 19, 30),
                    90f))
                {
                    g.FillPath(innerBrush, innerPath);
                }

                using (var pixelsFont = new Font("Segoe UI", 26f, FontStyle.Bold, GraphicsUnit.Pixel))
                using (var whiteBrush = new SolidBrush(Color.White))
                using (var sf = CreateCenterFormat())
                {
                    g.DrawString("pixels", pixelsFont, whiteBrush, new RectangleF(-50f, -33f, 100f, 32f), sf);
                }

                Color[] barColors =
                {
                    Color.FromArgb(239, 68, 68),
                    Color.FromArgb(245, 158, 11),
                    Color.FromArgb(250, 204, 21),
                    Color.FromArgb(34, 197, 94),
                    Color.FromArgb(56, 189, 248),
                    Color.FromArgb(168, 85, 247)
                };
                float barX = -40f;
                float barY = 4f;
                float segW = 80f / 6f;
                for (int i = 0; i < 6; i++)
                {
                    using var sb = new SolidBrush(barColors[i]);
                    g.FillRectangle(sb, barX + i * segW, barY, segW + 0.4f, 8.5f);
                }

                using (var subFont = new Font("Segoe UI", 8.2f, FontStyle.Bold, GraphicsUnit.Pixel))
                using (var subBrush = new SolidBrush(Color.FromArgb(203, 213, 225)))
                using (var sf = CreateCenterFormat())
                {
                    g.DrawString("LAB TECHNICIAN", subFont, subBrush, new RectangleF(-48f, 18f, 96f, 15f), sf);
                }
            }

            return bmp;
        }

        private static Bitmap RenderStage1TextCache(float dpiScale)
        {
            int logicalW = 320;
            int logicalH = 72;
            var bmp = new Bitmap((int)Math.Round(logicalW * dpiScale), (int)Math.Round(logicalH * dpiScale), PixelFormat.Format32bppArgb);
            bmp.SetResolution(96f, 96f);

            using Graphics g = Graphics.FromImage(bmp);
            g.Clear(Color.Transparent);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
            g.ScaleTransform(dpiScale, dpiScale);

            using var titleFont = new Font("Segoe UI", 23f, FontStyle.Bold, GraphicsUnit.Pixel);
            using var subFont = new Font("Segoe UI", 13f, FontStyle.Bold, GraphicsUnit.Pixel);
            float titleH = titleFont.GetHeight(g);
            float subH = subFont.GetHeight(g);

            DrawShadowedTextFont(g, "Created by Gil", titleFont, Color.White, new RectangleF(0f, 4f, logicalW, titleH + 4f));
            DrawShadowedTextFont(g, "Inspired by Hassan / MTP", subFont, Color.FromArgb(226, 232, 240), new RectangleF(0f, 4f + titleH + 4f, logicalW, subH + 4f));
            return bmp;
        }

        private static Bitmap RenderStage2BadgeCache(float dpiScale, Bitmap? embeddedBitmap)
        {
            int px = Math.Max(64, (int)Math.Round(BadgeLogicalSize * dpiScale));
            var bmp = new Bitmap(px, px, PixelFormat.Format32bppArgb);
            bmp.SetResolution(96f, 96f);

            using Graphics g = Graphics.FromImage(bmp);
            g.Clear(Color.Transparent);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;

            if (embeddedBitmap != null)
            {
                g.DrawImage(embeddedBitmap, 0, 0, px, px);
                return bmp;
            }

            g.ScaleTransform(dpiScale, dpiScale);
            RectangleF outerRect = new RectangleF(0f, 0f, BadgeLogicalSize, BadgeLogicalSize);
            RectangleF innerRect = new RectangleF(2.5f, 2.5f, BadgeLogicalSize - 5f, BadgeLogicalSize - 5f);

            using (GraphicsPath outerPath = CreateRoundedRect(outerRect, 24f))
            using (var rimBrush = new LinearGradientBrush(outerRect, Color.FromArgb(0, 214, 159), Color.FromArgb(0, 137, 123), 45f))
            {
                g.FillPath(rimBrush, outerPath);
            }

            using (GraphicsPath innerPath = CreateRoundedRect(innerRect, 20f))
            {
                using (var innerBrush = new SolidBrush(Color.FromArgb(248, 252, 251)))
                    g.FillPath(innerBrush, innerPath);

                using (var gsFont = new Font("Segoe UI", 40f, FontStyle.Bold, GraphicsUnit.Pixel))
                using (var navyBrush = new SolidBrush(Color.FromArgb(15, 38, 66)))
                using (var sf = CreateCenterFormat())
                    g.DrawString("GS", gsFont, navyBrush, new RectangleF(2f, 10f, BadgeLogicalSize - 4f, 56f), sf);

                RectangleF pillRect = new RectangleF((BadgeLogicalSize - 42f) / 2f, 66f, 42f, 23f);
                using (GraphicsPath pillPath = CreateRoundedRect(pillRect, 7f))
                using (var pillBrush = new SolidBrush(Color.FromArgb(0, 198, 152)))
                using (var ltFont = new Font("Segoe UI", 13.5f, FontStyle.Bold, GraphicsUnit.Pixel))
                using (var whiteBrush = new SolidBrush(Color.White))
                using (var sf = CreateCenterFormat())
                {
                    g.FillPath(pillBrush, pillPath);
                    g.DrawString("LT", ltFont, whiteBrush, pillRect, sf);
                }
            }

            return bmp;
        }

        private static Bitmap RenderStage2TextCache(float dpiScale)
        {
            int logicalW = 330;
            int logicalH = 74;
            var bmp = new Bitmap((int)Math.Round(logicalW * dpiScale), (int)Math.Round(logicalH * dpiScale), PixelFormat.Format32bppArgb);
            bmp.SetResolution(96f, 96f);

            using Graphics g = Graphics.FromImage(bmp);
            g.Clear(Color.Transparent);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
            g.ScaleTransform(dpiScale, dpiScale);

            using var titleFont = new Font("Segoe UI", 25f, FontStyle.Bold, GraphicsUnit.Pixel);
            using var verFont = new Font("Segoe UI", 14f, FontStyle.Bold, GraphicsUnit.Pixel);
            using var subFont = new Font("Segoe UI", 10.5f, FontStyle.Bold, GraphicsUnit.Pixel);
            using var measureFmt = (StringFormat)StringFormat.GenericTypographic.Clone();
            measureFmt.FormatFlags |= StringFormatFlags.MeasureTrailingSpaces | StringFormatFlags.NoWrap;

            SizeF titleSize = g.MeasureString("Lab Tools", titleFont, PointF.Empty, measureFmt);
            SizeF verSize = g.MeasureString("v4.4", verFont, PointF.Empty, measureFmt);
            float titleLineH = titleFont.GetHeight(g);
            float subLineH = subFont.GetHeight(g);

            float titleAscent = titleFont.Size * titleFont.FontFamily.GetCellAscent(FontStyle.Bold) / titleFont.FontFamily.GetEmHeight(FontStyle.Bold);
            float verAscent = verFont.Size * verFont.FontFamily.GetCellAscent(FontStyle.Bold) / verFont.FontFamily.GetEmHeight(FontStyle.Bold);

            float gap = 9f;
            float totalW = titleSize.Width + gap + verSize.Width;
            float startX = (logicalW - totalW) / 2f;
            float titleY = 2f;
            float verY = titleY + (titleAscent - verAscent);
            float lineY = titleY + titleLineH + 4f;
            float subY = lineY + 7f;

            DrawShadowedTextAt(g, "Lab Tools", titleFont, Color.White, startX, titleY, measureFmt);
            DrawShadowedTextAt(g, "v4.4", verFont, Color.FromArgb(94, 234, 212), startX + titleSize.Width + gap, verY, measureFmt);

            RectangleF railRect = new RectangleF((logicalW - 136f) / 2f, lineY, 136f, 1.6f);
            using (var railBrush = new LinearGradientBrush(railRect, Color.FromArgb(40, 94, 234, 212), Color.FromArgb(40, 94, 234, 212), 0f))
            {
                railBrush.InterpolationColors = new ColorBlend
                {
                    Positions = new[] { 0f, 0.5f, 1f },
                    Colors = new[]
                    {
                        Color.FromArgb(40, 94, 234, 212),
                        Color.FromArgb(230, 94, 234, 212),
                        Color.FromArgb(40, 94, 234, 212)
                    }
                };
                g.FillRectangle(railBrush, railRect);
            }

            DrawShadowedTextFont(g, "LABTECH ORDER PRINTING SYSTEM", subFont, Color.FromArgb(226, 232, 240), new RectangleF(0f, subY, logicalW, subLineH + 4f));
            return bmp;
        }

        private static Bitmap? TryLoadEmbeddedBadgeBitmap()
        {
            try
            {
                var asm = Assembly.GetExecutingAssembly();
                using Stream? raw = asm.GetManifestResourceStream("LabTools.wwwroot.labtools_icon.ico");
                if (raw == null) return null;

                using var ms = new MemoryStream();
                raw.CopyTo(ms);
                byte[] bytes = ms.ToArray();
                if (bytes.Length < 22) return null;

                int count = BitConverter.ToUInt16(bytes, 4);
                int bestOffset = -1;
                int bestSize = 0;
                int bestDim = -1;

                for (int i = 0; i < count; i++)
                {
                    int entryOff = 6 + i * 16;
                    if (entryOff + 16 > bytes.Length) break;
                    int width = bytes[entryOff] == 0 ? 256 : bytes[entryOff];
                    int height = bytes[entryOff + 1] == 0 ? 256 : bytes[entryOff + 1];
                    int size = BitConverter.ToInt32(bytes, entryOff + 8);
                    int dataOff = BitConverter.ToInt32(bytes, entryOff + 12);
                    int dim = Math.Max(width, height);

                    if (size >= 8 && dataOff >= 0 && dataOff + size <= bytes.Length && dim >= bestDim &&
                        bytes[dataOff] == 0x89 && bytes[dataOff + 1] == 0x50 &&
                        bytes[dataOff + 2] == 0x4E && bytes[dataOff + 3] == 0x47)
                    {
                        bestDim = dim;
                        bestOffset = dataOff;
                        bestSize = size;
                    }
                }

                if (bestOffset >= 0 && bestSize > 0)
                {
                    using var pngStream = new MemoryStream(bytes, bestOffset, bestSize, writable: false);
                    using var loaded = Image.FromStream(pngStream, useEmbeddedColorManagement: false, validateImageData: false);
                    return new Bitmap(loaded);
                }
            }
            catch { }
            return null;
        }

        private bool EnsureDibSurface(int width, int height)
        {
            if (width <= 0 || height <= 0) return false;
            if (_dibBitmap != null && _dibWidth == width && _dibHeight == height) return true;

            DisposeDibSurface();

            IntPtr screenDc = GetDC(IntPtr.Zero);
            if (screenDc == IntPtr.Zero) return false;

            try
            {
                _memDc = CreateCompatibleDC(screenDc);
                if (_memDc == IntPtr.Zero) return false;

                var bmi = new BITMAPINFO
                {
                    bmiHeader = new BITMAPINFOHEADER
                    {
                        biSize = (uint)Marshal.SizeOf(typeof(BITMAPINFOHEADER)),
                        biWidth = width,
                        biHeight = -height, // Top-down DIB so GDI+ Bitmap stride matches directly
                        biPlanes = 1,
                        biBitCount = 32,
                        biCompression = BI_RGB
                    }
                };

                _dibHBitmap = CreateDIBSection(_memDc, ref bmi, DIB_RGB_COLORS, out _dibBits, IntPtr.Zero, 0);
                if (_dibHBitmap == IntPtr.Zero || _dibBits == IntPtr.Zero)
                {
                    DisposeDibSurface();
                    return false;
                }

                _oldBitmap = SelectObject(_memDc, _dibHBitmap);
                _dibBitmap = new Bitmap(width, height, width * 4, PixelFormat.Format32bppPArgb, _dibBits);
                _dibBitmap.SetResolution(96f, 96f);
                _dibWidth = width;
                _dibHeight = height;
                return true;
            }
            catch
            {
                DisposeDibSurface();
                return false;
            }
            finally
            {
                ReleaseDC(IntPtr.Zero, screenDc);
            }
        }

        private void PushLayeredFrame(int screenLeft, int screenTop, byte opacity)
        {
            if (IsDisposed || !IsHandleCreated || _memDc == IntPtr.Zero) return;

            IntPtr screenDc = GetDC(IntPtr.Zero);
            if (screenDc == IntPtr.Zero) return;

            try
            {
                var size = new SIZE(_dibWidth, _dibHeight);
                var pointSource = new POINT(0, 0);
                var topPos = new POINT(screenLeft, screenTop);
                var blend = new BLENDFUNCTION
                {
                    BlendOp = AC_SRC_OVER,
                    BlendFlags = 0,
                    SourceConstantAlpha = opacity,
                    AlphaFormat = AC_SRC_ALPHA
                };

                UpdateLayeredWindow(Handle, screenDc, ref topPos, ref size, _memDc, ref pointSource, 0, ref blend, ULW_ALPHA);
            }
            finally
            {
                ReleaseDC(IntPtr.Zero, screenDc);
            }
        }

        private void DisposeDibSurface()
        {
            _dibBitmap?.Dispose();
            _dibBitmap = null;
            if (_memDc != IntPtr.Zero && _oldBitmap != IntPtr.Zero)
            {
                SelectObject(_memDc, _oldBitmap);
                _oldBitmap = IntPtr.Zero;
            }
            if (_dibHBitmap != IntPtr.Zero)
            {
                DeleteObject(_dibHBitmap);
                _dibHBitmap = IntPtr.Zero;
            }
            if (_memDc != IntPtr.Zero)
            {
                DeleteDC(_memDc);
                _memDc = IntPtr.Zero;
            }
            _dibBits = IntPtr.Zero;
            _dibWidth = 0;
            _dibHeight = 0;
        }

        private static void DrawShadowedTextFont(Graphics g, string text, Font font, Color color, RectangleF layout)
        {
            using var sf = CreateCenterFormat();
            using var shadow = new SolidBrush(Color.FromArgb(190, 0, 0, 0));
            using var fg = new SolidBrush(color);

            RectangleF s = layout;
            s.Offset(0f, 1.5f);
            g.DrawString(text, font, shadow, s, sf);
            g.DrawString(text, font, fg, layout, sf);
        }

        private static void DrawShadowedTextAt(Graphics g, string text, Font font, Color color, float x, float y, StringFormat fmt)
        {
            using var shadow = new SolidBrush(Color.FromArgb(190, 0, 0, 0));
            using var fg = new SolidBrush(color);
            g.DrawString(text, font, shadow, new PointF(x, y + 1.5f), fmt);
            g.DrawString(text, font, fg, new PointF(x, y), fmt);
        }

        private static StringFormat CreateCenterFormat()
        {
            return new StringFormat
            {
                Alignment = StringAlignment.Center,
                LineAlignment = StringAlignment.Center,
                FormatFlags = StringFormatFlags.NoClip | StringFormatFlags.NoWrap
            };
        }

        private static GraphicsPath CreateRoundedRect(RectangleF bounds, float radius)
        {
            float d = radius * 2f;
            var path = new GraphicsPath();
            path.AddArc(bounds.X, bounds.Y, d, d, 180f, 90f);
            path.AddArc(bounds.Right - d, bounds.Y, d, d, 270f, 90f);
            path.AddArc(bounds.Right - d, bounds.Bottom - d, d, d, 0f, 90f);
            path.AddArc(bounds.X, bounds.Bottom - d, d, d, 90f, 90f);
            path.CloseFigure();
            return path;
        }

        private static float ClampFloat(float value, float min, float max)
            => value < min ? min : (value > max ? max : value);

        private static int ClampInt(int value, int min, int max)
            => value < min ? min : (value > max ? max : value);

        private static int ClampAlpha(float value)
            => ClampInt((int)Math.Round(value), 0, 255);

        private static float EaseOutCubic(float t)
        {
            float inv = 1f - ClampFloat(t, 0f, 1f);
            return 1f - inv * inv * inv;
        }

        private static float EaseInOutCubic(float t)
        {
            t = ClampFloat(t, 0f, 1f);
            return t < 0.5f ? 4f * t * t * t : 1f - (float)Math.Pow(-2f * t + 2f, 3) / 2f;
        }

        private static float EaseOutBack(float t)
        {
            t = ClampFloat(t, 0f, 1f);
            const float c1 = 1.35f;
            const float c3 = c1 + 1f;
            float inv = t - 1f;
            return 1f + c3 * inv * inv * inv + c1 * inv * inv;
        }
    }
}
