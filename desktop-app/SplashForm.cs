using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace LabTools
{
    /// <summary>
    /// Instant, borderless, per-pixel transparent floating logo splash window.
    /// Uses Win32 WS_EX_LAYERED + UpdateLayeredWindow so ONLY the glowing logo badge,
    /// camera viewfinder focus-lock brackets, aperture flash ring, diagonal light sweep,
    /// and drop-shadowed typography float cleanly over the Windows desktop — zero black box,
    /// zero card frame, and zero full-window backdrop while WebView2 initializes invisibly.
    /// </summary>
    public sealed class SplashForm : Form
    {
        private const int LogicalWidth = 440;
        private const int LogicalHeight = 290;

        private const int StageSwitchMs = 1080;
        private const int CrossfadeMs = 240;
        private const int MinDisplayMs = 2420;
        private const int MaxWaitMs = 7000;
        private const int FadeOutDurationMs = 220;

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

        public event Action? ReadyToRevealMain;

        public SplashForm()
        {
            FormBorderStyle = FormBorderStyle.None;
            AutoScaleMode = AutoScaleMode.None;
            StartPosition = FormStartPosition.Manual;
            ShowInTaskbar = false;
            TopMost = true;
            DoubleBuffered = true;
            Cursor = Cursors.Hand;

            ApplyDpiBounds();

            MouseDown += (_, _) =>
            {
                _skipRequested = true;
                TryTriggerReveal();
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
            _dpiScale = Math.Max(1.0f, DeviceDpi / 96.0f);
            _pixelWidth = Math.Max(240, (int)Math.Round(LogicalWidth * _dpiScale));
            _pixelHeight = Math.Max(180, (int)Math.Round(LogicalHeight * _dpiScale));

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
                float fadeT = Math.Clamp((elapsed - _fadeOutStartMs) / (float)FadeOutDurationMs, 0f, 1f);
                float masterAlpha = 1f - EaseOutCubic(fadeT);
                RenderCurrentFrame(elapsed, masterAlpha);
                if (fadeT >= 1f)
                {
                    _frameTimer.Stop();
                    Close();
                }
                return;
            }

            float entryT = Math.Clamp(elapsed / 220f, 0f, 1f);
            float masterIn = EaseOutCubic(entryT);
            RenderCurrentFrame(elapsed, masterIn);

            TryTriggerReveal();
        }

        private void TryTriggerReveal()
        {
            if (_revealFired) return;
            long elapsed = _clock.ElapsedMilliseconds;

            bool readyNormally = _appReady && (elapsed >= MinDisplayMs || (_skipRequested && elapsed >= 180));
            bool timedOut = elapsed >= MaxWaitMs;

            if (readyNormally || timedOut)
            {
                _revealFired = true;
                ReadyToRevealMain?.Invoke();
            }
        }

        private void RenderCurrentFrame(long elapsedMs, float masterOpacity)
        {
            if (IsDisposed || !IsHandleCreated) return;

            using var bmp = new Bitmap(_pixelWidth, _pixelHeight, PixelFormat.Format32bppPArgb);
            using (Graphics g = Graphics.FromImage(bmp))
            {
                g.Clear(Color.Transparent);
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.CompositingQuality = CompositingQuality.HighQuality;
                g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
                g.ScaleTransform(_dpiScale, _dpiScale);

                float crossT = Math.Clamp((elapsedMs - StageSwitchMs) / (float)CrossfadeMs, 0f, 1f);
                float s1Alpha = 1f - EaseInOutCubic(crossT);
                float s2Alpha = EaseInOutCubic(crossT);

                // Expanding optical aperture ring flash right across the Stage 1 -> Stage 2 morph
                float pulseT = (elapsedMs - (StageSwitchMs - 80)) / 520f;
                if (pulseT > 0f && pulseT < 1f)
                {
                    DrawAperturePulse(g, pulseT);
                }

                if (s1Alpha > 0.01f)
                {
                    float snapT = Math.Clamp(elapsedMs / 420f, 0f, 1f);
                    float scale = (0.85f + 0.15f * EaseOutBack(snapT)) * (1.0f - 0.05f * crossT);
                    DrawStage1Pixels(g, elapsedMs, s1Alpha, scale);
                }

                if (s2Alpha > 0.01f)
                {
                    long s2Elapsed = Math.Max(0, elapsedMs - StageSwitchMs);
                    float snapT = Math.Clamp(s2Elapsed / 420f, 0f, 1f);
                    float scale = 0.88f + 0.12f * EaseOutBack(snapT);
                    DrawStage2LabTools(g, s2Elapsed, s2Alpha, scale);
                }
            }

            ApplyLayeredBitmap(bmp, (byte)Math.Clamp((int)Math.Round(masterOpacity * 255f), 0, 255));
        }

        private static void DrawAperturePulse(Graphics g, float t)
        {
            GraphicsState state = g.Save();
            try
            {
                float cx = LogicalWidth / 2f;
                float cy = LogicalHeight / 2f - 40f;
                float eased = EaseOutCubic(t);
                float radius = 44f + eased * 68f;
                float alpha = (t < 0.28f ? t / 0.28f : 1f - (t - 0.28f) / 0.72f);
                alpha = Math.Clamp(alpha, 0f, 1f);

                RectangleF ringRect = new RectangleF(cx - radius, cy - radius, radius * 2f, radius * 2f);
                using (var outerGlow = new Pen(Color.FromArgb(ClampAlpha(alpha * 95f), 217, 70, 239), 7f))
                using (var coreRing = new Pen(Color.FromArgb(ClampAlpha(alpha * 220f), 125, 211, 252), 2.2f))
                {
                    g.DrawEllipse(outerGlow, ringRect);
                    g.DrawEllipse(coreRing, ringRect);
                }
            }
            finally
            {
                g.Restore(state);
            }
        }

        private static void DrawFocusBrackets(Graphics g, long stageElapsedMs, float alpha, Color accentColor)
        {
            float lockT = Math.Clamp(stageElapsedMs / 460f, 0f, 1f);
            float spread = (1f - EaseOutBack(lockT)) * 24f;
            float bracketAlpha = alpha * Math.Clamp(stageElapsedMs / 180f, 0f, 1f);
            if (bracketAlpha <= 0.01f) return;

            // Brief bright autofocus lock flash around 340-520ms
            float flashBoost = 0f;
            if (stageElapsedMs >= 300 && stageElapsedMs <= 560)
            {
                float ft = (stageElapsedMs - 300f) / 260f;
                flashBoost = (float)Math.Sin(ft * Math.PI);
            }

            float half = 71f + spread;
            float topY = -35f - half;
            float botY = -35f + half;
            float leftX = -half;
            float rightX = half;
            float arm = 17f;

            using var glowPen = new Pen(
                Color.FromArgb(ClampAlpha(bracketAlpha * (85f + flashBoost * 95f)), accentColor),
                4.8f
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

            // Top-Left, Top-Right, Bottom-Left, Bottom-Right camera AF brackets
            StrokeCorner(new PointF(leftX, topY + arm), new PointF(leftX, topY), new PointF(leftX + arm, topY));
            StrokeCorner(new PointF(rightX - arm, topY), new PointF(rightX, topY), new PointF(rightX, topY + arm));
            StrokeCorner(new PointF(leftX, botY - arm), new PointF(leftX, botY), new PointF(leftX + arm, botY));
            StrokeCorner(new PointF(rightX - arm, botY), new PointF(rightX, botY), new PointF(rightX, botY - arm));
        }

        private static void DrawDiagonalSheen(Graphics g, GraphicsPath clipPath, RectangleF innerRect, long stageElapsedMs, float alpha)
        {
            const float sweepStart = 280f;
            const float sweepDuration = 720f;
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
                float cy = LogicalHeight / 2f - 4f;
                g.TranslateTransform(cx, cy);

                // Camera viewfinder focus-lock brackets around badge
                DrawFocusBrackets(g, elapsedMs, alpha, Color.FromArgb(125, 211, 252));

                GraphicsState badgeState = g.Save();
                try
                {
                    g.TranslateTransform(0f, -35f);
                    g.ScaleTransform(scale, scale);
                    g.TranslateTransform(0f, 35f);

                    // Soft radial ambient glow behind squircle
                    DrawRadialGlow(
                        g,
                        new RectangleF(-102f, -137f, 204f, 204f),
                        Color.FromArgb(ClampAlpha(alpha * 118f), 56, 189, 248),
                        Color.FromArgb(ClampAlpha(alpha * 56f), 236, 72, 153)
                    );

                    // Drop shadow under squircle
                    RectangleF shadowRect = new RectangleF(-58f, -84f, 116f, 116f);
                    using (GraphicsPath shadowPath = CreateRoundedRect(shadowRect, 26f))
                    using (var shadowBrush = new PathGradientBrush(shadowPath))
                    {
                        shadowBrush.CenterColor = Color.FromArgb(ClampAlpha(alpha * 140f), 0, 0, 0);
                        shadowBrush.SurroundColors = new[] { Color.FromArgb(0, 0, 0, 0) };
                        g.FillPath(shadowBrush, shadowPath);
                    }

                    // Spectrum gradient rim squircle (112x112 centered at y=-35)
                    RectangleF outerRect = new RectangleF(-56f, -91f, 112f, 112f);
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
                    RectangleF innerRect = new RectangleF(-53.4f, -88.4f, 106.8f, 106.8f);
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

                        // "pixels" wordmark inside squircle
                        using (var pixelsFont = new Font("Segoe UI", 21.5f, FontStyle.Bold, GraphicsUnit.Point))
                        using (var whiteBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 255f), 255, 255, 255)))
                        using (var sf = CreateCenterFormat())
                        {
                            g.DrawString("pixels", pixelsFont, whiteBrush, new RectangleF(-52f, -74f, 104f, 36f), sf);
                        }

                        // 6-color photographic spectrum bar sweeping left-to-right
                        float barSweep = EaseOutCubic(Math.Clamp((elapsedMs - 110f) / 420f, 0f, 1f));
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
                        float barY = -31f;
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

                        // "LAB TECHNICIAN" caption inside squircle
                        using (var subIconFont = new Font("Segoe UI", 6.2f, FontStyle.Bold, GraphicsUnit.Point))
                        using (var subIconBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 235f), 203, 213, 225)))
                        using (var sf = CreateCenterFormat())
                        {
                            g.DrawString("LAB TECHNICIAN", subIconFont, subIconBrush, new RectangleF(-50f, -19f, 100f, 18f), sf);
                        }

                        // Diagonal glossy specular light sweep across the squircle
                        DrawDiagonalSheen(g, innerPath, innerRect, elapsedMs, alpha);
                    }
                }
                finally
                {
                    g.Restore(badgeState);
                }

                // Floating drop-shadowed typography gliding gently upward
                float textT = EaseOutCubic(Math.Clamp((elapsedMs - 90f) / 380f, 0f, 1f));
                float textDy = (1f - textT) * 10f;
                float textAlpha = alpha * textT;

                if (textAlpha > 0.01f)
                {
                    DrawShadowedText(
                        g,
                        "Created by Gil",
                        "Segoe UI",
                        19f,
                        FontStyle.Bold,
                        Color.FromArgb(ClampAlpha(textAlpha * 255f), 255, 255, 255),
                        new RectangleF(-195f, 44f + textDy, 390f, 34f),
                        textAlpha
                    );

                    DrawShadowedText(
                        g,
                        "Inspired by Hassan / MTP",
                        "Segoe UI",
                        10.5f,
                        FontStyle.Bold,
                        Color.FromArgb(ClampAlpha(textAlpha * 240f), 226, 232, 240),
                        new RectangleF(-195f, 78f + textDy, 390f, 24f),
                        textAlpha
                    );
                }
            }
            finally
            {
                g.Restore(state);
            }
        }

        private static void DrawStage2LabTools(Graphics g, long stageElapsedMs, float alpha, float scale)
        {
            GraphicsState state = g.Save();
            try
            {
                float cx = LogicalWidth / 2f;
                float cy = LogicalHeight / 2f - 4f;
                g.TranslateTransform(cx, cy);

                // Re-locking magenta-violet camera viewfinder brackets
                DrawFocusBrackets(g, stageElapsedMs, alpha, Color.FromArgb(232, 121, 249));

                GraphicsState badgeState = g.Save();
                try
                {
                    g.TranslateTransform(0f, -35f);
                    g.ScaleTransform(scale, scale);
                    g.TranslateTransform(0f, 35f);

                    // Soft magenta-violet-cyan ambient glow behind squircle
                    DrawRadialGlow(
                        g,
                        new RectangleF(-106f, -139f, 212f, 212f),
                        Color.FromArgb(ClampAlpha(alpha * 128f), 217, 70, 239),
                        Color.FromArgb(ClampAlpha(alpha * 62f), 34, 211, 238)
                    );

                    // Drop shadow under squircle
                    RectangleF shadowRect = new RectangleF(-58f, -84f, 116f, 116f);
                    using (GraphicsPath shadowPath = CreateRoundedRect(shadowRect, 26f))
                    using (var shadowBrush = new PathGradientBrush(shadowPath))
                    {
                        shadowBrush.CenterColor = Color.FromArgb(ClampAlpha(alpha * 145f), 0, 0, 0);
                        shadowBrush.SurroundColors = new[] { Color.FromArgb(0, 0, 0, 0) };
                        g.FillPath(shadowBrush, shadowPath);
                    }

                    // Gradient rim squircle (112x112 centered at y=-35)
                    RectangleF outerRect = new RectangleF(-56f, -91f, 112f, 112f);
                    using (GraphicsPath outerPath = CreateRoundedRect(outerRect, 25f))
                    using (var rimBrush = new LinearGradientBrush(
                        outerRect,
                        Color.FromArgb(ClampAlpha(alpha * 255f), 244, 63, 94),
                        Color.FromArgb(ClampAlpha(alpha * 255f), 34, 211, 238),
                        45f))
                    {
                        rimBrush.InterpolationColors = new ColorBlend
                        {
                            Positions = new[] { 0.0f, 0.45f, 1.0f },
                            Colors = new[]
                            {
                                Color.FromArgb(ClampAlpha(alpha * 255f), 244, 63, 94),
                                Color.FromArgb(ClampAlpha(alpha * 255f), 217, 70, 239),
                                Color.FromArgb(ClampAlpha(alpha * 255f), 34, 211, 238)
                            }
                        };
                        g.FillPath(rimBrush, outerPath);
                    }

                    // Deep plum-to-midnight inner squircle
                    RectangleF innerRect = new RectangleF(-53.4f, -88.4f, 106.8f, 106.8f);
                    using (GraphicsPath innerPath = CreateRoundedRect(innerRect, 22.5f))
                    {
                        using (var innerBrush = new LinearGradientBrush(
                            innerRect,
                            Color.FromArgb(ClampAlpha(alpha * 255f), 59, 18, 70),
                            Color.FromArgb(ClampAlpha(alpha * 255f), 16, 22, 36),
                            135f))
                        {
                            g.FillPath(innerBrush, innerPath);
                        }

                        // Bold "Lt" monogram
                        using (var ltFont = new Font("Segoe UI", 37f, FontStyle.Bold, GraphicsUnit.Point))
                        using (var whiteBrush = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 255f), 255, 255, 255)))
                        using (var sf = CreateCenterFormat())
                        {
                            g.DrawString("Lt", ltFont, whiteBrush, new RectangleF(-54f, -83f, 108f, 96f), sf);
                        }

                        // Second diagonal glossy specular light sweep across Lt squircle
                        DrawDiagonalSheen(g, innerPath, innerRect, stageElapsedMs, alpha);
                    }
                }
                finally
                {
                    g.Restore(badgeState);
                }

                // Floating "Lab Tools v4.1" + caption gliding gently upward
                float textT = EaseOutCubic(Math.Clamp((stageElapsedMs - 80f) / 380f, 0f, 1f));
                float textDy = (1f - textT) * 10f;
                float textAlpha = alpha * textT;

                if (textAlpha > 0.01f)
                {
                    using (var titleFont = new Font("Segoe UI", 21f, FontStyle.Bold, GraphicsUnit.Point))
                    using (var verFont = new Font("Segoe UI", 11.5f, FontStyle.Bold, GraphicsUnit.Point))
                    {
                        SizeF titleSize = g.MeasureString("Lab Tools", titleFont, PointF.Empty, StringFormat.GenericTypographic);
                        SizeF verSize = g.MeasureString("v4.1", verFont, PointF.Empty, StringFormat.GenericTypographic);
                        float gap = 6f;
                        float totalW = titleSize.Width + gap + verSize.Width;
                        float startX = -totalW / 2f;
                        float titleY = 43f + textDy;
                        float verY = titleY + (titleSize.Height - verSize.Height) - 3f;

                        DrawShadowedTextAt(
                            g,
                            "Lab Tools",
                            titleFont,
                            Color.FromArgb(ClampAlpha(textAlpha * 255f), 255, 255, 255),
                            startX,
                            titleY,
                            textAlpha
                        );
                        DrawShadowedTextAt(
                            g,
                            "v4.1",
                            verFont,
                            Color.FromArgb(ClampAlpha(textAlpha * 255f), 125, 211, 252),
                            startX + titleSize.Width + gap,
                            verY,
                            textAlpha
                        );
                    }

                    DrawShadowedText(
                        g,
                        "LABTECH ORDER PRINTING SYSTEM",
                        "Segoe UI",
                        8.5f,
                        FontStyle.Bold,
                        Color.FromArgb(ClampAlpha(textAlpha * 240f), 226, 232, 240),
                        new RectangleF(-195f, 80f + textDy, 390f, 22f),
                        textAlpha
                    );
                }
            }
            finally
            {
                g.Restore(state);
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

        private static void DrawShadowedText(
            Graphics g,
            string text,
            string fontFamily,
            float sizePt,
            FontStyle style,
            Color color,
            RectangleF layout,
            float alpha)
        {
            using var font = new Font(fontFamily, sizePt, style, GraphicsUnit.Point);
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
            float alpha)
        {
            using var softShadow = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 135f), 0, 0, 0));
            using var tightShadow = new SolidBrush(Color.FromArgb(ClampAlpha(alpha * 210f), 0, 0, 0));
            using var fg = new SolidBrush(color);

            g.DrawString(text, font, softShadow, new PointF(x, y + 2.5f), StringFormat.GenericTypographic);
            g.DrawString(text, font, softShadow, new PointF(x + 1.0f, y + 1.5f), StringFormat.GenericTypographic);
            g.DrawString(text, font, softShadow, new PointF(x - 1.0f, y + 1.5f), StringFormat.GenericTypographic);
            g.DrawString(text, font, tightShadow, new PointF(x, y + 1.2f), StringFormat.GenericTypographic);
            g.DrawString(text, font, fg, new PointF(x, y), StringFormat.GenericTypographic);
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

        private static int ClampAlpha(float value) => Math.Clamp((int)Math.Round(value), 0, 255);

        private static float EaseOutCubic(float t)
        {
            float inv = 1f - Math.Clamp(t, 0f, 1f);
            return 1f - inv * inv * inv;
        }

        private static float EaseInOutCubic(float t)
        {
            t = Math.Clamp(t, 0f, 1f);
            return t < 0.5f ? 4f * t * t * t : 1f - (float)Math.Pow(-2f * t + 2f, 3) / 2f;
        }

        private static float EaseOutBack(float t)
        {
            t = Math.Clamp(t, 0f, 1f);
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
