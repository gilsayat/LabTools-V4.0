using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace LabTools
{
    // ========================================================================
    // 1.5-SECOND SEAMLESS VECTOR TWO-STAGE SPLASH SCREEN (LabTools v4.0)
    // ========================================================================
    public class SplashForm : Form
    {
        private Bitmap? canvasBitmap;
        private System.Windows.Forms.Timer animTimer;
        private Stopwatch stopwatch = new Stopwatch();

        private const int StageDurationMs = 750;
        private const int TotalDurationMs = 1500;
        private const int FadeMs = 110;

        private static readonly Color[] SpectrumColors = new Color[]
        {
            Color.FromArgb(128, 130, 133),
            Color.FromArgb(0, 166, 206),
            Color.FromArgb(0, 118, 186),
            Color.FromArgb(0, 66, 138),
            Color.FromArgb(72, 176, 75),
            Color.FromArgb(244, 173, 51),
            Color.FromArgb(227, 27, 123)
        };

        public SplashForm()
        {
            this.FormBorderStyle = FormBorderStyle.None;
            this.StartPosition = FormStartPosition.CenterScreen;
            this.Size = new Size(640, 360);
            this.TopMost = true;
            this.ShowInTaskbar = false;

            canvasBitmap = new Bitmap(this.Width, this.Height, PixelFormat.Format32bppPArgb);

            animTimer = new System.Windows.Forms.Timer { Interval = 16 };
            animTimer.Tick += AnimTimer_Tick;
        }

        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams cp = base.CreateParams;
                cp.ExStyle |= 0x00080000; // WS_EX_LAYERED for per-pixel desktop alpha blending
                return cp;
            }
        }

        private void CloseSplash()
        {
            animTimer?.Stop();
            stopwatch.Stop();
            this.DialogResult = DialogResult.OK;
            this.Close();
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            stopwatch.Start();
            RenderLayeredWindow();
            animTimer.Start();
        }

        private void AnimTimer_Tick(object? sender, EventArgs e)
        {
            if (stopwatch.ElapsedMilliseconds >= TotalDurationMs)
            {
                CloseSplash();
                return;
            }
            RenderLayeredWindow();
        }

        private static GraphicsPath CreateRoundedPath(RectangleF rect, float radius)
        {
            float d = radius * 2f;
            var path = new GraphicsPath();
            path.AddArc(rect.X, rect.Y, d, d, 180, 90);
            path.AddArc(rect.Right - d, rect.Y, d, d, 270, 90);
            path.AddArc(rect.Right - d, rect.Bottom - d, d, d, 0, 90);
            path.AddArc(rect.X, rect.Bottom - d, d, d, 90, 90);
            path.CloseFigure();
            return path;
        }

        private static int ClampAlpha(float factor, int baseAlpha = 255)
        {
            return Math.Max(0, Math.Min(255, (int)Math.Round(baseAlpha * Math.Max(0f, Math.Min(1f, factor)))));
        }

        private void RenderLayeredWindow()
        {
            if (canvasBitmap == null) return;

            long elapsed = stopwatch.ElapsedMilliseconds;
            float progress = Math.Max(0f, Math.Min(1f, (float)elapsed / TotalDurationMs));

            // Master window envelope (smooth fade in & out, zero abrupt pop)
            float masterAlpha = 1f;
            if (elapsed < FadeMs)
                masterAlpha = (float)elapsed / FadeMs;
            else if (elapsed > TotalDurationMs - FadeMs)
                masterAlpha = Math.Max(0f, (float)(TotalDurationMs - elapsed) / FadeMs);

            // Stage 1 (Pixels Photolab) vs Stage 2 (LabTools v4.0) crossfade
            float stage1Alpha = 0f;
            float stage2Alpha = 0f;
            if (elapsed < StageDurationMs - 80)
            {
                stage1Alpha = 1f;
            }
            else if (elapsed < StageDurationMs + 80)
            {
                float blend = (float)(elapsed - (StageDurationMs - 80)) / 160f;
                stage1Alpha = 1f - blend;
                stage2Alpha = blend;
            }
            else
            {
                stage2Alpha = 1f;
            }

            using (Graphics g = Graphics.FromImage(canvasBitmap))
            {
                g.Clear(Color.FromArgb(0, 0, 0, 0));
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;

                RectangleF cardRect = new RectangleF(24, 24, this.Width - 48, this.Height - 48);

                // Soft multi-layer ambient shadow blended smoothly into desktop
                for (int i = 5; i >= 1; i--)
                {
                    float spread = i * 3.5f;
                    RectangleF shadowRect = new RectangleF(
                        cardRect.X - spread * 0.5f,
                        cardRect.Y + i * 1.6f,
                        cardRect.Width + spread,
                        cardRect.Height + spread * 0.7f);
                    using (var sp = CreateRoundedPath(shadowRect, 22f + i))
                    using (var sb = new SolidBrush(Color.FromArgb(ClampAlpha(masterAlpha, 18 - i * 2), 0, 0, 0)))
                    {
                        g.FillPath(sb, sp);
                    }
                }

                // Main seamless dark studio glass surface
                using (var cardPath = CreateRoundedPath(cardRect, 20f))
                using (var bgBrush = new LinearGradientBrush(
                    cardRect,
                    Color.FromArgb(ClampAlpha(masterAlpha, 248), 18, 20, 26),
                    Color.FromArgb(ClampAlpha(masterAlpha, 250), 28, 32, 41),
                    135f))
                {
                    g.FillPath(bgBrush, cardPath);

                    // Subtle cyan/blue ambient studio highlight at top-center
                    using (var glowPath = new GraphicsPath())
                    {
                        glowPath.AddEllipse(cardRect.X + 80, cardRect.Y - 120, cardRect.Width - 160, 240);
                        using (var pgb = new PathGradientBrush(glowPath))
                        {
                            pgb.CenterColor = Color.FromArgb(ClampAlpha(masterAlpha, 44), 38, 174, 245);
                            pgb.SurroundColors = new[] { Color.FromArgb(0, 38, 174, 245) };
                            g.SetClip(cardPath);
                            g.FillPath(pgb, glowPath);
                            g.ResetClip();
                        }
                    }

                    // Crisp 1px top-lit glass border
                    using (var borderPen = new Pen(Color.FromArgb(ClampAlpha(masterAlpha, 90), 130, 155, 185), 1.2f))
                    {
                        g.DrawPath(borderPen, cardPath);
                    }
                }

                // Top 7-color Pixels Photolab spectrum accent bar
                float barTotalW = 280f;
                float barX = (this.Width - barTotalW) / 2f;
                float barY = cardRect.Y + 34f;
                float segW = barTotalW / SpectrumColors.Length;
                for (int i = 0; i < SpectrumColors.Length; i++)
                {
                    Color c = SpectrumColors[i];
                    using (var b = new SolidBrush(Color.FromArgb(ClampAlpha(masterAlpha, 235), c.R, c.G, c.B)))
                    {
                        g.FillRectangle(b, barX + i * segW, barY, segW - 3f, 4.5f);
                    }
                }

                using (var centerFmt = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center })
                {
                    // STAGE 1: PIXELS PHOTOLAB
                    if (stage1Alpha > 0.01f)
                    {
                        float a1 = masterAlpha * stage1Alpha;
                        using (var titleFont = new Font("Segoe UI", 30f, FontStyle.Bold))
                        using (var subFont = new Font("Segoe UI", 10.5f, FontStyle.Bold))
                        using (var titleBrush = new SolidBrush(Color.FromArgb(ClampAlpha(a1, 250), 245, 248, 252)))
                        using (var subBrush = new SolidBrush(Color.FromArgb(ClampAlpha(a1, 195), 115, 218, 255)))
                        {
                            g.DrawString("pixels", titleFont, titleBrush, new RectangleF(cardRect.X, cardRect.Y + 92, cardRect.Width, 56), centerFmt);
                            g.DrawString("P H O T O L A B", subFont, subBrush, new RectangleF(cardRect.X, cardRect.Y + 148, cardRect.Width, 26), centerFmt);
                        }
                    }

                    // STAGE 2: LabTools v4.0
                    if (stage2Alpha > 0.01f)
                    {
                        float a2 = masterAlpha * stage2Alpha;
                        using (var brandFont = new Font("Segoe UI", 34f, FontStyle.Bold))
                        using (var verFont = new Font("Segoe UI", 13.5f, FontStyle.Bold))
                        using (var tagFont = new Font("Segoe UI", 9.5f, FontStyle.Regular))
                        using (var brandBrush = new SolidBrush(Color.FromArgb(ClampAlpha(a2, 252), 245, 248, 252)))
                        using (var verBrush = new SolidBrush(Color.FromArgb(ClampAlpha(a2, 250), 115, 218, 255)))
                        using (var tagBrush = new SolidBrush(Color.FromArgb(ClampAlpha(a2, 185), 174, 182, 196)))
                        {
                            SizeF brandSz = g.MeasureString("LabTools", brandFont);
                            SizeF verSz = g.MeasureString("v4.0", verFont);
                            float totalW = brandSz.Width + verSz.Width + 6f;
                            float startX = (this.Width - totalW) / 2f;
                            float textY = cardRect.Y + 96f;

                            g.DrawString("LabTools", brandFont, brandBrush, startX, textY);

                            RectangleF badgeRect = new RectangleF(startX + brandSz.Width + 4f, textY + 12f, verSz.Width + 10f, 30f);
                            using (var bp = CreateRoundedPath(badgeRect, 7f))
                            using (var bb = new SolidBrush(Color.FromArgb(ClampAlpha(a2, 48), 24, 132, 247)))
                            using (var bpen = new Pen(Color.FromArgb(ClampAlpha(a2, 165), 115, 218, 255), 1.2f))
                            {
                                g.FillPath(bb, bp);
                                g.DrawPath(bpen, bp);
                            }
                            g.DrawString("v4.0", verFont, verBrush, badgeRect, centerFmt);
                            g.DrawString("LABORATORY WORKFLOW AUTOMATION", tagFont, tagBrush, new RectangleF(cardRect.X, cardRect.Y + 162, cardRect.Width, 24), centerFmt);
                        }
                    }

                    // Smooth bottom loading track + credit
                    float trackW = 360f;
                    float trackX = (this.Width - trackW) / 2f;
                    float trackY = cardRect.Bottom - 62f;
                    using (var trackPath = CreateRoundedPath(new RectangleF(trackX, trackY, trackW, 5f), 2.5f))
                    using (var trackBg = new SolidBrush(Color.FromArgb(ClampAlpha(masterAlpha, 90), 74, 80, 92)))
                    {
                        g.FillPath(trackBg, trackPath);
                    }

                    float fillW = Math.Max(14f, trackW * progress);
                    using (var fillPath = CreateRoundedPath(new RectangleF(trackX, trackY, fillW, 5f), 2.5f))
                    using (var fillBrush = new LinearGradientBrush(
                        new RectangleF(trackX, trackY, trackW, 5f),
                        Color.FromArgb(ClampAlpha(masterAlpha, 255), 24, 132, 247),
                        Color.FromArgb(ClampAlpha(masterAlpha, 255), 16, 200, 178),
                        0f))
                    {
                        g.FillPath(fillBrush, fillPath);
                    }

                    using (var footFont = new Font("Segoe UI", 8.25f, FontStyle.Regular))
                    using (var footBrush = new SolidBrush(Color.FromArgb(ClampAlpha(masterAlpha, 150), 156, 164, 178)))
                    {
                        g.DrawString("Created by Gil  •  Pixels Photolab", footFont, footBrush, new RectangleF(cardRect.X, cardRect.Bottom - 40f, cardRect.Width, 22), centerFmt);
                    }
                }
            }

            SetBitmap(canvasBitmap);
        }

        protected override void OnPaintBackground(PaintEventArgs e) { }

        private void SetBitmap(Bitmap bitmap)
        {
            IntPtr screenDc = GetDC(IntPtr.Zero);
            IntPtr memDc = CreateCompatibleDC(screenDc);
            IntPtr hBitmap = IntPtr.Zero;
            IntPtr oldBitmap = IntPtr.Zero;

            try
            {
                hBitmap = bitmap.GetHbitmap(Color.FromArgb(0));
                oldBitmap = SelectObject(memDc, hBitmap);

                Size size = new Size(bitmap.Width, bitmap.Height);
                Point pointSource = new Point(0, 0);
                Point topPos = new Point(Left, Top);
                BLENDFUNCTION blend = new BLENDFUNCTION { BlendOp = 0, BlendFlags = 0, SourceConstantAlpha = 255, AlphaFormat = 1 };

                UpdateLayeredWindow(this.Handle, screenDc, ref topPos, ref size, memDc, ref pointSource, 0, ref blend, 2);
            }
            finally
            {
                ReleaseDC(IntPtr.Zero, screenDc);
                if (hBitmap != IntPtr.Zero)
                {
                    SelectObject(memDc, oldBitmap);
                    DeleteObject(hBitmap);
                }
                DeleteDC(memDc);
            }
        }

        [StructLayout(LayoutKind.Sequential, Pack = 1)]
        private struct BLENDFUNCTION { public byte BlendOp; public byte BlendFlags; public byte SourceConstantAlpha; public byte AlphaFormat; }

        [DllImport("user32.dll", ExactSpelling = true, SetLastError = true)]
        private static extern bool UpdateLayeredWindow(IntPtr hwnd, IntPtr hdcDst, ref Point pptDst, ref Size psize, IntPtr hdcSrc, ref Point pprSrc, int crKey, ref BLENDFUNCTION pblend, int dwFlags);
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

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            animTimer?.Dispose();
            canvasBitmap?.Dispose();
            base.OnFormClosed(e);
        }
    }

    // ========================================================================
    // HELP / OPERATOR GUIDE DIALOG WITH BLENDED DARK STUDIO CREDIT FOOTER
    // ========================================================================
    public class HelpForm : Form
    {
        private Bitmap? blendedPortrait;

        public HelpForm(Icon? appIcon)
        {
            bool dark = MainForm.IsDarkMode;
            Color bg = dark ? Color.FromArgb(38, 40, 44) : Color.FromArgb(242, 244, 248);
            Color cardBg = dark ? Color.FromArgb(50, 52, 58) : Color.FromArgb(255, 255, 255);
            Color border = dark ? Color.FromArgb(80, 84, 94) : Color.FromArgb(210, 214, 222);
            Color fg = dark ? Color.FromArgb(245, 246, 248) : Color.FromArgb(28, 30, 34);
            Color muted = dark ? Color.FromArgb(174, 180, 190) : Color.FromArgb(92, 98, 108);
            Color accent = dark ? Color.FromArgb(115, 218, 255) : Color.FromArgb(0, 112, 168);

            this.Text = MainForm.AppTitle + " — Operator Guide & Shortcuts";
            this.Size = new Size(660, 575);
            this.StartPosition = FormStartPosition.CenterParent;
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.MinimizeBox = false;
            this.BackColor = bg;
            if (appIcon != null) this.Icon = appIcon;

            Panel header = new Panel() { Location = new Point(0, 0), Size = new Size(644, 54), BackColor = dark ? Color.FromArgb(30, 32, 36) : Color.FromArgb(232, 236, 242) };
            Label lblHead = new Label()
            {
                Text = "LabTools v4.0 — Quick Operator Guide",
                Location = new Point(20, 10),
                AutoSize = true,
                Font = new Font("Segoe UI", 12f, FontStyle.Bold),
                ForeColor = fg
            };
            Label lblSub = new Label()
            {
                Text = "Everyday workflow tips, hotfolders, duplicate protection, and keyboard shortcuts",
                Location = new Point(20, 32),
                AutoSize = true,
                Font = new Font("Segoe UI", 8.5f),
                ForeColor = muted
            };
            header.Controls.Add(lblHead);
            header.Controls.Add(lblSub);
            this.Controls.Add(header);

            FlowLayoutPanel contentFlow = new FlowLayoutPanel()
            {
                Location = new Point(16, 64),
                Size = new Size(612, 370),
                AutoScroll = true,
                FlowDirection = FlowDirection.TopDown,
                WrapContents = false,
                BackColor = bg
            };

            var sections = new (string Title, string Body)[]
            {
                (
                    "1. SEARCH & PHOTO QUEUE",
                    "• Type a Cabin Number, 7–8 digit Order ID, or photo filename (comma-separated supported) and press Enter or click Find.\n" +
                    "• Starting a new Search or Check Order IDs automatically clears the previous task's queue, preview, seller, and cabin orders.\n" +
                    "• Drag-and-drop photos or folders straight into the queue, or import filenames from Excel/Clipboard."
                ),
                (
                    "2. PRINT DISPATCH & DUPLICATE PRINT GUARD",
                    "• Select Machine A–D (live Online/Offline check), confirm Cabin, Qty, Size, and Type (defaults to Manual Order), then click PRINT.\n" +
                    "• Duplicate Print Guard checks current voyage history and warns you before re-sending the same photo & size for a cabin.\n" +
                    "• Porthole, Mini Porthole, and Custom Borders automatically open the interactive zoom/pan Border Editor."
                ),
                (
                    "3. USB TRANSFER & CANVAS ORDER STUDIO",
                    "• Copy To USB copies checked files plus the Copyright Release straight to your USB drive with live 1%–100% progress.\n" +
                    "• Next Canvas No. auto-increments from your Printshop folder; HubApp Canvas Orders show live thumbnails—double-click to post."
                ),
                (
                    "4. VOYAGE ORDER HISTORY & MULTI-PC SYNC",
                    "• Open Voyage Order History to view totals per machine, update the current voyage code across all PCs, or Instant Reprint.\n" +
                    "• Double-click any row in Order History to open the photo preview gallery and load selected shots into the queue.\n" +
                    "• All office PCs automatically stay synced via the hidden master sync file in your Master Sync folder."
                ),
                (
                    "5. KEYBOARD SHORTCUTS",
                    "• Ctrl + F   Focus Search bar (cursor positioned at end)          • Ctrl + P   Dispatch Print Job\n" +
                    "• Ctrl + H   Open Voyage Order History                                 • F1           Open this Operator Guide"
                )
            };

            foreach (var sec in sections)
            {
                Panel card = new Panel()
                {
                    Width = 588,
                    Height = sec.Title.StartsWith("5.") ? 66 : 86,
                    Margin = new Padding(0, 0, 0, 8),
                    BackColor = cardBg
                };
                card.Paint += (s, e) =>
                {
                    using (var pen = new Pen(border, 1))
                        e.Graphics.DrawRectangle(pen, 0, 0, card.Width - 1, card.Height - 1);
                };

                Label lTitle = new Label()
                {
                    Text = sec.Title,
                    Location = new Point(12, 8),
                    Width = 564,
                    Height = 18,
                    Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                    ForeColor = accent
                };
                Label lBody = new Label()
                {
                    Text = sec.Body,
                    Location = new Point(12, 27),
                    Width = 564,
                    Height = card.Height - 32,
                    Font = new Font("Segoe UI", 8.5f, FontStyle.Regular),
                    ForeColor = fg
                };
                card.Controls.Add(lTitle);
                card.Controls.Add(lBody);
                contentFlow.Controls.Add(card);
            }
            this.Controls.Add(contentFlow);

            // Always-dark #0B0C0F Studio Credit Footer (consistent in BOTH Dark & Light themes)
            Color footerDark = Color.FromArgb(11, 12, 15);
            Panel footer = new Panel()
            {
                Location = new Point(0, 444),
                Size = new Size(644, 96),
                BackColor = footerDark
            };
            footer.Paint += (s, e) =>
            {
                using (var pen = new Pen(Color.FromArgb(42, 46, 56), 1))
                    e.Graphics.DrawLine(pen, 0, 0, footer.Width, 0);
            };

            blendedPortrait = BuildFeatheredPortrait(footerDark, 82);
            PictureBox picCreator = new PictureBox()
            {
                Location = new Point(22, 7),
                Size = new Size(82, 82),
                BackColor = footerDark,
                SizeMode = PictureBoxSizeMode.CenterImage,
                Image = blendedPortrait
            };

            Label lblCreated = new Label()
            {
                Text = "Created by Gil",
                Location = new Point(116, 22),
                AutoSize = true,
                BackColor = footerDark,
                ForeColor = Color.FromArgb(245, 247, 252),
                Font = new Font("Segoe UI", 12.5f, FontStyle.Bold)
            };

            Label lblCreditsSub = new Label()
            {
                Text = "LabTools v4.0  •  Pixels Photolab Workflow Automation",
                Location = new Point(117, 48),
                AutoSize = true,
                BackColor = footerDark,
                ForeColor = Color.FromArgb(148, 156, 170),
                Font = new Font("Segoe UI", 8.75f, FontStyle.Regular)
            };

            Button btnClose = new Button()
            {
                Text = "Close",
                Location = new Point(526, 31),
                Width = 96,
                Height = 34,
                BackColor = Color.FromArgb(38, 42, 52),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnClose.FlatAppearance.BorderColor = Color.FromArgb(72, 78, 92);
            btnClose.FlatAppearance.BorderSize = 1;
            btnClose.Click += (s, e) => this.Close();

            footer.Controls.Add(picCreator);
            footer.Controls.Add(lblCreated);
            footer.Controls.Add(lblCreditsSub);
            footer.Controls.Add(btnClose);
            this.Controls.Add(footer);
        }

        private static Bitmap? BuildFeatheredPortrait(Color bgColor, int size)
        {
            try
            {
                var asm = System.Reflection.Assembly.GetExecutingAssembly();
                using var stream = asm.GetManifestResourceStream("LabTools.gil_portrait.jpg");
                if (stream == null) return null;

                using var srcImg = new Bitmap(stream);
                // Crop a clean square anchored near top-center so head/face is framed properly
                int cropSide = Math.Min(srcImg.Width, srcImg.Height);
                int cropX = (srcImg.Width - cropSide) / 2;
                int cropY = Math.Max(0, (int)((srcImg.Height - cropSide) * 0.12));

                Bitmap scaled = new Bitmap(size, size, PixelFormat.Format32bppArgb);
                using (Graphics g = Graphics.FromImage(scaled))
                {
                    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    g.SmoothingMode = SmoothingMode.HighQuality;
                    g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    g.DrawImage(srcImg, new Rectangle(0, 0, size, size), new Rectangle(cropX, cropY, cropSide, cropSide), GraphicsUnit.Pixel);
                }

                // Smooth radial + edge feather directly into footerDark (#0B0C0F) for seamless blending
                Rectangle rect = new Rectangle(0, 0, size, size);
                BitmapData data = scaled.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
                try
                {
                    int byteCount = Math.Abs(data.Stride) * size;
                    byte[] pixels = new byte[byteCount];
                    Marshal.Copy(data.Scan0, pixels, 0, byteCount);

                    float cx = size / 2f;
                    float cy = size / 2f;
                    float maxR = size / 2f;

                    for (int y = 0; y < size; y++)
                    {
                        int rowOffset = y * data.Stride;
                        for (int x = 0; x < size; x++)
                        {
                            float dx = (x - cx) / maxR;
                            float dy = (y - cy) / maxR;
                            float dist = (float)Math.Sqrt(dx * dx + dy * dy);

                            // Keep inner 56% crisp, smoothly feather outer 44% into #0B0C0F
                            float keep = 1f;
                            if (dist >= 1f) keep = 0f;
                            else if (dist > 0.56f)
                            {
                                float t = (dist - 0.56f) / 0.44f;
                                keep = 1f - (t * t * (3f - 2f * t)); // smoothstep
                            }

                            int idx = rowOffset + x * 4;
                            byte b = pixels[idx];
                            byte gVal = pixels[idx + 1];
                            byte r = pixels[idx + 2];

                            pixels[idx] = (byte)Math.Round(b * keep + bgColor.B * (1f - keep));
                            pixels[idx + 1] = (byte)Math.Round(gVal * keep + bgColor.G * (1f - keep));
                            pixels[idx + 2] = (byte)Math.Round(r * keep + bgColor.R * (1f - keep));
                            pixels[idx + 3] = 255;
                        }
                    }

                    Marshal.Copy(pixels, 0, data.Scan0, byteCount);
                }
                finally
                {
                    scaled.UnlockBits(data);
                }

                return scaled;
            }
            catch
            {
                return null;
            }
        }

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            blendedPortrait?.Dispose();
            base.OnFormClosed(e);
        }
    }
}
