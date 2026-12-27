using System;
using System.Buffers;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace LabTools
{
    public sealed class LabWebViewForm : Form
    {
        private const string VirtualOrigin = "https://labtools.local";
        private const int TargetLogicalWidth = 980;
        private const int TargetLogicalHeight = 800;
        private const int WM_NCLBUTTONDOWN = 0xA1;
        private const int WM_DPICHANGED = 0x02E0;
        private const int WM_DEVICECHANGE = 0x0219;
        private const int DBT_DEVICEARRIVAL = 0x8000;
        private const int DBT_DEVTYP_VOLUME = 0x00000002;
        private const ushort DBTF_NET = 0x0002;
        private const int HTCAPTION = 0x2;
        private const int DWMWA_USE_IMMERSIVE_DARK_MODE = 20;
        private const int DWMWA_WINDOW_CORNER_PREFERENCE = 33;
        private const int DWMWA_BORDER_COLOR = 34;
        private const int DWMWCP_ROUND = 2;
        private const int CS_DROPSHADOW = 0x00020000;

        [StructLayout(LayoutKind.Sequential)]
        private struct DEV_BROADCAST_HDR
        {
            public uint dbch_size;
            public uint dbch_devicetype;
            public uint dbch_reserved;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct DEV_BROADCAST_VOLUME
        {
            public uint dbcv_size;
            public uint dbcv_devicetype;
            public uint dbcv_reserved;
            public uint dbcv_unitmask;
            public ushort dbcv_flags;
        }

        [DllImport("user32.dll")]
        private static extern bool ReleaseCapture();

        [DllImport("user32.dll")]
        private static extern IntPtr SendMessage(IntPtr hWnd, int msg, int wParam, int lParam);

        [DllImport("dwmapi.dll", PreserveSig = true)]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        private static readonly JsonSerializerOptions JsonOptions = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true
        };

        private readonly Dictionary<string, string> _embeddedAssets = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        private readonly WebView2 _webView;
        private AppConfig _config;
        private bool _isDisposing;

        private FileSystemWatcher? _masterSyncWatcher;
        private FileSystemWatcher? _downloadsWatcher;
        private FileSystemWatcher? _printshopWatcher;
        private FileSystemWatcher? _hubCanvasWatcher;
        private FileSystemWatcher? _ordersIndexWatcher;
        private FileSystemWatcher? _incomingOrdersWatcher;
        private System.Threading.Timer? _masterReloadDebounce;
        private System.Threading.Timer? _hubRefreshDebounce;
        private System.Threading.Timer? _canvasRefreshDebounce;
        private System.Threading.Timer? _incomingPollTimer;
        private System.Threading.Timer? _incomingSaveDebounce;
        private DateTime _lastSelfConfigWriteUtc = DateTime.MinValue;
        private readonly object _searchCtsLock = new object();
        private readonly object _watcherLock = new object();
        private readonly object _canvasSnapshotLock = new object();
        private System.Threading.Timer? _canvasFocusDebounce;
        private string _lastPrintshopSnapshot = "";
        private int _lastPublishedNextCanvasNumber = -1;
        private string _lastHubCanvasSnapshot = "";
        private int _canvasFocusRefreshBusy;
        private CancellationTokenSource? _searchCts;
        private double _desiredZoomFactor = 1.0;
        private bool _appReadySignaled;
        private bool _revealed;
        private System.Windows.Forms.Timer? _revealFadeTimer;
        private System.Windows.Forms.Timer? _navFallbackTimer;

        // Exact v3.92 Zero-Rescan In-Memory Order Index + Disk Cache state
        private sealed class OrderIndexEntry
        {
            public long LastWriteUtcTicks;
            public DateTime OrderDate;
            public string Cabin = "";
            public string OrderId = "";
            public string FullPath = "";
        }

        private sealed class CapturedIncomingOrder
        {
            public string OrderId { get; set; } = "";
            public string Cabin { get; set; } = "";
            public string PrintSize { get; set; } = "";
            public string PrintName { get; set; } = "";
            public string OrderType { get; set; } = "Package";
            public int Qty { get; set; } = 1;
            public List<string> FilePaths { get; set; } = new List<string>();
            public string SourcePath { get; set; } = "";
            public long CapturedUtcTicks { get; set; }
            public string Voyage { get; set; } = "";
        }

        private readonly ConcurrentDictionary<string, OrderIndexEntry> _orderCabinIndex =
            new ConcurrentDictionary<string, OrderIndexEntry>(StringComparer.OrdinalIgnoreCase);
        private readonly ConcurrentDictionary<string, CabinOrderInfo> _parsedOrderDetailsCache =
            new ConcurrentDictionary<string, CabinOrderInfo>(StringComparer.OrdinalIgnoreCase);
        private readonly ConcurrentDictionary<string, CapturedIncomingOrder> _incomingOrdersById =
            new ConcurrentDictionary<string, CapturedIncomingOrder>(StringComparer.OrdinalIgnoreCase);
        private readonly ConcurrentDictionary<string, long> _incomingRecentSeenTicks =
            new ConcurrentDictionary<string, long>(StringComparer.OrdinalIgnoreCase);
        private volatile bool _isOrderIndexLoadedFromDisk;
        private volatile bool _isIncomingCacheLoaded;
        private volatile bool _hasCompletedSessionOrderScan;
        private long _lastSharedIncomingWriteTicks;
        private int _incomingPollBusy;
        private long _incomingOfflineUntilUtcTicks;
        private string _indexedOrdersRootPath = "";
        private string _indexedCruiseVoyage = "";
        private readonly SemaphoreSlim _orderScanSemaphore = new SemaphoreSlim(1, 1);
        private readonly object _incomingDiskLock = new object();
        private readonly ConcurrentDictionary<string, string> _photoPathCache =
            new ConcurrentDictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        private readonly object _photoScanLock = new object();
        private long _lastPhotoFullScanUtcTicks;
        private long _lastCanvasFocusRefreshUtcTicks;
        private const int MaxPhotoPathCacheEntries = 25000;
        private const int MaxParsedOrderCacheEntries = 1500;

        // Bounded multi-core semaphore for GDI+ thumbnail decodes so concurrent grid loads never spike RAM
        private readonly SemaphoreSlim _thumbDecodeSemaphore =
            new SemaphoreSlim(Math.Max(2, Math.Min(Environment.ProcessorCount, 4)));

        // Bounded in-memory LRU cache for tiny resized JPEG thumbnails (?thumb=1)
        private const int MaxThumbCacheEntries = 120;
        private const int ThumbMaxDimensionPx = 240;
        private sealed class ThumbCacheEntry
        {
            public string Key = "";
            public byte[] Data = Array.Empty<byte>();
        }
        private readonly object _thumbCacheLock = new object();
        private readonly Dictionary<string, LinkedListNode<ThumbCacheEntry>> _thumbCacheMap =
            new Dictionary<string, LinkedListNode<ThumbCacheEntry>>(StringComparer.OrdinalIgnoreCase);
        private readonly LinkedList<ThumbCacheEntry> _thumbCacheLru = new LinkedList<ThumbCacheEntry>();
        private static readonly ImageCodecInfo? JpegCodecInfo =
            ImageCodecInfo.GetImageEncoders().FirstOrDefault(c => string.Equals(c.MimeType, "image/jpeg", StringComparison.OrdinalIgnoreCase));

        public event Action? AppReady;
        public event Action? StartupFailed;

        public LabWebViewForm(bool startHiddenForSplash = false)
        {
            _config = AppConfig.Load();
            IndexEmbeddedAssets();

            Color bootBg = _config.IsDarkModePreference
                ? Color.FromArgb(0x1D, 0x1F, 0x24)
                : Color.FromArgb(0xF1, 0xF5, 0xF9);

            Text = MainForm.AppTitle;
            FormBorderStyle = FormBorderStyle.None;
            AutoScaleMode = AutoScaleMode.None;
            StartPosition = FormStartPosition.Manual;
            BackColor = bootBg;
            DoubleBuffered = true;

            if (startHiddenForSplash)
            {
                Opacity = 0.0;
            }
            else
            {
                _revealed = true;
            }

            TryLoadEmbeddedIcon();
            ApplyDpiWindowSizing(centerOnScreen: true);

            _webView = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = bootBg
            };
            Controls.Add(_webView);

            DpiChanged += (_, _) => ApplyDpiWindowSizing(centerOnScreen: false);
            Activated += (_, _) => TriggerCanvasFocusRefresh();
            Load += async (_, _) =>
            {
                ApplyDpiWindowSizing(centerOnScreen: true);
                await InitializeWebViewAsync();
            };
            FormClosing += (s, args) =>
            {
                _isDisposing = true;
                bool hadPendingIncomingSave;
                lock (_watcherLock)
                {
                    hadPendingIncomingSave = _incomingSaveDebounce != null;
                }
                _revealFadeTimer?.Stop();
                _revealFadeTimer?.Dispose();
                _navFallbackTimer?.Stop();
                _navFallbackTimer?.Dispose();
                DisposeWatchers();
                if (hadPendingIncomingSave && !_incomingOrdersById.IsEmpty)
                {
                    // Flush fast local disk cache immediately; bound shared SMB flush so slow/offline Z:\ never hangs shutdown
                    SaveIncomingOrdersCacheToDisk(includeSharedNetworkMirror: false);
                    try
                    {
                        Task.Run(() => SaveIncomingOrdersCacheToDisk(includeSharedNetworkMirror: true)).Wait(1200);
                    }
                    catch { }
                }
                lock (_searchCtsLock)
                {
                    try { _searchCts?.Cancel(); } catch { }
                }
                lock (_thumbCacheLock)
                {
                    _thumbCacheMap.Clear();
                    _thumbCacheLru.Clear();
                }
            };
        }

        protected override bool ShowWithoutActivation => !_revealed;

        private void SignalAppReady()
        {
            if (_appReadySignaled || _isDisposing) return;
            _appReadySignaled = true;
            if (_navFallbackTimer != null)
            {
                _navFallbackTimer.Stop();
                _navFallbackTimer.Dispose();
                _navFallbackTimer = null;
            }
            AppReady?.Invoke();
        }

        public Rectangle GetCenteredMainBounds()
        {
            ApplyDpiWindowSizing(centerOnScreen: true);
            return Bounds;
        }

        public Rectangle GetHeaderLogoTargetScreenRect()
        {
            ApplyDpiWindowSizing(centerOnScreen: true);
            float dpiScale = Program.GetEffectiveDpiScale(this);
            float scale = dpiScale * (float)_desiredZoomFactor;
            // Matches 1px shell border + pl-3.5 (14px) left padding and 20x20 icon centered in 38px header
            int logoX = Left + (int)Math.Round(15f * scale);
            int logoY = Top + (int)Math.Round(10f * scale);
            int logoSize = Math.Max(16, (int)Math.Round(20f * scale));
            return new Rectangle(logoX, logoY, logoSize, logoSize);
        }

        public void RevealWithFade(int durationMs = 380)
        {
            if (_isDisposing || IsDisposed || _revealed) return;
            if (InvokeRequired)
            {
                try { BeginInvoke(new Action(() => RevealWithFade(durationMs))); } catch { }
                return;
            }

            _revealed = true;
            ApplyDpiWindowSizing(centerOnScreen: true);
            BringToFront();

            int safeDuration = Math.Max(120, durationMs);
            var sw = Stopwatch.StartNew();
            _revealFadeTimer = new System.Windows.Forms.Timer { Interval = 16 };
            _revealFadeTimer.Tick += (_, _) =>
            {
                if (_isDisposing || IsDisposed)
                {
                    _revealFadeTimer?.Stop();
                    return;
                }
                double t = Math.Min(1.0, sw.ElapsedMilliseconds / (double)safeDuration);
                double inv = 1.0 - t;
                double eased = 1.0 - inv * inv * inv;
                Opacity = eased;
                if (t >= 1.0)
                {
                    Opacity = 1.0;
                    _revealFadeTimer?.Stop();
                    _revealFadeTimer?.Dispose();
                    _revealFadeTimer = null;
                    Activate();
                }
            };
            _revealFadeTimer.Start();
        }

        private void ApplyDpiWindowSizing(bool centerOnScreen)
        {
            float dpiScale = Program.GetEffectiveDpiScale(this);
            int desiredW = (int)Math.Round(TargetLogicalWidth * dpiScale);
            int desiredH = (int)Math.Round(TargetLogicalHeight * dpiScale);

            Screen screen = IsHandleCreated
                ? Screen.FromControl(this)
                : (Screen.PrimaryScreen ?? Screen.AllScreens[0]);
            Rectangle wa = screen.WorkingArea;

            int maxW = Math.Max(640, wa.Width - 24);
            int maxH = Math.Max(520, wa.Height - 24);

            double fitScale = Math.Min(1.0, Math.Min((double)maxW / desiredW, (double)maxH / desiredH));
            int finalW = (int)Math.Round(desiredW * fitScale);
            int finalH = (int)Math.Round(desiredH * fitScale);

            double newZoom = Math.Max(0.65, Math.Min(1.0, fitScale));
            bool sizeChanged = ClientSize.Width != finalW || ClientSize.Height != finalH;
            bool zoomChanged = Math.Abs(_desiredZoomFactor - newZoom) > 0.001;
            _desiredZoomFactor = newZoom;

            if (sizeChanged)
            {
                ClientSize = new Size(finalW, finalH);
            }

            if (centerOnScreen)
            {
                int x = wa.Left + Math.Max(0, (wa.Width - Width) / 2);
                int y = wa.Top + Math.Max(0, (wa.Height - Height) / 2);
                if (Location.X != x || Location.Y != y)
                {
                    Location = new Point(x, y);
                }
            }

            if (sizeChanged || zoomChanged)
            {
                try
                {
                    if (_webView != null)
                    {
                        _webView.Bounds = ClientRectangle;
                        if (_webView.CoreWebView2 != null)
                        {
                            _webView.ZoomFactor = _desiredZoomFactor;
                        }
                    }
                }
                catch { }
            }
        }

        protected override void WndProc(ref Message m)
        {
            base.WndProc(ref m);
            if (m.Msg == WM_DPICHANGED && !_isDisposing && IsHandleCreated)
            {
                try
                {
                    BeginInvoke(new Action(() =>
                    {
                        if (!_isDisposing && !IsDisposed)
                        {
                            ApplyDpiWindowSizing(centerOnScreen: false);
                        }
                    }));
                }
                catch { }
            }
            else if (m.Msg == WM_DEVICECHANGE && !_isDisposing && IsHandleCreated && m.LParam != IntPtr.Zero)
            {
                try
                {
                    if (m.WParam.ToInt64() == DBT_DEVICEARRIVAL)
                    {
                        var hdr = Marshal.PtrToStructure<DEV_BROADCAST_HDR>(m.LParam);
                        if (hdr.dbch_devicetype == DBT_DEVTYP_VOLUME &&
                            hdr.dbch_size >= (uint)Marshal.SizeOf<DEV_BROADCAST_VOLUME>())
                        {
                            var vol = Marshal.PtrToStructure<DEV_BROADCAST_VOLUME>(m.LParam);
                            if ((vol.dbcv_flags & DBTF_NET) == 0 && vol.dbcv_unitmask != 0)
                            {
                                var arrivedLetters = ExtractDriveLettersFromUnitMask(vol.dbcv_unitmask);
                                if (arrivedLetters.Count > 0)
                                {
                                    _ = Task.Run(() => HandleArrivedUsbDrivesAsync(arrivedLetters));
                                }
                            }
                        }
                    }
                }
                catch { }
            }
        }

        private static List<char> ExtractDriveLettersFromUnitMask(uint unitMask)
        {
            char systemDriveLetter = 'C';
            try
            {
                string? sysRoot = Path.GetPathRoot(Environment.SystemDirectory);
                if (!string.IsNullOrEmpty(sysRoot) && char.IsLetter(sysRoot[0]))
                {
                    systemDriveLetter = char.ToUpperInvariant(sysRoot[0]);
                }
            }
            catch { }

            var letters = new List<char>(2);
            for (int bit = 0; bit < 26; bit++)
            {
                if ((unitMask & (1u << bit)) == 0) continue;
                char letter = (char)('A' + bit);
                if (letter == 'A' || letter == 'B' || letter == 'C' || letter == systemDriveLetter)
                    continue;
                letters.Add(letter);
            }
            return letters;
        }

        private async Task HandleArrivedUsbDrivesAsync(List<char> candidateLetters)
        {
            if (_isDisposing || candidateLetters.Count == 0) return;

            try
            {
                // Allow Windows a brief moment to finish mounting slow USB volumes (up to ~1.5s)
                for (int attempt = 0; attempt < 6; attempt++)
                {
                    if (_isDisposing) return;

                    char chosenLetter = '\0';
                    string chosenLabel = "";
                    bool chosenIsRemovable = false;

                    foreach (char letter in candidateLetters)
                    {
                        try
                        {
                            var di = new DriveInfo(letter + @":\");
                            if (di.DriveType != DriveType.Removable && di.DriveType != DriveType.Fixed)
                                continue;
                            if (!di.IsReady)
                                continue;

                            bool isRemovable = di.DriveType == DriveType.Removable;
                            if (chosenLetter == '\0' || (isRemovable && !chosenIsRemovable))
                            {
                                chosenLetter = letter;
                                chosenIsRemovable = isRemovable;
                                try { chosenLabel = (di.VolumeLabel ?? "").Trim(); } catch { chosenLabel = ""; }
                            }
                        }
                        catch { }
                    }

                    if (chosenLetter != '\0')
                    {
                        string letterStr = chosenLetter.ToString();
                        _config.UsbDrive = letterStr;
                        PostEvent("usbDriveDetected", new
                        {
                            driveLetter = letterStr,
                            driveRoot = letterStr + @":\",
                            volumeLabel = chosenLabel
                        });
                        return;
                    }

                    await Task.Delay(250).ConfigureAwait(false);
                }
            }
            catch { }
        }

        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams cp = base.CreateParams;
                cp.ClassStyle |= CS_DROPSHADOW;
                return cp;
            }
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            ApplyNativeWindowThemeChrome(_config.IsDarkModePreference);
        }

        private void ApplyNativeWindowThemeChrome(bool isDark)
        {
            if (_isDisposing || IsDisposed) return;

            void ApplyOnUi()
            {
                if (_isDisposing || IsDisposed) return;
                Color bg = isDark
                    ? Color.FromArgb(0x1D, 0x1F, 0x24)
                    : Color.FromArgb(0xF2, 0xF4, 0xF8);

                try
                {
                    BackColor = bg;
                    if (_webView != null)
                    {
                        _webView.DefaultBackgroundColor = bg;
                    }
                }
                catch { }

                if (!IsHandleCreated) return;

                try
                {
                    int preference = DWMWCP_ROUND;
                    DwmSetWindowAttribute(Handle, DWMWA_WINDOW_CORNER_PREFERENCE, ref preference, sizeof(int));
                }
                catch { }

                try
                {
                    int darkFlag = isDark ? 1 : 0;
                    DwmSetWindowAttribute(Handle, DWMWA_USE_IMMERSIVE_DARK_MODE, ref darkFlag, sizeof(int));
                }
                catch { }

                try
                {
                    // Explicitly set neutral Windows 11 DWM border color (COLORREF = 0x00BBGGRR)
                    // matching #3D424D (Dark) / #C8D3E1 (Light) so Windows never paints a blue accent edge
                    int borderColorRef = isDark ? 0x004D423D : 0x00E1D3C8;
                    DwmSetWindowAttribute(Handle, DWMWA_BORDER_COLOR, ref borderColorRef, sizeof(int));
                }
                catch { }
            }

            if (InvokeRequired)
            {
                try { BeginInvoke(new Action(ApplyOnUi)); } catch { }
            }
            else
            {
                ApplyOnUi();
            }
        }

        private void IndexEmbeddedAssets()
        {
            const string prefix = "LabTools.wwwroot.";
            var asm = Assembly.GetExecutingAssembly();
            foreach (string resName in asm.GetManifestResourceNames())
            {
                if (!resName.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) continue;
                string rel = "/" + resName.Substring(prefix.Length).Replace('\\', '/').TrimStart('/');
                _embeddedAssets[rel] = resName;
            }
        }

        private void TryLoadEmbeddedIcon()
        {
            try
            {
                if (_embeddedAssets.TryGetValue("/labtools_icon.ico", out string? resName))
                {
                    using Stream? s = Assembly.GetExecutingAssembly().GetManifestResourceStream(resName);
                    if (s != null) Icon = new Icon(s);
                }
            }
            catch { }
        }

        private async Task InitializeWebViewAsync()
        {
            try
            {
                string userDataFolder = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "LabTools",
                    "WebView2Data"
                );
                Directory.CreateDirectory(userDataFolder);

                var env = await CoreWebView2Environment.CreateAsync(null, userDataFolder);
                await _webView.EnsureCoreWebView2Async(env);

                CoreWebView2 core = _webView.CoreWebView2;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = true;

                _webView.ZoomFactor = _desiredZoomFactor;

                core.AddWebResourceRequestedFilter(VirtualOrigin + "/*", CoreWebView2WebResourceContext.All);
                core.WebResourceRequested += OnWebResourceRequested;
                core.WebMessageReceived += OnWebMessageReceived;
                core.NewWindowRequested += (_, args) => { args.Handled = true; };
                core.NavigationCompleted += (_, _) =>
                {
                    try { _webView.ZoomFactor = _desiredZoomFactor; } catch { }
                    if (!_appReadySignaled && _navFallbackTimer == null)
                    {
                        _navFallbackTimer = new System.Windows.Forms.Timer { Interval = 1200 };
                        _navFallbackTimer.Tick += (_, _) => SignalAppReady();
                        _navFallbackTimer.Start();
                    }
                };

                core.Navigate(VirtualOrigin + "/index.html");
                // Attach SMB folder watchers off the UI thread so slow network drives never stall app startup
                _ = Task.Run(() => SetupWatchers());
            }
            catch (WebView2RuntimeNotFoundException)
            {
                StartupFailed?.Invoke();
                MessageBox.Show(
                    "Microsoft Edge WebView2 Runtime is required to run LabTools v4.4.\n\nPlease install the Evergreen WebView2 Runtime and relaunch.",
                    MainForm.AppTitle,
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                Close();
            }
            catch (Exception ex)
            {
                StartupFailed?.Invoke();
                MessageBox.Show(
                    "Failed to initialize LabTools desktop frame:\n\n" + ex.Message,
                    MainForm.AppTitle,
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                Close();
            }
        }

        // ========================================================================
        // EMBEDDED SINGLE-FILE RESOURCE & LOCAL PHOTO STREAM HANDLER
        // ========================================================================
        private void OnWebResourceRequested(object? sender, CoreWebView2WebResourceRequestedEventArgs e)
        {
            if (_webView.CoreWebView2 == null) return;
            var env = _webView.CoreWebView2.Environment;

            try
            {
                if (!Uri.TryCreate(e.Request.Uri, UriKind.Absolute, out Uri? uri)) return;
                if (!uri.Host.Equals("labtools.local", StringComparison.OrdinalIgnoreCase)) return;

                string path = uri.AbsolutePath;

                // 1. Local disk photo stream for real lab photo previews & Border Adjust Studio
                // Uses async WebView2 deferral + direct 64KB FileStream to avoid UI-thread stalls and 3-4MB LOH byte[] bloat.
                if (path.Equals("/local-photo", StringComparison.OrdinalIgnoreCase))
                {
                    string filePath = ExtractQueryParam(uri.Query, "path");
                    string cabinHint = ExtractQueryParam(uri.Query, "cabin");
                    bool wantThumb = ExtractQueryParam(uri.Query, "thumb") == "1";

                    if (string.IsNullOrWhiteSpace(filePath))
                    {
                        e.Response = env.CreateWebResourceResponse(
                            new MemoryStream(Array.Empty<byte>(), writable: false),
                            404,
                            "Not Found",
                            "Content-Type: text/plain\r\nCache-Control: no-store"
                        );
                        return;
                    }

                    var deferral = e.GetDeferral();
                    _ = Task.Run(async () =>
                    {
                        Stream? responseStream = null;
                        string mime = "application/octet-stream";
                        bool transientBusy = false;
                        try
                        {
                            string? resolved = null;
                            if (File.Exists(filePath) &&
                                LabEngine.ImageExtensions.Contains(Path.GetExtension(filePath)))
                            {
                                resolved = filePath;
                            }
                            else
                            {
                                string candidate = ResolvePhotoPath(filePath, cabinHint);
                                if (!string.IsNullOrWhiteSpace(candidate) &&
                                    File.Exists(candidate) &&
                                    LabEngine.ImageExtensions.Contains(Path.GetExtension(candidate)))
                                {
                                    resolved = candidate;
                                }
                            }

                            if (!string.IsNullOrWhiteSpace(resolved))
                            {
                                CacheResolvedPhotoPath(resolved);
                                mime = GetMimeType(resolved);

                                // Brief non-blocking async retries for network-copied photos (e.g., HubApp Canvas)
                                // that are momentarily locked or still 0 bytes right after creation.
                                int[] retryDelaysMs = { 80, 160, 280 };
                                for (int attempt = 0; attempt <= retryDelaysMs.Length; attempt++)
                                {
                                    if (_isDisposing) break;
                                    try
                                    {
                                        var fs = new FileStream(
                                            resolved,
                                            FileMode.Open,
                                            FileAccess.Read,
                                            FileShare.ReadWrite | FileShare.Delete,
                                            65536,
                                            FileOptions.SequentialScan
                                        );
                                        long fileLen = fs.Length;
                                        if (fileLen > 0)
                                        {
                                            if (wantThumb)
                                            {
                                                long lastWriteTicks = 0;
                                                try { lastWriteTicks = File.GetLastWriteTimeUtc(resolved).Ticks; } catch { }
                                                if (TryBuildOrGetCachedThumbnailJpeg(resolved, fs, fileLen, lastWriteTicks, out byte[]? thumbBytes) &&
                                                    thumbBytes != null && thumbBytes.Length > 0)
                                                {
                                                    fs.Dispose();
                                                    responseStream = new MemoryStream(thumbBytes, writable: false);
                                                    mime = "image/jpeg";
                                                    transientBusy = false;
                                                    break;
                                                }
                                                try { fs.Position = 0; } catch { }
                                            }

                                            responseStream = fs;
                                            transientBusy = false;
                                            break;
                                        }
                                        // 0-byte file mid-copy: dispose and retry briefly; never serve empty 200 OK
                                        fs.Dispose();
                                        transientBusy = true;
                                    }
                                    catch (IOException)
                                    {
                                        transientBusy = true;
                                    }

                                    if (attempt < retryDelaysMs.Length)
                                    {
                                        await Task.Delay(retryDelaysMs[attempt]).ConfigureAwait(false);
                                    }
                                }
                            }
                        }
                        catch
                        {
                            try { responseStream?.Dispose(); } catch { }
                            responseStream = null;
                        }

                        void CompleteOnUi()
                        {
                            bool handedOff = false;
                            try
                            {
                                if (!_isDisposing && !IsDisposed && _webView.CoreWebView2 != null)
                                {
                                    if (responseStream != null)
                                    {
                                        e.Response = env.CreateWebResourceResponse(
                                            responseStream,
                                            200,
                                            "OK",
                                            $"Content-Type: {mime}\r\nCache-Control: private, max-age=300\r\nAccess-Control-Allow-Origin: {VirtualOrigin}"
                                        );
                                        handedOff = true;
                                    }
                                    else if (transientBusy)
                                    {
                                        e.Response = env.CreateWebResourceResponse(
                                            new MemoryStream(Array.Empty<byte>(), writable: false),
                                            503,
                                            "Service Unavailable",
                                            "Content-Type: text/plain\r\nCache-Control: no-store"
                                        );
                                    }
                                    else
                                    {
                                        e.Response = env.CreateWebResourceResponse(
                                            new MemoryStream(Array.Empty<byte>(), writable: false),
                                            404,
                                            "Not Found",
                                            "Content-Type: text/plain\r\nCache-Control: no-store"
                                        );
                                    }
                                }
                            }
                            catch { }
                            finally
                            {
                                if (!handedOff)
                                {
                                    try { responseStream?.Dispose(); } catch { }
                                }
                                try { deferral.Complete(); } catch { }
                            }
                        }

                        try
                        {
                            if (InvokeRequired) BeginInvoke(new Action(CompleteOnUi));
                            else CompleteOnUi();
                        }
                        catch
                        {
                            try { responseStream?.Dispose(); } catch { }
                            try { deferral.Complete(); } catch { }
                        }
                    });
                    return;
                }

                // 2. Embedded single-file UI & static assets compiled inside the EXE
                if (string.IsNullOrEmpty(path) || path == "/") path = "/index.html";

                if (_embeddedAssets.TryGetValue(path, out string? resName))
                {
                    using Stream? raw = Assembly.GetExecutingAssembly().GetManifestResourceStream(resName);
                    if (raw != null)
                    {
                        int initialCap = raw.CanSeek ? (int)Math.Min(raw.Length, int.MaxValue) : 0;
                        var ms = initialCap > 0 ? new MemoryStream(initialCap) : new MemoryStream();
                        raw.CopyTo(ms);
                        ms.Position = 0;
                        string mime = GetMimeType(path);
                        e.Response = env.CreateWebResourceResponse(
                            ms,
                            200,
                            "OK",
                            $"Content-Type: {mime}\r\nCache-Control: no-cache"
                        );
                        return;
                    }
                }

                e.Response = env.CreateWebResourceResponse(
                    new MemoryStream(Array.Empty<byte>(), writable: false),
                    404,
                    "Not Found",
                    "Content-Type: text/plain"
                );
            }
            catch
            {
                e.Response = env.CreateWebResourceResponse(
                    new MemoryStream(Array.Empty<byte>(), writable: false),
                    500,
                    "Internal Server Error",
                    "Content-Type: text/plain"
                );
            }
        }

        private bool TryBuildOrGetCachedThumbnailJpeg(
            string resolvedPath,
            FileStream sourceStream,
            long fileLen,
            long lastWriteUtcTicks,
            out byte[]? jpegBytes)
        {
            jpegBytes = null;
            string cacheKey = $"{resolvedPath}|{fileLen}|{lastWriteUtcTicks}";

            lock (_thumbCacheLock)
            {
                if (_thumbCacheMap.TryGetValue(cacheKey, out LinkedListNode<ThumbCacheEntry>? existingNode))
                {
                    _thumbCacheLru.Remove(existingNode);
                    _thumbCacheLru.AddFirst(existingNode);
                    jpegBytes = existingNode.Value.Data;
                    return true;
                }
            }

            bool lockAcquired = false;
            try
            {
                // Skip GDI+ decode for formats net48 System.Drawing cannot decode natively (e.g., WebP)
                string ext = Path.GetExtension(resolvedPath).ToLowerInvariant();
                if (ext == ".webp" || ext == ".svg") return false;

                if (_isDisposing) return false;
                _thumbDecodeSemaphore.Wait();
                lockAcquired = true;
                if (_isDisposing) return false;

                // Re-check LRU cache after acquiring decode slot in case a sibling thread just populated it
                lock (_thumbCacheLock)
                {
                    if (_thumbCacheMap.TryGetValue(cacheKey, out LinkedListNode<ThumbCacheEntry>? warmNode))
                    {
                        _thumbCacheLru.Remove(warmNode);
                        _thumbCacheLru.AddFirst(warmNode);
                        jpegBytes = warmNode.Value.Data;
                        return true;
                    }
                }

                using Image srcImg = Image.FromStream(sourceStream, useEmbeddedColorManagement: false, validateImageData: false);
                ApplyExifOrientationIfPresent(srcImg);

                int srcW = srcImg.Width;
                int srcH = srcImg.Height;
                if (srcW <= 0 || srcH <= 0) return false;

                double scale = Math.Min(1.0, (double)ThumbMaxDimensionPx / Math.Max(srcW, srcH));
                int dstW = Math.Max(1, (int)Math.Round(srcW * scale));
                int dstH = Math.Max(1, (int)Math.Round(srcH * scale));

                using var thumbBmp = new Bitmap(dstW, dstH, PixelFormat.Format24bppRgb);
                using (var g = Graphics.FromImage(thumbBmp))
                {
                    g.CompositingMode = CompositingMode.SourceCopy;
                    g.CompositingQuality = CompositingQuality.HighSpeed;
                    g.InterpolationMode = InterpolationMode.HighQualityBilinear;
                    g.SmoothingMode = SmoothingMode.HighSpeed;
                    g.PixelOffsetMode = PixelOffsetMode.Half;
                    g.Clear(Color.FromArgb(0x18, 0x19, 0x1D));
                    g.DrawImage(srcImg, 0, 0, dstW, dstH);
                }

                using var ms = new MemoryStream(8192);
                if (JpegCodecInfo != null)
                {
                    using var encParams = new EncoderParameters(1);
                    encParams.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 80L);
                    thumbBmp.Save(ms, JpegCodecInfo, encParams);
                }
                else
                {
                    thumbBmp.Save(ms, ImageFormat.Jpeg);
                }

                byte[] result = ms.ToArray();
                if (result.Length == 0) return false;

                lock (_thumbCacheLock)
                {
                    if (_thumbCacheMap.TryGetValue(cacheKey, out LinkedListNode<ThumbCacheEntry>? raceNode))
                    {
                        _thumbCacheLru.Remove(raceNode);
                        _thumbCacheLru.AddFirst(raceNode);
                    }
                    else
                    {
                        var node = new LinkedListNode<ThumbCacheEntry>(new ThumbCacheEntry
                        {
                            Key = cacheKey,
                            Data = result
                        });
                        _thumbCacheLru.AddFirst(node);
                        _thumbCacheMap[cacheKey] = node;

                        while (_thumbCacheMap.Count > MaxThumbCacheEntries && _thumbCacheLru.Last != null)
                        {
                            var oldest = _thumbCacheLru.Last;
                            _thumbCacheLru.RemoveLast();
                            _thumbCacheMap.Remove(oldest.Value.Key);
                        }
                    }
                }

                jpegBytes = result;
                return true;
            }
            catch
            {
                return false;
            }
            finally
            {
                if (lockAcquired)
                {
                    try { _thumbDecodeSemaphore.Release(); } catch { }
                }
            }
        }

        private static void ApplyExifOrientationIfPresent(Image img)
        {
            const int ExifOrientationId = 0x0112;
            try
            {
                if (!img.PropertyIdList.Contains(ExifOrientationId)) return;
                PropertyItem prop = img.GetPropertyItem(ExifOrientationId);
                if (prop?.Value == null || prop.Value.Length < 2) return;
                int orientation = BitConverter.ToUInt16(prop.Value, 0);
                RotateFlipType flip = orientation switch
                {
                    2 => RotateFlipType.RotateNoneFlipX,
                    3 => RotateFlipType.Rotate180FlipNone,
                    4 => RotateFlipType.Rotate180FlipX,
                    5 => RotateFlipType.Rotate90FlipX,
                    6 => RotateFlipType.Rotate90FlipNone,
                    7 => RotateFlipType.Rotate270FlipX,
                    8 => RotateFlipType.Rotate270FlipNone,
                    _ => RotateFlipType.RotateNoneFlipNone
                };
                if (flip != RotateFlipType.RotateNoneFlipNone)
                {
                    img.RotateFlip(flip);
                }
            }
            catch { }
        }

        private static string DecodeQueryComponent(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return string.Empty;
            try
            {
                return Uri.UnescapeDataString(raw);
            }
            catch
            {
                return WebUtility.UrlDecode(raw);
            }
        }

        private static string ExtractQueryParam(string query, string key)
        {
            if (string.IsNullOrEmpty(query)) return string.Empty;
            string trimmed = query.TrimStart('?');
            foreach (string part in trimmed.Split(new[] { '&' }, StringSplitOptions.RemoveEmptyEntries))
            {
                int eq = part.IndexOf('=');
                if (eq <= 0) continue;
                string k = DecodeQueryComponent(part.Substring(0, eq));
                if (k.Equals(key, StringComparison.OrdinalIgnoreCase))
                {
                    return DecodeQueryComponent(part.Substring(eq + 1));
                }
            }
            return string.Empty;
        }

        private static string GetMimeType(string filePath)
        {
            return Path.GetExtension(filePath).ToLowerInvariant() switch
            {
                ".html" or ".htm" => "text/html; charset=utf-8",
                ".js" or ".mjs" => "application/javascript; charset=utf-8",
                ".css" => "text/css; charset=utf-8",
                ".json" or ".webmanifest" => "application/json; charset=utf-8",
                ".svg" => "image/svg+xml",
                ".png" => "image/png",
                ".jpg" or ".jpeg" => "image/jpeg",
                ".gif" => "image/gif",
                ".webp" => "image/webp",
                ".bmp" => "image/bmp",
                ".tif" or ".tiff" => "image/tiff",
                ".ico" => "image/x-icon",
                ".woff2" => "font/woff2",
                ".woff" => "font/woff",
                ".ttf" => "font/ttf",
                _ => "application/octet-stream"
            };
        }

        private static string ToPhotoUrl(string fullPath)
        {
            return VirtualOrigin + "/local-photo?path=" + Uri.EscapeDataString(fullPath);
        }

        private static string ToThumbPhotoUrl(string fullPath)
        {
            return ToPhotoUrl(fullPath) + "&thumb=1";
        }

        // ========================================================================
        // WEBVIEW2 JSON BRIDGE (WINDOW CHROME + NATIVE RPC DISPATCHER)
        // ========================================================================
        private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            string raw;
            try
            {
                raw = e.WebMessageAsJson;
                if (raw.StartsWith("\"") && raw.EndsWith("\""))
                {
                    raw = JsonSerializer.Deserialize<string>(raw) ?? raw;
                }
            }
            catch
            {
                try { raw = e.TryGetWebMessageAsString(); } catch { return; }
            }

            if (string.IsNullOrWhiteSpace(raw)) return;

            // Legacy simple string chrome commands
            if (raw == "drag" || raw == "minimize" || raw == "close")
            {
                HandleWindowCommand(raw);
                return;
            }

            JsonNode? root;
            try
            {
                root = JsonNode.Parse(raw);
            }
            catch
            {
                return;
            }

            if (root is not JsonObject obj) return;
            string type = obj["type"]?.GetValue<string>() ?? "";

            if (type == "window")
            {
                string cmd = obj["cmd"]?.GetValue<string>() ?? "";
                HandleWindowCommand(cmd);
                return;
            }

            if (type == "appReady")
            {
                SignalAppReady();
                return;
            }

            if (type == "droppedFiles")
            {
                var droppedRawPaths = new List<string>();
                if (e.AdditionalObjects != null)
                {
                    foreach (object extra in e.AdditionalObjects)
                    {
                        if (extra is CoreWebView2File file && !string.IsNullOrWhiteSpace(file.Path))
                        {
                            droppedRawPaths.Add(file.Path);
                        }
                    }
                }

                if (droppedRawPaths.Count > 0)
                {
                    string printedDir = _config.PrintedFolder;
                    string downloadsDir = _config.DownloadsFolder;
                    _ = Task.Run(() =>
                    {
                        try
                        {
                            var candidatePaths = new List<string>();
                            foreach (string p in droppedRawPaths)
                            {
                                if (Directory.Exists(p))
                                {
                                    foreach (string img in LabEngine.FastEnumerateImageFiles(p, CancellationToken.None))
                                    {
                                        candidatePaths.Add(img);
                                    }
                                }
                                else if (File.Exists(p) &&
                                         LabEngine.ImageExtensions.Contains(Path.GetExtension(p)) &&
                                         Path.GetFileName(p).IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) < 0)
                                {
                                    candidatePaths.Add(p);
                                }
                            }

                            var uniquePaths = LabEngine.DeduplicatePathsByFileName(candidatePaths, printedDir, downloadsDir);
                            if (uniquePaths.Count > 0)
                            {
                                var droppedItems = uniquePaths.Select(img => new
                                {
                                    id = img + "_" + Guid.NewGuid().ToString("N").Substring(0, 6),
                                    FileName = Path.GetFileName(img),
                                    FullPath = img,
                                    Checked = true,
                                    PreviewUrl = ToPhotoUrl(img)
                                }).ToList();
                                PostEvent("filesDropped", new { items = droppedItems });
                            }
                        }
                        catch { }
                    });
                }
                return;
            }

            if (type != "rpc") return;

            string id = obj["id"]?.GetValue<string>() ?? "";
            string action = obj["action"]?.GetValue<string>() ?? "";
            JsonObject payload = obj["payload"] as JsonObject ?? new JsonObject();

            if (string.IsNullOrEmpty(id) || string.IsNullOrEmpty(action)) return;

            // Dialog pickers must run on the STA UI thread
            if (action == "browseFolder")
            {
                try
                {
                    string? chosen = BrowseFolderOnUiThread(
                        payload["title"]?.GetValue<string>() ?? "Select Folder",
                        payload["currentPath"]?.GetValue<string>() ?? ""
                    );
                    PostRpcSuccess(id, chosen);
                }
                catch (Exception ex)
                {
                    PostRpcError(id, ex.Message);
                }
                return;
            }

            if (action == "browseFiles")
            {
                try
                {
                    var picked = BrowseFilesOnUiThread();
                    PostRpcSuccess(id, picked);
                }
                catch (Exception ex)
                {
                    PostRpcError(id, ex.Message);
                }
                return;
            }

            if (action == "browseBorderPng")
            {
                try
                {
                    var picked = BrowseBorderPngOnUiThread(
                        payload["title"]?.GetValue<string>() ?? "Select Border PNG",
                        payload["currentPath"]?.GetValue<string>() ?? ""
                    );
                    PostRpcSuccess(id, picked);
                }
                catch (Exception ex)
                {
                    PostRpcError(id, ex.Message);
                }
                return;
            }

            if (action == "resolveBorderFile")
            {
                try
                {
                    var resolved = ResolveBorderFileOnUiThread(
                        payload["expectedPath"]?.GetValue<string>() ?? "",
                        payload["borderLabel"]?.GetValue<string>() ?? "Border",
                        payload["forceBrowse"]?.GetValue<bool>() ?? false
                    );
                    PostRpcSuccess(id, resolved);
                }
                catch (Exception ex)
                {
                    PostRpcError(id, ex.Message);
                }
                return;
            }

            _ = Task.Run(() => ExecuteRpcBackgroundAsync(id, action, payload));
        }

        private void HandleWindowCommand(string cmd)
        {
            if (cmd == "drag")
            {
                ReleaseCapture();
                SendMessage(Handle, WM_NCLBUTTONDOWN, HTCAPTION, 0);
            }
            else if (cmd == "minimize")
            {
                WindowState = FormWindowState.Minimized;
            }
            else if (cmd == "close")
            {
                Close();
            }
        }

        private string? BrowseFolderOnUiThread(string title, string currentPath)
        {
            using var dlg = new FolderBrowserDialog
            {
                Description = title,
                ShowNewFolderButton = true
            };
            if (!string.IsNullOrWhiteSpace(currentPath) && Directory.Exists(currentPath))
            {
                dlg.SelectedPath = currentPath;
            }
            return dlg.ShowDialog(this) == DialogResult.OK ? dlg.SelectedPath : null;
        }

        private List<object> BrowseFilesOnUiThread()
        {
            var results = new List<object>();
            using var dlg = new OpenFileDialog
            {
                Title = "Select Photos from Local or Network Source",
                Filter = "Image Files|*.jpg;*.jpeg;*.png;*.bmp;*.tif;*.tiff;*.webp|All Files|*.*",
                Multiselect = true
            };
            if (Directory.Exists(_config.PrintedFolder))
            {
                dlg.InitialDirectory = _config.PrintedFolder;
            }

            if (dlg.ShowDialog(this) == DialogResult.OK)
            {
                var filtered = dlg.FileNames.Where(fp =>
                    Path.GetFileName(fp).IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) < 0);
                foreach (string fullPath in LabEngine.DeduplicatePathsByFileName(filtered, _config.PrintedFolder, _config.DownloadsFolder))
                {
                    string fileName = Path.GetFileName(fullPath);
                    results.Add(new
                    {
                        id = fullPath + "_" + Guid.NewGuid().ToString("N").Substring(0, 6),
                        FileName = fileName,
                        FullPath = fullPath,
                        Checked = true,
                        PreviewUrl = ToPhotoUrl(fullPath)
                    });
                }
            }
            return results;
        }

        private static string ToBorderPhotoUrl(string fullPath)
        {
            long version = DateTime.UtcNow.Ticks;
            try
            {
                if (File.Exists(fullPath))
                {
                    version = File.GetLastWriteTimeUtc(fullPath).Ticks;
                }
            }
            catch { }
            return ToPhotoUrl(fullPath) + "&v=" + version.ToString();
        }

        private string? ResolveInitialBorderDirectory(string currentPath)
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(currentPath))
                {
                    string? parent = Path.GetDirectoryName(currentPath.Trim());
                    if (!string.IsNullOrWhiteSpace(parent) && Directory.Exists(parent))
                        return parent;
                }
            }
            catch { }

            string[] candidates =
            {
                @"z:\photolab\poborders\digital borders unzip\misc",
                @"Z:\PhotoLab\Borders\Misc",
                @"Z:\PhotoLab\Borders",
                _config.BorderedPrintsFolder
            };

            foreach (string dir in candidates)
            {
                try
                {
                    if (!string.IsNullOrWhiteSpace(dir) && Directory.Exists(dir))
                        return dir;
                }
                catch { }
            }
            return null;
        }

        private object? BrowseBorderPngOnUiThread(string title, string currentPath)
        {
            using var dlg = new OpenFileDialog
            {
                Title = string.IsNullOrWhiteSpace(title) ? "Select Border PNG" : title,
                Filter = "PNG Files|*.png|Image Files|*.png;*.jpg;*.jpeg;*.webp|All Files|*.*",
                Multiselect = false
            };

            string? initialDir = ResolveInitialBorderDirectory(currentPath);
            if (!string.IsNullOrWhiteSpace(initialDir))
            {
                dlg.InitialDirectory = initialDir;
            }

            if (dlg.ShowDialog(this) == DialogResult.OK && !string.IsNullOrWhiteSpace(dlg.FileName))
            {
                return new
                {
                    path = dlg.FileName,
                    previewUrl = ToBorderPhotoUrl(dlg.FileName)
                };
            }
            return null;
        }

        private object ResolveBorderFileOnUiThread(string expectedPath, string borderLabel, bool forceBrowse)
        {
            string cleanExpected = (expectedPath ?? "").Trim();

            if (!forceBrowse && !string.IsNullOrWhiteSpace(cleanExpected) && File.Exists(cleanExpected))
            {
                return new
                {
                    found = true,
                    cancelled = false,
                    browsed = false,
                    path = cleanExpected,
                    previewUrl = ToBorderPhotoUrl(cleanExpected)
                };
            }

            if (!forceBrowse)
            {
                string promptMsg = string.IsNullOrWhiteSpace(cleanExpected)
                    ? $"No border PNG path is assigned for {borderLabel}.\n\nPlease locate the PNG border file."
                    : "Cannot find the assigned border file at:\n" + cleanExpected + "\n\nPlease locate it.";

                DialogResult warnResult = MessageBox.Show(
                    this,
                    promptMsg,
                    "Missing Border",
                    MessageBoxButtons.OKCancel,
                    MessageBoxIcon.Warning
                );
                if (warnResult != DialogResult.OK)
                {
                    return new
                    {
                        found = false,
                        cancelled = true,
                        browsed = false,
                        path = cleanExpected,
                        previewUrl = ""
                    };
                }
            }

            using var dlg = new OpenFileDialog
            {
                Title = string.IsNullOrWhiteSpace(borderLabel) ? "Select Border PNG" : $"Select Border PNG - {borderLabel}",
                Filter = "PNG Files|*.png|All Files|*.*",
                Multiselect = false
            };

            string? initialDir = ResolveInitialBorderDirectory(cleanExpected);
            if (!string.IsNullOrWhiteSpace(initialDir))
            {
                dlg.InitialDirectory = initialDir;
            }

            if (dlg.ShowDialog(this) == DialogResult.OK && !string.IsNullOrWhiteSpace(dlg.FileName) && File.Exists(dlg.FileName))
            {
                return new
                {
                    found = true,
                    cancelled = false,
                    browsed = true,
                    path = dlg.FileName,
                    previewUrl = ToBorderPhotoUrl(dlg.FileName)
                };
            }

            return new
            {
                found = false,
                cancelled = true,
                browsed = false,
                path = cleanExpected,
                previewUrl = ""
            };
        }

        private static string NormalizeLayoutMode(string? layoutMode, bool isDual)
        {
            string raw = (layoutMode ?? "").Trim().ToLowerInvariant();
            if (raw == "single" || raw == "dual-lr" || raw == "dual-tb" || raw == "quad" || raw == "dual-auto" || raw == "custom")
            {
                return raw;
            }
            return isDual ? "dual-auto" : "single";
        }

        private async Task ExecuteRpcBackgroundAsync(string id, string action, JsonObject payload)
        {
            try
            {
                object? result = action == "checkMachine"
                    ? await HandleCheckMachineAsync(payload).ConfigureAwait(false)
                    : action == "init"
                        ? await HandleInitAsync().ConfigureAwait(false)
                        : action switch
                        {
                            "saveConfig" => HandleSaveConfig(payload),
                            "refreshCanvasState" => HandleRefreshCanvasState(),
                            "search" => HandleSearch(payload),
                            "importList" => HandleImportList(payload),
                            "checkOrders" => HandleCheckOrders(payload),
                            "saveBorderedPhoto" => HandleSaveBorderedPhoto(payload),
                            "print" => HandlePrint(payload),
                            "copyToUsb" => HandleCopyFiles(payload, isUsb: true),
                            "copyToDownloads" => HandleCopyFiles(payload, isUsb: false),
                            "postCanvas" => HandlePostCanvas(payload),
                            "postHubCanvas" => HandlePostHubCanvas(payload),
                            "printCanvas8x10" => HandlePrintCanvas8x10(payload),
                            "getHistory" => HandleGetHistory(payload),
                            "getCanvasHistory" => HandleGetCanvasHistory(payload),
                            "repostCanvas" => HandleRepostCanvas(payload),
                            "resolveCanvasPhoto" => HandleResolveCanvasPhoto(payload),
                            "setVoyage" => HandleSetVoyage(payload),
                            "instantReprint" => HandleInstantReprint(payload),
                            "clearHistory" => HandleClearHistory(payload),
                            "clearCanvasHistory" => HandleClearCanvasHistory(payload),
                            _ => throw new InvalidOperationException($"Unknown native action: {action}")
                        };

                PostRpcSuccess(id, result);
            }
            catch (Exception ex)
            {
                string errMsg = ex is AggregateException agg
                    ? (agg.Flatten().InnerExceptions.FirstOrDefault()?.Message ?? ex.Message)
                    : ex.Message;
                PostRpcError(id, errMsg);
            }
        }

        private void PostWebMessageSafe(object message)
        {
            if (_isDisposing || IsDisposed) return;
            string json = JsonSerializer.Serialize(message);
            try
            {
                if (InvokeRequired)
                {
                    BeginInvoke(new Action(() =>
                    {
                        if (!_isDisposing && !IsDisposed && _webView.CoreWebView2 != null)
                        {
                            _webView.CoreWebView2.PostWebMessageAsJson(json);
                        }
                    }));
                }
                else if (_webView.CoreWebView2 != null)
                {
                    _webView.CoreWebView2.PostWebMessageAsJson(json);
                }
            }
            catch { }
        }

        private void PostRpcSuccess(string id, object? data)
        {
            PostWebMessageSafe(new { type = "response", id, ok = true, data });
        }

        private void PostRpcError(string id, string error)
        {
            PostWebMessageSafe(new { type = "response", id, ok = false, error });
        }

        private void PostEvent(string eventName, object data)
        {
            PostWebMessageSafe(new { type = "event", @event = eventName, data });
        }

        // ========================================================================
        // CONFIG SERIALIZATION (INCLUDES PER-PC [JsonIgnore] RUNTIME FIELDS)
        // ========================================================================
        private static object SerializeConfigForUi(AppConfig cfg)
        {
            return new
            {
                cfg.MasterSyncFolder,
                cfg.PrintedFolder,
                cfg.OrdersFolder,
                IncomingOrdersFolder = cfg.IncomingOrdersFolder ?? "",
                cfg.DownloadsFolder,
                cfg.BorderedPrintsFolder,
                cfg.PrintshopFolder,
                cfg.HubAppCanvasFolder,
                cfg.CopyrightFolder,
                cfg.CCFolder,
                cfg.DestinationForWhiteImages,
                cfg.ToPrintFolder,
                cfg.MachineA,
                cfg.MachineB,
                cfg.MachineC,
                cfg.MachineD,
                cfg.CurrentVoyage,
                cfg.LastOrderId,
                cfg.FolderSyncVersion,
                cfg.HybridShip,
                cfg.SelectedMachine,
                cfg.UsbDrive,
                cfg.IsDarkModePreference,
                MediaSizes = cfg.MediaSizes ?? new List<string>(MainForm.DefaultMediaSizes),
                MediaSizeRules = cfg.MediaSizeRules ?? new List<MediaSizeRule>(),
                CustomTemplates = (cfg.CustomTemplates ?? new List<CustomTemplateRecord>()).Select(t => new
                {
                    t.Name,
                    t.Path,
                    t.IsDual,
                    LayoutMode = NormalizeLayoutMode(t.LayoutMode, t.IsDual),
                    PaperSize = string.IsNullOrWhiteSpace(t.PaperSize) ? "8x10" : t.PaperSize.Trim(),
                    Slots = t.Slots,
                    ImageDataUrl = (!string.IsNullOrWhiteSpace(t.Path) && File.Exists(t.Path))
                        ? ToBorderPhotoUrl(t.Path)
                        : null
                }).ToList()
            };
        }

        private void ApplyUiConfigToNative(JsonObject cfgNode)
        {
            static string Str(JsonObject o, string key, string fallback) =>
                o[key]?.GetValue<string>() ?? fallback;

            _config.MasterSyncFolder = Str(cfgNode, "MasterSyncFolder", _config.MasterSyncFolder);
            _config.PrintedFolder = Str(cfgNode, "PrintedFolder", _config.PrintedFolder);
            _config.OrdersFolder = Str(cfgNode, "OrdersFolder", _config.OrdersFolder);
            _config.IncomingOrdersFolder = Str(cfgNode, "IncomingOrdersFolder", _config.IncomingOrdersFolder ?? "").Trim();
            _config.DownloadsFolder = Str(cfgNode, "DownloadsFolder", _config.DownloadsFolder);
            _config.BorderedPrintsFolder = Str(cfgNode, "BorderedPrintsFolder", _config.BorderedPrintsFolder);
            _config.PrintshopFolder = Str(cfgNode, "PrintshopFolder", _config.PrintshopFolder);
            _config.HubAppCanvasFolder = Str(cfgNode, "HubAppCanvasFolder", _config.HubAppCanvasFolder);
            _config.CopyrightFolder = Str(cfgNode, "CopyrightFolder", _config.CopyrightFolder);
            _config.CCFolder = Str(cfgNode, "CCFolder", _config.CCFolder);
            _config.DestinationForWhiteImages = Str(cfgNode, "DestinationForWhiteImages", _config.DestinationForWhiteImages);
            _config.ToPrintFolder = Str(cfgNode, "ToPrintFolder", _config.ToPrintFolder);
            _config.MachineA = Str(cfgNode, "MachineA", _config.MachineA);
            _config.MachineB = Str(cfgNode, "MachineB", _config.MachineB);
            _config.MachineC = Str(cfgNode, "MachineC", _config.MachineC);
            _config.MachineD = Str(cfgNode, "MachineD", _config.MachineD);
            _config.CurrentVoyage = Str(cfgNode, "CurrentVoyage", _config.CurrentVoyage).Trim().ToUpperInvariant();
            _config.SelectedMachine = Str(cfgNode, "SelectedMachine", _config.SelectedMachine);
            _config.UsbDrive = Str(cfgNode, "UsbDrive", _config.UsbDrive);

            if (cfgNode["HybridShip"] != null) _config.HybridShip = cfgNode["HybridShip"]!.GetValue<bool>();
            if (cfgNode["IsDarkModePreference"] != null) _config.IsDarkModePreference = cfgNode["IsDarkModePreference"]!.GetValue<bool>();
            if (cfgNode["LastOrderId"] != null) _config.LastOrderId = Math.Max(_config.LastOrderId, cfgNode["LastOrderId"]!.GetValue<int>());

            if (cfgNode["MediaSizes"] is JsonArray sizesArr)
            {
                var list = new List<string>();
                foreach (var n in sizesArr)
                {
                    string s = n?.GetValue<string>()?.Trim() ?? "";
                    if (!string.IsNullOrEmpty(s)) list.Add(s);
                }
                if (list.Count > 0) _config.MediaSizes = list;
            }

            if (cfgNode["MediaSizeRules"] is JsonArray rulesArr)
            {
                var rules = JsonSerializer.Deserialize<List<MediaSizeRule>>(rulesArr.ToJsonString(), JsonOptions);
                if (rules != null) _config.MediaSizeRules = rules;
            }

            if (cfgNode["CustomTemplates"] is JsonArray tplArr)
            {
                var templates = new List<CustomTemplateRecord>();
                foreach (var item in tplArr)
                {
                    if (item is not JsonObject tObj) continue;
                    string name = tObj["Name"]?.GetValue<string>()?.Trim() ?? "";
                    string path = tObj["Path"]?.GetValue<string>()?.Trim() ?? "";
                    bool isDualRaw = tObj["IsDual"]?.GetValue<bool>() ?? false;
                    string layoutMode = NormalizeLayoutMode(tObj["LayoutMode"]?.GetValue<string>(), isDualRaw);
                    string paperSize = tObj["PaperSize"]?.GetValue<string>()?.Trim() ?? "";
                    if (string.IsNullOrWhiteSpace(paperSize)) paperSize = "8x10";
                    List<CustomBorderSlot>? slots = null;
                    if (tObj["Slots"] is JsonArray slotsArr && slotsArr.Count > 0)
                    {
                        try
                        {
                            var parsedSlots = JsonSerializer.Deserialize<List<CustomBorderSlot>>(slotsArr.ToJsonString(), JsonOptions);
                            if (parsedSlots != null && parsedSlots.Count > 0)
                            {
                                slots = parsedSlots;
                                layoutMode = "custom";
                            }
                        }
                        catch { }
                    }
                    bool isDual = layoutMode == "custom" ? (slots != null && slots.Count > 1) : layoutMode != "single";
                    string? dataUrl = tObj["ImageDataUrl"]?.GetValue<string>();

                    // If user uploaded a new custom border PNG in browser-style file input, persist it next to BorderedPrintsFolder
                    if (!string.IsNullOrEmpty(name) && !string.IsNullOrEmpty(dataUrl) && dataUrl.StartsWith("data:image/", StringComparison.OrdinalIgnoreCase))
                    {
                        try
                        {
                            string tplDir = Path.Combine(
                                !string.IsNullOrWhiteSpace(_config.BorderedPrintsFolder) ? _config.BorderedPrintsFolder : @"Z:\PixelsOrder\Prints",
                                "CustomTemplates"
                            );
                            Directory.CreateDirectory(tplDir);
                            string safeFile = LabEngine.SanitizePathToken(name, "Template") + ".png";
                            string targetPath = Path.Combine(tplDir, safeFile);
                            WriteDataUrlToFile(dataUrl, targetPath);
                            path = targetPath;
                        }
                        catch { }
                    }

                    if (!string.IsNullOrEmpty(name))
                    {
                        templates.Add(new CustomTemplateRecord
                        {
                            Name = name,
                            Path = path,
                            IsDual = isDual,
                            LayoutMode = layoutMode,
                            PaperSize = paperSize,
                            Slots = slots
                        });
                    }
                }
                _config.CustomTemplates = templates;
            }
        }

        // ========================================================================
        // NATIVE RPC HANDLERS
        // ========================================================================
        private async Task<object> HandleInitAsync()
        {
            _config = AppConfig.Load();
            ApplyNativeWindowThemeChrome(_config.IsDarkModePreference);
            string historyPath = LabEngine.GetUnifiedHistoryFilePath(_config);
            string canvasHistoryPath = LabEngine.GetUnifiedCanvasHistoryFilePath(_config);
            string printshopDir = _config.PrintshopFolder;

            // Spread independent startup SMB/local reads across cores in parallel for smoother launch
            Task<List<HistoryRecord>> historyTask = Task.Run(() => LabEngine.ReadHistoryRecordsFromFile(historyPath));
            Task<List<CanvasHistoryRecord>> canvasHistoryTask = Task.Run(() => LabEngine.ReadCanvasHistoryRecordsFromFile(canvasHistoryPath, printshopDir));
            Task<int> nextCanvasTask = Task.Run(ComputeNextCanvasNumber);
            Task<List<object>> hubOrdersTask = Task.Run(ScanHubCanvasOrders);
            Task<string> latestOrderTask = Task.Run(DetectLatestDownloadFolder);

            await Task.WhenAll(historyTask, canvasHistoryTask, nextCanvasTask, hubOrdersTask, latestOrderTask).ConfigureAwait(false);

            return new
            {
                config = SerializeConfigForUi(_config),
                nextCanvasNumber = nextCanvasTask.Result,
                hubCanvasOrders = hubOrdersTask.Result,
                lastOrderText = latestOrderTask.Result,
                history = historyTask.Result,
                canvasHistory = canvasHistoryTask.Result
            };
        }

        private static string NormalizeFolderForCompare(string? path)
        {
            return (path ?? string.Empty).Trim().TrimEnd('\\', '/');
        }

        private object HandleSaveConfig(JsonObject payload)
        {
            bool syncAllPcs = payload["syncAllPcs"]?.GetValue<bool>() ?? false;
            bool prevDarkMode = _config.IsDarkModePreference;
            string prevMaster = NormalizeFolderForCompare(_config.MasterSyncFolder);
            string prevDownloads = NormalizeFolderForCompare(_config.DownloadsFolder);
            string prevPrintshop = NormalizeFolderForCompare(_config.PrintshopFolder);
            string prevHubCanvas = NormalizeFolderForCompare(_config.HubAppCanvasFolder);
            string prevOrders = NormalizeFolderForCompare(_config.OrdersFolder);
            string prevIncoming = NormalizeFolderForCompare(_config.IncomingOrdersFolder);
            string prevVoyage = (_config.CurrentVoyage ?? "").Trim();

            if (payload["config"] is JsonObject cfgNode)
            {
                ApplyUiConfigToNative(cfgNode);
            }
            if (_config.IsDarkModePreference != prevDarkMode)
            {
                ApplyNativeWindowThemeChrome(_config.IsDarkModePreference);
            }
            _lastSelfConfigWriteUtc = DateTime.UtcNow;
            _config.Save(syncAllFoldersAcrossPcs: syncAllPcs);
            _lastSelfConfigWriteUtc = DateTime.UtcNow;

            bool masterChanged = !string.Equals(prevMaster, NormalizeFolderForCompare(_config.MasterSyncFolder), StringComparison.OrdinalIgnoreCase);
            bool downloadsChanged = !string.Equals(prevDownloads, NormalizeFolderForCompare(_config.DownloadsFolder), StringComparison.OrdinalIgnoreCase);
            bool printshopChanged = !string.Equals(prevPrintshop, NormalizeFolderForCompare(_config.PrintshopFolder), StringComparison.OrdinalIgnoreCase);
            bool hubCanvasChanged = !string.Equals(prevHubCanvas, NormalizeFolderForCompare(_config.HubAppCanvasFolder), StringComparison.OrdinalIgnoreCase);
            bool ordersChanged = !string.Equals(prevOrders, NormalizeFolderForCompare(_config.OrdersFolder), StringComparison.OrdinalIgnoreCase);
            bool incomingChanged = !string.Equals(prevIncoming, NormalizeFolderForCompare(_config.IncomingOrdersFolder), StringComparison.OrdinalIgnoreCase);
            bool voyageChanged = !string.Equals(prevVoyage, (_config.CurrentVoyage ?? "").Trim(), StringComparison.OrdinalIgnoreCase);

            bool watchedFoldersChanged =
                masterChanged ||
                downloadsChanged ||
                printshopChanged ||
                hubCanvasChanged ||
                ordersChanged ||
                incomingChanged;

            if (ordersChanged || voyageChanged)
            {
                _hasCompletedSessionOrderScan = false;
            }

            if (watchedFoldersChanged)
            {
                SetupWatchers();
            }
            else if (voyageChanged)
            {
                TriggerBackgroundOrderIndexWarmup();
            }

            int nextCanvas;
            if (printshopChanged || hubCanvasChanged)
            {
                nextCanvas = ComputeNextCanvasNumber();
            }
            else
            {
                int cachedNext;
                lock (_canvasSnapshotLock)
                {
                    cachedNext = _lastPublishedNextCanvasNumber;
                }
                nextCanvas = cachedNext > 0 ? cachedNext : ComputeNextCanvasNumber();
            }

            List<object>? hubOrders = hubCanvasChanged ? ScanHubCanvasOrders() : null;
            string? latestOrder = downloadsChanged ? DetectLatestDownloadFolder() : null;

            if (printshopChanged || hubCanvasChanged)
            {
                PostEvent("nextCanvasUpdated", new { nextCanvasNumber = nextCanvas });
            }
            if (hubCanvasChanged && hubOrders != null)
            {
                PostEvent("hubCanvasUpdated", new { items = hubOrders });
            }

            return new
            {
                saved = true,
                config = SerializeConfigForUi(_config),
                nextCanvasNumber = nextCanvas,
                hubCanvasOrders = hubOrders,
                lastOrderText = latestOrder
            };
        }

        private object HandleRefreshCanvasState()
        {
            long nowTicks = DateTime.UtcNow.Ticks;
            long prevTicks = Interlocked.Read(ref _lastCanvasFocusRefreshUtcTicks);
            if (nowTicks - prevTicks < TimeSpan.FromMilliseconds(900).Ticks)
            {
                return new { unchanged = true };
            }
            Interlocked.Exchange(ref _lastCanvasFocusRefreshUtcTicks, nowTicks);

            EnsurePrintshopAndHubWatchersAttached();
            bool printshopChanged = TryScanPrintshopIfChanged(out int nextCanvas);
            bool hubChanged = TryScanHubCanvasIfChanged(out List<object> hubOrders);

            if (!printshopChanged && !hubChanged)
            {
                return new { unchanged = true };
            }

            return new
            {
                unchanged = false,
                nextCanvasNumber = printshopChanged ? (int?)nextCanvas : null,
                hubCanvasOrders = hubChanged ? hubOrders : null
            };
        }

        private void TriggerCanvasFocusRefresh()
        {
            if (_isDisposing || !_appReadySignaled) return;
            try
            {
                lock (_watcherLock)
                {
                    if (_isDisposing) return;
                    _canvasFocusDebounce?.Dispose();
                    _canvasFocusDebounce = new System.Threading.Timer(_ =>
                    {
                        if (_isDisposing) return;
                        if (Interlocked.CompareExchange(ref _canvasFocusRefreshBusy, 1, 0) != 0) return;
                        try
                        {
                            Interlocked.Exchange(ref _lastCanvasFocusRefreshUtcTicks, DateTime.UtcNow.Ticks);
                            EnsurePrintshopAndHubWatchersAttached();
                            if (TryScanPrintshopIfChanged(out int nextCanvas))
                            {
                                PostEvent("nextCanvasUpdated", new { nextCanvasNumber = nextCanvas });
                            }
                            if (TryScanHubCanvasIfChanged(out List<object> hubOrders))
                            {
                                PostEvent("hubCanvasUpdated", new { items = hubOrders });
                            }
                        }
                        catch { }
                        finally
                        {
                            Interlocked.Exchange(ref _canvasFocusRefreshBusy, 0);
                        }
                    }, null, 250, Timeout.Infinite);
                }
            }
            catch { }
        }

        private async Task<object> HandleCheckMachineAsync(JsonObject payload)
        {
            string machine = payload["machine"]?.GetValue<string>() ?? _config.SelectedMachine;
            string path = LabEngine.GetMachineFolder(_config, machine);
            if (string.IsNullOrWhiteSpace(path)) return new { online = false };

            bool exists = false;
            using var delayCts = new CancellationTokenSource();
            try
            {
                Task<bool> checkTask = Task.Run(() => Directory.Exists(path));
                Task delayTask = Task.Delay(2500, delayCts.Token);
                Task completed = await Task.WhenAny(checkTask, delayTask).ConfigureAwait(false);
                if (completed == checkTask)
                {
                    delayCts.Cancel();
                    exists = await checkTask.ConfigureAwait(false);
                }
            }
            catch { exists = false; }

            return new { online = exists };
        }

        private object HandleSearch(JsonObject payload)
        {
            var cts = new CancellationTokenSource();
            lock (_searchCtsLock)
            {
                // Cancel prior in-flight search without disposing its CTS while it is still reading its token
                try { _searchCts?.Cancel(); } catch { }
                _searchCts = cts;
            }

            try
            {
                CancellationToken token = cts.Token;
                string query = (payload["query"]?.GetValue<string>() ?? "").Trim();
                if (query.Length <= 3)
                {
                    return new { files = Array.Empty<object>(), statusMessage = "Ready - Found 0 matching files." };
                }

                string queryWithoutExt = LabEngine.QueryExtRegex.Replace(query, "").Trim();
                var matchedPaths = new List<string>();
                string? foundCabin = null;
                string? foundSize = null;
                bool isOrder = false;
                string canonicalOrderId = queryWithoutExt;

                try
                {
                    // 1. Cabin Search (4-5 chars)
                    if (LabEngine.CabinSearchRegex.IsMatch(query) ||
                        (query.Length >= 4 && query.Length <= 5 && !query.Contains(' ') && !query.Contains(',')))
                    {
                        foundCabin = query;
                        string safeCabin = LabEngine.SanitizePathToken(query);
                        var searchRoots = new[]
                        {
                            Path.Combine(_config.PrintedFolder, safeCabin),
                            Path.Combine(_config.DownloadsFolder, safeCabin)
                        };

                        var bag = new ConcurrentBag<string>();
                        foreach (string root in searchRoots)
                        {
                            if (token.IsCancellationRequested) break;
                            if (!Directory.Exists(root)) continue;
                            LabEngine.FastEnumerateImageFilesParallel(root, file => bag.Add(file), token);
                        }
                        matchedPaths.AddRange(bag);
                    }
                    // 2. Order ID Search (7-8 digits)
                    else if (LabEngine.OrderSearchRegex.IsMatch(queryWithoutExt))
                    {
                        isOrder = true;
                        var orderHit = FindOrderById(queryWithoutExt, token);
                        if (orderHit != null)
                        {
                            foundCabin = orderHit.Cabin;
                            foundSize = string.IsNullOrWhiteSpace(orderHit.PrintSize) ? null : orderHit.PrintSize;
                            canonicalOrderId = !string.IsNullOrWhiteSpace(orderHit.OrderId) ? orderHit.OrderId : queryWithoutExt;

                            var targetPhotos = new HashSet<string>(
                                orderHit.FilePaths
                                    .Select(fp => LabEngine.SafeGetFileName(fp).Trim())
                                    .Where(fn => !string.IsNullOrEmpty(fn) && fn.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) < 0),
                                StringComparer.OrdinalIgnoreCase
                            );
                            if (targetPhotos.Count > 0 && !token.IsCancellationRequested)
                            {
                                canonicalOrderId = ResolveLowestDuplicateOrderIdReadOnly(
                                    orderHit,
                                    canonicalOrderId,
                                    targetPhotos,
                                    token
                                );
                            }

                            matchedPaths.AddRange(orderHit.FilePaths.Where(File.Exists).Distinct(StringComparer.OrdinalIgnoreCase));
                        }
                    }
                    // 3. Strict exact photo filename search (PrintedFolder + all subfolders only, ignores extension)
                    else
                    {
                        var exactSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                        foreach (string rawPart in LabEngine.TokenSplitRegex.Split(query))
                        {
                            string cleaned = rawPart.Trim().Trim('"');
                            if (cleaned.Length == 0) continue;

                            int slashIdx = cleaned.LastIndexOfAny(new[] { '\\', '/' });
                            if (slashIdx >= 0 && slashIdx < cleaned.Length - 1)
                            {
                                cleaned = cleaned.Substring(slashIdx + 1).Trim();
                            }
                            if (cleaned.Length == 0) continue;

                            string withoutImgExt = LabEngine.ImageExtStripRegex.Replace(cleaned, "").Trim();

                            if (withoutImgExt.Length > 0) exactSet.Add(withoutImgExt);
                            exactSet.Add(cleaned);
                        }

                        if (exactSet.Count > 0 &&
                            !string.IsNullOrWhiteSpace(_config.PrintedFolder) &&
                            Directory.Exists(_config.PrintedFolder))
                        {
                            var bag = new ConcurrentBag<string>();
                            LabEngine.FastEnumerateImageFilesParallel(
                                _config.PrintedFolder,
                                file =>
                                {
                                    string fileName = LabEngine.SafeGetFileName(file);
                                    string baseName = LabEngine.SafeGetFileNameWithoutExtension(file);
                                    if (exactSet.Contains(baseName) || exactSet.Contains(fileName))
                                    {
                                        bag.Add(file);
                                    }
                                },
                                token
                            );
                            matchedPaths.AddRange(bag);
                        }
                    }
                }
                catch (OperationCanceledException)
                {
                    return new
                    {
                        files = Array.Empty<object>(),
                        cancelled = true,
                        statusMessage = ""
                    };
                }

                if (token.IsCancellationRequested)
                {
                    return new
                    {
                        files = Array.Empty<object>(),
                        cancelled = true,
                        statusMessage = ""
                    };
                }

                var uniqueFiles = LabEngine.DeduplicatePathsByFileName(
                        matchedPaths,
                        _config.PrintedFolder,
                        _config.DownloadsFolder,
                        sortByFileName: true
                    )
                    .Select(fp => new
                    {
                        id = fp + "_" + Guid.NewGuid().ToString("N").Substring(0, 6),
                        FileName = LabEngine.SafeGetFileName(fp),
                        FullPath = fp,
                        Checked = true,
                        Cabin = foundCabin,
                        PreviewUrl = ToPhotoUrl(fp)
                    })
                    .ToList();

                string statusMsg = isOrder
                    ? (uniqueFiles.Count > 0
                        ? $"Found Order {canonicalOrderId} with {uniqueFiles.Count} photo(s) (ready to print)."
                        : $"Order {canonicalOrderId} not found in current cruise ({_config.CurrentVoyage}) or photos not in {_config.PrintedFolder}.")
                    : $"Ready - Found {uniqueFiles.Count} matching files.";

                return new
                {
                    files = uniqueFiles,
                    cabin = foundCabin,
                    size = foundSize,
                    isOrder,
                    orderId = canonicalOrderId,
                    cancelled = false,
                    statusMessage = statusMsg
                };
            }
            finally
            {
                lock (_searchCtsLock)
                {
                    if (ReferenceEquals(_searchCts, cts))
                    {
                        _searchCts = null;
                    }
                }
                try { cts.Dispose(); } catch { }
            }
        }

        /// <summary>
        /// Strictly read-only duplicate order check: if another order in memory or ordersDir
        /// contains the exact same set of photo filenames and has a lower Order ID number
        /// (e.g. 1111113 vs 1111114), returns the lowest matching Order ID without modifying any files on disk.
        /// </summary>
        private string ResolveLowestDuplicateOrderIdReadOnly(
            CabinOrderInfo orderHit,
            string currentOrderId,
            HashSet<string> targetPhotos,
            CancellationToken token)
        {
            string bestOrderId = currentOrderId;
            if (targetPhotos.Count == 0) return bestOrderId;

            string targetSignature = LabEngine.BuildOrderPhotoSetSignature(targetPhotos);
            if (string.IsNullOrEmpty(targetSignature)) return bestOrderId;

            string currentVoyage = LabEngine.GetNetworkVoyage(_config);
            DateTime? cutoff = LabEngine.GetCruiseCutoffDateTime(currentVoyage);

            // 1. Check in-memory live incoming orders (instant)
            foreach (var cand in _incomingOrdersById.Values)
            {
                if (token.IsCancellationRequested) return bestOrderId;
                if (cand == null || string.IsNullOrWhiteSpace(cand.OrderId)) continue;
                if (!LabEngine.OrderSearchRegex.IsMatch(cand.OrderId.Trim())) continue;
                if (LabEngine.CompareOrderIdsAscending(cand.OrderId, bestOrderId) >= 0) continue;

                DateTime capturedLocal = new DateTime(cand.CapturedUtcTicks, DateTimeKind.Utc).ToLocalTime();
                if (cutoff.HasValue && capturedLocal < cutoff.Value) continue;

                if (string.Equals(LabEngine.BuildOrderPhotoSetSignature(cand.FilePaths), targetSignature, StringComparison.Ordinal))
                {
                    bestOrderId = cand.OrderId.Trim();
                }
            }

            // 2. Check in-memory parsed order details cache (instant)
            foreach (var kv in _parsedOrderDetailsCache)
            {
                if (token.IsCancellationRequested) return bestOrderId;
                var cand = kv.Value;
                if (cand == null || string.IsNullOrWhiteSpace(cand.OrderId)) continue;
                if (!LabEngine.OrderSearchRegex.IsMatch(cand.OrderId.Trim())) continue;
                if (LabEngine.CompareOrderIdsAscending(cand.OrderId, bestOrderId) >= 0) continue;
                if (!string.IsNullOrWhiteSpace(cand.SourcePath) && !LabEngine.IsOrderFileWithinCruiseWindow(cand.SourcePath, cutoff)) continue;

                if (string.Equals(LabEngine.BuildOrderPhotoSetSignature(cand.FilePaths), targetSignature, StringComparison.Ordinal))
                {
                    bestOrderId = cand.OrderId.Trim();
                }
            }

            // 3. Strictly read-only scan of ordersDir (and incomingDir if distinct) for any lower Order ID .txt
            string ordersDir = !string.IsNullOrWhiteSpace(_config.OrdersFolder) ? _config.OrdersFolder : @"Z:\PixelsOrder\Processed";
            string incomingDir = _config.GetEffectiveIncomingOrdersFolder();

            var dirsToScan = new[] { ordersDir, incomingDir }
                .Where(d => !string.IsNullOrWhiteSpace(d) && Directory.Exists(d))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            foreach (string dir in dirsToScan)
            {
                if (token.IsCancellationRequested) break;
                bestOrderId = LabEngine.FindLowestMatchingOrderIdReadOnly(
                    dir,
                    bestOrderId,
                    orderHit.SourcePath,
                    targetPhotos,
                    cutoff,
                    token
                );
            }

            return bestOrderId;
        }

        private CabinOrderInfo? FindOrderById(string orderId, CancellationToken token)
        {
            string currentVoyage = LabEngine.GetNetworkVoyage(_config);
            DateTime? cutoff = LabEngine.GetCruiseCutoffDateTime(currentVoyage);
            string ordersDir = !string.IsNullOrWhiteSpace(_config.OrdersFolder) ? _config.OrdersFolder : @"Z:\PixelsOrder\Processed";
            string printedDir = !string.IsNullOrWhiteSpace(_config.PrintedFolder) ? _config.PrintedFolder : @"Z:\Printed";

            // 0. Instant <1ms hit from Live Incoming Order Capture store (retains snapshots after Pixels moves the .txt)
            EnsureIncomingOrdersLoaded(refreshSharedIfChanged: true, currentVoyage);
            if (_incomingOrdersById.TryGetValue(orderId, out CapturedIncomingOrder? incomingHit) && incomingHit != null)
            {
                DateTime capturedLocal = new DateTime(incomingHit.CapturedUtcTicks, DateTimeKind.Utc).ToLocalTime();
                if (!cutoff.HasValue || capturedLocal >= cutoff.Value)
                {
                    return ToCabinOrderInfo(incomingHit);
                }
            }

            // 1. Instant <1ms hit from in-memory order index (covers YYYYMMDD\<OrderID>\<OrderID>.txt)
            var indexedHit = _orderCabinIndex.Values.FirstOrDefault(v =>
                v.OrderId.Equals(orderId, StringComparison.OrdinalIgnoreCase) &&
                (!cutoff.HasValue || v.OrderDate >= cutoff.Value) &&
                File.Exists(v.FullPath));
            if (indexedHit != null)
            {
                if (_parsedOrderDetailsCache.TryGetValue(indexedHit.FullPath, out CabinOrderInfo? cachedInfo))
                    return ResolveOrderPhotoPaths(cachedInfo);

                string text = Program.SafeReadAllText(indexedHit.FullPath);
                if (!string.IsNullOrEmpty(text))
                {
                    var parsed = LabEngine.ParseOrderFileContent(indexedHit.FullPath, orderId, indexedHit.Cabin, text, printedDir);
                    CacheParsedOrderDetails(indexedHit.FullPath, parsed);
                    return ResolveOrderPhotoPaths(parsed);
                }
            }

            // 2. Recursive pruned scan across OrdersFolder (including YYYYMMDD\<OrderID>\<OrderID>.txt)
            if (!string.IsNullOrWhiteSpace(ordersDir) && Directory.Exists(ordersDir))
            {
                string directTxt = Path.Combine(ordersDir, orderId + ".txt");
                if (File.Exists(directTxt) && LabEngine.IsOrderFileWithinCruiseWindow(directTxt, cutoff))
                {
                    string text = Program.SafeReadAllText(directTxt);
                    string cab = LabEngine.ExtractCabinFastFromHeader(directTxt);
                    return ResolveOrderPhotoPaths(LabEngine.ParseOrderFileContent(directTxt, orderId, cab, text, printedDir));
                }

                try
                {
                    var pendingDirs = new Stack<DirectoryInfo>();
                    pendingDirs.Push(new DirectoryInfo(ordersDir));

                    while (pendingDirs.Count > 0)
                    {
                        if (token.IsCancellationRequested) break;
                        DirectoryInfo currDir = pendingDirs.Pop();
                        string dirName = currDir.Name;

                        bool isDateFolder = dirName.Length == 8 &&
                                            dirName.StartsWith("20", StringComparison.Ordinal) &&
                                            DateTime.TryParseExact(dirName, "yyyyMMdd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);

                        if (isDateFolder)
                        {
                            string fastOrderTxt = Path.Combine(currDir.FullName, orderId, orderId + ".txt");
                            if (File.Exists(fastOrderTxt) && LabEngine.IsOrderFileWithinCruiseWindow(fastOrderTxt, cutoff))
                            {
                                string text = Program.SafeReadAllText(fastOrderTxt);
                                string cab = LabEngine.ExtractCabinFastFromHeader(fastOrderTxt);
                                return ResolveOrderPhotoPaths(LabEngine.ParseOrderFileContent(fastOrderTxt, orderId, cab, text, printedDir));
                            }
                        }

                        string directInSub = Path.Combine(currDir.FullName, orderId + ".txt");
                        if (File.Exists(directInSub) && LabEngine.IsOrderFileWithinCruiseWindow(directInSub, cutoff))
                        {
                            string text = Program.SafeReadAllText(directInSub);
                            string cab = LabEngine.ExtractCabinFastFromHeader(directInSub);
                            return ResolveOrderPhotoPaths(LabEngine.ParseOrderFileContent(directInSub, orderId, cab, text, printedDir));
                        }

                        IEnumerable<DirectoryInfo>? subDirs = null;
                        try { subDirs = currDir.EnumerateDirectories(); } catch { }
                        if (subDirs != null)
                        {
                            foreach (DirectoryInfo sd in subDirs)
                            {
                                if (token.IsCancellationRequested) break;
                                if ((sd.Attributes & FileAttributes.ReparsePoint) != 0) continue;
                                if (isDateFolder && (sd.Name.Length == 7 || sd.Name.Length == 8) && int.TryParse(sd.Name, out _))
                                    continue;
                                if (!LabEngine.ShouldSkipSubfolderDuringOrderScan(sd, cutoff))
                                    pendingDirs.Push(sd);
                            }
                        }
                    }
                }
                catch { }
            }

            // 3. Fallback: check current voyage Print History.xls
            string historyPath = LabEngine.GetUnifiedHistoryFilePath(_config, currentVoyage);
            var rec = LabEngine.ReadHistoryRecordsFromFile(historyPath)
                .LastOrDefault(r => r.OrderId.Equals(orderId, StringComparison.OrdinalIgnoreCase));
            if (rec != null)
            {
                var paths = rec.FilesRaw.Split(new[] { " | " }, StringSplitOptions.RemoveEmptyEntries)
                    .Select(fn => ResolvePhotoPath(fn.Trim(), rec.Cabin))
                    .ToList();
                return new CabinOrderInfo
                {
                    OrderId = rec.OrderId,
                    Cabin = rec.Cabin,
                    PrintSize = rec.PrintSize,
                    OrderType = rec.Category,
                    Qty = int.TryParse(rec.Quantity, out int q) ? q : 1,
                    SourcePath = historyPath,
                    FilePaths = paths
                };
            }

            return null;
        }

        private void CacheParsedOrderDetails(string key, CabinOrderInfo info)
        {
            if (string.IsNullOrWhiteSpace(key) || info == null) return;
            if (_parsedOrderDetailsCache.Count >= MaxParsedOrderCacheEntries)
            {
                _parsedOrderDetailsCache.Clear();
            }
            _parsedOrderDetailsCache[key] = info;
        }

        private void CacheResolvedPhotoPath(string fullPath)
        {
            if (string.IsNullOrWhiteSpace(fullPath)) return;
            try
            {
                if (_photoPathCache.Count >= MaxPhotoPathCacheEntries)
                {
                    _photoPathCache.Clear();
                }

                string fn = LabEngine.SafeGetFileName(fullPath);
                string bn = LabEngine.SafeGetFileNameWithoutExtension(fullPath);
                int incomingPriority = LabEngine.GetPhotoSourcePriority(fullPath, _config.PrintedFolder, _config.DownloadsFolder);

                void UpsertKey(string key)
                {
                    if (string.IsNullOrWhiteSpace(key)) return;
                    _photoPathCache.AddOrUpdate(
                        key,
                        fullPath,
                        (_, existing) =>
                        {
                            int existingPriority = LabEngine.GetPhotoSourcePriority(existing, _config.PrintedFolder, _config.DownloadsFolder);
                            return incomingPriority <= existingPriority ? fullPath : existing;
                        }
                    );
                }

                UpsertKey(fn);
                UpsertKey(bn);
            }
            catch { }
        }

        private CabinOrderInfo ResolveOrderPhotoPaths(CabinOrderInfo source)
        {
            var resolved = new List<string>(source.FilePaths.Count);
            foreach (string fp in source.FilePaths)
            {
                if (string.IsNullOrWhiteSpace(fp)) continue;
                resolved.Add(ResolvePhotoPath(fp, source.Cabin));
            }
            var deduped = LabEngine.DeduplicatePathsByFileName(
                resolved,
                _config.PrintedFolder,
                _config.DownloadsFolder,
                sortByFileName: false
            );
            return new CabinOrderInfo
            {
                OrderId = source.OrderId,
                Cabin = source.Cabin,
                PrintSize = source.PrintSize,
                PrintName = source.PrintName,
                OrderType = source.OrderType,
                Qty = source.Qty,
                SourcePath = source.SourcePath,
                IsFromHistory = source.IsFromHistory,
                FilePaths = deduped
            };
        }

        private string ResolvePhotoPath(string fileNameOrPath, string? cabinHint = null)
        {
            string clean = (fileNameOrPath ?? "").Trim().Trim('"', '\'');
            if (string.IsNullOrWhiteSpace(clean)) return "";

            if (Path.IsPathRooted(clean) && File.Exists(clean))
            {
                CacheResolvedPhotoPath(clean);
                return clean;
            }

            string fileName = Path.GetFileName(clean);
            string baseName = Path.GetFileNameWithoutExtension(clean);
            if (string.IsNullOrWhiteSpace(fileName)) return clean;

            string safeCabin = LabEngine.SanitizePathToken(cabinHint);

            // 1. Direct O(1) checks in cabin subfolders first (Printed\{cabin} before Downloads\{cabin})
            if (!string.IsNullOrWhiteSpace(safeCabin))
            {
                string[] cabinCandidates =
                {
                    !string.IsNullOrWhiteSpace(_config.PrintedFolder) ? Path.Combine(_config.PrintedFolder, safeCabin, fileName) : "",
                    !string.IsNullOrWhiteSpace(_config.DownloadsFolder) ? Path.Combine(_config.DownloadsFolder, safeCabin, fileName) : "",
                    !string.IsNullOrWhiteSpace(_config.ToPrintFolder) ? Path.Combine(_config.ToPrintFolder, safeCabin, fileName) : ""
                };
                foreach (string candidate in cabinCandidates)
                {
                    if (!string.IsNullOrWhiteSpace(candidate) && File.Exists(candidate))
                    {
                        CacheResolvedPhotoPath(candidate);
                        return candidate;
                    }
                }
            }

            // 2. Direct O(1) checks in root lab folders
            string[] rootCandidates =
            {
                !string.IsNullOrWhiteSpace(_config.PrintedFolder) ? Path.Combine(_config.PrintedFolder, fileName) : "",
                !string.IsNullOrWhiteSpace(_config.DownloadsFolder) ? Path.Combine(_config.DownloadsFolder, fileName) : "",
                !string.IsNullOrWhiteSpace(_config.BorderedPrintsFolder) ? Path.Combine(_config.BorderedPrintsFolder, fileName) : ""
            };
            foreach (string candidate in rootCandidates)
            {
                if (!string.IsNullOrWhiteSpace(candidate) && File.Exists(candidate))
                {
                    CacheResolvedPhotoPath(candidate);
                    return candidate;
                }
            }

            // 3. Instant session cache lookup (validated with File.Exists)
            if (_photoPathCache.TryGetValue(fileName, out string? cachedExact) && File.Exists(cachedExact))
                return cachedExact;
            if (!string.IsNullOrWhiteSpace(baseName) &&
                _photoPathCache.TryGetValue(baseName, out string? cachedBase) &&
                File.Exists(cachedBase))
                return cachedBase;

            // 4. Targeted nested scan inside the cabin's subfolders (Printed\{cabin} before Downloads\{cabin})
            if (!string.IsNullOrWhiteSpace(safeCabin))
            {
                string[] cabinRoots =
                {
                    !string.IsNullOrWhiteSpace(_config.PrintedFolder) ? Path.Combine(_config.PrintedFolder, safeCabin) : "",
                    !string.IsNullOrWhiteSpace(_config.DownloadsFolder) ? Path.Combine(_config.DownloadsFolder, safeCabin) : "",
                    !string.IsNullOrWhiteSpace(_config.ToPrintFolder) ? Path.Combine(_config.ToPrintFolder, safeCabin) : ""
                };
                foreach (string cabinRoot in cabinRoots)
                {
                    if (string.IsNullOrWhiteSpace(cabinRoot) || !Directory.Exists(cabinRoot)) continue;
                    foreach (string fp in LabEngine.FastEnumerateImageFiles(cabinRoot, CancellationToken.None))
                    {
                        CacheResolvedPhotoPath(fp);
                        string fn = Path.GetFileName(fp);
                        string bn = Path.GetFileNameWithoutExtension(fp);
                        if (fn.Equals(fileName, StringComparison.OrdinalIgnoreCase) ||
                            (!string.IsNullOrWhiteSpace(baseName) && bn.Equals(baseName, StringComparison.OrdinalIgnoreCase)))
                        {
                            return fp;
                        }
                    }
                }
            }

            // 5. Session-cached recursive scan across Printed & Downloads subfolders (date/event/photographer folders)
            lock (_photoScanLock)
            {
                if (_photoPathCache.TryGetValue(fileName, out string? recheckExact) && File.Exists(recheckExact))
                    return recheckExact;
                if (!string.IsNullOrWhiteSpace(baseName) &&
                    _photoPathCache.TryGetValue(baseName, out string? recheckBase) &&
                    File.Exists(recheckBase))
                    return recheckBase;

                long nowTicks = DateTime.UtcNow.Ticks;
                long cooldownTicks = TimeSpan.FromSeconds(15).Ticks;
                if (nowTicks - _lastPhotoFullScanUtcTicks >= cooldownTicks)
                {
                    _lastPhotoFullScanUtcTicks = nowTicks;
                    var scanRoots = new[]
                    {
                        _config.PrintedFolder,
                        _config.DownloadsFolder,
                        _config.BorderedPrintsFolder
                    }
                    .Where(d => !string.IsNullOrWhiteSpace(d) && Directory.Exists(d))
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                    foreach (string root in scanRoots)
                    {
                        LabEngine.FastEnumerateImageFilesParallel(root, CacheResolvedPhotoPath, CancellationToken.None);
                    }
                }
            }

            if (_photoPathCache.TryGetValue(fileName, out string? scannedExact) && File.Exists(scannedExact))
                return scannedExact;
            if (!string.IsNullOrWhiteSpace(baseName) &&
                _photoPathCache.TryGetValue(baseName, out string? scannedBase) &&
                File.Exists(scannedBase))
                return scannedBase;

            return Path.IsPathRooted(clean)
                ? clean
                : Path.Combine(_config.PrintedFolder, fileName);
        }

        private object HandleImportList(JsonObject payload)
        {
            string rawText = payload["rawText"]?.GetValue<string>() ?? "";
            var targetNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (string line in rawText.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries))
            {
                foreach (string part in line.Split(new[] { '\t', ',' }))
                {
                    string clean = part.Trim().Trim('"', '\'');
                    if (string.IsNullOrWhiteSpace(clean)) continue;
                    if (clean.Equals("file name", StringComparison.OrdinalIgnoreCase) ||
                        clean.Equals("filename", StringComparison.OrdinalIgnoreCase) ||
                        clean.Equals("filepath", StringComparison.OrdinalIgnoreCase)) continue;
                    if (clean.IndexOf("copyright release", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                    string safeFn = LabEngine.SafeGetFileName(clean);
                    if (!string.IsNullOrEmpty(safeFn)) targetNames.Add(safeFn);
                }
            }

            var targetBases = new HashSet<string>(
                targetNames.Select(LabEngine.SafeGetFileNameWithoutExtension).Where(x => !string.IsNullOrEmpty(x)),
                StringComparer.OrdinalIgnoreCase
            );

            var matchedBag = new ConcurrentBag<string>();
            var roots = new[] { _config.PrintedFolder, _config.DownloadsFolder }
                .Where(d => !string.IsNullOrWhiteSpace(d) && Directory.Exists(d))
                .Distinct(StringComparer.OrdinalIgnoreCase);

            foreach (string root in roots)
            {
                LabEngine.FastEnumerateImageFilesParallel(
                    root,
                    fp =>
                    {
                        string fn = LabEngine.SafeGetFileName(fp);
                        string bn = LabEngine.SafeGetFileNameWithoutExtension(fp);
                        if (targetNames.Contains(fn) || targetBases.Contains(bn))
                        {
                            matchedBag.Add(fp);
                        }
                    },
                    CancellationToken.None
                );
            }

            var matchedPaths = matchedBag.ToList();
            var resolvedFileNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var resolvedBaseNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (string fp in matchedPaths)
            {
                string fn = LabEngine.SafeGetFileName(fp);
                string bn = LabEngine.SafeGetFileNameWithoutExtension(fp);
                if (!string.IsNullOrEmpty(fn)) resolvedFileNames.Add(fn);
                if (!string.IsNullOrEmpty(bn)) resolvedBaseNames.Add(bn);
            }

            foreach (string target in targetNames)
            {
                string targetBase = LabEngine.SafeGetFileNameWithoutExtension(target);
                if (!resolvedFileNames.Contains(target) &&
                    (string.IsNullOrEmpty(targetBase) || !resolvedBaseNames.Contains(targetBase)))
                {
                    matchedPaths.Add(Path.Combine(_config.PrintedFolder, target));
                    resolvedFileNames.Add(target);
                    if (!string.IsNullOrEmpty(targetBase)) resolvedBaseNames.Add(targetBase);
                }
            }

            return LabEngine.DeduplicatePathsByFileName(
                    matchedPaths,
                    _config.PrintedFolder,
                    _config.DownloadsFolder,
                    sortByFileName: true
                )
                .Select(fp => new
                {
                    id = fp + "_" + Guid.NewGuid().ToString("N").Substring(0, 6),
                    FileName = Path.GetFileName(fp),
                    FullPath = fp,
                    Checked = true,
                    PreviewUrl = ToPhotoUrl(fp)
                })
                .ToList();
        }

        // ========================================================================
        // CHECK ORDER IDS (EXACT v3.92 ZERO-RESCAN IN-MEMORY ENGINE + YYYYMMDD FAST PATH)
        // ========================================================================
        private static string GetLocalOrderIndexCachePath()
        {
            string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LabTools");
            Directory.CreateDirectory(dir);
            return Path.Combine(dir, "order_cabin_index_v392.dat");
        }

        private void EnsureLocalOrderIndexLoaded()
        {
            if (_isOrderIndexLoadedFromDisk) return;
            _isOrderIndexLoadedFromDisk = true;
            try
            {
                string cachePath = GetLocalOrderIndexCachePath();
                if (!File.Exists(cachePath)) return;
                foreach (string line in File.ReadAllLines(cachePath, Encoding.UTF8))
                {
                    string[] parts = line.Split('\t');
                    if (parts.Length >= 5 &&
                        long.TryParse(parts[1], out long writeTicks) &&
                        long.TryParse(parts[2], out long orderDateTicks))
                    {
                        string fullPath = parts[0];
                        string cabin = parts[3];
                        string orderId = parts[4];
                        if (!string.IsNullOrEmpty(cabin))
                        {
                            _orderCabinIndex[fullPath] = new OrderIndexEntry
                            {
                                LastWriteUtcTicks = writeTicks,
                                OrderDate = new DateTime(orderDateTicks),
                                Cabin = cabin,
                                OrderId = orderId,
                                FullPath = fullPath
                            };
                        }
                    }
                }
            }
            catch { }
        }

        private void SaveLocalOrderIndexToDisk()
        {
            try
            {
                string cachePath = GetLocalOrderIndexCachePath();
                var sb = new StringBuilder(_orderCabinIndex.Count * 80);
                foreach (var kvp in _orderCabinIndex)
                {
                    var v = kvp.Value;
                    if (string.IsNullOrEmpty(v.Cabin)) continue;
                    sb.Append(v.FullPath).Append('\t')
                      .Append(v.LastWriteUtcTicks).Append('\t')
                      .Append(v.OrderDate.Ticks).Append('\t')
                      .Append(v.Cabin).Append('\t')
                      .Append(v.OrderId).AppendLine();
                }
                File.WriteAllText(cachePath, sb.ToString(), Encoding.UTF8);
            }
            catch { }
        }

        private void IndexSingleOrderTicketFile(string fullPath)
        {
            try
            {
                var fi = new FileInfo(fullPath);
                if (!fi.Exists) return;
                DateTime orderDate = fi.CreationTime > fi.LastWriteTime ? fi.CreationTime : fi.LastWriteTime;
                long writeTicks = fi.LastWriteTimeUtc.Ticks;

                if (_orderCabinIndex.TryGetValue(fullPath, out var existing) &&
                    existing.LastWriteUtcTicks == writeTicks &&
                    !string.IsNullOrEmpty(existing.Cabin))
                {
                    return;
                }

                string cabin = LabEngine.ExtractCabinFastFromHeader(fullPath);
                if (!string.IsNullOrEmpty(cabin))
                {
                    string orderId = Path.GetFileNameWithoutExtension(fi.Name);
                    _orderCabinIndex[fullPath] = new OrderIndexEntry
                    {
                        LastWriteUtcTicks = writeTicks,
                        OrderDate = orderDate,
                        Cabin = cabin,
                        OrderId = orderId,
                        FullPath = fullPath
                    };
                    _parsedOrderDetailsCache.TryRemove(fullPath, out _);
                }
            }
            catch { }
        }

        private void EnsureSessionOrderIndexReady(string ordersDir, DateTime? cruiseCutoff, string currentVoyage, bool forceRefreshIfEmpty)
        {
            EnsureLocalOrderIndexLoaded();

            if (!forceRefreshIfEmpty &&
                _hasCompletedSessionOrderScan &&
                _indexedOrdersRootPath.Equals(ordersDir, StringComparison.OrdinalIgnoreCase) &&
                _indexedCruiseVoyage.Equals(currentVoyage, StringComparison.OrdinalIgnoreCase))
            {
                return;
            }

            _orderScanSemaphore.Wait();
            try
            {
                if (!forceRefreshIfEmpty &&
                    _hasCompletedSessionOrderScan &&
                    _indexedOrdersRootPath.Equals(ordersDir, StringComparison.OrdinalIgnoreCase) &&
                    _indexedCruiseVoyage.Equals(currentVoyage, StringComparison.OrdinalIgnoreCase))
                {
                    return;
                }

                var uncachedFiles = new List<OrderIndexEntry>();
                var seenPaths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

                var dirsToScan = new Stack<DirectoryInfo>();
                dirsToScan.Push(new DirectoryInfo(ordersDir));

                while (dirsToScan.Count > 0)
                {
                    DirectoryInfo currentDir = dirsToScan.Pop();
                    string dirName = currentDir.Name;

                    // SUPER FAST PATH FOR YYYYMMDD DATE FOLDERS (e.g., 20261108, 20261114):
                    // Inside a YYYYMMDD date folder, Pixels creates 1 subfolder per Order ID (e.g., 2206840\2206840.txt).
                    // Reading currentDir.EnumerateDirectories() gets all Order IDs & timestamps in a SINGLE SMB call!
                    bool isDateFolder = dirName.Length == 8 &&
                                        dirName.StartsWith("20", StringComparison.Ordinal) &&
                                        DateTime.TryParseExact(dirName, "yyyyMMdd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);

                    IEnumerable<FileInfo>? txtFiles = null;
                    try { txtFiles = currentDir.EnumerateFiles("*.txt"); } catch { }

                    if (txtFiles != null)
                    {
                        foreach (FileInfo fi in txtFiles)
                        {
                            DateTime fileTime = fi.CreationTime > fi.LastWriteTime ? fi.CreationTime : fi.LastWriteTime;
                            if (cruiseCutoff.HasValue && fileTime < cruiseCutoff.Value)
                                continue;

                            string fullPath = fi.FullName;
                            seenPaths.Add(fullPath);
                            long writeTicks = fi.LastWriteTimeUtc.Ticks;

                            if (!_orderCabinIndex.TryGetValue(fullPath, out var cached) ||
                                cached.LastWriteUtcTicks != writeTicks ||
                                string.IsNullOrEmpty(cached.Cabin))
                            {
                                uncachedFiles.Add(new OrderIndexEntry
                                {
                                    FullPath = fullPath,
                                    OrderId = Path.GetFileNameWithoutExtension(fi.Name),
                                    LastWriteUtcTicks = writeTicks,
                                    OrderDate = fileTime
                                });
                            }
                        }
                    }

                    IEnumerable<DirectoryInfo>? subDirs = null;
                    try { subDirs = currentDir.EnumerateDirectories(); } catch { }
                    if (subDirs != null)
                    {
                        foreach (DirectoryInfo sd in subDirs)
                        {
                            if ((sd.Attributes & FileAttributes.ReparsePoint) != 0) continue;
                            string subName = sd.Name;

                            // Inside a YYYYMMDD date folder, resolve <OrderFolder>\<OrderID>.txt directly
                            if (isDateFolder && (subName.Length == 7 || subName.Length == 8) && int.TryParse(subName, out _))
                            {
                                DateTime dirTime = sd.CreationTime > sd.LastWriteTime ? sd.CreationTime : sd.LastWriteTime;
                                if (cruiseCutoff.HasValue && dirTime < cruiseCutoff.Value)
                                    continue;

                                string directTxtPath = Path.Combine(sd.FullName, subName + ".txt");
                                seenPaths.Add(directTxtPath);
                                long writeTicks = sd.LastWriteTimeUtc.Ticks;

                                if (!_orderCabinIndex.TryGetValue(directTxtPath, out var cached) ||
                                    cached.LastWriteUtcTicks != writeTicks ||
                                    string.IsNullOrEmpty(cached.Cabin))
                                {
                                    uncachedFiles.Add(new OrderIndexEntry
                                    {
                                        FullPath = directTxtPath,
                                        OrderId = subName,
                                        LastWriteUtcTicks = writeTicks,
                                        OrderDate = dirTime
                                    });
                                }
                                continue;
                            }

                            if (!LabEngine.ShouldSkipSubfolderDuringOrderScan(sd, cruiseCutoff))
                            {
                                dirsToScan.Push(sd);
                            }
                        }
                    }
                }

                // Bounded multi-core header reading (2-4 threads) so SMB never drops reads while scaling across cores
                if (uncachedFiles.Count > 0)
                {
                    int orderWorkers = Math.Max(2, Math.Min(Environment.ProcessorCount / 2, 4));
                    Parallel.ForEach(
                        uncachedFiles,
                        new ParallelOptions { MaxDegreeOfParallelism = orderWorkers },
                        item =>
                        {
                            string cabin = LabEngine.ExtractCabinFastFromHeader(item.FullPath);
                            if (!string.IsNullOrEmpty(cabin))
                            {
                                item.Cabin = cabin;
                                _orderCabinIndex[item.FullPath] = item;
                            }
                        });
                }

                // Prune any stale/deleted entries from previous cruises
                foreach (string key in _orderCabinIndex.Keys.ToList())
                {
                    if (!seenPaths.Contains(key))
                    {
                        _orderCabinIndex.TryRemove(key, out _);
                        _parsedOrderDetailsCache.TryRemove(key, out _);
                    }
                }

                _indexedOrdersRootPath = ordersDir;
                _indexedCruiseVoyage = currentVoyage;
                _hasCompletedSessionOrderScan = true;

                _ = Task.Run(SaveLocalOrderIndexToDisk);
            }
            finally
            {
                _orderScanSemaphore.Release();
            }
        }

        private object HandleCheckOrders(JsonObject payload)
        {
            string targetCabin = (payload["cabin"]?.GetValue<string>() ?? "").Trim();
            string ordersDir = !string.IsNullOrWhiteSpace(_config.OrdersFolder) ? _config.OrdersFolder : @"Z:\PixelsOrder\Processed";
            string printedDir = !string.IsNullOrWhiteSpace(_config.PrintedFolder) ? _config.PrintedFolder : @"Z:\Printed";

            string currentVoyageName = LabEngine.GetNetworkVoyage(_config);
            DateTime? cruiseCutoff = LabEngine.GetCruiseCutoffDateTime(currentVoyageName);
            EnsureIncomingOrdersLoaded(refreshSharedIfChanged: true, currentVoyageName);

            bool ordersDirExists = Directory.Exists(ordersDir);
            if (!ordersDirExists && _incomingOrdersById.IsEmpty)
            {
                throw new DirectoryNotFoundException("The Orders folder cannot be found at:\n" + ordersDir + "\n\nPlease check your Settings.");
            }

            var sw = Stopwatch.StartNew();

            var list = new List<CabinOrderInfo>();
            var seenOrderIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            // 1. Ensure session index is ready (0 folder scans if already warmed up!)
            if (ordersDirExists)
            {
                EnsureSessionOrderIndexReady(ordersDir, cruiseCutoff, currentVoyageName, forceRefreshIfEmpty: false);
            }

            // 2. Check Live Incoming captured snapshots first (<1ms, survives after Pixels moves the .txt)
            var incomingMatches = _incomingOrdersById.Values
                .Where(v => v.Cabin.Equals(targetCabin, StringComparison.OrdinalIgnoreCase) &&
                            (!cruiseCutoff.HasValue || new DateTime(v.CapturedUtcTicks, DateTimeKind.Utc).ToLocalTime() >= cruiseCutoff.Value))
                .OrderByDescending(v => v.OrderId, StringComparer.OrdinalIgnoreCase)
                .ToList();

            // 3. Filter in-memory Processed Orders index in < 1 millisecond
            var matchingEntries = ordersDirExists
                ? _orderCabinIndex.Values
                    .Where(v => v.Cabin.Equals(targetCabin, StringComparison.OrdinalIgnoreCase) &&
                                (!cruiseCutoff.HasValue || v.OrderDate >= cruiseCutoff.Value))
                    .OrderByDescending(v => v.OrderId, StringComparer.OrdinalIgnoreCase)
                    .ToList()
                : new List<OrderIndexEntry>();

            // If 0 matches in memory (neither Processed nor Incoming), do one quick delta refresh to pick up brand-new order folders
            if (ordersDirExists && matchingEntries.Count == 0 && incomingMatches.Count == 0)
            {
                EnsureSessionOrderIndexReady(ordersDir, cruiseCutoff, currentVoyageName, forceRefreshIfEmpty: true);
                matchingEntries = _orderCabinIndex.Values
                    .Where(v => v.Cabin.Equals(targetCabin, StringComparison.OrdinalIgnoreCase) &&
                                (!cruiseCutoff.HasValue || v.OrderDate >= cruiseCutoff.Value))
                    .OrderByDescending(v => v.OrderId, StringComparer.OrdinalIgnoreCase)
                    .ToList();
            }

            // Pre-load current voyage Unified Print History (with 12:00 PM cruise cutoff) so any order
            // printed via LabTools or logged in History is tagged IsFromHistory = true even if its .txt
            // also exists in Processed or Incoming folders.
            string historyPath = LabEngine.GetUnifiedHistoryFilePath(_config, currentVoyageName);
            var historyOrderIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var cabinHistoryRecords = new List<HistoryRecord>();
            try
            {
                foreach (var rec in LabEngine.ReadHistoryRecordsFromFile(historyPath))
                {
                    if (cruiseCutoff.HasValue && DateTime.TryParse(rec.Timestamp, out DateTime rowDate))
                    {
                        if (rowDate < cruiseCutoff.Value) continue;
                    }

                    string recOrderId = (rec.OrderId ?? "").Trim();
                    if (!string.IsNullOrEmpty(recOrderId))
                    {
                        historyOrderIds.Add(recOrderId);
                    }

                    if (rec.Cabin.Equals(targetCabin, StringComparison.OrdinalIgnoreCase))
                    {
                        cabinHistoryRecords.Add(rec);
                    }
                }
            }
            catch { }

            // 4. Parse full order details ONLY for the matching Processed tickets (and cache parsed result)
            foreach (var entry in matchingEntries)
            {
                try
                {
                    if (seenOrderIds.Add(entry.OrderId))
                    {
                        if (!_parsedOrderDetailsCache.TryGetValue(entry.FullPath, out CabinOrderInfo? orderInfo))
                        {
                            string fullText = Program.SafeReadAllText(entry.FullPath);
                            if (!string.IsNullOrEmpty(fullText))
                            {
                                orderInfo = LabEngine.ParseOrderFileContent(entry.FullPath, entry.OrderId, targetCabin, fullText, printedDir);
                                CacheParsedOrderDetails(entry.FullPath, orderInfo);
                            }
                        }
                        if (orderInfo != null)
                        {
                            var resolved = ResolveOrderPhotoPaths(orderInfo);
                            resolved.IsFromHistory = historyOrderIds.Contains((resolved.OrderId ?? "").Trim());
                            list.Add(resolved);
                        }
                    }
                }
                catch { }
            }

            // 5. Merge Live Incoming captured snapshots (deduplicated by OrderId — catches orders moved anywhere!)
            foreach (var inc in incomingMatches)
            {
                try
                {
                    if (seenOrderIds.Add(inc.OrderId))
                    {
                        var incInfo = ToCabinOrderInfo(inc);
                        incInfo.IsFromHistory = historyOrderIds.Contains((incInfo.OrderId ?? "").Trim());
                        list.Add(incInfo);
                    }
                }
                catch { }
            }

            // 6. Merge remaining current voyage Unified Print History records for this cabin
            try
            {
                foreach (var rec in cabinHistoryRecords)
                {
                    if (seenOrderIds.Add(rec.OrderId))
                    {
                        var info = new CabinOrderInfo
                        {
                            OrderId = rec.OrderId,
                            Cabin = rec.Cabin,
                            PrintSize = rec.PrintSize,
                            OrderType = string.IsNullOrWhiteSpace(rec.Category) ? "Package" : rec.Category,
                            Qty = int.TryParse(rec.Quantity, out int q) ? q : 1,
                            SourcePath = historyPath,
                            IsFromHistory = true
                        };
                        foreach (var f in rec.FilesRaw.Split(new[] { " | " }, StringSplitOptions.RemoveEmptyEntries))
                        {
                            string safeName = Path.GetFileName(f.Trim());
                            if (!string.IsNullOrEmpty(safeName))
                            {
                                info.FilePaths.Add(ResolvePhotoPath(safeName, rec.Cabin));
                            }
                        }
                        list.Add(info);
                    }
                }
            }
            catch { }

            var sorted = LabEngine.DeduplicateOrdersByPhotoSetKeepLowestId(list);
            sw.Stop();
            double elapsedSec = sw.Elapsed.TotalSeconds;

            // Count unique indexed orders across both Processed and Live Incoming capture
            var uniqueIndexedIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var v in _orderCabinIndex.Values)
            {
                if (!string.IsNullOrEmpty(v.OrderId)) uniqueIndexedIds.Add(v.OrderId);
            }
            foreach (var k in _incomingOrdersById.Keys)
            {
                if (!string.IsNullOrEmpty(k)) uniqueIndexedIds.Add(k);
            }
            int indexedCount = uniqueIndexedIds.Count;

            string statusMsg = sorted.Count > 0
                ? $"Found {sorted.Count} order(s) for Cabin {targetCabin} in {elapsedSec:F2}s (Indexed: {indexedCount}). Double-click an order to view photos."
                : $"No order tickets found for Cabin {targetCabin} in current cruise ({currentVoyageName}) [{elapsedSec:F2}s | Indexed: {indexedCount}].";

            return new
            {
                orders = sorted,
                elapsedSeconds = elapsedSec,
                indexedCount,
                statusMessage = statusMsg
            };
        }

        private object HandleSaveBorderedPhoto(JsonObject payload)
        {
            string fileName = payload["fileName"]?.GetValue<string>() ?? "BORDERED.jpg";
            string dataUrl = payload["dataUrl"]?.GetValue<string>() ?? "";
            if (string.IsNullOrWhiteSpace(dataUrl))
                throw new InvalidOperationException("No flattened image data was provided.");

            string borderedDir = !string.IsNullOrWhiteSpace(_config.BorderedPrintsFolder)
                ? _config.BorderedPrintsFolder
                : @"Z:\PixelsOrder\Prints";
            Directory.CreateDirectory(borderedDir);
            string safeName = LabEngine.SanitizePathToken(fileName, "BORDERED.jpg");
            string destPath = WriteDataUrlToFile(dataUrl, Path.Combine(borderedDir, safeName));

            return new
            {
                fileName = Path.GetFileName(destPath),
                fullPath = destPath,
                previewUrl = ToBorderPhotoUrl(destPath)
            };
        }

        private object HandlePrint(JsonObject payload)
        {
            string printSize = payload["printSize"]?.GetValue<string>() ?? "4-Wallets (vert)";
            string ticketPrintSize = payload["ticketPrintSize"]?.GetValue<string>() ?? printSize;
            string orderType = payload["orderType"]?.GetValue<string>() ?? "Manual Order";
            string cabinNum = LabEngine.SanitizePathToken(payload["cabinNum"]?.GetValue<string>());
            int qty = Math.Max(1, payload["qty"]?.GetValue<int>() ?? 1);
            bool appendAuto4W = payload["appendAuto4W"]?.GetValue<bool>() ?? false;
            bool isFlattenedBorder = payload["isFlattenedBorder"]?.GetValue<bool>() ?? false;
            bool isCustomTemplate = payload["isCustomTemplate"]?.GetValue<bool>() ?? false;
            string selectedMachine = payload["selectedMachine"]?.GetValue<string>() ?? _config.SelectedMachine;

            string machineFolder = LabEngine.GetMachineFolder(_config, selectedMachine);
            if (string.IsNullOrWhiteSpace(machineFolder) || !Directory.Exists(machineFolder))
            {
                throw new DirectoryNotFoundException($"{selectedMachine} hotfolder is offline or not accessible:\n{machineFolder}");
            }

            var itemsArr = payload["items"] as JsonArray ?? new JsonArray();
            var finalPaths = new List<string>();
            var finalNames = new List<string>();

            foreach (var node in itemsArr)
            {
                if (node is not JsonObject itemObj) continue;
                string fName = itemObj["FileName"]?.GetValue<string>() ?? "";
                string fPath = itemObj["FullPath"]?.GetValue<string>() ?? "";
                string? flattenedDataUrl = itemObj["FlattenedDataUrl"]?.GetValue<string>();

                if (isFlattenedBorder && !string.IsNullOrEmpty(flattenedDataUrl))
                {
                    string borderedDir = !string.IsNullOrWhiteSpace(_config.BorderedPrintsFolder)
                        ? _config.BorderedPrintsFolder
                        : @"Z:\PixelsOrder\Prints";
                    Directory.CreateDirectory(borderedDir);
                    string safeName = LabEngine.SanitizePathToken(fName, "BORDERED.jpg");
                    string destPath = WriteDataUrlToFile(flattenedDataUrl, Path.Combine(borderedDir, safeName));
                    fPath = destPath;
                    fName = Path.GetFileName(destPath);
                }

                if (!string.IsNullOrWhiteSpace(fPath))
                {
                    finalPaths.Add(fPath);
                    finalNames.Add(string.IsNullOrWhiteSpace(fName) ? Path.GetFileName(fPath) : fName);
                }
            }

            if (finalPaths.Count == 0)
                throw new InvalidOperationException("No valid photo files were provided for printing.");

            VerifyFilesExistBeforePrint(finalPaths, finalNames);

            _lastSelfConfigWriteUtc = DateTime.UtcNow;
            int orderIdNum = _config.AllocateNextOrderId(ScanMaxOrderIdFromHistory);
            _lastSelfConfigWriteUtc = DateTime.UtcNow;
            string orderId = orderIdNum.ToString("D7", CultureInfo.InvariantCulture);

            string effectiveTicketSize = isFlattenedBorder
                ? (string.IsNullOrWhiteSpace(ticketPrintSize) ? "8x10" : ticketPrintSize.Trim())
                : printSize;

            string ticketPayload = BuildNativeTicket(
                orderFirstName: orderType,
                orderLastName: "",
                cabinNum: cabinNum,
                printSize: effectiveTicketSize,
                qty: qty,
                filePaths: finalPaths,
                appendAuto4W: appendAuto4W,
                isFlattenedBorder: isFlattenedBorder
            );

            string ticketFilePath = Path.Combine(machineFolder, orderId + ".txt");
            Program.WritePrinterTicketAtomic(ticketFilePath, ticketPayload);

            string auditSize = isCustomTemplate ? printSize : (isFlattenedBorder ? ticketPrintSize : printSize);
            if (appendAuto4W) auditSize += " + Auto 4W";

            var history = AppendHistoryRecord(new HistoryRecord
            {
                Timestamp = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                OrderId = orderId,
                Cabin = cabinNum,
                Machine = selectedMachine,
                PrintSize = auditSize,
                Quantity = (finalPaths.Count * qty).ToString(CultureInfo.InvariantCulture),
                Category = orderType,
                FilesRaw = string.Join(" | ", finalNames)
            });

            string hybridWarning = "";
            if (_config.HybridShip)
            {
                LabEngine.AutoCopyPrintedPhotosForHybridShip(_config, cabinNum, finalPaths, w => hybridWarning = "\n" + w);
            }

            string hybridNote = _config.HybridShip
                ? $"\nHybridShip: Auto-copied {finalPaths.Count} photo(s) to {Path.Combine(_config.ToPrintFolder, cabinNum)}{hybridWarning}"
                : "";

            return new
            {
                orderId,
                ticketPayload,
                ticketFileName = orderId + ".txt",
                message = $"{finalPaths.Count} file(s) successfully dispatched to {selectedMachine} (Order #{orderId}).{hybridNote}",
                statusMessage = $"Printed {finalPaths.Count} file(s) as Order #{orderId} on {selectedMachine}.",
                history,
                lastOrderId = _config.LastOrderId
            };
        }

        private object HandlePrintCanvas8x10(JsonObject payload)
        {
            string cabin = LabEngine.SanitizePathToken(payload["cabin"]?.GetValue<string>());
            string sellerCode = LabEngine.SanitizePathToken(payload["sellerCode"]?.GetValue<string>(), "FREE");
            string selectedMachine = payload["selectedMachine"]?.GetValue<string>() ?? _config.SelectedMachine;
            bool appendAuto4W = payload["appendAuto4W"]?.GetValue<bool>() ?? false;

            string machineFolder = LabEngine.GetMachineFolder(_config, selectedMachine);
            if (string.IsNullOrWhiteSpace(machineFolder) || !Directory.Exists(machineFolder))
            {
                throw new DirectoryNotFoundException($"{selectedMachine} hotfolder is offline or not accessible:\n{machineFolder}");
            }

            var numbers = (payload["canvasNumbers"] as JsonArray ?? new JsonArray())
                .Select(n => n?.GetValue<string>() ?? "")
                .Where(s => !string.IsNullOrWhiteSpace(s))
                .ToList();

            var items = payload["items"] as JsonArray ?? new JsonArray();
            var paths = new List<string>();
            var names = new List<string>();
            foreach (var node in items)
            {
                if (node is not JsonObject obj) continue;
                string fp = obj["FullPath"]?.GetValue<string>() ?? "";
                string fn = obj["FileName"]?.GetValue<string>() ?? Path.GetFileName(fp);
                if (!string.IsNullOrWhiteSpace(fp))
                {
                    paths.Add(fp);
                    names.Add(fn);
                }
            }

            if (paths.Count == 0)
                throw new InvalidOperationException("No valid photo files were provided for 8x10 canvas copy printing.");

            VerifyFilesExistBeforePrint(paths, names);

            _lastSelfConfigWriteUtc = DateTime.UtcNow;
            int orderIdNum = _config.AllocateNextOrderId(ScanMaxOrderIdFromHistory);
            _lastSelfConfigWriteUtc = DateTime.UtcNow;
            string orderId = orderIdNum.ToString("D7", CultureInfo.InvariantCulture);

            string ticketPayload = BuildNativeTicket(
                orderFirstName: "Canvas NO " + string.Join(", ", numbers),
                orderLastName: sellerCode,
                cabinNum: cabin,
                printSize: "8x10",
                qty: 1,
                filePaths: paths,
                appendAuto4W: appendAuto4W,
                isFlattenedBorder: true
            );

            Program.WritePrinterTicketAtomic(Path.Combine(machineFolder, orderId + ".txt"), ticketPayload);

            string auditSize = appendAuto4W ? "8x10 + Auto 4W" : "8x10";
            string sizeLabel = appendAuto4W ? "8x10 + 4W" : "8x10";

            var history = AppendHistoryRecord(new HistoryRecord
            {
                Timestamp = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                OrderId = orderId,
                Cabin = cabin,
                Machine = selectedMachine,
                PrintSize = auditSize,
                Quantity = paths.Count.ToString(CultureInfo.InvariantCulture),
                Category = sellerCode,
                FilesRaw = string.Join(" | ", names)
            });

            return new
            {
                orderId,
                ticketPayload,
                ticketFileName = orderId + ".txt",
                message = $"Dispatched {paths.Count} {sizeLabel} canvas copy print(s) as Order #{orderId} to {selectedMachine}.",
                statusMessage = $"Dispatched {sizeLabel} canvas copies (Order #{orderId}) to {selectedMachine}.",
                history,
                lastOrderId = _config.LastOrderId
            };
        }

        private object HandleCopyFiles(JsonObject payload, bool isUsb)
        {
            string cabin = LabEngine.SanitizePathToken(payload["cabin"]?.GetValue<string>());
            string destDir;
            string desc;

            if (isUsb)
            {
                string drive = (payload["usbDrive"]?.GetValue<string>() ?? _config.UsbDrive).Trim().TrimEnd(':', '\\');
                string driveRoot = drive + @":\";
                if (!Directory.Exists(driveRoot))
                    throw new DirectoryNotFoundException($"USB Drive '{driveRoot}' is not connected or ready.");
                destDir = string.IsNullOrWhiteSpace(cabin) ? driveRoot : Path.Combine(driveRoot, cabin);
                desc = "USB Drive";
            }
            else
            {
                if (string.IsNullOrWhiteSpace(_config.DownloadsFolder))
                    throw new InvalidOperationException("Downloads folder path is not configured.");
                destDir = string.IsNullOrWhiteSpace(cabin) ? _config.DownloadsFolder : Path.Combine(_config.DownloadsFolder, cabin);
                desc = "Downloads Folder";
            }

            Directory.CreateDirectory(destDir);

            var itemsArr = payload["items"] as JsonArray ?? new JsonArray();
            var sourceFiles = new List<(string FileName, string FullPath, long Length)>();
            foreach (var node in itemsArr)
            {
                if (node is not JsonObject obj) continue;
                string fp = obj["FullPath"]?.GetValue<string>() ?? "";
                string fn = obj["FileName"]?.GetValue<string>() ?? LabEngine.SafeGetFileName(fp);
                if (!string.IsNullOrWhiteSpace(fp) && File.Exists(fp))
                {
                    long len = 0;
                    try { len = new FileInfo(fp).Length; } catch { }
                    sourceFiles.Add((fn, fp, len));
                }
            }

            if (sourceFiles.Count == 0)
                throw new FileNotFoundException("None of the selected files exist on disk.");

            long totalBytes = sourceFiles.Sum(f => f.Length);
            if (totalBytes <= 0) totalBytes = 1;
            long copiedBytes = 0;
            int completedFiles = 0;
            int lastPct = 1;
            object progressLock = new object();

            PostEvent("progress", new
            {
                visible = true,
                percent = 1,
                statusMessage = $"Copying to {desc}... 1% (1/{sourceFiles.Count} — {sourceFiles[0].FileName})"
            });

            void ReportCopyProgress(long deltaBytes, string fileName, int currentIndex)
            {
                long nextCopied = Interlocked.Add(ref copiedBytes, deltaBytes);
                int pct = Math.Max(1, Math.Min(100, (int)Math.Round((nextCopied * 100.0) / totalBytes)));
                lock (progressLock)
                {
                    if (pct > lastPct)
                    {
                        lastPct = pct;
                        int shownCount = Math.Max(1, Math.Min(sourceFiles.Count, currentIndex));
                        PostEvent("progress", new
                        {
                            visible = true,
                            percent = pct,
                            statusMessage = $"Copying to {desc}... {pct}% ({shownCount}/{sourceFiles.Count} — {fileName})"
                        });
                    }
                }
            }

            void CopyOneFile((string FileName, string FullPath, long Length) item, int fileOrdinal)
            {
                const int CopyBufferSize = 256 * 1024;
                string destPath = Path.Combine(destDir, item.FileName);

                if (File.Exists(destPath) && LabEngine.AreFilesIdentical(item.FullPath, destPath))
                {
                    int done = Interlocked.Increment(ref completedFiles);
                    ReportCopyProgress(item.Length, item.FileName, done);
                    return;
                }

                byte[] buffer = ArrayPool<byte>.Shared.Rent(CopyBufferSize);
                try
                {
                    using var srcStream = new FileStream(
                        item.FullPath,
                        FileMode.Open,
                        FileAccess.Read,
                        FileShare.ReadWrite | FileShare.Delete,
                        CopyBufferSize,
                        FileOptions.SequentialScan
                    );
                    using var dstStream = new FileStream(
                        destPath,
                        FileMode.Create,
                        FileAccess.Write,
                        FileShare.None,
                        CopyBufferSize,
                        FileOptions.SequentialScan
                    );
                    int read;
                    while ((read = srcStream.Read(buffer, 0, CopyBufferSize)) > 0)
                    {
                        dstStream.Write(buffer, 0, read);
                        ReportCopyProgress(read, item.FileName, fileOrdinal);
                    }
                    Interlocked.Increment(ref completedFiles);
                }
                finally
                {
                    ArrayPool<byte>.Shared.Return(buffer);
                }
            }

            // USB flash drives perform fastest sequentially; multi-file local Downloads transfers scale across cores
            if (!isUsb && sourceFiles.Count > 1)
            {
                int copyWorkers = Math.Max(2, Math.Min(Environment.ProcessorCount / 2, 3));
                Parallel.ForEach(
                    sourceFiles,
                    new ParallelOptions { MaxDegreeOfParallelism = copyWorkers },
                    item =>
                    {
                        int ordinal = Math.Min(sourceFiles.Count, Volatile.Read(ref completedFiles) + 1);
                        CopyOneFile(item, ordinal);
                    }
                );
            }
            else
            {
                for (int i = 0; i < sourceFiles.Count; i++)
                {
                    CopyOneFile(sourceFiles[i], i + 1);
                }
            }

            string copyrightNote = "";
            if (isUsb && !string.IsNullOrWhiteSpace(_config.CopyrightFolder) && Directory.Exists(_config.CopyrightFolder))
            {
                try
                {
                    string? crFile = Directory.EnumerateFiles(_config.CopyrightFolder)
                        .FirstOrDefault(f => Path.GetFileName(f).IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) >= 0);
                    if (!string.IsNullOrEmpty(crFile))
                    {
                        string crDest = Path.Combine(destDir, Path.GetFileName(crFile));
                        if (!File.Exists(crDest)) File.Copy(crFile, crDest, overwrite: false);
                        copyrightNote = $" (including {Path.GetFileName(crFile)})";
                    }
                }
                catch { }
            }

            string doneMsg = $"Copied {sourceFiles.Count}/{sourceFiles.Count} files (100%) to {destDir}{copyrightNote}.";
            PostEvent("progress", new { visible = true, percent = 100, statusMessage = doneMsg });
            Thread.Sleep(250);
            PostEvent("progress", new { visible = false, percent = 0, statusMessage = doneMsg });

            return new { statusMessage = doneMsg };
        }

        private object HandlePostCanvas(JsonObject payload)
        {
            string cabin = LabEngine.SanitizePathToken(payload["cabin"]?.GetValue<string>());
            string size = LabEngine.SanitizePathToken(payload["size"]?.GetValue<string>(), "16x20");
            string seller = LabEngine.SanitizePathToken(payload["seller"]?.GetValue<string>(), "FREE");

            if (string.IsNullOrWhiteSpace(_config.PrintshopFolder))
                throw new InvalidOperationException("Printshop folder is not configured.");
            Directory.CreateDirectory(_config.PrintshopFolder);
            EnsurePrintshopAndHubWatchersAttached();

            var itemsArr = payload["items"] as JsonArray ?? new JsonArray();
            int nextNum = ComputeNextCanvasNumber();
            var generatedNumbers = new List<string>();
            var newHistoryEntries = new List<CanvasHistoryRecord>();
            string timestamp = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture);

            foreach (var node in itemsArr)
            {
                if (node is not JsonObject obj) continue;
                string srcPath = obj["FullPath"]?.GetValue<string>() ?? "";
                if (string.IsNullOrWhiteSpace(srcPath) || !File.Exists(srcPath)) continue;

                string numStr = nextNum.ToString("D3", CultureInfo.InvariantCulture);
                string photoFileName = LabEngine.SafeGetFileName(srcPath);
                string photoBase = LabEngine.SanitizePathToken(Path.GetFileNameWithoutExtension(srcPath), "PHOTO");
                string ext = Path.GetExtension(srcPath);
                if (string.IsNullOrEmpty(ext)) ext = ".jpg";

                string newName = $"{numStr}_{cabin}_{size}_{photoBase}_{seller}{ext}";
                LabEngine.CopyFileSharedBuffered(srcPath, Path.Combine(_config.PrintshopFolder, newName));
                generatedNumbers.Add(numStr);
                newHistoryEntries.Add(new CanvasHistoryRecord
                {
                    Timestamp = timestamp,
                    CanvasNumber = numStr,
                    Cabin = cabin,
                    Size = size,
                    Seller = seller,
                    PhotoName = photoFileName,
                    PostedFileName = newName,
                    SourceType = "Manual",
                    SourcePath = srcPath,
                    ExistsInPrintshop = true
                });
                nextNum++;
            }

            if (generatedNumbers.Count == 0)
                throw new FileNotFoundException("No valid photo files found on disk to post to Printshop.");

            var canvasHistory = AppendCanvasHistoryRecords(newHistoryEntries);
            int refreshedNext = ComputeNextCanvasNumber();
            return new
            {
                canvasNumbers = generatedNumbers,
                nextCanvasNumber = refreshedNext,
                canvasHistory,
                statusMessage = $"Posted {generatedNumbers.Count} canvas order(s) ({string.Join(", ", generatedNumbers)}) to Printshop ({_config.PrintshopFolder})."
            };
        }

        private object HandlePostHubCanvas(JsonObject payload)
        {
            string srcPath = payload["fullPath"]?.GetValue<string>() ?? "";
            string fileName = payload["fileName"]?.GetValue<string>() ?? Path.GetFileName(srcPath);
            string cabin = LabEngine.SanitizePathToken(payload["cabin"]?.GetValue<string>());
            string size = LabEngine.SanitizePathToken(payload["size"]?.GetValue<string>(), "16x20");
            string photoName = LabEngine.SanitizePathToken(payload["photoName"]?.GetValue<string>(), Path.GetFileNameWithoutExtension(fileName));
            string seller = LabEngine.SanitizePathToken(payload["seller"]?.GetValue<string>(), "APP");

            if (!File.Exists(srcPath))
                throw new FileNotFoundException("HubApp canvas source photo was not found: " + srcPath);

            Directory.CreateDirectory(_config.PrintshopFolder);
            EnsurePrintshopAndHubWatchersAttached();
            int nextNum = ComputeNextCanvasNumber();
            string numPrefix = nextNum.ToString("D3", CultureInfo.InvariantCulture);
            string ext = Path.GetExtension(srcPath);
            if (string.IsNullOrEmpty(ext)) ext = ".jpg";

            string newName = $"{numPrefix}_{cabin}_{size}_{photoName}_{seller}{ext}";
            LabEngine.CopyFileSharedBuffered(srcPath, Path.Combine(_config.PrintshopFolder, newName));

            string doneDir = Path.Combine(_config.HubAppCanvasFolder, "Done");
            Directory.CreateDirectory(doneDir);
            string donePath = Path.Combine(doneDir, fileName);
            if (File.Exists(donePath)) File.Delete(donePath);
            File.Move(srcPath, donePath);

            var canvasHistory = AppendCanvasHistoryRecords(new[]
            {
                new CanvasHistoryRecord
                {
                    Timestamp = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                    CanvasNumber = numPrefix,
                    Cabin = cabin,
                    Size = size,
                    Seller = seller,
                    PhotoName = fileName,
                    PostedFileName = newName,
                    SourceType = "HubApp",
                    SourcePath = donePath,
                    ExistsInPrintshop = true
                }
            });

            return new
            {
                canvasNumbers = new[] { numPrefix },
                nextCanvasNumber = ComputeNextCanvasNumber(),
                hubCanvasOrders = ScanHubCanvasOrders(),
                canvasHistory,
                doneFilePath = donePath,
                statusMessage = $"Posted Canvas No. {numPrefix} ({newName}) and moved original to Done."
            };
        }

        private object HandleGetHistory(JsonObject payload)
        {
            string? voyage = payload["voyage"]?.GetValue<string>();
            string path = LabEngine.GetUnifiedHistoryFilePath(_config, voyage);
            return LabEngine.ReadHistoryRecordsFromFile(path);
        }

        private object HandleGetCanvasHistory(JsonObject payload)
        {
            string? voyage = payload["voyage"]?.GetValue<string>();
            string path = LabEngine.GetUnifiedCanvasHistoryFilePath(_config, voyage);
            return LabEngine.ReadCanvasHistoryRecordsFromFile(path, _config.PrintshopFolder);
        }

        private string? ResolveCanvasSourcePhotoPath(string sourcePath, string photoName, string cabin)
        {
            if (!string.IsNullOrWhiteSpace(sourcePath) && File.Exists(sourcePath))
                return sourcePath;

            string safePhoto = LabEngine.SafeGetFileName(photoName);
            if (!string.IsNullOrWhiteSpace(safePhoto) && !string.IsNullOrWhiteSpace(_config.HubAppCanvasFolder))
            {
                string doneCandidate = Path.Combine(_config.HubAppCanvasFolder, "Done", safePhoto);
                if (File.Exists(doneCandidate)) return doneCandidate;
                string hubCandidate = Path.Combine(_config.HubAppCanvasFolder, safePhoto);
                if (File.Exists(hubCandidate)) return hubCandidate;
            }

            if (!string.IsNullOrWhiteSpace(safePhoto))
            {
                string resolved = ResolvePhotoPath(safePhoto, cabin);
                if (!string.IsNullOrWhiteSpace(resolved) && File.Exists(resolved))
                    return resolved;
            }

            return null;
        }

        private object HandleResolveCanvasPhoto(JsonObject payload)
        {
            string sourcePath = payload["sourcePath"]?.GetValue<string>() ?? "";
            string photoName = payload["photoName"]?.GetValue<string>() ?? "";
            string postedFileName = payload["postedFileName"]?.GetValue<string>() ?? "";
            string cabin = LabEngine.SanitizePathToken(payload["cabin"]?.GetValue<string>());

            string? resolved = ResolveCanvasSourcePhotoPath(sourcePath, photoName, cabin);
            if (string.IsNullOrWhiteSpace(resolved) && !string.IsNullOrWhiteSpace(postedFileName) && !string.IsNullOrWhiteSpace(_config.PrintshopFolder))
            {
                string psCandidate = Path.Combine(_config.PrintshopFolder, postedFileName);
                if (File.Exists(psCandidate)) resolved = psCandidate;
            }

            if (string.IsNullOrWhiteSpace(resolved) || !File.Exists(resolved))
            {
                throw new FileNotFoundException($"Could not locate photo '{(string.IsNullOrWhiteSpace(photoName) ? sourcePath : photoName)}' on disk.");
            }

            string finalName = LabEngine.SafeGetFileName(resolved);
            return new
            {
                FileName = finalName,
                FullPath = resolved,
                PreviewUrl = ToPhotoUrl(resolved),
                ThumbUrl = ToThumbPhotoUrl(resolved)
            };
        }

        private object HandleRepostCanvas(JsonObject payload)
        {
            var recObj = payload["record"] as JsonObject
                ?? throw new InvalidOperationException("Missing canvas history record.");
            bool useOriginalNumber = payload["useOriginalNumber"]?.GetValue<bool>() ?? true;

            string origCanvasNum = (recObj["CanvasNumber"]?.GetValue<string>() ?? "").Trim();
            string cabin = LabEngine.SanitizePathToken(recObj["Cabin"]?.GetValue<string>());
            string size = LabEngine.SanitizePathToken(recObj["Size"]?.GetValue<string>(), "16x20");
            string seller = LabEngine.SanitizePathToken(recObj["Seller"]?.GetValue<string>(), "FREE");
            string photoName = (recObj["PhotoName"]?.GetValue<string>() ?? "").Trim();
            string origPostedName = (recObj["PostedFileName"]?.GetValue<string>() ?? "").Trim();
            string origSourceType = (recObj["SourceType"]?.GetValue<string>() ?? "Manual").Trim();
            string sourcePath = (recObj["SourcePath"]?.GetValue<string>() ?? "").Trim();

            if (string.IsNullOrWhiteSpace(_config.PrintshopFolder))
                throw new InvalidOperationException("Printshop folder is not configured.");
            Directory.CreateDirectory(_config.PrintshopFolder);
            EnsurePrintshopAndHubWatchersAttached();

            string? resolvedSrc = ResolveCanvasSourcePhotoPath(sourcePath, photoName, cabin);
            if (string.IsNullOrWhiteSpace(resolvedSrc) || !File.Exists(resolvedSrc))
            {
                throw new FileNotFoundException(
                    $"Original photo file could not be found to re-post Canvas #{origCanvasNum}.\n\n" +
                    $"Expected photo: {(string.IsNullOrWhiteSpace(photoName) ? "(unknown)" : photoName)}\n" +
                    $"Original path: {(string.IsNullOrWhiteSpace(sourcePath) ? "(not recorded)" : sourcePath)}"
                );
            }

            string targetNum;
            string targetFileName;
            string ext = Path.GetExtension(resolvedSrc);
            if (string.IsNullOrEmpty(ext)) ext = ".jpg";
            string photoBase = LabEngine.SanitizePathToken(
                !string.IsNullOrWhiteSpace(photoName) ? Path.GetFileNameWithoutExtension(photoName) : Path.GetFileNameWithoutExtension(resolvedSrc),
                "PHOTO"
            );

            if (useOriginalNumber && !string.IsNullOrWhiteSpace(origCanvasNum))
            {
                targetNum = int.TryParse(origCanvasNum, out int parsedOrig)
                    ? parsedOrig.ToString("D3", CultureInfo.InvariantCulture)
                    : origCanvasNum;
                targetFileName = !string.IsNullOrWhiteSpace(origPostedName)
                    ? LabEngine.SafeGetFileName(origPostedName)
                    : $"{targetNum}_{cabin}_{size}_{photoBase}_{seller}{ext}";
            }
            else
            {
                int nextNum = ComputeNextCanvasNumber();
                targetNum = nextNum.ToString("D3", CultureInfo.InvariantCulture);
                targetFileName = $"{targetNum}_{cabin}_{size}_{photoBase}_{seller}{ext}";
            }

            string destPath = Path.Combine(_config.PrintshopFolder, targetFileName);
            LabEngine.CopyFileSharedBuffered(resolvedSrc, destPath);

            List<CanvasHistoryRecord> canvasHistory;
            if (!useOriginalNumber)
            {
                string repostTag = origSourceType.IndexOf("Re-Post", StringComparison.OrdinalIgnoreCase) >= 0
                    ? origSourceType
                    : $"{origSourceType} (Re-Post)";
                canvasHistory = AppendCanvasHistoryRecords(new[]
                {
                    new CanvasHistoryRecord
                    {
                        Timestamp = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                        CanvasNumber = targetNum,
                        Cabin = cabin,
                        Size = size,
                        Seller = seller,
                        PhotoName = string.IsNullOrWhiteSpace(photoName) ? LabEngine.SafeGetFileName(resolvedSrc) : photoName,
                        PostedFileName = targetFileName,
                        SourceType = repostTag,
                        SourcePath = resolvedSrc,
                        ExistsInPrintshop = true
                    }
                });
            }
            else
            {
                canvasHistory = LabEngine.ReadCanvasHistoryRecordsFromFile(
                    LabEngine.GetUnifiedCanvasHistoryFilePath(_config),
                    _config.PrintshopFolder
                );
            }

            int refreshedNext = ComputeNextCanvasNumber();
            return new
            {
                canvasNumber = targetNum,
                postedFileName = targetFileName,
                nextCanvasNumber = refreshedNext,
                canvasHistory,
                message = $"Re-posted Canvas #{targetNum} ({targetFileName}) to Printshop.",
                statusMessage = $"Re-posted Canvas #{targetNum} ({targetFileName}) to Printshop."
            };
        }

        private object HandleSetVoyage(JsonObject payload)
        {
            string voyage = LabEngine.SanitizePathToken(payload["voyage"]?.GetValue<string>(), "PO101126").ToUpperInvariant();
            _config.CurrentVoyage = voyage;
            _lastSelfConfigWriteUtc = DateTime.UtcNow;
            _config.Save(syncAllFoldersAcrossPcs: false);
            _lastSelfConfigWriteUtc = DateTime.UtcNow;
            _hasCompletedSessionOrderScan = false;
            _lastSharedIncomingWriteTicks = 0;
            EnsureIncomingOrdersLoaded(refreshSharedIfChanged: true, voyage);
            TriggerBackgroundOrderIndexWarmup();
            var history = LabEngine.ReadHistoryRecordsFromFile(LabEngine.GetUnifiedHistoryFilePath(_config, voyage));
            var canvasHistory = LabEngine.ReadCanvasHistoryRecordsFromFile(LabEngine.GetUnifiedCanvasHistoryFilePath(_config, voyage), _config.PrintshopFolder);
            return new { config = SerializeConfigForUi(_config), history, canvasHistory };
        }

        private object HandleInstantReprint(JsonObject payload)
        {
            var recObj = payload["record"] as JsonObject
                ?? throw new InvalidOperationException("Missing history record.");
            string filesRaw = recObj["FilesRaw"]?.GetValue<string>() ?? "";
            string cabin = LabEngine.SanitizePathToken(recObj["Cabin"]?.GetValue<string>());
            string machine = recObj["Machine"]?.GetValue<string>() ?? _config.SelectedMachine;
            string printSize = recObj["PrintSize"]?.GetValue<string>() ?? "8x10";
            string category = recObj["Category"]?.GetValue<string>() ?? "Package";
            string qtyStr = recObj["Quantity"]?.GetValue<string>() ?? "1";

            var fileNames = filesRaw.Split(new[] { " | " }, StringSplitOptions.RemoveEmptyEntries)
                .Select(s => s.Trim())
                .Where(s => s.Length > 0)
                .ToList();

            if (fileNames.Count == 0)
                throw new InvalidOperationException("No files listed in this history record.");

            string machineFolder = LabEngine.GetMachineFolder(_config, machine);
            if (string.IsNullOrWhiteSpace(machineFolder) || !Directory.Exists(machineFolder))
                throw new DirectoryNotFoundException($"{machine} hotfolder is offline:\n{machineFolder}");

            string cleanSize = printSize.Replace(" + Auto 4W", "").Replace(" (Canvas Copy)", "").Replace(" (canvas copy)", "").Trim();
            bool appendAuto4W = printSize.IndexOf("+ Auto 4W", StringComparison.OrdinalIgnoreCase) >= 0;
            int totalQty = int.TryParse(qtyStr, out int q) ? q : 1;
            int perPhotoQty = Math.Max(1, totalQty / Math.Max(1, fileNames.Count));

            var paths = fileNames.Select(fn => ResolvePhotoPath(fn, cabin)).ToList();
            VerifyFilesExistBeforePrint(paths, fileNames);

            _lastSelfConfigWriteUtc = DateTime.UtcNow;
            int orderIdNum = _config.AllocateNextOrderId(ScanMaxOrderIdFromHistory);
            _lastSelfConfigWriteUtc = DateTime.UtcNow;
            string newOrderId = orderIdNum.ToString("D7", CultureInfo.InvariantCulture);

            string ticketPayload = BuildNativeTicket(
                orderFirstName: category,
                orderLastName: "REPRINT",
                cabinNum: cabin,
                printSize: cleanSize,
                qty: perPhotoQty,
                filePaths: paths,
                appendAuto4W: appendAuto4W,
                isFlattenedBorder: false
            );

            Program.WritePrinterTicketAtomic(Path.Combine(machineFolder, newOrderId + ".txt"), ticketPayload);

            var history = AppendHistoryRecord(new HistoryRecord
            {
                Timestamp = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                OrderId = newOrderId,
                Cabin = cabin,
                Machine = machine,
                PrintSize = printSize,
                Quantity = (fileNames.Count * perPhotoQty).ToString(CultureInfo.InvariantCulture),
                Category = "REPRINT",
                FilesRaw = string.Join(" | ", fileNames)
            });

            return new
            {
                orderId = newOrderId,
                ticketPayload,
                ticketFileName = newOrderId + ".txt",
                message = $"Instant reprint successfully dispatched as Order {newOrderId}",
                statusMessage = $"Instant reprint dispatched as Order #{newOrderId} on {machine}.",
                history,
                lastOrderId = _config.LastOrderId
            };
        }

        private object HandleClearHistory(JsonObject payload)
        {
            string voyage = payload["voyage"]?.GetValue<string>() ?? _config.CurrentVoyage;
            LabEngine.WriteUnifiedBorderedHistoryFile(_config, voyage, new List<HistoryRecord>());
            return new { cleared = true };
        }

        private object HandleClearCanvasHistory(JsonObject payload)
        {
            string voyage = payload["voyage"]?.GetValue<string>() ?? _config.CurrentVoyage;
            LabEngine.WriteUnifiedCanvasHistoryFile(_config, voyage, new List<CanvasHistoryRecord>());
            return new { cleared = true };
        }

        private static void VerifyFilesExistBeforePrint(List<string> paths, List<string> names)
        {
            var missing = new List<string>();
            for (int i = 0; i < paths.Count; i++)
            {
                string fp = paths[i];
                if (string.IsNullOrWhiteSpace(fp) || !File.Exists(fp))
                {
                    string display = i < names.Count && !string.IsNullOrWhiteSpace(names[i])
                        ? $"{names[i]} ({fp})"
                        : fp;
                    missing.Add(display);
                }
            }

            if (missing.Count > 0)
            {
                string previewList = string.Join("\n• ", missing.Take(6));
                string extra = missing.Count > 6 ? $"\n...and {missing.Count - 6} more missing file(s)." : "";
                throw new FileNotFoundException(
                    $"Print cancelled — {missing.Count} photo file(s) could not be found on disk (prevented printer .err):\n\n• {previewList}{extra}"
                );
            }
        }

        private List<CanvasHistoryRecord> AppendCanvasHistoryRecords(IEnumerable<CanvasHistoryRecord> newRecords)
        {
            string voyage = _config.CurrentVoyage;
            string path = LabEngine.GetUnifiedCanvasHistoryFilePath(_config, voyage);
            var list = LabEngine.ReadCanvasHistoryRecordsFromFile(path, _config.PrintshopFolder);
            list.AddRange(newRecords);
            try
            {
                LabEngine.WriteUnifiedCanvasHistoryFile(_config, voyage, list);
            }
            catch { }
            return LabEngine.ReadCanvasHistoryRecordsFromFile(path, _config.PrintshopFolder);
        }

        // ========================================================================
        // INTERNAL HELPERS & LIVE FILESYSTEM WATCHERS
        // ========================================================================
        private string BuildNativeTicket(
            string orderFirstName,
            string orderLastName,
            string cabinNum,
            string printSize,
            int qty,
            List<string> filePaths,
            bool appendAuto4W,
            bool isFlattenedBorder)
        {
            var sb = new StringBuilder();
            sb.AppendLine("[ORDER]");
            sb.AppendLine("OrderFirstName=" + orderFirstName);
            if (!string.IsNullOrWhiteSpace(orderLastName))
                sb.AppendLine("OrderLastName=" + orderLastName);
            sb.AppendLine("ExtCabin=" + cabinNum);
            sb.AppendLine("Voyage=" + _config.CurrentVoyage);
            sb.AppendLine();

            foreach (string fp in filePaths)
            {
                LabEngine.AppendPrintBlocksForItem(
                    _config,
                    sb,
                    printSize,
                    qty,
                    "Glossy",
                    fp,
                    appendAuto4W,
                    isFlattenedBorder
                );
            }

            return sb.ToString();
        }

        private List<HistoryRecord> AppendHistoryRecord(HistoryRecord rec)
        {
            string voyage = _config.CurrentVoyage;
            string path = LabEngine.GetUnifiedHistoryFilePath(_config, voyage);
            var list = LabEngine.ReadHistoryRecordsFromFile(path);
            list.Add(rec);
            try
            {
                LabEngine.WriteUnifiedBorderedHistoryFile(_config, voyage, list);
            }
            catch { }
            return list;
        }

        private int ScanMaxOrderIdFromHistory()
        {
            try
            {
                string path = LabEngine.GetUnifiedHistoryFilePath(_config);
                var recs = LabEngine.ReadHistoryRecordsFromFile(path);
                int maxId = 6000000;
                foreach (var r in recs)
                {
                    if (int.TryParse(r.OrderId, out int parsed) && parsed > maxId && parsed <= 9999999)
                        maxId = parsed;
                }
                return maxId;
            }
            catch { return 6000000; }
        }

        private int ScanPrintshopWithSnapshot(out string snapshot)
        {
            int highest = 0;
            string normFolder = NormalizeFolderForCompare(_config.PrintshopFolder);
            var entries = new List<string>();
            bool folderExists = false;

            try
            {
                if (!string.IsNullOrWhiteSpace(_config.PrintshopFolder) && Directory.Exists(_config.PrintshopFolder))
                {
                    folderExists = true;
                    var dirInfo = new DirectoryInfo(_config.PrintshopFolder);
                    foreach (FileInfo fi in dirInfo.EnumerateFiles())
                    {
                        try
                        {
                            string baseName = Path.GetFileNameWithoutExtension(fi.Name);
                            var m = LabEngine.CanvasPrefixRegex.Match(baseName);
                            if (m.Success && int.TryParse(m.Groups[1].Value, out int num) && num > highest)
                            {
                                highest = num;
                            }
                            entries.Add($"{fi.Name.ToLowerInvariant()}|{fi.Length}|{fi.LastWriteTimeUtc.Ticks}");
                        }
                        catch { }
                    }
                }
            }
            catch { }

            entries.Sort(StringComparer.Ordinal);
            snapshot = folderExists
                ? $"OK|{normFolder.ToLowerInvariant()}|{string.Join(";", entries)}"
                : $"MISSING|{normFolder.ToLowerInvariant()}";
            return highest + 1;
        }

        private int ComputeNextCanvasNumber()
        {
            int nextCanvas = ScanPrintshopWithSnapshot(out string snap);
            lock (_canvasSnapshotLock)
            {
                _lastPrintshopSnapshot = snap;
                _lastPublishedNextCanvasNumber = nextCanvas;
            }
            return nextCanvas;
        }

        private bool TryScanPrintshopIfChanged(out int nextCanvas)
        {
            nextCanvas = ScanPrintshopWithSnapshot(out string snap);
            lock (_canvasSnapshotLock)
            {
                if (string.Equals(_lastPrintshopSnapshot, snap, StringComparison.Ordinal) &&
                    _lastPublishedNextCanvasNumber == nextCanvas)
                {
                    return false;
                }
                _lastPrintshopSnapshot = snap;
                _lastPublishedNextCanvasNumber = nextCanvas;
                return true;
            }
        }

        private List<object> ScanHubCanvasOrdersWithSnapshot(out string snapshot)
        {
            var list = new List<object>();
            string normFolder = NormalizeFolderForCompare(_config.HubAppCanvasFolder);
            var entries = new List<string>();
            bool folderExists = false;

            try
            {
                if (!string.IsNullOrWhiteSpace(_config.HubAppCanvasFolder) && Directory.Exists(_config.HubAppCanvasFolder))
                {
                    folderExists = true;
                    var dirInfo = new DirectoryInfo(_config.HubAppCanvasFolder);
                    foreach (FileInfo fi in dirInfo.EnumerateFiles())
                    {
                        try
                        {
                            if (!LabEngine.ImageExtensions.Contains(fi.Extension)) continue;
                            long size = fi.Length;
                            long mtimeTicks = fi.LastWriteTimeUtc.Ticks;
                            entries.Add($"{fi.Name.ToLowerInvariant()}|{size}|{mtimeTicks}");
                            var parsed = LabEngine.ParseHubCanvasFile(fi.FullName);
                            list.Add(new
                            {
                                id = fi.FullName,
                                parsed.FileName,
                                parsed.FullPath,
                                parsed.Cabin,
                                parsed.CanvasSize,
                                parsed.PhotoName,
                                parsed.Seller,
                                PreviewUrl = ToPhotoUrl(fi.FullName) + $"&v={size}_{mtimeTicks}"
                            });
                        }
                        catch { }
                    }
                }
            }
            catch { }

            entries.Sort(StringComparer.Ordinal);
            snapshot = folderExists
                ? $"OK|{normFolder.ToLowerInvariant()}|{string.Join(";", entries)}"
                : $"MISSING|{normFolder.ToLowerInvariant()}";
            return list;
        }

        private List<object> ScanHubCanvasOrders()
        {
            var list = ScanHubCanvasOrdersWithSnapshot(out string snap);
            lock (_canvasSnapshotLock)
            {
                _lastHubCanvasSnapshot = snap;
            }
            return list;
        }

        private bool TryScanHubCanvasIfChanged(out List<object> items)
        {
            var scanned = ScanHubCanvasOrdersWithSnapshot(out string snap);
            lock (_canvasSnapshotLock)
            {
                if (string.Equals(_lastHubCanvasSnapshot, snap, StringComparison.Ordinal))
                {
                    items = new List<object>();
                    return false;
                }
                _lastHubCanvasSnapshot = snap;
                items = scanned;
                return true;
            }
        }

        private string DetectLatestDownloadFolder()
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(_config.DownloadsFolder) && Directory.Exists(_config.DownloadsFolder))
                {
                    var latest = new DirectoryInfo(_config.DownloadsFolder)
                        .EnumerateDirectories()
                        .OrderByDescending(d => d.CreationTimeUtc)
                        .FirstOrDefault();
                    if (latest != null)
                        return "Latest Order: Cabin " + latest.Name;
                }
            }
            catch { }
            return "Waiting for incoming orders...";
        }

        private static string WriteDataUrlToFile(string dataUrl, string destPath)
        {
            int commaIdx = dataUrl.IndexOf(',');
            if (commaIdx < 0) throw new InvalidDataException("Invalid image data URL.");
            byte[] bytes = Convert.FromBase64String(dataUrl.Substring(commaIdx + 1));
            string? dir = Path.GetDirectoryName(destPath);
            if (!string.IsNullOrWhiteSpace(dir)) Directory.CreateDirectory(dir);

            for (int attempt = 1; attempt <= 4; attempt++)
            {
                try
                {
                    File.WriteAllBytes(destPath, bytes);
                    return destPath;
                }
                catch (IOException) when (attempt < 4)
                {
                    Thread.Sleep(120 * attempt);
                }
                catch (IOException)
                {
                    // If the target filename is still locked by a printer spooler, write a unique sibling file
                    string baseName = Path.GetFileNameWithoutExtension(destPath);
                    string ext = Path.GetExtension(destPath);
                    string fallback = Path.Combine(
                        dir ?? "",
                        $"{baseName}_{DateTime.Now:HHmmssfff}{ext}"
                    );
                    File.WriteAllBytes(fallback, bytes);
                    return fallback;
                }
            }

            return destPath;
        }

        private void ScheduleWatcherDebounce(ref System.Threading.Timer? timerSlot, Action action, int delayMs)
        {
            if (_isDisposing) return;
            try
            {
                lock (_watcherLock)
                {
                    if (_isDisposing) return;
                    timerSlot?.Dispose();
                    timerSlot = new System.Threading.Timer(_ =>
                    {
                        if (_isDisposing) return;
                        try { action(); } catch { }
                    }, null, delayMs, Timeout.Infinite);
                }
            }
            catch { }
        }

        private void SetupWatchers()
        {
            lock (_watcherLock)
            {
                if (_isDisposing) return;
                DisposeWatchersInternal();

                // 1. Master Sync File (ActiveVoyage.txt) watcher
                try
                {
                    string masterDir = AppConfig.ResolveMasterDirectoryPath(_config.MasterSyncFolder);
                    string masterFile = Path.GetFileName(AppConfig.ResolveMasterFilePath(_config.MasterSyncFolder));
                    if (Directory.Exists(masterDir))
                    {
                        _masterSyncWatcher = new FileSystemWatcher(masterDir, masterFile)
                        {
                            InternalBufferSize = 32768,
                            NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.CreationTime | NotifyFilters.FileName,
                            EnableRaisingEvents = true
                        };
                        FileSystemEventHandler onMasterChange = (_, _) =>
                        {
                            if (_isDisposing) return;
                            if ((DateTime.UtcNow - _lastSelfConfigWriteUtc).TotalMilliseconds < 2500) return;
                            ScheduleWatcherDebounce(ref _masterReloadDebounce, () =>
                            {
                                string prevMaster = NormalizeFolderForCompare(_config.MasterSyncFolder);
                                string prevDownloads = NormalizeFolderForCompare(_config.DownloadsFolder);
                                string prevPrintshop = NormalizeFolderForCompare(_config.PrintshopFolder);
                                string prevHubCanvas = NormalizeFolderForCompare(_config.HubAppCanvasFolder);
                                string prevOrdersDir = NormalizeFolderForCompare(_config.OrdersFolder);
                                string prevIncoming = NormalizeFolderForCompare(_config.IncomingOrdersFolder);
                                string prevVoyage = (_config.CurrentVoyage ?? "").Trim();

                                _config = AppConfig.Load();

                                bool masterChanged = !string.Equals(prevMaster, NormalizeFolderForCompare(_config.MasterSyncFolder), StringComparison.OrdinalIgnoreCase);
                                bool downloadsChanged = !string.Equals(prevDownloads, NormalizeFolderForCompare(_config.DownloadsFolder), StringComparison.OrdinalIgnoreCase);
                                bool printshopChanged = !string.Equals(prevPrintshop, NormalizeFolderForCompare(_config.PrintshopFolder), StringComparison.OrdinalIgnoreCase);
                                bool hubCanvasChanged = !string.Equals(prevHubCanvas, NormalizeFolderForCompare(_config.HubAppCanvasFolder), StringComparison.OrdinalIgnoreCase);
                                bool ordersChanged = !string.Equals(prevOrdersDir, NormalizeFolderForCompare(_config.OrdersFolder), StringComparison.OrdinalIgnoreCase);
                                bool incomingChanged = !string.Equals(prevIncoming, NormalizeFolderForCompare(_config.IncomingOrdersFolder), StringComparison.OrdinalIgnoreCase);
                                bool voyageChanged = !string.Equals(prevVoyage, (_config.CurrentVoyage ?? "").Trim(), StringComparison.OrdinalIgnoreCase);

                                bool watchedChanged =
                                    masterChanged ||
                                    downloadsChanged ||
                                    printshopChanged ||
                                    hubCanvasChanged ||
                                    ordersChanged ||
                                    incomingChanged;

                                if (ordersChanged || voyageChanged)
                                {
                                    _hasCompletedSessionOrderScan = false;
                                }

                                if (watchedChanged)
                                {
                                    SetupWatchers();
                                }
                                else if (voyageChanged)
                                {
                                    TriggerBackgroundOrderIndexWarmup();
                                }

                                var hist = LabEngine.ReadHistoryRecordsFromFile(LabEngine.GetUnifiedHistoryFilePath(_config));
                                var canvasHist = LabEngine.ReadCanvasHistoryRecordsFromFile(LabEngine.GetUnifiedCanvasHistoryFilePath(_config), _config.PrintshopFolder);
                                int nextCanvas = ComputeNextCanvasNumber();
                                List<object>? hubOrders = hubCanvasChanged ? ScanHubCanvasOrders() : null;
                                string? latestOrder = downloadsChanged ? DetectLatestDownloadFolder() : null;

                                PostEvent("configChanged", new
                                {
                                    config = SerializeConfigForUi(_config),
                                    history = hist,
                                    canvasHistory = canvasHist,
                                    nextCanvasNumber = nextCanvas,
                                    hubCanvasOrders = hubOrders,
                                    lastOrderText = latestOrder
                                });
                            }, 350);
                        };
                        _masterSyncWatcher.Changed += onMasterChange;
                        _masterSyncWatcher.Created += onMasterChange;
                        _masterSyncWatcher.Renamed += (_, _) => onMasterChange(this, new FileSystemEventArgs(WatcherChangeTypes.Changed, masterDir, masterFile));
                    }
                }
                catch { }

                // 2. Downloads folder watcher (Live Folder Monitor)
                try
                {
                    if (!string.IsNullOrWhiteSpace(_config.DownloadsFolder) && Directory.Exists(_config.DownloadsFolder))
                    {
                        _downloadsWatcher = new FileSystemWatcher(_config.DownloadsFolder)
                        {
                            InternalBufferSize = 32768,
                            NotifyFilter = NotifyFilters.DirectoryName | NotifyFilters.CreationTime,
                            IncludeSubdirectories = false,
                            EnableRaisingEvents = true
                        };
                        _downloadsWatcher.Created += (_, args) =>
                        {
                            if (!string.IsNullOrWhiteSpace(args.Name))
                            {
                                PostEvent("downloadOrder", new { folderName = args.Name });
                            }
                        };
                    }
                }
                catch { }

                // 3. Printshop folder watcher (Next Canvas No.)
                AttachPrintshopWatcherLocked();

                // 4. HubApp Canvas watcher
                AttachHubCanvasWatcherLocked();

                // 5. Processed Orders recursive *.txt watcher + one-time background index warmup (exact v3.92)
                SetupOrdersIndexWatcher();

                // 6. Live Incoming Orders capture watcher + lightweight 300ms SMB poller
                SetupIncomingOrdersWatcher();
            }
        }

        private void EnsurePrintshopAndHubWatchersAttached()
        {
            lock (_watcherLock)
            {
                if (_isDisposing) return;
                string desiredPrintshop = NormalizeFolderForCompare(_config.PrintshopFolder);
                if (!string.IsNullOrEmpty(desiredPrintshop) && Directory.Exists(_config.PrintshopFolder))
                {
                    if (_printshopWatcher == null ||
                        !string.Equals(NormalizeFolderForCompare(_printshopWatcher.Path), desiredPrintshop, StringComparison.OrdinalIgnoreCase))
                    {
                        _printshopWatcher?.Dispose();
                        _printshopWatcher = null;
                        AttachPrintshopWatcherLocked();
                    }
                }

                string desiredHub = NormalizeFolderForCompare(_config.HubAppCanvasFolder);
                if (!string.IsNullOrEmpty(desiredHub) && Directory.Exists(_config.HubAppCanvasFolder))
                {
                    if (_hubCanvasWatcher == null ||
                        !string.Equals(NormalizeFolderForCompare(_hubCanvasWatcher.Path), desiredHub, StringComparison.OrdinalIgnoreCase))
                    {
                        _hubCanvasWatcher?.Dispose();
                        _hubCanvasWatcher = null;
                        AttachHubCanvasWatcherLocked();
                    }
                }
            }
        }

        private void AttachPrintshopWatcherLocked()
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(_config.PrintshopFolder) && Directory.Exists(_config.PrintshopFolder))
                {
                    _printshopWatcher = new FileSystemWatcher(_config.PrintshopFolder)
                    {
                        InternalBufferSize = 65536,
                        NotifyFilter = NotifyFilters.FileName | NotifyFilters.CreationTime | NotifyFilters.LastWrite | NotifyFilters.Size,
                        EnableRaisingEvents = true
                    };
                    FileSystemEventHandler onCanvasChange = (_, _) =>
                    {
                        ScheduleWatcherDebounce(ref _canvasRefreshDebounce, () =>
                        {
                            if (TryScanPrintshopIfChanged(out int nextCanvas))
                            {
                                PostEvent("nextCanvasUpdated", new { nextCanvasNumber = nextCanvas });
                            }
                        }, 300);
                    };
                    _printshopWatcher.Created += onCanvasChange;
                    _printshopWatcher.Deleted += onCanvasChange;
                    _printshopWatcher.Changed += onCanvasChange;
                    _printshopWatcher.Renamed += (_, _) => onCanvasChange(this, new FileSystemEventArgs(WatcherChangeTypes.Changed, _config.PrintshopFolder, ""));
                    _printshopWatcher.Error += (_, _) => onCanvasChange(this, new FileSystemEventArgs(WatcherChangeTypes.Changed, _config.PrintshopFolder, ""));
                }
            }
            catch { }
        }

        private void AttachHubCanvasWatcherLocked()
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(_config.HubAppCanvasFolder) && Directory.Exists(_config.HubAppCanvasFolder))
                {
                    _hubCanvasWatcher = new FileSystemWatcher(_config.HubAppCanvasFolder)
                    {
                        InternalBufferSize = 65536,
                        NotifyFilter = NotifyFilters.FileName | NotifyFilters.CreationTime | NotifyFilters.LastWrite | NotifyFilters.Size,
                        EnableRaisingEvents = true
                    };
                    FileSystemEventHandler onHubChange = (_, _) =>
                    {
                        ScheduleWatcherDebounce(ref _hubRefreshDebounce, () =>
                        {
                            if (TryScanHubCanvasIfChanged(out List<object> items))
                            {
                                PostEvent("hubCanvasUpdated", new { items });
                            }
                        }, 400);
                    };
                    _hubCanvasWatcher.Created += onHubChange;
                    _hubCanvasWatcher.Changed += onHubChange;
                    _hubCanvasWatcher.Deleted += onHubChange;
                    _hubCanvasWatcher.Renamed += (_, _) => onHubChange(this, new FileSystemEventArgs(WatcherChangeTypes.Changed, _config.HubAppCanvasFolder, ""));
                    _hubCanvasWatcher.Error += (_, _) => onHubChange(this, new FileSystemEventArgs(WatcherChangeTypes.Changed, _config.HubAppCanvasFolder, ""));
                }
            }
            catch { }
        }

        private void SetupOrdersIndexWatcher()
        {
            try
            {
                _ordersIndexWatcher?.Dispose();
                _ordersIndexWatcher = null;
                string ordersDir = !string.IsNullOrWhiteSpace(_config.OrdersFolder) ? _config.OrdersFolder : @"Z:\PixelsOrder\Processed";
                if (!Directory.Exists(ordersDir)) return;

                _ordersIndexWatcher = new FileSystemWatcher(ordersDir, "*.txt")
                {
                    IncludeSubdirectories = true,
                    InternalBufferSize = 65536,
                    NotifyFilter = NotifyFilters.FileName | NotifyFilters.LastWrite | NotifyFilters.CreationTime
                };

                FileSystemEventHandler onCreatedOrChanged = (s, e) =>
                {
                    if (string.IsNullOrEmpty(e.FullPath)) return;
                    _ = Task.Run(() => IndexSingleOrderTicketFile(e.FullPath));
                };

                _ordersIndexWatcher.Created += onCreatedOrChanged;
                _ordersIndexWatcher.Changed += onCreatedOrChanged;
                _ordersIndexWatcher.Renamed += (s, e) =>
                {
                    if (!string.IsNullOrEmpty(e.OldFullPath))
                    {
                        _orderCabinIndex.TryRemove(e.OldFullPath, out _);
                        _parsedOrderDetailsCache.TryRemove(e.OldFullPath, out _);
                    }
                    if (!string.IsNullOrEmpty(e.FullPath))
                    {
                        _ = Task.Run(() => IndexSingleOrderTicketFile(e.FullPath));
                    }
                };
                _ordersIndexWatcher.Deleted += (s, e) =>
                {
                    if (!string.IsNullOrEmpty(e.FullPath))
                    {
                        _orderCabinIndex.TryRemove(e.FullPath, out _);
                        _parsedOrderDetailsCache.TryRemove(e.FullPath, out _);
                    }
                };
                _ordersIndexWatcher.EnableRaisingEvents = true;

                TriggerBackgroundOrderIndexWarmup();
            }
            catch { }
        }

        // ========================================================================
        // LIVE INCOMING ORDERS CAPTURE (NON-LOCKING FSW + 300ms SMB POLLER)
        // ========================================================================
        private static string GetLocalIncomingOrdersCachePath()
        {
            string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LabTools");
            Directory.CreateDirectory(dir);
            return Path.Combine(dir, "incoming_orders_cache.json");
        }

        private string GetSharedIncomingOrdersCachePath(string? voyageOverride = null)
        {
            string masterDir = AppConfig.ResolveMasterDirectoryPath(_config.MasterSyncFolder);
            string voyage = LabEngine.SanitizePathToken(
                string.IsNullOrWhiteSpace(voyageOverride) ? LabEngine.GetNetworkVoyage(_config) : voyageOverride,
                "ACTIVE"
            ).ToUpperInvariant();
            return Path.Combine(masterDir, $"IncomingOrders_{voyage}.json");
        }

        private CabinOrderInfo ToCabinOrderInfo(CapturedIncomingOrder inc)
        {
            var resolvedPaths = new List<string>();
            if (inc.FilePaths != null)
            {
                foreach (string fp in inc.FilePaths)
                {
                    if (string.IsNullOrWhiteSpace(fp)) continue;
                    resolvedPaths.Add(ResolvePhotoPath(fp, inc.Cabin));
                }
            }
            return new CabinOrderInfo
            {
                OrderId = inc.OrderId,
                Cabin = inc.Cabin,
                PrintSize = inc.PrintSize,
                PrintName = inc.PrintName ?? "",
                OrderType = string.IsNullOrWhiteSpace(inc.OrderType) ? "Package" : inc.OrderType,
                Qty = Math.Max(1, inc.Qty),
                SourcePath = inc.SourcePath,
                FilePaths = resolvedPaths
            };
        }

        private void MergeIncomingOrdersFromJsonFile(string filePath)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(filePath) || !File.Exists(filePath)) return;
                string raw = Program.SafeReadAllText(filePath);
                if (string.IsNullOrWhiteSpace(raw)) return;
                var items = JsonSerializer.Deserialize<List<CapturedIncomingOrder>>(raw, JsonOptions);
                if (items == null) return;
                foreach (var item in items)
                {
                    if (item == null || string.IsNullOrWhiteSpace(item.OrderId) || string.IsNullOrWhiteSpace(item.Cabin))
                        continue;
                    _incomingOrdersById.AddOrUpdate(
                        item.OrderId,
                        item,
                        (_, existing) =>
                        {
                            // Keep newer or richer photo-path record
                            int existingCount = existing.FilePaths?.Count ?? 0;
                            int incomingCount = item.FilePaths?.Count ?? 0;
                            if (incomingCount > existingCount) return item;
                            if (incomingCount == existingCount && item.CapturedUtcTicks > existing.CapturedUtcTicks) return item;
                            return existing;
                        }
                    );
                }
            }
            catch { }
        }

        private void EnsureIncomingOrdersLoaded(bool refreshSharedIfChanged, string? voyageOverride = null)
        {
            lock (_incomingDiskLock)
            {
                if (!_isIncomingCacheLoaded)
                {
                    _isIncomingCacheLoaded = true;
                    MergeIncomingOrdersFromJsonFile(GetLocalIncomingOrdersCachePath());
                }

                if (refreshSharedIfChanged)
                {
                    try
                    {
                        string sharedPath = GetSharedIncomingOrdersCachePath(voyageOverride);
                        if (File.Exists(sharedPath))
                        {
                            long ticks = File.GetLastWriteTimeUtc(sharedPath).Ticks;
                            if (ticks != _lastSharedIncomingWriteTicks)
                            {
                                _lastSharedIncomingWriteTicks = ticks;
                                MergeIncomingOrdersFromJsonFile(sharedPath);
                            }
                        }
                    }
                    catch { }
                }
            }
        }

        private void ScheduleSaveIncomingOrdersCache()
        {
            ScheduleWatcherDebounce(ref _incomingSaveDebounce, () =>
            {
                SaveIncomingOrdersCacheToDisk(includeSharedNetworkMirror: true);
            }, 1200);
        }

        private void SaveIncomingOrdersCacheToDisk(bool includeSharedNetworkMirror = true)
        {
            lock (_incomingDiskLock)
            {
                try
                {
                    string currentVoyage = LabEngine.GetNetworkVoyage(_config);
                    DateTime? cutoff = LabEngine.GetCruiseCutoffDateTime(currentVoyage);
                    long pruneFloorUtcTicks = cutoff.HasValue
                        ? cutoff.Value.AddDays(-14).ToUniversalTime().Ticks
                        : DateTime.UtcNow.AddDays(-21).Ticks;

                    string sharedPath = GetSharedIncomingOrdersCachePath(currentVoyage);
                    if (includeSharedNetworkMirror && File.Exists(sharedPath))
                    {
                        // Merge any records written by other lab PCs before saving back
                        MergeIncomingOrdersFromJsonFile(sharedPath);
                    }

                    // Also prune expired entries from in-memory store so long sessions never leak RAM
                    foreach (var kv in _incomingOrdersById)
                    {
                        if (kv.Value == null || kv.Value.CapturedUtcTicks < pruneFloorUtcTicks)
                        {
                            _incomingOrdersById.TryRemove(kv.Key, out _);
                        }
                    }

                    var allRecent = _incomingOrdersById.Values
                        .Where(v => v.CapturedUtcTicks >= pruneFloorUtcTicks && !string.IsNullOrWhiteSpace(v.OrderId))
                        .OrderByDescending(v => v.CapturedUtcTicks)
                        .ToList();

                    string localPath = GetLocalIncomingOrdersCachePath();
                    string localTmp = localPath + ".tmp";
                    bool localMoved = false;
                    try
                    {
                        string localJson = JsonSerializer.Serialize(allRecent, JsonOptions);
                        File.WriteAllText(localTmp, localJson, Encoding.UTF8);
                        if (File.Exists(localPath)) File.Delete(localPath);
                        File.Move(localTmp, localPath);
                        localMoved = true;
                    }
                    finally
                    {
                        if (!localMoved)
                        {
                            try { if (File.Exists(localTmp)) File.Delete(localTmp); } catch { }
                        }
                    }

                    if (!includeSharedNetworkMirror) return;

                    // Save compact per-voyage shared hidden mirror in Master Sync folder with retry & guaranteed .tmp cleanup
                    var voyageItems = allRecent
                        .Where(v => string.IsNullOrWhiteSpace(v.Voyage) ||
                                    v.Voyage.Equals(currentVoyage, StringComparison.OrdinalIgnoreCase) ||
                                    (!cutoff.HasValue || new DateTime(v.CapturedUtcTicks, DateTimeKind.Utc).ToLocalTime() >= cutoff.Value))
                        .ToList();

                    string? sharedDir = Path.GetDirectoryName(sharedPath);
                    if (!string.IsNullOrWhiteSpace(sharedDir) && Directory.Exists(sharedDir))
                    {
                        string sharedTmp = sharedPath + "." + Environment.MachineName + ".tmp";
                        string sharedJson = JsonSerializer.Serialize(voyageItems, JsonOptions);
                        bool sharedMoved = false;
                        try
                        {
                            for (int attempt = 1; attempt <= 4; attempt++)
                            {
                                try
                                {
                                    AppConfig.ClearHiddenAttributesForWrite(sharedTmp);
                                    File.WriteAllText(sharedTmp, sharedJson, Encoding.UTF8);
                                    AppConfig.ApplySuperHiddenAttributes(sharedTmp);
                                    AppConfig.ClearHiddenAttributesForWrite(sharedPath);
                                    if (File.Exists(sharedPath)) File.Delete(sharedPath);
                                    AppConfig.ClearHiddenAttributesForWrite(sharedTmp);
                                    File.Move(sharedTmp, sharedPath);
                                    sharedMoved = true;
                                    AppConfig.ApplySuperHiddenAttributes(sharedPath);
                                    _lastSharedIncomingWriteTicks = File.GetLastWriteTimeUtc(sharedPath).Ticks;
                                    break;
                                }
                                catch (IOException) when (attempt < 4)
                                {
                                    Thread.Sleep(120 * attempt);
                                }
                                catch (UnauthorizedAccessException) when (attempt < 4)
                                {
                                    AppConfig.ClearHiddenAttributesForWrite(sharedPath);
                                    Thread.Sleep(120 * attempt);
                                }
                            }
                        }
                        finally
                        {
                            if (!sharedMoved)
                            {
                                try
                                {
                                    if (File.Exists(sharedTmp))
                                    {
                                        AppConfig.ClearHiddenAttributesForWrite(sharedTmp);
                                        File.Delete(sharedTmp);
                                    }
                                }
                                catch { }
                            }
                        }
                    }
                }
                catch { }
            }
        }

        private static string TryReadIncomingOrderTextNonLocking(string fullPath)
        {
            int[] backoffMs = { 35, 60, 100, 150 };
            for (int attempt = 0; attempt <= backoffMs.Length; attempt++)
            {
                try
                {
                    using var fs = new FileStream(
                        fullPath,
                        FileMode.Open,
                        FileAccess.Read,
                        FileShare.ReadWrite | FileShare.Delete,
                        4096,
                        FileOptions.SequentialScan
                    );
                    using var reader = new StreamReader(fs, Encoding.UTF8, detectEncodingFromByteOrderMarks: true);
                    string text = reader.ReadToEnd();
                    if (!string.IsNullOrWhiteSpace(text))
                        return text;
                }
                catch (FileNotFoundException)
                {
                    return string.Empty;
                }
                catch (DirectoryNotFoundException)
                {
                    return string.Empty;
                }
                catch (IOException)
                {
                    // File may still be flushing from Pixels; retry briefly without blocking Pixels
                }
                catch
                {
                    return string.Empty;
                }

                if (attempt < backoffMs.Length)
                {
                    Thread.Sleep(backoffMs[attempt]);
                }
            }
            return string.Empty;
        }

        private void CaptureIncomingOrderFile(string fullPath)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(fullPath) ||
                    !fullPath.EndsWith(".txt", StringComparison.OrdinalIgnoreCase))
                {
                    return;
                }

                long nowTicks = DateTime.UtcNow.Ticks;
                if (_incomingRecentSeenTicks.TryGetValue(fullPath, out long lastSeenTicks) &&
                    (nowTicks - lastSeenTicks) < TimeSpan.FromSeconds(4).Ticks)
                {
                    return;
                }

                string fullText = TryReadIncomingOrderTextNonLocking(fullPath);
                if (string.IsNullOrWhiteSpace(fullText)) return;

                string cabin = LabEngine.ExtractCabinFromText(fullText);
                if (string.IsNullOrWhiteSpace(cabin)) return;

                string orderId = Path.GetFileNameWithoutExtension(fullPath).Trim();
                if (string.IsNullOrWhiteSpace(orderId)) return;

                string printedDir = !string.IsNullOrWhiteSpace(_config.PrintedFolder) ? _config.PrintedFolder : @"Z:\Printed";
                var parsed = LabEngine.ParseOrderFileContent(fullPath, orderId, cabin, fullText, printedDir);

                _incomingRecentSeenTicks[fullPath] = nowTicks;

                var captured = new CapturedIncomingOrder
                {
                    OrderId = parsed.OrderId,
                    Cabin = parsed.Cabin,
                    PrintSize = parsed.PrintSize,
                    PrintName = parsed.PrintName,
                    OrderType = string.IsNullOrWhiteSpace(parsed.OrderType) ? "Package" : parsed.OrderType,
                    Qty = Math.Max(1, parsed.Qty),
                    FilePaths = parsed.FilePaths ?? new List<string>(),
                    SourcePath = fullPath,
                    CapturedUtcTicks = nowTicks,
                    Voyage = LabEngine.GetNetworkVoyage(_config)
                };

                _incomingOrdersById[captured.OrderId] = captured;
                ScheduleSaveIncomingOrdersCache();
            }
            catch { }
        }

        private void PollIncomingOrdersFolderOnce(string incomingDir)
        {
            if (_isDisposing) return;
            long nowUtcTicks = DateTime.UtcNow.Ticks;
            if (nowUtcTicks < Interlocked.Read(ref _incomingOfflineUntilUtcTicks)) return;
            if (Interlocked.CompareExchange(ref _incomingPollBusy, 1, 0) != 0) return;

            try
            {
                if (!Directory.Exists(incomingDir))
                {
                    // Gently back off 5s only while the network folder is offline/missing; resumes 300ms immediately once back
                    Interlocked.Exchange(ref _incomingOfflineUntilUtcTicks, DateTime.UtcNow.AddSeconds(5).Ticks);
                    return;
                }
                Interlocked.Exchange(ref _incomingOfflineUntilUtcTicks, 0);

                foreach (string file in Directory.EnumerateFiles(incomingDir, "*.txt", SearchOption.TopDirectoryOnly))
                {
                    long nowTicks = DateTime.UtcNow.Ticks;
                    if (_incomingRecentSeenTicks.TryGetValue(file, out long seenTicks) &&
                        (nowTicks - seenTicks) < TimeSpan.FromSeconds(4).Ticks)
                    {
                        continue;
                    }
                    CaptureIncomingOrderFile(file);
                }

                // Periodically prune short-term dedup map
                if (_incomingRecentSeenTicks.Count > 256)
                {
                    long cutoffTicks = DateTime.UtcNow.AddSeconds(-30).Ticks;
                    foreach (var kv in _incomingRecentSeenTicks)
                    {
                        if (kv.Value < cutoffTicks)
                        {
                            _incomingRecentSeenTicks.TryRemove(kv.Key, out _);
                        }
                    }
                }
            }
            catch
            {
                Interlocked.Exchange(ref _incomingOfflineUntilUtcTicks, DateTime.UtcNow.AddSeconds(5).Ticks);
            }
            finally
            {
                Interlocked.Exchange(ref _incomingPollBusy, 0);
            }
        }

        private void SetupIncomingOrdersWatcher()
        {
            try
            {
                _incomingOrdersWatcher?.Dispose();
                _incomingOrdersWatcher = null;
                _incomingPollTimer?.Dispose();
                _incomingPollTimer = null;
                Interlocked.Exchange(ref _incomingOfflineUntilUtcTicks, 0);

                string currentVoyage = LabEngine.GetNetworkVoyage(_config);
                _ = Task.Run(() => EnsureIncomingOrdersLoaded(refreshSharedIfChanged: true, currentVoyage));

                string incomingDir = _config.GetEffectiveIncomingOrdersFolder();
                if (string.IsNullOrWhiteSpace(incomingDir)) return;

                if (Directory.Exists(incomingDir))
                {
                    _incomingOrdersWatcher = new FileSystemWatcher(incomingDir, "*.txt")
                    {
                        IncludeSubdirectories = false,
                        InternalBufferSize = 65536,
                        NotifyFilter = NotifyFilters.FileName | NotifyFilters.LastWrite | NotifyFilters.CreationTime
                    };

                    FileSystemEventHandler onIncomingFile = (s, e) =>
                    {
                        if (string.IsNullOrEmpty(e.FullPath)) return;
                        _ = Task.Run(() => CaptureIncomingOrderFile(e.FullPath));
                    };

                    _incomingOrdersWatcher.Created += onIncomingFile;
                    _incomingOrdersWatcher.Changed += onIncomingFile;
                    _incomingOrdersWatcher.Renamed += (s, e) =>
                    {
                        if (!string.IsNullOrEmpty(e.FullPath))
                        {
                            _ = Task.Run(() => CaptureIncomingOrderFile(e.FullPath));
                        }
                    };
                    // Deliberately NO Deleted handler: Pixels moves files out of Incoming in 0.3-3s,
                    // and we retain the captured parsed snapshot in _incomingOrdersById permanently.
                    _incomingOrdersWatcher.EnableRaisingEvents = true;
                }

                // Lightweight 300ms SMB backup poller guarantees sub-second files are captured even if SMB drops FSW events
                _incomingPollTimer = new System.Threading.Timer(
                    _ => PollIncomingOrdersFolderOnce(incomingDir),
                    null,
                    150,
                    300
                );
            }
            catch { }
        }

        private void TriggerBackgroundOrderIndexWarmup()
        {
            string ordersDir = !string.IsNullOrWhiteSpace(_config.OrdersFolder) ? _config.OrdersFolder : @"Z:\PixelsOrder\Processed";
            if (!Directory.Exists(ordersDir)) return;

            string voyage = LabEngine.GetNetworkVoyage(_config);
            DateTime? cutoff = LabEngine.GetCruiseCutoffDateTime(voyage);
            _ = Task.Run(() =>
            {
                try
                {
                    EnsureSessionOrderIndexReady(ordersDir, cutoff, voyage, forceRefreshIfEmpty: false);
                }
                catch { }
            });
        }

        private void DisposeWatchers()
        {
            lock (_watcherLock)
            {
                DisposeWatchersInternal();
            }
        }

        private void DisposeWatchersInternal()
        {
            _masterReloadDebounce?.Dispose();
            _hubRefreshDebounce?.Dispose();
            _canvasRefreshDebounce?.Dispose();
            _canvasFocusDebounce?.Dispose();
            _incomingPollTimer?.Dispose();
            _incomingSaveDebounce?.Dispose();
            _masterSyncWatcher?.Dispose();
            _downloadsWatcher?.Dispose();
            _printshopWatcher?.Dispose();
            _hubCanvasWatcher?.Dispose();
            _ordersIndexWatcher?.Dispose();
            _incomingOrdersWatcher?.Dispose();
            _masterReloadDebounce = null;
            _hubRefreshDebounce = null;
            _canvasRefreshDebounce = null;
            _canvasFocusDebounce = null;
            _incomingPollTimer = null;
            _incomingSaveDebounce = null;
            _masterSyncWatcher = null;
            _downloadsWatcher = null;
            _printshopWatcher = null;
            _hubCanvasWatcher = null;
            _ordersIndexWatcher = null;
            _incomingOrdersWatcher = null;
        }
    }
}
