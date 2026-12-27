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
    /// Instant, borderless, per-pixel transparent floating logo splash window.
    /// Uses Win32 WS_EX_LAYERED + UpdateLayeredWindow with exact GraphicsUnit.Pixel typography
    /// and dynamically measured line spacing so Stage 1 and Stage 2 text can never overlap
    /// at any Windows DPI scale (100%–200%+).
    /// </summary>
    public sealed class SplashForm : Form
    {
        private const int LogicalWidth = 460;
        private const int LogicalHeight = 320;
        private const float BadgeCenterY = -44f;

        // Sequential non-overlapping timeline:
        //   0..920ms   : Stage 1 (pixels) crisp full opacity
        //   920..1100ms: Stage 1 fades cleanly out to 0
        //   1000..1640ms: 6-blade mechanical iris release + twin machined shockwaves + sparks
        //   1140..2640ms: Stage 2 (Mechanical Sci-Fi GS + LT teal / Lab Tools v4.4)
        //   2640..3640ms: Stage 3 (~1.0s smooth shrink & glide of emblem to upper-left app header icon)
        private const int Stage1FadeStartMs = 920;
        private const int Stage1FadeEndMs = 1100;
        private const int Stage2StartMs = 1140;
        private const int Stage2FadeInMs = 220;
        private const int MinDisplayMs = 2640;
        private const int MaxWaitMs = 7000;
        private const int FadeOutDurationMs = 200;
        private const int DockDurationMs = 1000;
        private const int DockDisengageMs = 170;
        private const int DockGlideStartMs = 90;
        private const int DockGlideDurationMs = 660;
        private const int DockMainRevealAtMs = 340;
        private const int DockHandoffStartMs = 800;

        private const int WS_EX_LAYERED = 0x00080000;
        private const int WS_EX_TOPMOST = 0x00000008;
        private const int WS_EX_TOOLWINDOW = 0x00000080;
        private const int ULW_ALPHA = 0x02;
        private const byte AC_SRC_OVER = 0x00;
        private const byte AC_SRC_ALPHA = 0x01;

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

        private readonly Stopwatch _clock = new Stopwatch();
        private readonly System.Windows.Forms.Timer _frameTimer;
        private bool _appReady;
        private bool _revealFired;
        private bool _fadingOut;
        private long _fadeOutStartMs;
        private bool _skipRequested;
        private float _dpiScale = 1.0f;
        private int _pixelWidth = LogicalWidth;
        private int _pixelHeight = LogicalHeight;
        private readonly Bitmap? _stage2BadgeBitmap;
        private Bitmap? _frameBufferBitmap;
        private Func<Rectangle>? _getMainBounds;
        private Func<Rectangle>? _getLogoTargetRect;
        private bool _docking;
        private long _dockStartMs;
        private long _dockStage2ElapsedAtStart;
        private float _dockOriginCenterX;
        private float _dockOriginCenterY;
        private float _dockStartBadgeCenterX;
        private float _dockStartBadgeCenterY;
        private float _dockTargetBadgeCenterX;
        private float _dockTargetBadgeCenterY;
        private float _dockTargetBadgeSize = 20f;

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
            DoubleBuffered = true;
            Cursor = Cursors.Hand;

            _stage2BadgeBitmap = TryLoadEmbeddedBadgeBitmap();

            ApplyDpiBounds();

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
                RenderCurrentFrame(0, 0.02f);
                _frameTimer.Start();
            };

            FormClosed += (_, _) =>
            {
                _frameTimer.Stop();
                _frameTimer.Dispose();
                _frameBufferBitmap?.Dispose();
                _frameBufferBitmap = null;
                _stage2BadgeBitmap?.Dispose();
            };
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

                    if (size > 0 && dataOff >= 0 && dataOff + size <= bytes.Length && dim >= bestDim)
                    {
                        // Verify PNG signature (89 50 4E 47)
                        if (size >= 8 &&
                            bytes[dataOff] == 0x89 &&
                            bytes[dataOff + 1] == 0x50 &&
                            bytes[dataOff + 2] == 0x4E &&
                            bytes[dataOff + 3] == 0x47)
                        {
                            bestDim = dim;
                            bestOffset = dataOff;
                            bestSize = size;
                        }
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
            _fadeOutStartMs = _clock.ElapsedMilliseconds;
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
            _dpiScale = Program.GetEffectiveDpiScale(this);
            _pixelWidth = Math.Max(260, (int)Math.Round(LogicalWidth * _dpiScale));
            _pixelHeight = Math.Max(200, (int)Math.Round(LogicalHeight * _dpiScale));

            Screen screen = Screen.PrimaryScreen ?? Screen.AllScreens[0];
            Rectangle wa = screen.WorkingArea;

            Size = new Size(_pixelWidth, _pixelHeight);
            Location = new Point(
                wa.Left + (wa.Width - _pixelWidth) / 2,
                wa.Top + (wa.Height - _pixelHeight) / 2
            );
        }

        private void OnFrameTick(object? sender, EventArgs e)
        {
            if (IsDisposed || !IsHandleCreated) return;

            long elapsed = _clock.ElapsedMilliseconds;

            if (_fadingOut)
            {
                float fadeT = ClampFloat((elapsed - _fadeOutStartMs) / (float)FadeOutDurationMs, 0f, 1f);
                float masterAlpha = 1f - EaseOutCubic(fadeT);
                if (_docking)
                {
                    RenderDockFrame(elapsed, masterAlpha);
                }
                else
                {
                    RenderCurrentFrame(elapsed, masterAlpha);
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
                long dockMs = elapsed - _dockStartMs;
                if (!_revealFired && dockMs >= DockMainRevealAtMs)
                {
                    _revealFired = true;
                    ReadyToRevealMain?.Invoke(false);
                }

                RenderDockFrame(elapsed, 1f);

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

            float entryT = ClampFloat(elapsed / 200f, 0f, 1f);
            float masterIn = EaseOutCubic(entryT);
            RenderCurrentFrame(elapsed, masterIn);

            TryTriggerReveal();
        }

        private void TryTriggerReveal()
        {
            if (_revealFired || _docking) return;
            long elapsed = _clock.ElapsedMilliseconds;

            if (_skipRequested && _appReady && elapsed >= 180)
            {
                _revealFired = true;
                ReadyToRevealMain?.Invoke(true);
                return;
            }

            bool readyNormally = _appReady && elapsed >= MinDisplayMs;
            bool timedOut = elapsed >= MaxWaitMs;

            if (readyNormally || timedOut)
            {
                BeginDockTransition(elapsed);
            }
        }

        private void BeginDockTransition(long elapsed)
        {
            if (_docking || _fadingOut || IsDisposed || !IsHandleCreated) return;

            Rectangle mainBounds;
            Rectangle targetLogoRect;
            try
            {
                if (_getMainBounds == null || _getLogoTargetRect == null)
                {
                    _revealFired = true;
                    ReadyToRevealMain?.Invoke(true);
                    return;
                }
                mainBounds = _getMainBounds();
                targetLogoRect = _getLogoTargetRect();
            }
            catch
            {
                _revealFired = true;
                ReadyToRevealMain?.Invoke(true);
                return;
            }

            // Capture exact screen coordinates of Stage 2 before expanding layered canvas (zero jump)
            float screenStage2OriginX = Left + (LogicalWidth / 2f) * _dpiScale;
            float screenStage2OriginY = Top + (LogicalHeight / 2f) * _dpiScale;
            long s2Elapsed = Math.Max(0, elapsed - Stage2StartMs);
            float floatDy = s2Elapsed > 420
                ? (float)Math.Sin((s2Elapsed - 420) * Math.PI / 950.0) * -2.2f
                : 0f;
            float screenStartBadgeX = screenStage2OriginX;
            float screenStartBadgeY = screenStage2OriginY + (BadgeCenterY + floatDy) * _dpiScale;

            Rectangle unionRect = Rectangle.Union(Bounds, mainBounds);
            unionRect.Inflate(24, 24);
            Screen screen = Screen.FromControl(this) ?? Screen.PrimaryScreen ?? Screen.AllScreens[0];
            Rectangle clamped = Rectangle.Intersect(unionRect, screen.Bounds);
            if (clamped.Width < 200 || clamped.Height < 200)
            {
                clamped = unionRect;
            }

            Left = clamped.Left;
            Top = clamped.Top;
            _pixelWidth = clamped.Width;
            _pixelHeight = clamped.Height;
            Size = new Size(_pixelWidth, _pixelHeight);

            _dockOriginCenterX = (screenStage2OriginX - Left) / _dpiScale;
            _dockOriginCenterY = (screenStage2OriginY - Top) / _dpiScale;
            _dockStartBadgeCenterX = (screenStartBadgeX - Left) / _dpiScale;
            _dockStartBadgeCenterY = (screenStartBadgeY - Top) / _dpiScale;
            _dockTargetBadgeCenterX = (targetLogoRect.Left + targetLogoRect.Width / 2f - Left) / _dpiScale;
            _dockTargetBadgeCenterY = (targetLogoRect.Top + targetLogoRect.Height / 2f - Top) / _dpiScale;
            _dockTargetBadgeSize = Math.Max(14f, targetLogoRect.Width / _dpiScale);

            _dockStage2ElapsedAtStart = s2Elapsed;
            _dockStartMs = elapsed;
            _docking = true;

            RenderDockFrame(elapsed, 1f);
        }

        private void RenderDockFrame(long elapsedMs, float masterOpacity)
        {
            if (IsDisposed || !IsHandleCreated) return;

            if (_frameBufferBitmap == null ||
                _frameBufferBitmap.Width != _pixelWidth ||
                _frameBufferBitmap.Height != _pixelHeight)
            {
                _frameBufferBitmap?.Dispose();
                _frameBufferBitmap = new Bitmap(_pixelWidth, _pixelHeight, PixelFormat.Format32bppPArgb);
                _frameBufferBitmap.SetResolution(96f, 96f);
            }

            long dockMs = Math.Max(0, elapsedMs - _dockStartMs);
            float disengageT = ClampFloat(dockMs / (float)DockDisengageMs, 0f, 1f);
            float disengageAlpha = 1f - EaseOutCubic(disengageT);

            float glideT = ClampFloat((dockMs - DockGlideStartMs) / (float)DockGlideDurationMs, 0f, 1f);
            float easedGlide = EaseInOutCubic(glideT);

            float handoffT = ClampFloat((dockMs - DockHandoffStartMs) / (float)(DockDurationMs - DockHandoffStartMs), 0f, 1f);
            float badgeAlpha = 1f - EaseOutCubic(handoffT);

            Bitmap bmp = _frameBufferBitmap;
            using (Graphics g = Graphics.FromImage(bmp))
            {
                g.Clear(Color.Transparent);
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.CompositingQuality = CompositingQuality.HighQuality;
                g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
                g.ScaleTransform(_dpiScale, _dpiScale);

                // 1. Smoothly disengage & fade out Stage 2 title, clamps, and gear rings
                if (disengageAlpha > 0.01f)
                {
                    GraphicsState decState = g.Save();
                    try
                    {
                        g.TranslateTransform(_dockOriginCenterX, _dockOriginCenterY);
                        long frozenS2 = _dockStage2ElapsedAtStart + dockMs;

                        DrawMechanicalClamps(g, frozenS2, disengageAlpha);

                        GraphicsState gearState = g.Save();
                        try
                        {
                            float floatDy = _dockStage2ElapsedAtStart > 420
                                ? (float)Math.Sin((_dockStage2ElapsedAtStart - 420) * Math.PI / 950.0) * -2.2f
                                : 0f;
                            g.TranslateTransform(0f, BadgeCenterY + floatDy);
                            DrawMechanicalGearAssembly(g, frozenS2, disengageAlpha);
                        }
                        finally
                        {
                            g.Restore(gearState);
                        }

                        DrawStage2TypographyOnly(g, frozenS2, disengageAlpha);
                    }
                    finally
                    {
                        g.Restore(decState);
                    }
                }

                // 2. Smooth arc glide & proportional shrink of GS LT emblem to upper-left corner
                float arcLift = (float)Math.Sin(glideT * Math.PI) * 16f;
                float curX = _dockStartBadgeCenterX + (_dockTargetBadgeCenterX - _dockStartBadgeCenterX) * easedGlide;
                float curY = _dockStartBadgeCenterY + (_dockTargetBadgeCenterY - _dockStartBadgeCenterY) * easedGlide - arcLift;
                float curSize = 112f + (_dockTargetBadgeSize - 112f) * easedGlide;
                float curScale = Math.Max(0.1f, curSize / 112f);

                if (badgeAlpha > 0.01f)
                {
                    GraphicsState badgeState = g.Save();
                    try
                    {
                        g.TranslateTransform(curX, curY);
                        g.ScaleTransform(curScale, curScale);

                        float glowAlpha = badgeAlpha * (1f - easedGlide * 0.88f);
                        if (glowAlpha > 0.02f)
                        {
                            DrawRadialGlow(
                                g,
                                new RectangleF(-106f, -106f, 212f, 212f),
                                Color.FromArgb(ClampAlpha(glowAlpha * 130f), 16, 185, 129),
                                Color.FromArgb(ClampAlpha(glowAlpha * 64f), 20, 184, 166)
                            );
                        }

                        float shadowAlpha = badgeAlpha * (1f - easedGlide * 0.72f);
                        if (shadowAlpha > 0.02f)
                        {
                            RectangleF shadowRect = new RectangleF(-58f, -52f, 116f, 116f);
                            using GraphicsPath shadowPath = CreateRoundedRect(shadowRect, 26f);
                            using var shadowBrush = new PathGradientBrush(shadowPath);
                            shadowBrush.CenterColor = Color.FromArgb(ClampAlpha(shadowAlpha * 145f), 0, 0, 0);
                            shadowBrush.SurroundColors = new[] { Color.FromArgb(0, 0, 0, 0) };
                            g.FillPath(shadowBrush, shadowPath);
                        }

                        DrawStage2EmblemSurface(g, badgeAlpha, _stage2BadgeBitmap);
                    }
                    finally
                    {
                        g.Restore(badgeState);
                    }
                }

                // 3. Subtle emerald-teal arrival confirmation pulse around the docked header logo
                float pulseT = (dockMs - (DockGlideStartMs + DockGlideDurationMs - 30f)) / 200f;
                if (pulseT > 0f && pulseT < 1f)
                {
                    float pulseEased = EaseOutCubic(pulseT);
                    float pulseAlpha = (pulseT < 0.25f ? pulseT / 0.25f : 1f - (pulseT - 0.25f) / 0.75f) * 0.78f;
                    if (pulseAlpha > 0.01f)
                    {
                        float r = (_dockTargetBadgeSize * 0.52f) + pulseEased * 13f;
                        RectangleF ring = new RectangleF(_dockTargetBadgeCenterX - r, _dockTargetBadgeCenterY - r, r * 2f, r * 2f);
                        using var glowPen = new Pen(Color.FromArgb(ClampAlpha(pulseAlpha * 110f), 0, 212, 159), 3.6f);
                        using var corePen = new Pen(Color.FromArgb(ClampAlpha(pulseAlpha * 230f), 94, 234, 212), 1.4f);
                        g.DrawEllipse(glowPen, ring);
                        g.DrawEllipse(corePen, ring);
                    }
                }
            }

            ApplyLayeredBitmap(bmp, (byte)ClampInt((int)Math.Round(masterOpacity * 255f), 0, 255));
        }

        private void RenderCurrentFrame(long elapsedMs, float masterOpacity)
        {
            if (IsDisposed || !IsHandleCreated) return;

            if (_frameBufferBitmap == null ||
                _frameBufferBitmap.Width != _pixelWidth ||
                _frameBufferBitmap.Height != _pixelHeight)
            {
                _frameBufferBitmap?.Dispose();
                _frameBufferBitmap = new Bitmap(_pixelWidth, _pixelHeight, PixelFormat.Format32bppPArgb);
                _frameBufferBitmap.SetResolution(96f, 96f);
            }

            Bitmap bmp = _frameBufferBitmap;
            using (Graphics g = Graphics.FromImage(bmp))
            {
                g.Clear(Color.Transparent);
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.CompositingQuality = CompositingQuality.HighQuality;
                g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
                g.ScaleTransform(_dpiScale, _dpiScale);

                // 6-blade mechanical iris shutter release + twin shockwaves + metallic sparks
                float irisT = (elapsedMs - 1010f) / 480f;
                if (irisT > 0f && irisT < 1f)
                {
                    DrawMechanicalIrisRelease(g, irisT);
                }

                float pulseT = (elapsedMs - 1000f) / 520f;
                if (pulseT > 0f && pulseT < 1f)
                {
                    DrawAperturePulse(g, pulseT, isSecondary: false);
                }

                float pulse2T = (elapsedMs - 1110f) / 620f;
                if (pulse2T > 0f && pulse2T < 1f)
                {
                    DrawAperturePulse(g, pulse2T, isSecondary: true);
                }

                float sparkT = (elapsedMs - 1030f) / 560f;
                if (sparkT > 0f && sparkT < 1f)
                {
                    DrawTransitionSparks(g, sparkT);
                }

                // Stage 1: completely fades out to 0 BEFORE Stage 2 starts (zero text overlap)
                if (elapsedMs < Stage1FadeEndMs)
                {
                    float fadeOutT = ClampFloat((elapsedMs - Stage1FadeStartMs) / (float)(Stage1FadeEndMs - Stage1FadeStartMs), 0f, 1f);
                    float s1Alpha = 1f - EaseInOutCubic(fadeOutT);
                    if (s1Alpha > 0.01f)
                    {
                        float snapT = ClampFloat(elapsedMs / 400f, 0f, 1f);
                        float scale = (0.86f + 0.14f * EaseOutBack(snapT)) * (1.0f - 0.05f * fadeOutT);
                        DrawStage1Pixels(g, elapsedMs, s1Alpha, scale);
                    }
                }
                else if (elapsedMs >= Stage2StartMs)
                {
                    long s2Elapsed = elapsedMs - Stage2StartMs;
                    float s2Alpha = EaseOutCubic(ClampFloat(s2Elapsed / (float)Stage2FadeInMs, 0f, 1f));
                    if (s2Alpha > 0.01f)
                    {
                        float snapT = ClampFloat(s2Elapsed / 420f, 0f, 1f);
                        float scale = 0.84f + 0.16f * EaseOutBack(snapT);
                        DrawStage2LabTools(g, s2Elapsed, s2Alpha, scale, _stage2BadgeBitmap);
                    }
                }
            }

            ApplyLayeredBitmap(bmp, (byte)ClampInt((int)Math.Round(masterOpacity * 255f), 0, 255));
        }

        private static void DrawMechanicalIrisRelease(Graphics g, float t)
        {
            GraphicsState state = g.Save();
            try
            {
                float cx = LogicalWidth / 2f;
                float cy = LogicalHeight / 2f + BadgeCenterY;
                float eased = EaseOutCubic(t);
                float alpha = t < 0.25f ? t / 0.25f : 1f - (t - 0.25f) / 0.75f;
                alpha = ClampFloat(alpha, 0f, 1f);
                if (alpha <= 0.01f) return;

                g.TranslateTransform(cx, cy);
                float scale = 0.62f + eased * 0.86f;
                g.ScaleTransform(scale, scale);
                g.RotateTransform(-32f + eased * 82f);

                using var bladeFill = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 155f), 14, 24, 30));
                using var bladeEdge = new Pen(Color.FromArgb(ClampAlpha(alpha * 210f), 94, 234, 212), 1.4f);
                PointF[] bladePoly =
                {
                    new PointF(34f, -10f),
                    new PointF(68f, -25f),
                    new PointF(72f, 6f),
                    new PointF(38f, 16f)
                };

                for (int i = 0; i < 6; i++)
                {
                    GraphicsState bState = g.Save();
                    try
                    {
                        g.RotateTransform(i * 60f);
                        g.FillPolygon(bladeFill, bladePoly);
                        g.DrawPolygon(bladeEdge, bladePoly);
                    }
                    finally
                    {
                        g.Restore(bState);
                    }
                }
            }
            finally
            {
                g.Restore(state);
            }
        }

        private static void DrawAperturePulse(Graphics g, float t, bool isSecondary)
        {
            GraphicsState state = g.Save();
            try
            {
                float cx = LogicalWidth / 2f;
                float cy = LogicalHeight / 2f + BadgeCenterY;
                float eased = EaseOutCubic(t);
                float radius = isSecondary ? (38f + eased * 82f) : (44f + eased * 68f);
                float alpha = t < 0.28f ? t / 0.28f : 1f - (t - 0.28f) / 0.72f;
                alpha = ClampFloat(alpha, 0f, 1f) * (isSecondary ? 0.72f : 1f);

                RectangleF ringRect = new RectangleF(cx - radius, cy - radius, radius * 2f, radius * 2f);
                if (isSecondary)
                {
                    using var dashedSteel = new Pen(Color.FromArgb(ClampAlpha(alpha * 170f), 148, 163, 184), 1.6f);
                    dashedSteel.DashPattern = new[] { 4f, 4f };
                    g.DrawEllipse(dashedSteel, ringRect);
                }
                else
                {
                    using var outerGlow = new Pen(Color.FromArgb(ClampAlpha(alpha * 105f), 0, 212, 159), 7f);
                    using var coreRing = new Pen(Color.FromArgb(ClampAlpha(alpha * 230f), 94, 234, 212), 2.2f);
                    g.DrawEllipse(outerGlow, ringRect);
                    g.DrawEllipse(coreRing, ringRect);
                }
            }
            finally
            {
                g.Restore(state);
            }
        }

        private static void DrawTransitionSparks(Graphics g, float t)
        {
            GraphicsState state = g.Save();
            try
            {
                float cx = LogicalWidth / 2f;
                float cy = LogicalHeight / 2f + BadgeCenterY;
                g.TranslateTransform(cx, cy);

                float eased = EaseOutCubic(t);
                float alpha = t < 0.24f ? t / 0.24f : 1f - (t - 0.24f) / 0.76f;
                alpha = ClampFloat(alpha, 0f, 1f);
                if (alpha <= 0.01f) return;

                for (int i = 0; i < 8; i++)
                {
                    double rad = (22.5 + i * 45.0) * Math.PI / 180.0;
                    float cos = (float)Math.Cos(rad);
                    float sin = (float)Math.Sin(rad);
                    float headR = 44f + eased * (i % 2 == 0 ? 64f : 52f);
                    float tailLen = (i % 2 == 0 ? 13f : 9f) * (1f - t * 0.55f);
                    float tailR = Math.Max(34f, headR - tailLen);

                    Color tipColor = i % 2 == 0
                        ? Color.FromArgb(ClampAlpha(alpha * 240f), 94, 234, 212)
                        : Color.FromArgb(ClampAlpha(alpha * 225f), 0, 212, 159);

                    using var sparkPen = new Pen(tipColor, i % 2 == 0 ? 2.2f : 1.7f)
                    {
                        StartCap = LineCap.Round,
                        EndCap = LineCap.Round
                    };
                    g.DrawLine(sparkPen, cos * tailR, sin * tailR, cos * headR, sin * headR);
                }
            }
            finally
            {
                g.Restore(state);
            }
        }

        private static void DrawMechanicalGearAssembly(Graphics g, long stageElapsedMs, float alpha)
        {
            float entryT = ClampFloat((stageElapsedMs - 20f) / 420f, 0f, 1f);
            float gearAlpha = alpha * EaseOutCubic(entryT) * 0.94f;
            if (gearAlpha <= 0.01f) return;

            // Secondary servo detent step at ~780ms
            float detent2T = ClampFloat((stageElapsedMs - 720f) / 360f, 0f, 1f);
            float outerRot = -42f + 42f * EaseOutBack(entryT) + 30f * EaseOutBack(detent2T);
            float innerRot = 52f - 52f * EaseOutBack(entryT) - stageElapsedMs * 0.028f;

            // 1. Outer 24-tooth machined stator gear ring
            GraphicsState outerState = g.Save();
            try
            {
                float rOuter = 80f;
                g.RotateTransform(outerRot);

                using (var rimPen = new Pen(Color.FromArgb(ClampAlpha(gearAlpha * 110f), 148, 163, 184), 1.4f))
                {
                    g.DrawEllipse(rimPen, -rOuter, -rOuter, rOuter * 2f, rOuter * 2f);
                }

                using var minorTooth = new Pen(Color.FromArgb(ClampAlpha(gearAlpha * 125f), 148, 163, 184), 1.3f);
                using var majorTooth = new Pen(Color.FromArgb(ClampAlpha(gearAlpha * 235f), 94, 234, 212), 2.3f);

                for (int i = 0; i < 24; i++)
                {
                    double rad = i * 15.0 * Math.PI / 180.0;
                    float cos = (float)Math.Cos(rad);
                    float sin = (float)Math.Sin(rad);
                    bool major = (i % 6) == 0;
                    float r1 = major ? 74f : 77f;
                    float r2 = major ? 85.5f : 83f;
                    g.DrawLine(major ? majorTooth : minorTooth, cos * r1, sin * r1, cos * r2, sin * r2);
                }
            }
            finally
            {
                g.Restore(outerState);
            }

            // 2. Inner counter-rotating 4-lug segmented caliper ring
            GraphicsState innerState = g.Save();
            try
            {
                float rInner = 68f;
                RectangleF innerRect = new RectangleF(-rInner, -rInner, rInner * 2f, rInner * 2f);
                g.RotateTransform(innerRot);

                using var arcPen = new Pen(Color.FromArgb(ClampAlpha(gearAlpha * 195f), 45, 212, 191), 2.0f);
                using var lugPen = new Pen(Color.FromArgb(ClampAlpha(gearAlpha * 245f), 204, 251, 241), 2.5f);

                for (int seg = 0; seg < 4; seg++)
                {
                    float startDeg = seg * 90f + 12f;
                    g.DrawArc(arcPen, innerRect, startDeg, 56f);

                    double lugRad = (seg * 90.0 + 40.0) * Math.PI / 180.0;
                    float cos = (float)Math.Cos(lugRad);
                    float sin = (float)Math.Sin(lugRad);
                    g.DrawLine(lugPen, cos * (rInner - 4f), sin * (rInner - 4f), cos * (rInner + 5f), sin * (rInner + 5f));
                }
            }
            finally
            {
                g.Restore(innerState);
            }
        }

        private static void DrawMechanicalClamps(Graphics g, long stageElapsedMs, float alpha)
        {
            float lockT = ClampFloat((stageElapsedMs - 30f) / 420f, 0f, 1f);
            float spread = Math.Max(-2.5f, (1f - EaseOutBack(lockT)) * 20f);
            float clampAlpha = alpha * ClampFloat(stageElapsedMs / 150f, 0f, 1f);
            if (clampAlpha <= 0.01f) return;

            float flashBoost = 0f;
            if (stageElapsedMs >= 260 && stageElapsedMs <= 520)
            {
                float ft = (stageElapsedMs - 260f) / 260f;
                flashBoost = (float)Math.Sin(ft * Math.PI);
            }

            float half = 68f + spread;
            float arm = 18f;
            float bevel = 5f;

            using var strutPen = new Pen(Color.FromArgb(ClampAlpha(clampAlpha * 135f), 148, 163, 184), 2.0f)
            {
                StartCap = LineCap.Round,
                EndCap = LineCap.Round
            };
            using var glowPen = new Pen(
                Color.FromArgb(ClampAlpha(clampAlpha * (85f + flashBoost * 105f)), 0, 212, 159),
                5.0f
            )
            {
                LineJoin = LineJoin.Miter
            };
            Color coreColor = flashBoost > 0.35f
                ? Color.FromArgb(ClampAlpha(clampAlpha * 255f), 204, 251, 241)
                : Color.FromArgb(ClampAlpha(clampAlpha * 240f), 45, 212, 191);
            using var corePen = new Pen(coreColor, 2.3f)
            {
                LineJoin = LineJoin.Miter
            };
            using var pinBrush = new SolidBrush(Color.FromArgb(ClampAlpha(clampAlpha * 245f), 204, 251, 241));

            int[] signs = { -1, 1 };
            foreach (int sx in signs)
            {
                foreach (int sy in signs)
                {
                    float px = sx * half;
                    float py = BadgeCenterY + sy * half;

                    // Outer hydraulic chassis strut
                    g.DrawLine(strutPen, px + sx * 12f, py + sy * 12f, px + sx * 1.5f, py + sy * 1.5f);

                    // Chamfered mechanical L-clamp jaw
                    PointF[] jaw =
                    {
                        new PointF(px, py - sy * arm),
                        new PointF(px, py - sy * bevel),
                        new PointF(px - sx * bevel, py),
                        new PointF(px - sx * arm, py)
                    };
                    g.DrawLines(glowPen, jaw);
                    g.DrawLines(corePen, jaw);

                    // Lock-pin LED dot on bevel elbow
                    g.FillEllipse(pinBrush, px - sx * 1.6f - 1.6f, py - sy * 1.6f - 1.6f, 3.2f, 3.2f);
                }
            }
        }

        private static void DrawVerticalLaserScan(Graphics g, GraphicsPath clipPath, RectangleF rect, long stageElapsedMs, float alpha)
        {
            const float scanStart = 340f;
            const float scanDuration = 520f;
            float t = (stageElapsedMs - scanStart) / scanDuration;
            if (t <= 0f || t >= 1f) return;

            float scanAlpha = alpha * (float)Math.Sin(t * Math.PI);
            if (scanAlpha <= 0.01f) return;

            GraphicsState state = g.Save();
            try
            {
                g.SetClip(clipPath);
                float scanY = rect.Top - 4f + t * (rect.Height + 8f);
                float trailH = 22f;
                RectangleF trailRect = new RectangleF(rect.Left, scanY - trailH, rect.Width, trailH);
                using var trailBrush = new LinearGradientBrush(
                    trailRect,
                    Color.FromArgb(0, 0, 212, 159),
                    Color.FromArgb(ClampAlpha(scanAlpha * 96f), 45, 212, 191),
                    90f
                );
                g.FillRectangle(trailBrush, trailRect);

                using var beamGlow = new Pen(Color.FromArgb(ClampAlpha(scanAlpha * 130f), 45, 212, 191), 4.5f);
                using var beamCore = new Pen(Color.FromArgb(ClampAlpha(scanAlpha * 245f), 204, 251, 241), 1.6f);
                g.DrawLine(beamGlow, rect.Left, scanY, rect.Right, scanY);
                g.DrawLine(beamCore, rect.Left, scanY, rect.Right, scanY);
            }
            finally
            {
                g.Restore(state);
            }
        }

        private static void DrawFocusBrackets(Graphics g, long stageElapsedMs, float alpha, Color accentColor)
        {
            float lockT = ClampFloat(stageElapsedMs / 440f, 0f, 1f);
            float spread = Math.Max(-2f, (1f - EaseOutBack(lockT)) * 16f);
            float bracketAlpha = alpha * ClampFloat(stageElapsedMs / 160f, 0f, 1f);
            if (bracketAlpha <= 0.01f) return;

            float flashBoost = 0f;
            if (stageElapsedMs >= 280 && stageElapsedMs <= 540)
            {
                float ft = (stageElapsedMs - 280f) / 260f;
                flashBoost = (float)Math.Sin(ft * Math.PI);
            }

            float half = 70f + spread;
            float topY = BadgeCenterY - half;
            float botY = BadgeCenterY + half;
            float leftX = -half;
            float rightX = half;
            float arm = 16f;

            using var glowPen = new Pen(
                Color.FromArgb(ClampAlpha(bracketAlpha * (85f + flashBoost * 95f)), accentColor),
                4.5f
            )
            {
                StartCap = LineCap.Round,
                EndCap = LineCap.Round,
                LineJoin = LineJoin.Round
            };

            Color crispColor = flashBoost > 0.35f
                ? Color.FromArgb(ClampAlpha(bracketAlpha * 250f), 255, 255, 255)
                : Color.FromArgb(ClampAlpha(bracketAlpha * 235f), accentColor);
            using var corePen = new Pen(crispColor, 2.0f)
            {
                StartCap = LineCap.Round,
                EndCap = LineCap.Round,
                LineJoin = LineJoin.Round
            };

            void StrokeCorner(PointF p1, PointF corner, PointF p2)
            {
                PointF[] pts = { p1, corner, p2 };
                g.DrawLines(glowPen, pts);
                g.DrawLines(corePen, pts);
            }

            StrokeCorner(new PointF(leftX, topY + arm), new PointF(leftX, topY), new PointF(leftX + arm, topY));
            StrokeCorner(new PointF(rightX - arm, topY), new PointF(rightX, topY), new PointF(rightX, topY + arm));
            StrokeCorner(new PointF(leftX, botY - arm), new PointF(leftX, botY), new PointF(leftX + arm, botY));
            StrokeCorner(new PointF(rightX - arm, botY), new PointF(rightX, botY), new PointF(rightX, botY - arm));
        }

        private static void DrawDiagonalSheen(Graphics g, GraphicsPath clipPath, RectangleF innerRect, long stageElapsedMs, float alpha)
        {
            const float sweepStart = 240f;
            const float sweepDuration = 680f;
            float t = (stageElapsedMs - sweepStart) / sweepDuration;
            if (t <= 0f || t >= 1f) return;

            float eased = EaseInOutCubic(t);
            float sheenAlpha = alpha * (float)Math.Sin(t * Math.PI) * 0.85f;
            if (sheenAlpha <= 0.01f) return;

            GraphicsState state = g.Save();
            try
            {
                g.SetClip(clipPath);
                float centerX = innerRect.Left - 55f + eased * (innerRect.Width + 110f);
                float centerY = innerRect.Top + innerRect.Height / 2f;

                g.TranslateTransform(centerX, centerY);
                g.RotateTransform(24f);

                RectangleF beamRect = new RectangleF(-26f, -innerRect.Height, 52f, innerRect.Height * 2f);
                using var beamBrush = new LinearGradientBrush(
                    beamRect,
                    Color.FromArgb(0, 255, 255, 255),
                    Color.FromArgb(0, 255, 255, 255),
                    0f
                );
                beamBrush.InterpolationColors = new ColorBlend
                {
                    Positions = new[] { 0f, 0.5f, 1f },
                    Colors = new[]
                    {
                        Color.FromArgb(0, 255, 255, 255),
                        Color.FromArgb(ClampAlpha(sheenAlpha * 145f), 255, 255, 255),
                        Color.FromArgb(0, 255, 255, 255)
                    }
                };
                g.FillRectangle(beamBrush, beamRect);
            }
            finally
            {
                g.Restore(state);
            }
        }

        private static void DrawStage1Pixels(Graphics g, long elapsedMs, float alpha, float scale)
        {
            GraphicsState state = g.Save();
            try
            {
                float cx = LogicalWidth / 2f;
                float cy = LogicalHeight / 2f;
                g.TranslateTransform(cx, cy);

                // Camera viewfinder focus-lock brackets around badge
                DrawFocusBrackets(g, elapsedMs, alpha, Color.FromArgb(125, 211, 252));

                GraphicsState badgeState = g.Save();
                try
                {
                    g.TranslateTransform(0f, BadgeCenterY);
                    g.ScaleTransform(scale, scale);

                    // Soft radial ambient glow behind squircle
                    DrawRadialGlow(
                        g,
                        new RectangleF(-102f, -102f, 204f, 204f),
                        Color.FromArgb(ClampAlpha(alpha * 118f), 56, 189, 248),
                        Color.FromArgb(ClampAlpha(alpha * 56f), 236, 72, 153)
                    );

                    // Drop shadow under squircle
                    RectangleF shadowRect = new RectangleF(-58f, -52f, 116f, 116f);
                    using (GraphicsPath shadowPath = CreateRoundedRect(shadowRect, 26f))
                    using (var shadowBrush = new PathGradientBrush(shadowPath))
                    {
                        shadowBrush.CenterColor = Color.FromArgb(ClampAlpha(alpha * 140f), 0, 0, 0);
                        shadowBrush.SurroundColors = new[] { Color.FromArgb(0, 0, 0, 0) };
                        g.FillPath(shadowBrush, shadowPath);
                    }

                    // Spectrum gradient rim squircle (112x112 centered at 0,0)
                    RectangleF outerRect = new RectangleF(-56f, -56f, 112f, 112f);
                    using (GraphicsPath outerPath = CreateRoundedRect(outerRect, 25f))
                    using (var rimBrush = new LinearGradientBrush(
                        outerRect,
                        Color.FromArgb(ClampAlpha(alpha * 255f), 96, 165, 250),
                        Color.FromArgb(ClampAlpha(alpha * 255f), 34, 211, 238),
                        45f))
                    {
                        rimBrush.InterpolationColors = new ColorBlend
                        {
                            Positions = new[] { 0.0f, 0.35f, 0.68f, 1.0f },
                            Colors = new[]
                            {
                                Color.FromArgb(ClampAlpha(alpha * 255f), 96, 165, 250),
                                Color.FromArgb(ClampAlpha(alpha * 255f), 192, 132, 252),
                                Color.FromArgb(ClampAlpha(alpha * 255f), 251, 146, 60),
                                Color.FromArgb(ClampAlpha(alpha * 255f), 34, 211, 238)
                            }
                        };
                        g.FillPath(rimBrush, outerPath);
                    }

                    // Obsidian inner squircle
                    RectangleF innerRect = new RectangleF(-53.4f, -53.4f, 106.8f, 106.8f);
                    using (GraphicsPath innerPath = CreateRoundedRect(innerRect, 22.5f))
                    {
                        using (var innerBrush = new LinearGradientBrush(
                            innerRect,
                            Color.FromArgb(ClampAlpha(alpha * 255f), 28, 32, 46),
                            Color.FromArgb(ClampAlpha(alpha * 255f), 16, 19, 30),
                            90f))
                        {
                            g.FillPath(innerBrush, innerPath);
                        }

                        // "pixels" wordmark (exact logical pixels -> zero DPI double-scaling)
                        using (var pixelsFont = new Font("Segoe UI", 27f, FontStyle.Bold, GraphicsUnit.Pixel))
                        using (var whiteBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 255f), 255, 255, 255)))
                        using (var sf = CreateCenterFormat())
                        {
                            g.DrawString("pixels", pixelsFont, whiteBrush, new RectangleF(-52f, -34f, 104f, 32f), sf);
                        }

                        // 6-color photographic spectrum bar sweeping left-to-right
                        float barSweep = EaseOutCubic(ClampFloat((elapsedMs - 100f) / 400f, 0f, 1f));
                        Color[] barColors =
                        {
                            Color.FromArgb(ClampAlpha(alpha * 255f), 239, 68, 68),
                            Color.FromArgb(ClampAlpha(alpha * 255f), 245, 158, 11),
                            Color.FromArgb(ClampAlpha(alpha * 255f), 250, 204, 21),
                            Color.FromArgb(ClampAlpha(alpha * 255f), 34, 197, 94),
                            Color.FromArgb(ClampAlpha(alpha * 255f), 56, 189, 248),
                            Color.FromArgb(ClampAlpha(alpha * 255f), 168, 85, 247)
                        };
                        float barX = -41f;
                        float barY = 4f;
                        float totalBarW = 82f * barSweep;
                        float segW = 82f / 6f;
                        if (totalBarW > 0.5f)
                        {
                            GraphicsState barClip = g.Save();
                            try
                            {
                                g.SetClip(new RectangleF(barX, barY, totalBarW, 9f));
                                for (int i = 0; i < 6; i++)
                                {
                                    using var sb = new SolidBrush(barColors[i]);
                                    g.FillRectangle(sb, barX + i * segW, barY, segW + 0.4f, 8.5f);
                                }
                            }
                            finally
                            {
                                g.Restore(barClip);
                            }
                        }

                        // "LAB TECHNICIAN" caption cleanly below spectrum bar
                        using (var subIconFont = new Font("Segoe UI", 8.5f, FontStyle.Bold, GraphicsUnit.Pixel))
                        using (var subIconBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 235f), 203, 213, 225)))
                        using (var sf = CreateCenterFormat())
                        {
                            g.DrawString("LAB TECHNICIAN", subIconFont, subIconBrush, new RectangleF(-50f, 18f, 100f, 16f), sf);
                        }

                        // Diagonal glossy specular light sweep across the squircle
                        DrawDiagonalSheen(g, innerPath, innerRect, elapsedMs, alpha);
                    }
                }
                finally
                {
                    g.Restore(badgeState);
                }

                // Floating drop-shadowed typography with dynamically measured vertical separation
                float textT = EaseOutCubic(ClampFloat((elapsedMs - 80f) / 360f, 0f, 1f));
                float textDy = (1f - textT) * 10f;
                float textAlpha = alpha * textT;

                if (textAlpha > 0.01f)
                {
                    using var titleFont = new Font("Segoe UI", 24f, FontStyle.Bold, GraphicsUnit.Pixel);
                    using var subFont = new Font("Segoe UI", 13.5f, FontStyle.Bold, GraphicsUnit.Pixel);

                    float titleH = titleFont.GetHeight(g);
                    float subH = subFont.GetHeight(g);
                    float titleY = 48f + textDy;
                    float subY = titleY + titleH + 6f;

                    DrawShadowedTextFont(
                        g,
                        "Created by Gil",
                        titleFont,
                        Color.FromArgb(ClampAlpha(textAlpha * 255f), 255, 255, 255),
                        new RectangleF(-210f, titleY, 420f, titleH + 4f),
                        textAlpha
                    );

                    DrawShadowedTextFont(
                        g,
                        "Inspired by Hassan / MTP",
                        subFont,
                        Color.FromArgb(ClampAlpha(textAlpha * 240f), 226, 232, 240),
                        new RectangleF(-210f, subY, 420f, subH + 4f),
                        textAlpha
                    );
                }
            }
            finally
            {
                g.Restore(state);
            }
        }

        private static void DrawStage2LabTools(Graphics g, long stageElapsedMs, float alpha, float scale, Bitmap? badgeBitmap)
        {
            GraphicsState state = g.Save();
            try
            {
                float cx = LogicalWidth / 2f;
                float cy = LogicalHeight / 2f;
                g.TranslateTransform(cx, cy);

                // Articulated mechanical chamfered corner servo clamps with lock flash
                DrawMechanicalClamps(g, stageElapsedMs, alpha);

                GraphicsState badgeState = g.Save();
                try
                {
                    float floatDy = stageElapsedMs > 420
                        ? (float)Math.Sin((stageElapsedMs - 420) * Math.PI / 950.0) * -2.2f
                        : 0f;
                    g.TranslateTransform(0f, BadgeCenterY + floatDy);

                    // Counter-rotating 24-tooth stator gear + 4-lug inner caliper ring
                    DrawMechanicalGearAssembly(g, stageElapsedMs, alpha);

                    g.ScaleTransform(scale, scale);

                    // Soft emerald-teal ambient glow behind squircle
                    DrawRadialGlow(
                        g,
                        new RectangleF(-106f, -106f, 212f, 212f),
                        Color.FromArgb(ClampAlpha(alpha * 130f), 16, 185, 129),
                        Color.FromArgb(ClampAlpha(alpha * 64f), 20, 184, 166)
                    );

                    // Drop shadow under squircle
                    RectangleF shadowRect = new RectangleF(-58f, -52f, 116f, 116f);
                    using (GraphicsPath shadowPath = CreateRoundedRect(shadowRect, 26f))
                    using (var shadowBrush = new PathGradientBrush(shadowPath))
                    {
                        shadowBrush.CenterColor = Color.FromArgb(ClampAlpha(alpha * 145f), 0, 0, 0);
                        shadowBrush.SurroundColors = new[] { Color.FromArgb(0, 0, 0, 0) };
                        g.FillPath(shadowBrush, shadowPath);
                    }

                    RectangleF outerRect = new RectangleF(-56f, -56f, 112f, 112f);
                    RectangleF innerRect = new RectangleF(-53.4f, -53.4f, 106.8f, 106.8f);

                    if (badgeBitmap != null)
                    {
                        var prevInterp = g.InterpolationMode;
                        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        using var imgAttrs = new ImageAttributes();
                        imgAttrs.SetWrapMode(WrapMode.TileFlipXY);
                        var cm = new ColorMatrix { Matrix33 = ClampFloat(alpha, 0f, 1f) };
                        imgAttrs.SetColorMatrix(cm, ColorMatrixFlag.Default, ColorAdjustType.Bitmap);

                        g.DrawImage(
                            badgeBitmap,
                            new PointF[]
                            {
                                new PointF(outerRect.Left, outerRect.Top),
                                new PointF(outerRect.Right, outerRect.Top),
                                new PointF(outerRect.Left, outerRect.Bottom)
                            },
                            new RectangleF(0f, 0f, badgeBitmap.Width, badgeBitmap.Height),
                            GraphicsUnit.Pixel,
                            imgAttrs
                        );
                        g.InterpolationMode = prevInterp;

                        using (GraphicsPath sheenClip = CreateRoundedRect(outerRect, 25f))
                        {
                            DrawVerticalLaserScan(g, sheenClip, outerRect, stageElapsedMs, alpha);
                            DrawDiagonalSheen(g, sheenClip, outerRect, stageElapsedMs - 240, alpha * 0.90f);
                        }
                    }
                    else
                    {
                        // Fallback vector GS + LT teal squircle if embedded PNG frame unavailable
                        using (GraphicsPath outerPath = CreateRoundedRect(outerRect, 25f))
                        using (var rimBrush = new LinearGradientBrush(
                            outerRect,
                            Color.FromArgb(ClampAlpha(alpha * 255f), 0, 214, 159),
                            Color.FromArgb(ClampAlpha(alpha * 255f), 0, 137, 123),
                            45f))
                        {
                            g.FillPath(rimBrush, outerPath);
                        }

                        using (GraphicsPath innerPath = CreateRoundedRect(innerRect, 21f))
                        {
                            using (var innerBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 255f), 248, 252, 251)))
                            {
                                g.FillPath(innerBrush, innerPath);
                            }

                            using (var gsFont = new Font("Segoe UI", 42f, FontStyle.Bold, GraphicsUnit.Pixel))
                            using (var navyBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 255f), 15, 38, 66)))
                            using (var sf = CreateCenterFormat())
                            {
                                g.DrawString("GS", gsFont, navyBrush, new RectangleF(-52f, -44f, 104f, 58f), sf);
                            }

                            RectangleF pillRect = new RectangleF(-22f, 14f, 44f, 24f);
                            using (GraphicsPath pillPath = CreateRoundedRect(pillRect, 8f))
                            using (var pillBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 255f), 0, 198, 152)))
                            using (var ltFont = new Font("Segoe UI", 14f, FontStyle.Bold, GraphicsUnit.Pixel))
                            using (var whiteBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 255f), 255, 255, 255)))
                            using (var sf = CreateCenterFormat())
                            {
                                g.FillPath(pillBrush, pillPath);
                                g.DrawString("LT", ltFont, whiteBrush, pillRect, sf);
                            }

                            DrawDiagonalSheen(g, innerPath, innerRect, stageElapsedMs, alpha);
                        }
                    }
                }
                finally
                {
                    g.Restore(badgeState);
                }

                DrawStage2TypographyOnly(g, stageElapsedMs, alpha);
            }
            finally
            {
                g.Restore(state);
            }
        }

        private static void DrawStage2EmblemSurface(Graphics g, float alpha, Bitmap? badgeBitmap)
        {
            RectangleF outerRect = new RectangleF(-56f, -56f, 112f, 112f);
            RectangleF innerRect = new RectangleF(-53.4f, -53.4f, 106.8f, 106.8f);

            if (badgeBitmap != null)
            {
                var prevInterp = g.InterpolationMode;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                using var imgAttrs = new ImageAttributes();
                imgAttrs.SetWrapMode(WrapMode.TileFlipXY);
                var cm = new ColorMatrix { Matrix33 = ClampFloat(alpha, 0f, 1f) };
                imgAttrs.SetColorMatrix(cm, ColorMatrixFlag.Default, ColorAdjustType.Bitmap);

                g.DrawImage(
                    badgeBitmap,
                    new PointF[]
                    {
                        new PointF(outerRect.Left, outerRect.Top),
                        new PointF(outerRect.Right, outerRect.Top),
                        new PointF(outerRect.Left, outerRect.Bottom)
                    },
                    new RectangleF(0f, 0f, badgeBitmap.Width, badgeBitmap.Height),
                    GraphicsUnit.Pixel,
                    imgAttrs
                );
                g.InterpolationMode = prevInterp;
            }
            else
            {
                using (GraphicsPath outerPath = CreateRoundedRect(outerRect, 25f))
                using (var rimBrush = new LinearGradientBrush(
                    outerRect,
                    Color.FromArgb(ClampAlpha(alpha * 255f), 0, 214, 159),
                    Color.FromArgb(ClampAlpha(alpha * 255f), 0, 137, 123),
                    45f))
                {
                    g.FillPath(rimBrush, outerPath);
                }

                using (GraphicsPath innerPath = CreateRoundedRect(innerRect, 21f))
                {
                    using (var innerBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 255f), 248, 252, 251)))
                    {
                        g.FillPath(innerBrush, innerPath);
                    }

                    using (var gsFont = new Font("Segoe UI", 42f, FontStyle.Bold, GraphicsUnit.Pixel))
                    using (var navyBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 255f), 15, 38, 66)))
                    using (var sf = CreateCenterFormat())
                    {
                        g.DrawString("GS", gsFont, navyBrush, new RectangleF(-52f, -44f, 104f, 58f), sf);
                    }

                    RectangleF pillRect = new RectangleF(-22f, 14f, 44f, 24f);
                    using (GraphicsPath pillPath = CreateRoundedRect(pillRect, 8f))
                    using (var pillBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 255f), 0, 198, 152)))
                    using (var ltFont = new Font("Segoe UI", 14f, FontStyle.Bold, GraphicsUnit.Pixel))
                    using (var whiteBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 255f), 255, 255, 255)))
                    using (var sf = CreateCenterFormat())
                    {
                        g.FillPath(pillBrush, pillPath);
                        g.DrawString("LT", ltFont, whiteBrush, pillRect, sf);
                    }
                }
            }
        }

        private static void DrawStage2TypographyOnly(Graphics g, long stageElapsedMs, float alpha)
        {
            // Floating "Lab Tools v4.4" + "LABTECH ORDER PRINTING SYSTEM"
            // Measured in exact GraphicsUnit.Pixel with generous horizontal & vertical spacing so zero overlap can ever happen
            float textT = EaseOutCubic(ClampFloat((stageElapsedMs - 70f) / 360f, 0f, 1f));
            float textDy = (1f - textT) * 10f;
            float textAlpha = alpha * textT;

            if (textAlpha > 0.01f)
            {
                using var titleFont = new Font("Segoe UI", 26f, FontStyle.Bold, GraphicsUnit.Pixel);
                using var verFont = new Font("Segoe UI", 14.5f, FontStyle.Bold, GraphicsUnit.Pixel);
                using var subFont = new Font("Segoe UI", 11f, FontStyle.Bold, GraphicsUnit.Pixel);
                using var measureFmt = (StringFormat)StringFormat.GenericTypographic.Clone();
                measureFmt.FormatFlags |= StringFormatFlags.MeasureTrailingSpaces | StringFormatFlags.NoWrap;

                SizeF titleSize = g.MeasureString("Lab Tools", titleFont, PointF.Empty, measureFmt);
                SizeF verSize = g.MeasureString("v4.4", verFont, PointF.Empty, measureFmt);

                float titleLineH = titleFont.GetHeight(g);
                float subLineH = subFont.GetHeight(g);

                // True baseline alignment between 26px "Lab Tools" and 14.5px "v4.4"
                float titleAscent = titleFont.Size * titleFont.FontFamily.GetCellAscent(FontStyle.Bold) / titleFont.FontFamily.GetEmHeight(FontStyle.Bold);
                float verAscent = verFont.Size * verFont.FontFamily.GetCellAscent(FontStyle.Bold) / verFont.FontFamily.GetEmHeight(FontStyle.Bold);

                float gap = 10f;
                float totalW = titleSize.Width + gap + verSize.Width;
                float startX = -totalW / 2f;
                float titleY = 46f + textDy;
                float verY = titleY + (titleAscent - verAscent);
                float flareY = titleY + titleLineH + 4.5f;
                float subY = flareY + 7.5f;

                DrawShadowedTextAt(
                    g,
                    "Lab Tools",
                    titleFont,
                    Color.FromArgb(ClampAlpha(textAlpha * 255f), 255, 255, 255),
                    startX,
                    titleY,
                    measureFmt,
                    textAlpha
                );
                DrawShadowedTextAt(
                    g,
                    "v4.4",
                    verFont,
                    Color.FromArgb(ClampAlpha(textAlpha * 255f), 94, 234, 212),
                    startX + titleSize.Width + gap,
                    verY,
                    measureFmt,
                    textAlpha
                );

                // Expanding precision-machined emerald-teal rail divider with diamond end-ticks
                float flareT = EaseOutCubic(ClampFloat((stageElapsedMs - 160f) / 480f, 0f, 1f));
                if (flareT > 0.02f)
                {
                    float halfFlareW = 72f * flareT;
                    RectangleF flareRect = new RectangleF(-halfFlareW, flareY, halfFlareW * 2f, 1.8f);
                    using var flareBrush = new LinearGradientBrush(
                        flareRect,
                        Color.FromArgb(ClampAlpha(textAlpha * 45f), 94, 234, 212),
                        Color.FromArgb(ClampAlpha(textAlpha * 45f), 94, 234, 212),
                        0f
                    );
                    flareBrush.InterpolationColors = new ColorBlend
                    {
                        Positions = new[] { 0f, 0.5f, 1f },
                        Colors = new[]
                        {
                            Color.FromArgb(ClampAlpha(textAlpha * 50f), 94, 234, 212),
                            Color.FromArgb(ClampAlpha(textAlpha * 235f), 94, 234, 212),
                            Color.FromArgb(ClampAlpha(textAlpha * 50f), 94, 234, 212)
                        }
                    };
                    g.FillRectangle(flareBrush, flareRect);

                    // Symmetrical diamond mechanical end-ticks
                    using var tickBrush = new SolidBrush(Color.FromArgb(ClampAlpha(textAlpha * 225f), 94, 234, 212));
                    float tickCy = flareY + 0.9f;
                    float tickOffset = halfFlareW + 5.5f;
                    foreach (float tx in new[] { -tickOffset, tickOffset })
                    {
                        PointF[] diamond =
                        {
                            new PointF(tx, tickCy - 2.4f),
                            new PointF(tx + 2.4f, tickCy),
                            new PointF(tx, tickCy + 2.4f),
                            new PointF(tx - 2.4f, tickCy)
                        };
                        g.FillPolygon(tickBrush, diamond);
                    }
                }

                DrawShadowedTextFont(
                    g,
                    "LABTECH ORDER PRINTING SYSTEM",
                    subFont,
                    Color.FromArgb(ClampAlpha(textAlpha * 240f), 226, 232, 240),
                    new RectangleF(-215f, subY, 430f, subLineH + 4f),
                    textAlpha
                );
            }
        }

        private static void DrawRadialGlow(Graphics g, RectangleF bounds, Color centerColor, Color midColor)
        {
            using var path = new GraphicsPath();
            path.AddEllipse(bounds);
            using var brush = new PathGradientBrush(path)
            {
                CenterPoint = new PointF(bounds.X + bounds.Width / 2f, bounds.Y + bounds.Height / 2f),
                InterpolationColors = new ColorBlend
                {
                    Positions = new[] { 0.0f, 0.55f, 1.0f },
                    Colors = new[] { Color.FromArgb(0, midColor), midColor, centerColor }
                }
            };
            g.FillPath(brush, path);
        }

        private static void DrawShadowedTextFont(
            Graphics g,
            string text,
            Font font,
            Color color,
            RectangleF layout,
            float alpha)
        {
            using var sf = CreateCenterFormat();
            using var softShadow = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 135f), 0, 0, 0));
            using var tightShadow = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 210f), 0, 0, 0));
            using var fg = new SolidBrush(color);

            RectangleF s1 = layout; s1.Offset(0f, 2.5f);
            RectangleF s2 = layout; s2.Offset(0f, 1.2f);
            RectangleF s3 = layout; s3.Offset(1.0f, 1.5f);
            RectangleF s4 = layout; s4.Offset(-1.0f, 1.5f);
            g.DrawString(text, font, softShadow, s1, sf);
            g.DrawString(text, font, softShadow, s3, sf);
            g.DrawString(text, font, softShadow, s4, sf);
            g.DrawString(text, font, tightShadow, s2, sf);
            g.DrawString(text, font, fg, layout, sf);
        }

        private static void DrawShadowedTextAt(
            Graphics g,
            string text,
            Font font,
            Color color,
            float x,
            float y,
            StringFormat fmt,
            float alpha)
        {
            using var softShadow = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 135f), 0, 0, 0));
            using var tightShadow = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 210f), 0, 0, 0));
            using var fg = new SolidBrush(color);

            g.DrawString(text, font, softShadow, new PointF(x, y + 2.5f), fmt);
            g.DrawString(text, font, softShadow, new PointF(x + 1.0f, y + 1.5f), fmt);
            g.DrawString(text, font, softShadow, new PointF(x - 1.0f, y + 1.5f), fmt);
            g.DrawString(text, font, tightShadow, new PointF(x, y + 1.2f), fmt);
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
            const float c1 = 1.45f;
            const float c3 = c1 + 1f;
            float inv = t - 1f;
            return 1f + c3 * inv * inv * inv + c1 * inv * inv;
        }

        private void ApplyLayeredBitmap(Bitmap bitmap, byte opacity)
        {
            IntPtr screenDc = GetDC(IntPtr.Zero);
            if (screenDc == IntPtr.Zero) return;

            IntPtr memDc = CreateCompatibleDC(screenDc);
            IntPtr hBitmap = IntPtr.Zero;
            IntPtr oldBitmap = IntPtr.Zero;

            try
            {
                hBitmap = bitmap.GetHbitmap(Color.FromArgb(0));
                oldBitmap = SelectObject(memDc, hBitmap);

                var size = new SIZE(bitmap.Width, bitmap.Height);
                var pointSource = new POINT(0, 0);
                var topPos = new POINT(Left, Top);
                var blend = new BLENDFUNCTION
                {
                    BlendOp = AC_SRC_OVER,
                    BlendFlags = 0,
                    SourceConstantAlpha = opacity,
                    AlphaFormat = AC_SRC_ALPHA
                };

                UpdateLayeredWindow(Handle, screenDc, ref topPos, ref size, memDc, ref pointSource, 0, ref blend, ULW_ALPHA);
            }
            finally
            {
                if (oldBitmap != IntPtr.Zero) SelectObject(memDc, oldBitmap);
                if (hBitmap != IntPtr.Zero) DeleteObject(hBitmap);
                if (memDc != IntPtr.Zero) DeleteDC(memDc);
                ReleaseDC(IntPtr.Zero, screenDc);
            }
        }
    }
}
