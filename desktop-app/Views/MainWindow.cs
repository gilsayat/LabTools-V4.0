using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Win32;

namespace LabTools.Views
{
    public partial class MainWindow : Wpf.Ui.Controls.FluentWindow
    {
        private AppConfig _config;
        private readonly ObservableCollection<FileItem> _fileItems = new ObservableCollection<FileItem>();
        private readonly ObservableCollection<CabinOrderInfo> _cabinOrders = new ObservableCollection<CabinOrderInfo>();
        private readonly ObservableCollection<HubCanvasItem> _hubCanvasOrders = new ObservableCollection<HubCanvasItem>();
        private readonly Dictionary<string, (string Path, bool IsDual)> _customTemplates = new Dictionary<string, (string Path, bool IsDual)>(StringComparer.OrdinalIgnoreCase);

        private FileSystemWatcher? _folderWatcher;
        private FileSystemWatcher? _printshopWatcher;
        private FileSystemWatcher? _hubCanvasWatcher;
        private FileSystemWatcher? _masterSyncWatcher;
        private FileSystemWatcher? _ordersIndexWatcher;

        private DispatcherTimer? _watcherDebounceTimer;
        private DispatcherTimer? _flashTimer;
        private DispatcherTimer? _idlePreviewTimer;
        private readonly Stopwatch _idlePreviewWatch = Stopwatch.StartNew();
        private static readonly (byte R, byte G, byte B)[] IdleSwatchBaseColors =
        {
            (128, 130, 133), // #808285 Gray
            (0,   166, 206), // #00A6CE Cyan
            (0,   118, 186), // #0076BA Medium Blue
            (0,    66, 138), // #00428A Deep Blue
            (72,  176,  75), // #48B04B Green
            (244, 173,  51), // #F4AD33 Amber
            (227,  27, 123), // #E31B7B Magenta
        };
        private bool _pendingPrintshopRefresh;
        private bool _pendingHubCanvasRefresh;
        private bool _pendingMasterSyncRefresh;
        private int _flashCounter;

        private readonly object _historyLock = new object();
        private string _cachedHistoryVoyage = "";
        private List<HistoryRecord>? _cachedHistoryRecords;

        private readonly ConcurrentDictionary<string, (long LastWriteUtcTicks, DateTime OrderDate, string Cabin, string OrderId, string FullPath)> _orderCabinIndex =
            new ConcurrentDictionary<string, (long, DateTime, string, string, string)>(StringComparer.OrdinalIgnoreCase);
        private readonly ConcurrentDictionary<string, CabinOrderInfo> _parsedOrderDetailsCache =
            new ConcurrentDictionary<string, CabinOrderInfo>(StringComparer.OrdinalIgnoreCase);
        private readonly SemaphoreSlim _orderScanSemaphore = new SemaphoreSlim(1, 1);
        private volatile bool _isOrderIndexLoadedFromDisk;
        private volatile bool _hasCompletedSessionOrderScan;
        private string _indexedOrdersRootPath = "";
        private string _indexedCruiseVoyage = "";

        private bool _isSyncingCabin;
        private int _nextCanvasNumber = 1;
        private int _searchGeneration;
        private CancellationTokenSource? _searchCts;
        private CancellationTokenSource? _copyCts;
        private string? _currentPreviewPath;

        public MainWindow(AppConfig initialConfig)
        {
            InitializeComponent();
            _config = initialConfig;

            LstFiles.ItemsSource = _fileItems;
            LstCabinOrders.ItemsSource = _cabinOrders;
            LstHubCanvasOrders.ItemsSource = _hubCanvasOrders;

            // Default dispatch type = Manual Order
            CmbOrderType.SelectedIndex = 0;

            // Restore workstation local prefs
            ChkThemeToggle.IsChecked = _config.IsDarkModePreference;
            UpdateThemeToggleVisual(_config.IsDarkModePreference);

            SelectComboText(CmbMachine, string.IsNullOrWhiteSpace(_config.SelectedMachine) ? "Machine C" : _config.SelectedMachine);
            if (!string.IsNullOrWhiteSpace(_config.UsbDrive))
                TxtUsbDrive.Text = _config.UsbDrive;

            UpdateTitleBarVoyageDisplay();
            LoadMediaSizes();
            LoadCustomTemplates();
            SetupAllWatchers();
            RefreshHubCanvasOrdersList();
            UpdateNextCanvasNumber();
            CheckMachineHealthAsync();
            CheckLatestDownloadOrder();
            StartIdlePreviewAnimation();

            // Keep caret at end of search bar when Alt-Tabbing back
            Activated += (s, e) =>
            {
                if (Keyboard.FocusedElement == TxtSearch && TxtSearch.Text.Length > 0)
                {
                    TxtSearch.CaretIndex = TxtSearch.Text.Length;
                    TxtSearch.ScrollToEnd();
                }
            };

            Closed += MainWindow_Closed;
        }

        private static void SelectComboText(ComboBox combo, string text)
        {
            foreach (var item in combo.Items)
            {
                string val = item is ComboBoxItem cbi ? (cbi.Content?.ToString() ?? "") : (item?.ToString() ?? "");
                if (val.Equals(text, StringComparison.OrdinalIgnoreCase))
                {
                    combo.SelectedItem = item;
                    return;
                }
            }
            if (combo.IsEditable && !string.IsNullOrWhiteSpace(text))
            {
                combo.SelectedIndex = -1;
                combo.Text = text.Trim();
                return;
            }
            if (combo.Items.Count > 0) combo.SelectedIndex = 0;
        }

        private static string GetComboText(ComboBox combo, string fallback = "")
        {
            if (combo.IsEditable && !string.IsNullOrWhiteSpace(combo.Text))
                return combo.Text.Trim();
            if (combo.SelectedItem is ComboBoxItem cbi)
                return cbi.Content?.ToString()?.Trim() ?? fallback;
            return combo.SelectedItem?.ToString()?.Trim() ?? fallback;
        }

        private void UpdateThemeToggleVisual(bool isDark)
        {
            TxtThemeLabel.Text = isDark ? "Slate Dark" : "Daylight Light";
            IconThemeGlyph.Data = (Geometry)FindResource(isDark ? "IconMoon" : "IconSun");
        }

        private void ChkThemeToggle_Click(object sender, RoutedEventArgs e)
        {
            bool isDark = ChkThemeToggle.IsChecked == true;
            _config.IsDarkModePreference = isDark;
            App.ApplyLabTheme(isDark);
            UpdateThemeToggleVisual(isDark);
            _config.Save(syncAllFoldersAcrossPcs: false);
            UpdateHybridShipBadgeDisplay();
            CheckMachineHealthAsync();
        }

        private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (e.LeftButton == MouseButtonState.Pressed) DragMove();
        }

        private void BtnMinimize_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
        private void BtnClose_Click(object sender, RoutedEventArgs e) => Close();

        private void Window_PreviewKeyDown(object sender, KeyEventArgs e)
        {
            if (Keyboard.Modifiers == ModifierKeys.Control)
            {
                if (e.Key == Key.F)
                {
                    TxtSearch.Focus();
                    TxtSearch.CaretIndex = TxtSearch.Text.Length;
                    e.Handled = true;
                }
                else if (e.Key == Key.P)
                {
                    ExecutePrintJobAsync();
                    e.Handled = true;
                }
                else if (e.Key == Key.H)
                {
                    OpenHistoryDialog();
                    e.Handled = true;
                }
            }
            else if (e.Key == Key.F1)
            {
                OpenHelpDialog();
                e.Handled = true;
            }
        }

        // ========================================================================
        // CABIN FIELD SYNC & WORKSPACE HELPERS
        // ========================================================================
        private void SyncCabinFields(string value)
        {
            if (_isSyncingCabin) return;
            _isSyncingCabin = true;
            if (TxtUsbCabin.Text != value) TxtUsbCabin.Text = value;
            if (TxtPrintCabin.Text != value) TxtPrintCabin.Text = value;
            if (TxtCanvasCabin.Text != value) TxtCanvasCabin.Text = value;
            _isSyncingCabin = false;
        }

        private void TxtUsbCabin_TextChanged(object sender, TextChangedEventArgs e) => SyncCabinFields(TxtUsbCabin.Text);
        private void TxtPrintCabin_TextChanged(object sender, TextChangedEventArgs e) => SyncCabinFields(TxtPrintCabin.Text);
        private void TxtCanvasCabin_TextChanged(object sender, TextChangedEventArgs e) => SyncCabinFields(TxtCanvasCabin.Text);

        private void TxtUsbDrive_TextChanged(object sender, TextChangedEventArgs e)
        {
            if (!IsLoaded) return;
            string drive = TxtUsbDrive.Text.Trim().ToUpperInvariant();
            if (!string.IsNullOrEmpty(drive))
            {
                _config.UsbDrive = drive;
                _config.Save(syncAllFoldersAcrossPcs: false);
            }
        }

        private void CmbMachine_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (!IsLoaded) return;
            string m = GetComboText(CmbMachine, "Machine C");
            _config.SelectedMachine = m;
            _config.Save(syncAllFoldersAcrossPcs: false);
            CheckMachineHealthAsync();
        }

        private void BtnQtyMinus_Click(object sender, RoutedEventArgs e)
        {
            int cur = int.TryParse(TxtPrintQty.Text, out int v) ? v : 1;
            TxtPrintQty.Text = Math.Max(1, cur - 1).ToString();
        }

        private void BtnQtyPlus_Click(object sender, RoutedEventArgs e)
        {
            int cur = int.TryParse(TxtPrintQty.Text, out int v) ? v : 1;
            TxtPrintQty.Text = Math.Min(999, cur + 1).ToString();
        }

        private void SetStatus(string message)
        {
            Dispatcher.InvokeAsync(() =>
            {
                TxtStatusLeft.Text = "● " + message;
            });
        }

        private void UpdateFilesCountBadge()
        {
            int total = _fileItems.Count;
            int checkedCount = _fileItems.Count(f => f.IsChecked);
            if (total == 0)
            {
                TxtFilesCountNum.Text = "0";
                TxtFilesCountSub.Text = "Files Found";
            }
            else
            {
                TxtFilesCountNum.Text = $"{checkedCount} / {total}";
                TxtFilesCountSub.Text = "Checked / Found";
            }
        }

        private void UpdateTitleBarVoyageDisplay()
        {
            string currentCruise = LabEngine.GetNetworkVoyage(_config);
            TxtTitleBarVoyage.Text = currentCruise;
            Title = $"{MainForm.AppTitle} — {currentCruise}";
            UpdateHybridShipBadgeDisplay();
        }

        private void UpdateHybridShipBadgeDisplay()
        {
            TxtStatusRight.Text = _config.HybridShip ? "● HybridShip ON" : "○ HybridShip OFF";
            TxtStatusRight.Foreground = (Brush)FindResource(_config.HybridShip ? "LabStatusGreenBrush" : "LabTextSecondaryBrush");
        }

        private void ResetActiveTaskWorkspace(bool preserveCabin = false)
        {
            _fileItems.Clear();
            ResetPhotoPreview();
            if (!preserveCabin) SyncCabinFields("");
            TxtSeller.Clear();
            _cabinOrders.Clear();
            TxtCabinOrdersHeader.Text = "CABIN ORDERS (0)";
            TxtPrintQty.Text = "1";
            UpdateFilesCountBadge();
        }

        private void StartIdlePreviewAnimation()
        {
            if (_idlePreviewTimer == null)
            {
                _idlePreviewTimer = new DispatcherTimer(DispatcherPriority.Render)
                {
                    Interval = TimeSpan.FromMilliseconds(16)
                };
                _idlePreviewTimer.Tick += IdlePreviewTimer_Tick;
            }
            if (!_idlePreviewTimer.IsEnabled)
            {
                _idlePreviewTimer.Start();
            }
        }

        private void StopIdlePreviewAnimation()
        {
            _idlePreviewTimer?.Stop();
        }

        private void IdlePreviewTimer_Tick(object? sender, EventArgs e)
        {
            if (IdleLogoPanel.Visibility != Visibility.Visible) return;

            double elapsedSec = _idlePreviewWatch.Elapsed.TotalSeconds;
            double phase = (elapsedSec / 2.1875) % 1.0;

            // 1. Breathing four-corner viewfinder brackets (matches web preview IdleLogoCanvas)
            double wave = 0.5 - 0.5 * Math.Cos(phase * 2.0 * Math.PI);
            double inset = 14.0 - wave * 3.0;
            ViewfinderBrackets.Margin = new Thickness(inset);
            ViewfinderBrackets.Opacity = (115.0 + wave * 125.0) / 255.0;

            // 2. Animated 7-swatch CMYK/RGB spectrum wave (lift + brightness pulse)
            if (IdleSwatches != null)
            {
                for (int i = 0; i < IdleSwatches.Length && i < IdleSwatchBaseColors.Length; i++)
                {
                    double swatchPhase = (phase - i * 0.045 + 1.0) % 1.0;
                    double d = (swatchPhase - 0.25) / 0.14;
                    double pulse = Math.Exp(-(d * d));

                    var (br, bg, bb) = IdleSwatchBaseColors[i];
                    byte r = (byte)Math.Min(255, Math.Round(br * (0.72 + 0.35 * pulse)));
                    byte g = (byte)Math.Min(255, Math.Round(bg * (0.72 + 0.35 * pulse)));
                    byte b = (byte)Math.Min(255, Math.Round(bb * (0.72 + 0.35 * pulse)));

                    var swatch = IdleSwatches[i];
                    if (swatch.Background is SolidColorBrush scb && !scb.IsFrozen)
                    {
                        scb.Color = Color.FromRgb(r, g, b);
                    }
                    else
                    {
                        swatch.Background = new SolidColorBrush(Color.FromRgb(r, g, b));
                    }

                    if (swatch.RenderTransform is TranslateTransform tt)
                    {
                        tt.Y = -pulse * 3.2;
                    }
                }
            }
        }

        private void ResetPhotoPreview()
        {
            _currentPreviewPath = null;
            ImgMainPreview.Source = null;
            ImgMainPreview.Visibility = Visibility.Collapsed;
            IdleLogoPanel.Visibility = Visibility.Visible;
            TxtPreviewFileName.Text = "Idle Viewfinder";
            StartIdlePreviewAnimation();
        }

        private void PreviewPhotoPath(string fullPath)
        {
            if (string.IsNullOrWhiteSpace(fullPath) || !File.Exists(fullPath))
            {
                ResetPhotoPreview();
                return;
            }
            var bmp = LabEngine.LoadBitmapSafe(fullPath, 800);
            if (bmp != null)
            {
                _currentPreviewPath = fullPath;
                ImgMainPreview.Source = bmp;
                ImgMainPreview.Visibility = Visibility.Visible;
                IdleLogoPanel.Visibility = Visibility.Collapsed;
                StopIdlePreviewAnimation();
                TxtPreviewFileName.Text = Path.GetFileName(fullPath);
            }
            else
            {
                ResetPhotoPreview();
            }
        }

        private void PreviewBox_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (e.ClickCount == 2 && !string.IsNullOrWhiteSpace(_currentPreviewPath) && File.Exists(_currentPreviewPath))
            {
                var info = new CabinOrderInfo
                {
                    OrderId = "Preview",
                    Cabin = TxtPrintCabin.Text.Trim(),
                    FilePaths = new List<string> { _currentPreviewPath }
                };
                var viewer = new OrderPhotoViewerWindow(info, _config.PrintedFolder) { Owner = this };
                viewer.ShowDialog();
            }
        }

        // ========================================================================
        // LIVE WATCHERS & ONE-FILE BRAIN MASTER SYNC
        // ========================================================================
        private void SetupAllWatchers()
        {
            SetupFolderWatcher();
            SetupPrintshopWatcher();
            SetupHubCanvasWatcher();
            SetupMasterSyncWatcher();
            SetupOrdersIndexWatcher();
        }

        private void ScheduleWatcherRefresh(bool printshop = false, bool hubCanvas = false, bool masterSync = false)
        {
            Dispatcher.InvokeAsync(() =>
            {
                if (printshop) _pendingPrintshopRefresh = true;
                if (hubCanvas) _pendingHubCanvasRefresh = true;
                if (masterSync) _pendingMasterSyncRefresh = true;

                if (_watcherDebounceTimer == null)
                {
                    _watcherDebounceTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(220) };
                    _watcherDebounceTimer.Tick += (s, e) =>
                    {
                        _watcherDebounceTimer.Stop();
                        if (_pendingMasterSyncRefresh)
                        {
                            _pendingMasterSyncRefresh = false;
                            HandleMasterSyncChanged();
                        }
                        if (_pendingPrintshopRefresh)
                        {
                            _pendingPrintshopRefresh = false;
                            UpdateNextCanvasNumber();
                        }
                        if (_pendingHubCanvasRefresh)
                        {
                            _pendingHubCanvasRefresh = false;
                            RefreshHubCanvasOrdersList();
                        }
                    };
                }
                _watcherDebounceTimer.Stop();
                _watcherDebounceTimer.Start();
            });
        }

        private void SetupMasterSyncWatcher()
        {
            try
            {
                _masterSyncWatcher?.Dispose();
                string masterDir = AppConfig.ResolveMasterDirectoryPath(_config.MasterSyncFolder);
                string masterFile = Path.GetFileName(AppConfig.ResolveMasterFilePath(_config.MasterSyncFolder));
                if (!string.IsNullOrWhiteSpace(masterDir) && Directory.Exists(masterDir))
                {
                    _masterSyncWatcher = new FileSystemWatcher(masterDir, masterFile)
                    {
                        IncludeSubdirectories = false,
                        NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.Size | NotifyFilters.FileName | NotifyFilters.Attributes
                    };
                    FileSystemEventHandler onSyncChanged = (s, e) => ScheduleWatcherRefresh(masterSync: true);
                    _masterSyncWatcher.Changed += onSyncChanged;
                    _masterSyncWatcher.Created += onSyncChanged;
                    _masterSyncWatcher.Renamed += (s, e) => ScheduleWatcherRefresh(masterSync: true);
                    _masterSyncWatcher.EnableRaisingEvents = true;
                }
            }
            catch { }
        }

        private void HandleMasterSyncChanged()
        {
            try
            {
                long prevFolderSyncVersion = _config.FolderSyncVersion;
                string prevVoyage = _config.CurrentVoyage;
                var latest = AppConfig.Load();

                _config.CurrentVoyage = latest.CurrentVoyage;
                if (latest.LastOrderId > _config.LastOrderId) _config.LastOrderId = latest.LastOrderId;
                _config.MediaSizes = latest.MediaSizes;
                _config.MediaSizeRules = latest.MediaSizeRules;
                _config.CustomTemplates = latest.CustomTemplates;

                if (!prevVoyage.Equals(_config.CurrentVoyage, StringComparison.OrdinalIgnoreCase))
                {
                    lock (_historyLock)
                    {
                        _cachedHistoryVoyage = "";
                        _cachedHistoryRecords = null;
                    }
                }

                if (latest.FolderSyncVersion > prevFolderSyncVersion)
                {
                    _config.FolderSyncVersion = latest.FolderSyncVersion;
                    _config.PrintedFolder = latest.PrintedFolder;
                    _config.OrdersFolder = latest.OrdersFolder;
                    _config.DownloadsFolder = latest.DownloadsFolder;
                    _config.ToPrintFolder = latest.ToPrintFolder;
                    _config.BorderedPrintsFolder = latest.BorderedPrintsFolder;
                    _config.PrintshopFolder = latest.PrintshopFolder;
                    _config.HubAppCanvasFolder = latest.HubAppCanvasFolder;
                    _config.CopyrightFolder = latest.CopyrightFolder;
                    _config.CCFolder = latest.CCFolder;
                    _config.DestinationForWhiteImages = latest.DestinationForWhiteImages;
                    _config.MachineA = latest.MachineA;
                    _config.MachineB = latest.MachineB;
                    _config.MachineC = latest.MachineC;
                    _config.MachineD = latest.MachineD;

                    SetupFolderWatcher();
                    SetupPrintshopWatcher();
                    SetupHubCanvasWatcher();
                    SetupOrdersIndexWatcher();
                    RefreshHubCanvasOrdersList();
                    UpdateNextCanvasNumber();
                    CheckMachineHealthAsync();
                    CheckLatestDownloadOrder();
                    SetStatus("All folder paths synced from network ActiveVoyage.txt.");
                }

                UpdateTitleBarVoyageDisplay();
                LoadMediaSizes();
                LoadCustomTemplates();
            }
            catch { }
        }

        private void SetupFolderWatcher()
        {
            try
            {
                string downloadsDir = _config.DownloadsFolder;
                if (!string.IsNullOrWhiteSpace(downloadsDir)) Directory.CreateDirectory(downloadsDir);
                _folderWatcher?.Dispose();
                if (!string.IsNullOrWhiteSpace(downloadsDir) && Directory.Exists(downloadsDir))
                {
                    _folderWatcher = new FileSystemWatcher(downloadsDir)
                    {
                        IncludeSubdirectories = false,
                        InternalBufferSize = 65536,
                        NotifyFilter = NotifyFilters.DirectoryName | NotifyFilters.FileName
                    };
                    _folderWatcher.Created += (s, e) =>
                    {
                        if (Directory.Exists(e.FullPath))
                            Dispatcher.InvokeAsync(() => HighlightNewOrder(Path.GetFileName(e.FullPath)));
                    };
                    _folderWatcher.EnableRaisingEvents = true;
                }
            }
            catch { }
        }

        private void SetupPrintshopWatcher()
        {
            try
            {
                string printshopDir = _config.PrintshopFolder;
                if (!string.IsNullOrWhiteSpace(printshopDir)) Directory.CreateDirectory(printshopDir);
                _printshopWatcher?.Dispose();
                if (!string.IsNullOrWhiteSpace(printshopDir) && Directory.Exists(printshopDir))
                {
                    _printshopWatcher = new FileSystemWatcher(printshopDir)
                    {
                        IncludeSubdirectories = false,
                        NotifyFilter = NotifyFilters.FileName | NotifyFilters.LastWrite | NotifyFilters.Size | NotifyFilters.CreationTime
                    };
                    FileSystemEventHandler onChange = (s, e) => ScheduleWatcherRefresh(printshop: true);
                    _printshopWatcher.Created += onChange;
                    _printshopWatcher.Deleted += onChange;
                    _printshopWatcher.Renamed += (s, e) => ScheduleWatcherRefresh(printshop: true);
                    _printshopWatcher.EnableRaisingEvents = true;
                }
            }
            catch { }
        }

        private void SetupHubCanvasWatcher()
        {
            try
            {
                _hubCanvasWatcher?.Dispose();
                if (!string.IsNullOrWhiteSpace(_config.HubAppCanvasFolder) && Directory.Exists(_config.HubAppCanvasFolder))
                {
                    _hubCanvasWatcher = new FileSystemWatcher(_config.HubAppCanvasFolder)
                    {
                        IncludeSubdirectories = false,
                        NotifyFilter = NotifyFilters.FileName | NotifyFilters.LastWrite | NotifyFilters.CreationTime
                    };
                    FileSystemEventHandler onChange = (s, e) => ScheduleWatcherRefresh(hubCanvas: true);
                    _hubCanvasWatcher.Created += onChange;
                    _hubCanvasWatcher.Deleted += onChange;
                    _hubCanvasWatcher.Renamed += (s, e) => ScheduleWatcherRefresh(hubCanvas: true);
                    _hubCanvasWatcher.EnableRaisingEvents = true;
                }
            }
            catch { }
        }

        private void HighlightNewOrder(string folderName)
        {
            TxtLastOrder.Text = "Order Received: Cabin " + folderName;
            TxtLastOrder.Foreground = (Brush)FindResource("LabStatusGreenBrush");
            _flashCounter = 0;
            if (_flashTimer == null)
            {
                _flashTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(700) };
                _flashTimer.Tick += (s, e) =>
                {
                    _flashCounter++;
                    TxtLastOrder.Foreground = (Brush)FindResource(_flashCounter % 2 == 0 ? "LabStatusGreenBrush" : "LabTextPrimaryBrush");
                    if (_flashCounter >= 10)
                    {
                        TxtLastOrder.Foreground = (Brush)FindResource("LabStatusGreenBrush");
                        _flashTimer.Stop();
                    }
                };
            }
            _flashTimer.Stop();
            _flashTimer.Start();
        }

        private void CheckLatestDownloadOrder()
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(_config.DownloadsFolder) && Directory.Exists(_config.DownloadsFolder))
                {
                    var latestDir = new DirectoryInfo(_config.DownloadsFolder).GetDirectories()
                        .OrderByDescending(d => d.CreationTime)
                        .FirstOrDefault();
                    if (latestDir != null)
                    {
                        TxtLastOrder.Text = "Latest Order: Cabin " + latestDir.Name;
                        TxtLastOrder.Foreground = (Brush)FindResource("LabStatusGreenBrush");
                    }
                }
            }
            catch { }
        }

        private async void CheckMachineHealthAsync()
        {
            string selected = GetComboText(CmbMachine, "Machine C");
            string path = LabEngine.GetMachineFolder(_config, selected);
            TxtMachineStatus.Text = "● Checking...";
            TxtMachineStatus.Foreground = (Brush)FindResource("LabStatusAmberBrush");

            bool online = await Task.Run(() =>
            {
                try { return !string.IsNullOrWhiteSpace(path) && Directory.Exists(path); }
                catch { return false; }
            });

            TxtMachineStatus.Text = online ? "● Online (Ready)" : "● Offline";
            TxtMachineStatus.Foreground = (Brush)FindResource(online ? "LabStatusGreenBrush" : "LabStatusRedBrush");
        }

        public void LoadMediaSizes()
        {
            string current = CmbPrintSize.Text;
            CmbPrintSize.Items.Clear();
            var sizes = new List<string>();
            if (_config.MediaSizes != null)
            {
                foreach (var s in _config.MediaSizes)
                {
                    if (!string.IsNullOrWhiteSpace(s) &&
                        !s.Equals("8x10 (canvas copy)", StringComparison.OrdinalIgnoreCase) &&
                        !sizes.Contains(s, StringComparer.OrdinalIgnoreCase))
                    {
                        sizes.Add(s);
                    }
                }
            }
            if (sizes.Count == 0)
            {
                sizes.AddRange(MainForm.DefaultMediaSizes);
                _config.MediaSizes = new List<string>(sizes);
                _config.Save(syncAllFoldersAcrossPcs: false);
            }
            foreach (var sz in sizes) CmbPrintSize.Items.Add(sz);

            if (!string.IsNullOrWhiteSpace(current) && sizes.Contains(current, StringComparer.OrdinalIgnoreCase))
                CmbPrintSize.Text = current;
            else
                CmbPrintSize.Text = sizes.Contains("4-Wallets (vert)") ? "4-Wallets (vert)" : sizes[0];
        }

        private void LoadCustomTemplates()
        {
            _customTemplates.Clear();
            if (_config.CustomTemplates != null)
            {
                foreach (var t in _config.CustomTemplates)
                {
                    if (!string.IsNullOrWhiteSpace(t.Name) && !string.IsNullOrWhiteSpace(t.Path))
                    {
                        _customTemplates[t.Name.Trim()] = (t.Path.Trim(), t.IsDual);
                        if (!CmbPrintSize.Items.Contains(t.Name.Trim()))
                            CmbPrintSize.Items.Add(t.Name.Trim());
                    }
                }
            }
        }

        // ========================================================================
        // SEARCH, DRAG-DROP, OTHER SOURCE & IMPORT LIST
        // ========================================================================
        private void TxtSearch_KeyDown(object sender, KeyEventArgs e)
        {
            if (e.Key == Key.Enter)
            {
                SearchFilesAsync(TxtSearch.Text);
                e.Handled = true;
            }
        }

        private void BtnFind_Click(object sender, RoutedEventArgs e) => SearchFilesAsync(TxtSearch.Text);

        private void BtnClearAll_Click(object sender, RoutedEventArgs e)
        {
            _searchCts?.Cancel();
            TxtSearch.Clear();
            ResetActiveTaskWorkspace(preserveCabin: false);
            SetStatus("Ready");
            TxtSearch.Focus();
        }

        private void BtnSelectAll_Click(object sender, RoutedEventArgs e)
        {
            foreach (var f in _fileItems) f.IsChecked = true;
            UpdateFilesCountBadge();
        }

        private void BtnUnselectAll_Click(object sender, RoutedEventArgs e)
        {
            foreach (var f in _fileItems) f.IsChecked = false;
            UpdateFilesCountBadge();
        }

        private void FileItemCheckBox_Click(object sender, RoutedEventArgs e) => UpdateFilesCountBadge();

        private void LstFiles_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (LstFiles.SelectedItem is FileItem item)
                PreviewPhotoPath(item.FullPath);
        }

        private void Window_DragEnter(object sender, DragEventArgs e)
        {
            e.Effects = e.Data.GetDataPresent(DataFormats.FileDrop) ? DragDropEffects.Copy : DragDropEffects.None;
            e.Handled = true;
        }

        private void Window_Drop(object sender, DragEventArgs e)
        {
            if (e.Data.GetData(DataFormats.FileDrop) is not string[] dropped) return;
            var added = new List<string>();
            foreach (string path in dropped)
            {
                if (File.Exists(path) && LabEngine.ImageExtensions.Contains(Path.GetExtension(path)))
                    added.Add(path);
                else if (Directory.Exists(path))
                    added.AddRange(LabEngine.FastEnumerateImageFiles(path, CancellationToken.None));
            }
            if (added.Count == 0) return;

            var existing = new HashSet<string>(_fileItems.Select(f => f.FullPath), StringComparer.OrdinalIgnoreCase);
            foreach (var p in added.Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => Path.GetFileName(x), StringComparer.OrdinalIgnoreCase))
            {
                if (existing.Add(p))
                    _fileItems.Add(new FileItem { FileName = Path.GetFileName(p), FullPath = p, IsChecked = true });
            }
            UpdateFilesCountBadge();
            if (LstFiles.SelectedIndex < 0 && _fileItems.Count > 0) LstFiles.SelectedIndex = 0;
            SetStatus($"Added {added.Count} photo(s) via drag & drop.");
        }

        private void BtnOtherSource_Click(object sender, RoutedEventArgs e)
        {
            var ofd = new OpenFileDialog
            {
                Title = "Select Photos from Any Folder",
                Multiselect = true,
                Filter = "Image Files|*.jpg;*.jpeg;*.png;*.bmp;*.tif;*.tiff;*.webp|All Files|*.*"
            };
            if (ofd.ShowDialog(this) != true || ofd.FileNames.Length == 0) return;

            ResetActiveTaskWorkspace(preserveCabin: true);
            foreach (string f in ofd.FileNames.OrderBy(x => Path.GetFileName(x), StringComparer.OrdinalIgnoreCase))
                _fileItems.Add(new FileItem { FileName = Path.GetFileName(f), FullPath = f, IsChecked = true });

            UpdateFilesCountBadge();
            if (_fileItems.Count > 0) LstFiles.SelectedIndex = 0;
            SetStatus($"Loaded {_fileItems.Count} photo(s) from external folder.");
        }

        private async void BtnExcelList_Click(object sender, RoutedEventArgs e)
        {
            try
            {
                string rawInput = "";
                if (Clipboard.ContainsText())
                {
                    string clip = Clipboard.GetText();
                    if (!string.IsNullOrWhiteSpace(clip) && (clip.Contains('\n') || clip.Contains('\r') || clip.EndsWith(".JPG", StringComparison.OrdinalIgnoreCase)))
                    {
                        var dr = System.Windows.MessageBox.Show(this, "Import file names from Clipboard (copied from Excel)?\n\nClick Yes for Clipboard, or No to browse for a CSV / TXT / XLSX file.", "Import Source", System.Windows.MessageBoxButton.YesNo, System.Windows.MessageBoxImage.Question);
                        if (dr == System.Windows.MessageBoxResult.Yes) rawInput = clip;
                    }
                }

                if (string.IsNullOrEmpty(rawInput))
                {
                    var ofd = new OpenFileDialog { Title = "Select CSV, TXT, or Excel File", Filter = "CSV/Text/Excel Files|*.csv;*.txt;*.xlsx;*.xls|All Files|*.*" };
                    if (ofd.ShowDialog(this) == true) rawInput = LabEngine.ReadImportFileText(ofd.FileName);
                    else return;
                }

                ResetActiveTaskWorkspace(preserveCabin: true);
                var targetFiles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (string line in rawInput.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries))
                {
                    foreach (string part in line.Split(new[] { '\t', ',' }, StringSplitOptions.RemoveEmptyEntries))
                    {
                        string clean = part.Trim('"', ' ', '\t');
                        if (string.IsNullOrEmpty(clean) ||
                            clean.Equals("File Name", StringComparison.OrdinalIgnoreCase) ||
                            clean.Equals("Filename", StringComparison.OrdinalIgnoreCase) ||
                            clean.Equals("FilePath", StringComparison.OrdinalIgnoreCase) ||
                            clean.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) >= 0)
                            continue;
                        targetFiles.Add(Path.GetFileName(clean));
                    }
                }

                string printedDir = !string.IsNullOrWhiteSpace(_config.PrintedFolder) ? _config.PrintedFolder : @"Z:\Printed";
                SetStatus($"Importing & locating {targetFiles.Count} file(s)...");
                var resolved = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

                await Task.Run(() =>
                {
                    if (Directory.Exists(printedDir) && targetFiles.Count > 0)
                    {
                        foreach (string file in LabEngine.FastEnumerateImageFiles(printedDir, CancellationToken.None))
                        {
                            string fn = Path.GetFileName(file);
                            if (targetFiles.Remove(fn))
                            {
                                resolved.Add(file);
                                if (targetFiles.Count == 0) break;
                            }
                        }
                    }
                });

                foreach (var fp in resolved.OrderBy(x => Path.GetFileName(x), StringComparer.OrdinalIgnoreCase))
                    _fileItems.Add(new FileItem { FileName = Path.GetFileName(fp), FullPath = fp, IsChecked = true });

                UpdateFilesCountBadge();
                if (_fileItems.Count > 0) LstFiles.SelectedIndex = 0;
                SetStatus($"Imported {_fileItems.Count} file(s) successfully.");
                System.Windows.MessageBox.Show(this, $"Successfully resolved and imported {_fileItems.Count} file(s).", "Import Complete", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Information);
            }
            catch (Exception ex)
            {
                System.Windows.MessageBox.Show(this, "Import Error: " + ex.Message, "Import Failed", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Error);
            }
        }

        private async void SearchFilesAsync(string query, bool preserveCabin = false)
        {
            int thisSearch = Interlocked.Increment(ref _searchGeneration);
            _searchCts?.Cancel();
            _searchCts = new CancellationTokenSource();
            var token = _searchCts.Token;

            ResetActiveTaskWorkspace(preserveCabin);
            query = (query ?? "").Trim();

            // Auto-scroll search bar back to left so start of query stays visible
            TxtSearch.ScrollToHome();

            if (string.IsNullOrWhiteSpace(query) || query.Length <= 3)
            {
                SetStatus("Ready - Found 0 matching files.");
                return;
            }

            BtnFind.IsEnabled = false;
            ProgressBarMain.Visibility = Visibility.Visible;
            ProgressBarMain.IsIndeterminate = true;
            SetStatus("Searching for '" + query + "'...");

            string activeVoyage = LabEngine.GetNetworkVoyage(_config);
            DateTime? cruiseCutoff = LabEngine.GetCruiseCutoffDateTime(activeVoyage);

            try
            {
                var searchResult = await Task.Run(() =>
                {
                    var results = new List<string>();
                    string ordersDir = !string.IsNullOrWhiteSpace(_config.OrdersFolder) ? _config.OrdersFolder : @"Z:\PixelsOrder\Processed";
                    string printedDir = !string.IsNullOrWhiteSpace(_config.PrintedFolder) ? _config.PrintedFolder : @"Z:\Printed";
                    string downloadsDir = !string.IsNullOrWhiteSpace(_config.DownloadsFolder) ? _config.DownloadsFolder : @"C:\Downloads";

                    string cleanQuery = query.Trim();
                    string queryWithoutExt = cleanQuery;
                    if (queryWithoutExt.EndsWith(".txt", StringComparison.OrdinalIgnoreCase))
                        queryWithoutExt = queryWithoutExt.Substring(0, queryWithoutExt.Length - 4).Trim();
                    else if (queryWithoutExt.EndsWith(".jpg", StringComparison.OrdinalIgnoreCase) || queryWithoutExt.EndsWith(".jpeg", StringComparison.OrdinalIgnoreCase))
                        queryWithoutExt = queryWithoutExt.Substring(0, queryWithoutExt.LastIndexOf('.')).Trim();

                    // 1. Cabin Search (4-5 chars)
                    if (LabEngine.CabinSearchRegex.IsMatch(cleanQuery) || (cleanQuery.Length >= 4 && cleanQuery.Length <= 5 && !cleanQuery.Contains(' ') && !cleanQuery.Contains(',')))
                    {
                        if (Directory.Exists(downloadsDir))
                        {
                            string directCabinFolder = Path.Combine(downloadsDir, cleanQuery);
                            var candidateFolders = new List<string>();
                            if (Directory.Exists(directCabinFolder))
                                candidateFolders.Add(directCabinFolder);
                            else
                            {
                                var pendingDirs = new Stack<string>();
                                pendingDirs.Push(downloadsDir);
                                while (pendingDirs.Count > 0)
                                {
                                    if (token.IsCancellationRequested) break;
                                    string curr = pendingDirs.Pop();
                                    try
                                    {
                                        foreach (var d in Directory.EnumerateDirectories(curr))
                                        {
                                            if (Path.GetFileName(d).Equals(cleanQuery, StringComparison.OrdinalIgnoreCase))
                                                candidateFolders.Add(d);
                                            else
                                                pendingDirs.Push(d);
                                        }
                                    }
                                    catch { }
                                }
                            }

                            foreach (string folder in candidateFolders)
                            {
                                foreach (string f in LabEngine.FastEnumerateImageFiles(folder, token))
                                {
                                    if (Path.GetFileName(f).IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                                    results.Add(f);
                                }
                            }
                        }
                        return new OrderSearchResult { IsOrder = false, Cabin = cleanQuery, Files = results };
                    }

                    // 2. Order ID Search (7-8 digits)
                    if (LabEngine.OrderSearchRegex.IsMatch(queryWithoutExt))
                    {
                        string? orderFilePath = null;
                        if (Directory.Exists(ordersDir))
                        {
                            string d1 = Path.Combine(ordersDir, queryWithoutExt + ".txt");
                            string d2 = Path.Combine(ordersDir, cleanQuery);
                            if (File.Exists(d1) && LabEngine.IsOrderFileWithinCruiseWindow(d1, cruiseCutoff)) orderFilePath = d1;
                            else if (File.Exists(d2) && LabEngine.IsOrderFileWithinCruiseWindow(d2, cruiseCutoff)) orderFilePath = d2;
                            else
                            {
                                var pending = new Stack<string>();
                                pending.Push(ordersDir);
                                while (pending.Count > 0 && orderFilePath == null)
                                {
                                    if (token.IsCancellationRequested) break;
                                    string curr = pending.Pop();
                                    try
                                    {
                                        var match = Directory.EnumerateFiles(curr, "*" + queryWithoutExt + "*.txt")
                                            .FirstOrDefault(f => LabEngine.IsOrderFileWithinCruiseWindow(f, cruiseCutoff));
                                        if (match != null) { orderFilePath = match; break; }
                                    }
                                    catch { }
                                    try { foreach (var d in Directory.EnumerateDirectories(curr)) pending.Push(d); } catch { }
                                }
                            }
                        }

                        if (orderFilePath != null && File.Exists(orderFilePath))
                        {
                            string orderText = File.ReadAllText(orderFilePath);
                            var targetPhotos = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                            var targetNoExt = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

                            foreach (var line in orderText.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries))
                            {
                                int fpIdx = line.IndexOf("FilePath", StringComparison.OrdinalIgnoreCase);
                                if (fpIdx >= 0)
                                {
                                    int eqIdx = line.IndexOf('=', fpIdx);
                                    if (eqIdx >= 0)
                                    {
                                        string fn = Path.GetFileName(line.Substring(eqIdx + 1).Trim().Trim('"', '\''));
                                        if (!string.IsNullOrEmpty(fn))
                                        {
                                            targetPhotos.Add(fn);
                                            targetNoExt.Add(Path.GetFileNameWithoutExtension(fn));
                                        }
                                    }
                                }
                            }

                            foreach (System.Text.RegularExpressions.Match m in LabEngine.PhotoRegex.Matches(orderText))
                            {
                                string fn = Path.GetFileName(m.Groups[1].Value.Trim());
                                if (!string.IsNullOrEmpty(fn) && fn.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) < 0)
                                {
                                    targetPhotos.Add(fn);
                                    targetNoExt.Add(Path.GetFileNameWithoutExtension(fn));
                                }
                            }

                            var cm = LabEngine.CabinMatchRegex.Match(orderText);
                            string extractedCabin = cm.Success ? cm.Groups[1].Value.Trim() : "";
                            var sm = LabEngine.SizeMatchRegex.Match(orderText);
                            string extractedSize = sm.Success ? sm.Groups[1].Value.Trim() : "";

                            if (Directory.Exists(printedDir) && targetNoExt.Count > 0)
                            {
                                foreach (string file in LabEngine.FastEnumerateImageFiles(printedDir, token))
                                {
                                    string fn = Path.GetFileName(file);
                                    string fnNoExt = Path.GetFileNameWithoutExtension(file);
                                    if (targetPhotos.Contains(fn) || targetNoExt.Contains(fnNoExt))
                                    {
                                        results.Add(file);
                                        targetPhotos.Remove(fn);
                                        targetNoExt.Remove(fnNoExt);
                                        if (targetNoExt.Count == 0) break;
                                    }
                                }
                            }

                            return new OrderSearchResult { IsOrder = true, OrderId = Path.GetFileNameWithoutExtension(orderFilePath), Cabin = extractedCabin, Size = extractedSize, Files = results };
                        }
                        return new OrderSearchResult { IsOrder = true, OrderId = queryWithoutExt, Cabin = "", Files = results };
                    }

                    // 3. Exact Photo Filename Token(s)
                    string[] tokens = cleanQuery.Split(new[] { ',', ' ', '\t', '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries)
                        .Select(t => Path.GetFileNameWithoutExtension(t.Trim()))
                        .Where(t => LabEngine.ExactPhotoRegex.IsMatch(t))
                        .ToArray();

                    if (tokens.Length > 0)
                    {
                        var targetTokens = new HashSet<string>(tokens, StringComparer.OrdinalIgnoreCase);
                        string[] exts = { ".jpg", ".jpeg", ".png", ".tif", ".tiff", ".bmp", ".webp" };
                        foreach (string root in new[] { downloadsDir, printedDir }.Distinct(StringComparer.OrdinalIgnoreCase))
                        {
                            if (!Directory.Exists(root)) continue;
                            foreach (string tk in targetTokens.ToArray())
                            {
                                token.ThrowIfCancellationRequested();
                                string safe = Path.GetFileName(tk);
                                string direct = Path.Combine(root, safe);
                                string? match = File.Exists(direct) ? direct : null;
                                if (match == null && string.IsNullOrEmpty(Path.GetExtension(safe)))
                                {
                                    foreach (string ext in exts)
                                    {
                                        string cand = Path.Combine(root, safe + ext);
                                        if (File.Exists(cand)) { match = cand; break; }
                                    }
                                }
                                if (match != null)
                                {
                                    results.Add(match);
                                    targetTokens.Remove(tk);
                                }
                            }
                        }

                        foreach (string root in new[] { downloadsDir, printedDir })
                        {
                            if (targetTokens.Count == 0 || !Directory.Exists(root)) continue;
                            foreach (string file in LabEngine.FastEnumerateImageFiles(root, token))
                            {
                                string fn = Path.GetFileName(file);
                                if (fn.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                                string fnNoExt = Path.GetFileNameWithoutExtension(file);
                                string? matched = targetTokens.FirstOrDefault(tk => fn.Equals(tk, StringComparison.OrdinalIgnoreCase) || fnNoExt.Equals(tk, StringComparison.OrdinalIgnoreCase));
                                if (matched != null)
                                {
                                    results.Add(file);
                                    targetTokens.Remove(matched);
                                    if (targetTokens.Count == 0) break;
                                }
                            }
                        }
                    }

                    return new OrderSearchResult { IsOrder = false, Cabin = null, Files = results };
                }, token);

                token.ThrowIfCancellationRequested();
                if (thisSearch != Volatile.Read(ref _searchGeneration)) return;

                foreach (string fp in searchResult.Files.Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => Path.GetFileName(x), StringComparer.OrdinalIgnoreCase))
                    _fileItems.Add(new FileItem { FileName = Path.GetFileName(fp), FullPath = fp, IsChecked = true });

                if (!string.IsNullOrEmpty(searchResult.Cabin)) SyncCabinFields(searchResult.Cabin);
                UpdateFilesCountBadge();

                if (searchResult.IsOrder)
                {
                    TxtPrintQty.Text = "1";
                    SetStatus(_fileItems.Count > 0
                        ? $"Found Order {searchResult.OrderId} with {_fileItems.Count} photo(s)."
                        : $"Order {searchResult.OrderId} not found in current cruise ({activeVoyage}).");
                }
                else
                {
                    SetStatus($"Ready - Found {_fileItems.Count} matching files.");
                }

                if (_fileItems.Count > 0) LstFiles.SelectedIndex = 0;
            }
            catch (OperationCanceledException)
            {
                if (thisSearch == Volatile.Read(ref _searchGeneration)) SetStatus("Search cancelled.");
            }
            catch (Exception ex)
            {
                if (thisSearch == Volatile.Read(ref _searchGeneration))
                {
                    System.Windows.MessageBox.Show(this, "Search Error: " + ex.Message, "Search Failed", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Error);
                    SetStatus("Search failed.");
                }
            }
            finally
            {
                if (thisSearch == Volatile.Read(ref _searchGeneration))
                {
                    BtnFind.IsEnabled = true;
                    ProgressBarMain.IsIndeterminate = false;
                    ProgressBarMain.Visibility = Visibility.Collapsed;
                }
            }
        }

        // ========================================================================
        // ORDER CABIN INDEXING & CHECK ORDERS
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
                    if (parts.Length >= 5 && long.TryParse(parts[1], out long writeTicks) && long.TryParse(parts[2], out long orderDateTicks))
                    {
                        if (!string.IsNullOrEmpty(parts[3]))
                            _orderCabinIndex[parts[0]] = (writeTicks, new DateTime(orderDateTicks), parts[3], parts[4], parts[0]);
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

        private void SetupOrdersIndexWatcher()
        {
            try
            {
                _ordersIndexWatcher?.Dispose();
                string ordersDir = !string.IsNullOrWhiteSpace(_config.OrdersFolder) ? _config.OrdersFolder : @"Z:\PixelsOrder\Processed";
                if (!Directory.Exists(ordersDir)) return;

                _ordersIndexWatcher = new FileSystemWatcher(ordersDir, "*.txt")
                {
                    IncludeSubdirectories = true,
                    InternalBufferSize = 65536,
                    NotifyFilter = NotifyFilters.FileName | NotifyFilters.LastWrite | NotifyFilters.CreationTime
                };
                FileSystemEventHandler onChanged = (s, e) =>
                {
                    if (!string.IsNullOrEmpty(e.FullPath)) _ = Task.Run(() => IndexSingleOrderTicketFile(e.FullPath));
                };
                _ordersIndexWatcher.Created += onChanged;
                _ordersIndexWatcher.Changed += onChanged;
                _ordersIndexWatcher.Renamed += (s, e) =>
                {
                    if (!string.IsNullOrEmpty(e.OldFullPath)) { _orderCabinIndex.TryRemove(e.OldFullPath, out _); _parsedOrderDetailsCache.TryRemove(e.OldFullPath, out _); }
                    if (!string.IsNullOrEmpty(e.FullPath)) _ = Task.Run(() => IndexSingleOrderTicketFile(e.FullPath));
                };
                _ordersIndexWatcher.Deleted += (s, e) =>
                {
                    if (!string.IsNullOrEmpty(e.FullPath)) { _orderCabinIndex.TryRemove(e.FullPath, out _); _parsedOrderDetailsCache.TryRemove(e.FullPath, out _); }
                };
                _ordersIndexWatcher.EnableRaisingEvents = true;

                string currentVoyage = LabEngine.GetNetworkVoyage(_config);
                _ = Task.Run(() => EnsureSessionOrderIndexReadyAsync(ordersDir, LabEngine.GetCruiseCutoffDateTime(currentVoyage), currentVoyage, false));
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
                if (_orderCabinIndex.TryGetValue(fullPath, out var existing) && existing.LastWriteUtcTicks == writeTicks && !string.IsNullOrEmpty(existing.Cabin))
                    return;

                string cabin = LabEngine.ExtractCabinFastFromHeader(fullPath);
                if (!string.IsNullOrEmpty(cabin))
                {
                    _orderCabinIndex[fullPath] = (writeTicks, orderDate, cabin, Path.GetFileNameWithoutExtension(fi.Name), fullPath);
                    _parsedOrderDetailsCache.TryRemove(fullPath, out _);
                }
            }
            catch { }
        }

        private async Task EnsureSessionOrderIndexReadyAsync(string ordersDir, DateTime? cruiseCutoff, string currentVoyage, bool forceRefreshIfEmpty)
        {
            EnsureLocalOrderIndexLoaded();
            if (!forceRefreshIfEmpty && _hasCompletedSessionOrderScan &&
                _indexedOrdersRootPath.Equals(ordersDir, StringComparison.OrdinalIgnoreCase) &&
                _indexedCruiseVoyage.Equals(currentVoyage, StringComparison.OrdinalIgnoreCase))
                return;

            await _orderScanSemaphore.WaitAsync();
            try
            {
                if (!forceRefreshIfEmpty && _hasCompletedSessionOrderScan &&
                    _indexedOrdersRootPath.Equals(ordersDir, StringComparison.OrdinalIgnoreCase) &&
                    _indexedCruiseVoyage.Equals(currentVoyage, StringComparison.OrdinalIgnoreCase))
                    return;

                var uncached = new List<(string FullPath, string OrderId, long WriteTicks, DateTime OrderDate)>();
                var seenPaths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                var dirs = new Stack<DirectoryInfo>();
                dirs.Push(new DirectoryInfo(ordersDir));

                while (dirs.Count > 0)
                {
                    DirectoryInfo currentDir = dirs.Pop();
                    string dirName = currentDir.Name;
                    bool isDateFolder = dirName.Length == 8 && dirName.StartsWith("20", StringComparison.Ordinal) &&
                                        DateTime.TryParseExact(dirName, "yyyyMMdd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);

                    IEnumerable<FileInfo>? txtFiles = null;
                    try { txtFiles = currentDir.EnumerateFiles("*.txt"); } catch { }
                    if (txtFiles != null)
                    {
                        foreach (var fi in txtFiles)
                        {
                            DateTime ft = fi.CreationTime > fi.LastWriteTime ? fi.CreationTime : fi.LastWriteTime;
                            if (cruiseCutoff.HasValue && ft < cruiseCutoff.Value) continue;
                            seenPaths.Add(fi.FullName);
                            long ticks = fi.LastWriteTimeUtc.Ticks;
                            if (!_orderCabinIndex.TryGetValue(fi.FullName, out var cached) || cached.LastWriteUtcTicks != ticks || string.IsNullOrEmpty(cached.Cabin))
                                uncached.Add((fi.FullName, Path.GetFileNameWithoutExtension(fi.Name), ticks, ft));
                        }
                    }

                    IEnumerable<DirectoryInfo>? subDirs = null;
                    try { subDirs = currentDir.EnumerateDirectories(); } catch { }
                    if (subDirs != null)
                    {
                        foreach (var sd in subDirs)
                        {
                            if (isDateFolder && (sd.Name.Length == 7 || sd.Name.Length == 8) && int.TryParse(sd.Name, out _))
                            {
                                DateTime dt = sd.CreationTime > sd.LastWriteTime ? sd.CreationTime : sd.LastWriteTime;
                                if (cruiseCutoff.HasValue && dt < cruiseCutoff.Value) continue;
                                string directTxt = Path.Combine(sd.FullName, sd.Name + ".txt");
                                seenPaths.Add(directTxt);
                                long ticks = sd.LastWriteTimeUtc.Ticks;
                                if (!_orderCabinIndex.TryGetValue(directTxt, out var cached) || cached.LastWriteUtcTicks != ticks || string.IsNullOrEmpty(cached.Cabin))
                                    uncached.Add((directTxt, sd.Name, ticks, dt));
                                continue;
                            }
                            if (!LabEngine.ShouldSkipSubfolderDuringOrderScan(sd, cruiseCutoff)) dirs.Push(sd);
                        }
                    }
                }

                if (uncached.Count > 0)
                {
                    Parallel.ForEach(uncached, new ParallelOptions { MaxDegreeOfParallelism = 2 }, item =>
                    {
                        string cabin = LabEngine.ExtractCabinFastFromHeader(item.FullPath);
                        if (!string.IsNullOrEmpty(cabin))
                            _orderCabinIndex[item.FullPath] = (item.WriteTicks, item.OrderDate, cabin, item.OrderId, item.FullPath);
                    });
                }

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

        private async void BtnCheckOrders_Click(object sender, RoutedEventArgs e)
        {
            string targetCabin = TxtSearch.Text.Trim();
            if (string.IsNullOrWhiteSpace(targetCabin)) targetCabin = TxtUsbCabin.Text.Trim();
            if (string.IsNullOrWhiteSpace(targetCabin))
            {
                System.Windows.MessageBox.Show(this, "Enter a cabin number in the search bar or cabin field first.", "Missing Cabin Number", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Information);
                TxtSearch.Focus();
                return;
            }

            string ordersDir = !string.IsNullOrWhiteSpace(_config.OrdersFolder) ? _config.OrdersFolder : @"Z:\PixelsOrder\Processed";
            string printedDir = !string.IsNullOrWhiteSpace(_config.PrintedFolder) ? _config.PrintedFolder : @"Z:\Printed";
            if (!Directory.Exists(ordersDir))
            {
                System.Windows.MessageBox.Show(this, "The Orders folder cannot be found at:\n" + ordersDir, "Orders Folder Missing", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Warning);
                return;
            }

            string currentVoyage = LabEngine.GetNetworkVoyage(_config);
            DateTime? cruiseCutoff = LabEngine.GetCruiseCutoffDateTime(currentVoyage);
            var sw = Stopwatch.StartNew();

            ResetActiveTaskWorkspace(preserveCabin: false);
            SyncCabinFields(targetCabin);

            BtnFind.IsEnabled = false;
            ProgressBarMain.Visibility = Visibility.Visible;
            ProgressBarMain.IsIndeterminate = true;
            TxtCabinOrdersHeader.Text = "SEARCHING ORDERS...";
            SetStatus($"Checking orders for Cabin {targetCabin}...");

            try
            {
                var matched = await Task.Run(async () =>
                {
                    var list = new List<CabinOrderInfo>();
                    var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

                    await EnsureSessionOrderIndexReadyAsync(ordersDir, cruiseCutoff, currentVoyage, false);
                    var hits = _orderCabinIndex.Values
                        .Where(v => v.Cabin.Equals(targetCabin, StringComparison.OrdinalIgnoreCase) && (!cruiseCutoff.HasValue || v.OrderDate >= cruiseCutoff.Value))
                        .OrderByDescending(v => v.OrderId)
                        .ToList();

                    if (hits.Count == 0)
                    {
                        await EnsureSessionOrderIndexReadyAsync(ordersDir, cruiseCutoff, currentVoyage, true);
                        hits = _orderCabinIndex.Values
                            .Where(v => v.Cabin.Equals(targetCabin, StringComparison.OrdinalIgnoreCase) && (!cruiseCutoff.HasValue || v.OrderDate >= cruiseCutoff.Value))
                            .OrderByDescending(v => v.OrderId)
                            .ToList();
                    }

                    foreach (var entry in hits)
                    {
                        if (!seen.Add(entry.OrderId)) continue;
                        if (!_parsedOrderDetailsCache.TryGetValue(entry.FullPath, out CabinOrderInfo? info))
                        {
                            string text = Program.SafeReadAllText(entry.FullPath);
                            if (!string.IsNullOrEmpty(text))
                            {
                                info = LabEngine.ParseOrderFileContent(entry.FullPath, entry.OrderId, targetCabin, text, printedDir);
                                _parsedOrderDetailsCache[entry.FullPath] = info;
                            }
                        }
                        if (info != null) list.Add(info);
                    }

                    var historyRecs = LoadVoyageHistoryRecords(currentVoyage, false);
                    string historyPath = LabEngine.GetUnifiedHistoryFilePath(_config, currentVoyage);
                    foreach (var rec in historyRecs)
                    {
                        if (cruiseCutoff.HasValue && DateTime.TryParse(rec.Timestamp, out DateTime rowDt) && rowDt < cruiseCutoff.Value)
                            continue;
                        if (rec.Cabin.Equals(targetCabin, StringComparison.OrdinalIgnoreCase) && seen.Add(rec.OrderId))
                        {
                            var info = new CabinOrderInfo { OrderId = rec.OrderId, Cabin = rec.Cabin, PrintSize = rec.PrintSize, SourcePath = historyPath };
                            foreach (var f in rec.FilesRaw.Split(new[] { " | " }, StringSplitOptions.RemoveEmptyEntries))
                            {
                                string sn = Path.GetFileName(f.Trim());
                                if (!string.IsNullOrEmpty(sn)) info.FilePaths.Add(Path.Combine(printedDir, sn));
                            }
                            list.Add(info);
                        }
                    }

                    return list.OrderByDescending(o => o.OrderId).ToList();
                });

                sw.Stop();
                _cabinOrders.Clear();
                foreach (var o in matched) _cabinOrders.Add(o);
                TxtCabinOrdersHeader.Text = $"CABIN {targetCabin} ORDERS ({matched.Count})";

                if (matched.Count > 0)
                    SetStatus($"Found {matched.Count} order(s) for Cabin {targetCabin} in {sw.Elapsed.TotalSeconds:F2}s. Double-click an order to view photos.");
                else
                {
                    SetStatus($"No orders found for Cabin {targetCabin} in voyage {currentVoyage}.");
                    System.Windows.MessageBox.Show(this, $"No orders matching Cabin '{targetCabin}' (since {currentVoyage} 12:00 PM start) were found.", "No Orders Found", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Information);
                }
            }
            catch (Exception ex)
            {
                SetStatus("Order search error: " + ex.Message);
            }
            finally
            {
                BtnFind.IsEnabled = true;
                ProgressBarMain.IsIndeterminate = false;
                ProgressBarMain.Visibility = Visibility.Collapsed;
            }
        }

        private void LstCabinOrders_MouseDoubleClick(object sender, MouseButtonEventArgs e)
        {
            if (LstCabinOrders.SelectedItem is not CabinOrderInfo order) return;
            string printedDir = !string.IsNullOrWhiteSpace(_config.PrintedFolder) ? _config.PrintedFolder : @"Z:\Printed";
            var viewer = new OrderPhotoViewerWindow(order, printedDir) { Owner = this };
            if (viewer.ShowDialog() == true && viewer.SelectedPhotoPaths.Count > 0)
            {
                ImportPhotosFromOrder(order, viewer.SelectedPhotoPaths, null);
            }
        }

        private void ImportPhotosFromOrder(CabinOrderInfo order, List<string> selectedPhotos, string? machineOverride)
        {
            _fileItems.Clear();
            foreach (string path in selectedPhotos.Distinct(StringComparer.OrdinalIgnoreCase))
                _fileItems.Add(new FileItem { FileName = Path.GetFileName(path), FullPath = path, IsChecked = true });

            if (!string.IsNullOrWhiteSpace(order.Cabin)) SyncCabinFields(order.Cabin);
            if (!string.IsNullOrWhiteSpace(machineOverride)) SelectComboText(CmbMachine, machineOverride);
            if (!string.IsNullOrWhiteSpace(order.PrintSize)) CmbPrintSize.Text = order.PrintSize;
            TxtPrintQty.Text = "1";

            UpdateFilesCountBadge();
            if (_fileItems.Count > 0) LstFiles.SelectedIndex = 0;
            SetStatus($"Imported {_fileItems.Count} photo(s) from Order #{order.OrderId}.");
        }

        // ========================================================================
        // PRINT DISPATCH (MANUAL DEFAULT + DUPLICATE GUARD + BORDER EDITOR)
        // ========================================================================
        private void BtnPrint_Click(object sender, RoutedEventArgs e) => ExecutePrintJobAsync();

        private async void ExecutePrintJobAsync()
        {
            try
            {
                string selectedMachine = GetComboText(CmbMachine, "Machine C");
                string machineTargetFolder = LabEngine.GetMachineFolder(_config, selectedMachine);
                if (string.IsNullOrWhiteSpace(machineTargetFolder))
                    throw new InvalidOperationException("Target folder for " + selectedMachine + " is not configured.");

                var checkedItems = _fileItems.Where(f => f.IsChecked).ToList();
                if (checkedItems.Count == 0)
                {
                    System.Windows.MessageBox.Show(this, "Please check at least one photo to print.", "No Files Selected", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Warning);
                    return;
                }

                string printSize = GetComboText(CmbPrintSize, "4-Wallets (vert)");
                if (string.IsNullOrEmpty(printSize)) printSize = "4-Wallets (vert)";

                MediaSizeRule activeRule = _config.GetEffectiveRule(printSize);
                bool isWalletSize = printSize.IndexOf("wallet", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                    printSize.IndexOf("4w", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                    activeRule.IsMultiBlock;
                bool appendAuto4W = ChkAuto4W.IsChecked == true && !isWalletSize;

                string ticketPrintSize = printSize;
                bool isCustomTemplate = _customTemplates.ContainsKey(printSize);
                bool isPortHole = printSize.IndexOf("porthole", StringComparison.OrdinalIgnoreCase) >= 0 && printSize.IndexOf("mini", StringComparison.OrdinalIgnoreCase) < 0;
                bool isMiniPortHole = printSize.IndexOf("mini porthole", StringComparison.OrdinalIgnoreCase) >= 0;
                bool isFlattenedBorder = false;

                if (isCustomTemplate) ticketPrintSize = printSize;
                else if (isPortHole) ticketPrintSize = "8x10 Port Hole";
                else if (isMiniPortHole) ticketPrintSize = "Mini Porthole 8x10";

                string orderType = GetComboText(CmbOrderType, "Manual Order");
                if (string.IsNullOrEmpty(orderType)) orderType = "Manual Order";

                string cabinNum = LabEngine.SanitizePathToken(TxtPrintCabin.Text);
                if (string.IsNullOrWhiteSpace(cabinNum))
                {
                    System.Windows.MessageBox.Show(this, "Enter a cabin number before printing.", "Missing Cabin Number", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Warning);
                    TxtPrintCabin.Focus();
                    return;
                }

                // Duplicate Print Guard
                try
                {
                    string activeVoyage = LabEngine.GetNetworkVoyage(_config);
                    var existingRecords = LoadVoyageHistoryRecords(activeVoyage, false);
                    var checkedNames = new HashSet<string>(checkedItems.Select(x => x.FileName), StringComparer.OrdinalIgnoreCase);
                    string baseSizeCheck = ticketPrintSize.Replace(" + Auto 4W", "").Trim();

                    foreach (var rec in Enumerable.Reverse(existingRecords))
                    {
                        if (!rec.Cabin.Equals(cabinNum, StringComparison.OrdinalIgnoreCase)) continue;
                        string recBaseSize = (rec.PrintSize ?? "").Replace(" + Auto 4W", "").Trim();
                        if (!recBaseSize.Equals(baseSizeCheck, StringComparison.OrdinalIgnoreCase)) continue;

                        var recFiles = (rec.FilesRaw ?? "")
                            .Split(new[] { " | " }, StringSplitOptions.RemoveEmptyEntries)
                            .Select(f => Path.GetFileName(f.Trim()))
                            .Where(f => checkedNames.Contains(f))
                            .Distinct(StringComparer.OrdinalIgnoreCase)
                            .ToList();

                        if (recFiles.Count > 0)
                        {
                            string sample = string.Join(", ", recFiles.Take(4)) + (recFiles.Count > 4 ? $" (+{recFiles.Count - 4} more)" : "");
                            var dupChoice = System.Windows.MessageBox.Show(
                                this,
                                $"Duplicate Print Detected!\n\nCabin {cabinNum} already has an order for {rec.PrintSize} containing:\n{sample}\n\nPrevious Order: {rec.OrderId} ({rec.Timestamp} on {rec.Machine})\n\nDo you still want to send this print job?",
                                "Duplicate Print Guard",
                                System.Windows.MessageBoxButton.YesNo,
                                System.Windows.MessageBoxImage.Warning);

                            if (dupChoice != System.Windows.MessageBoxResult.Yes)
                            {
                                SetStatus($"Print cancelled by Duplicate Print Guard (matched Order {rec.OrderId}).");
                                return;
                            }
                            break;
                        }
                    }
                }
                catch { }

                List<string> originalPathsToCopy = checkedItems.Select(x => x.FullPath).ToList();

                // Border Editor Workflow
                if (isPortHole || isMiniPortHole || isCustomTemplate)
                {
                    string borderPngPath = isCustomTemplate
                        ? _customTemplates[printSize].Path
                        : (isMiniPortHole ? @"Z:\PhotoLab\Borders\Misc\MiniPorthole.png" : @"Z:\PhotoLab\POBorders\Digital Borders Unzip\Misc\PORTHOLE.png");
                    bool isDual = isCustomTemplate ? _customTemplates[printSize].IsDual : isMiniPortHole;

                    if (!File.Exists(borderPngPath))
                    {
                        System.Windows.MessageBox.Show(this, "Cannot find border PNG at:\n" + borderPngPath + "\n\nPlease locate it.", "Missing Border", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Warning);
                        var ofd = new OpenFileDialog { Title = "Select Border PNG", Filter = "PNG Files|*.png" };
                        if (ofd.ShowDialog(this) == true) borderPngPath = ofd.FileName;
                        else return;
                    }

                    string borderOutDir = string.IsNullOrWhiteSpace(_config.BorderedPrintsFolder) ? @"Z:\PixelsOrder\Prints" : _config.BorderedPrintsFolder;
                    Directory.CreateDirectory(borderOutDir);

                    var flattenedItems = new List<FileItem>();
                    string prefix = isCustomTemplate ? "CUSTOM_" : (isMiniPortHole ? "MINIPORTHOLE_" : "PORTHOLE_");
                    var usedNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

                    foreach (var item in checkedItems)
                    {
                        var adjustWin = new BorderAdjustWindow(item.FullPath, borderPngPath, isDual) { Owner = this };
                        if (adjustWin.ShowDialog() == true && adjustWin.FlattenedBitmap != null)
                        {
                            string baseFile = Path.GetFileNameWithoutExtension(item.FullPath);
                            string candidate = $"{prefix}{baseFile}.jpg";
                            int dup = 2;
                            while (!usedNames.Add(candidate)) candidate = $"{prefix}{baseFile}_{dup++}.jpg";
                            string destPath = Path.Combine(borderOutDir, candidate);
                            LabEngine.SaveBitmapAsJpeg(adjustWin.FlattenedBitmap, destPath, 95);
                            flattenedItems.Add(new FileItem { FileName = Path.GetFileName(destPath), FullPath = destPath });
                        }
                        else
                        {
                            SetStatus("Print cancelled during border adjustment.");
                            return;
                        }
                    }

                    checkedItems = flattenedItems;
                    ticketPrintSize = "8x10";
                    isFlattenedBorder = true;
                }

                int qty = int.TryParse(TxtPrintQty.Text, out int qParsed) && qParsed > 0 ? qParsed : 1;
                var sb = new StringBuilder();
                sb.AppendLine("OrderReferenceID=");
                sb.AppendLine("OrderFirstName = " + orderType);
                sb.AppendLine("OrderLastName = ");
                sb.AppendLine("ExtCabin = " + cabinNum);
                sb.AppendLine("ExtFolio = ");
                sb.AppendLine();

                foreach (var item in checkedItems)
                    LabEngine.AppendPrintBlocksForItem(_config, sb, printSize, qty, "Glossy", item.FullPath, appendAuto4W, isFlattenedBorder);

                BtnPrint.IsEnabled = false;
                string payload = sb.ToString();
                string orderId = await Task.Run(() =>
                {
                    Directory.CreateDirectory(machineTargetFolder);
                    string id = GetNext7CharOrderId();
                    string tmp = Path.Combine(machineTargetFolder, id + ".tmp");
                    string fin = Path.Combine(machineTargetFolder, id + ".txt");
                    Program.SafeWriteAllText(tmp, payload);
                    File.Move(tmp, fin, overwrite: true);
                    return id;
                });

                _ = Task.Run(() => LabEngine.AutoCopyPrintedPhotosForHybridShip(_config, cabinNum, originalPathsToCopy, SetStatus));

                string auditSize = isCustomTemplate ? printSize : (isFlattenedBorder ? ticketPrintSize : printSize);
                if (appendAuto4W) auditSize += " + Auto 4W";

                LogOrderToAuditHistory(orderId, cabinNum, selectedMachine, auditSize, checkedItems.Count * qty, orderType, checkedItems.Select(x => x.FileName).ToList());
                System.Windows.MessageBox.Show(this, $"{checkedItems.Count} file(s) successfully dispatched as Order {orderId}.", "Print Job Created", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Information);
                SetStatus($"Printed {checkedItems.Count} file(s) — Order {orderId}.");
            }
            catch (Exception ex)
            {
                System.Windows.MessageBox.Show(this, "Print Error: " + ex.Message, "Error", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Error);
            }
            finally
            {
                BtnPrint.IsEnabled = true;
            }
        }

        // ========================================================================
        // USB / DOWNLOADS BUFFERED COPY WITH REAL-TIME 1%-100% PROGRESS
        // ========================================================================
        private async void BtnCopyUsb_Click(object sender, RoutedEventArgs e)
        {
            string drive = TxtUsbDrive.Text.Trim().TrimEnd(':', '\\');
            if (string.IsNullOrWhiteSpace(drive))
            {
                System.Windows.MessageBox.Show(this, "Enter a target USB drive letter.", "Missing USB Drive", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Warning);
                return;
            }
            string dest = drive + @":\";
            string cabin = LabEngine.SanitizePathToken(TxtUsbCabin.Text);
            if (!string.IsNullOrEmpty(cabin)) dest = Path.Combine(dest, cabin);
            await CopyFilesWithProgressAsync(dest, "USB Drive");
        }

        private async void BtnCopyDownloads_Click(object sender, RoutedEventArgs e)
        {
            string dest = _config.DownloadsFolder;
            string cabin = LabEngine.SanitizePathToken(TxtUsbCabin.Text);
            if (!string.IsNullOrEmpty(cabin)) dest = Path.Combine(dest, cabin);
            await CopyFilesWithProgressAsync(dest, "Downloads Folder");
        }

        private async Task CopyFilesWithProgressAsync(string destinationDir, string description)
        {
            var checkedItems = _fileItems.Where(f => f.IsChecked).ToList();
            if (checkedItems.Count == 0)
            {
                System.Windows.MessageBox.Show(this, "Please check at least one file to copy.", "No Files Selected", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Warning);
                return;
            }

            _copyCts?.Cancel();
            _copyCts = new CancellationTokenSource();
            var token = _copyCts.Token;

            ProgressBarMain.Visibility = Visibility.Visible;
            ProgressBarMain.IsIndeterminate = false;
            ProgressBarMain.Minimum = 0;
            ProgressBarMain.Maximum = 100;
            ProgressBarMain.Value = 1;
            SetStatus($"Copying to {description}... 1% (0/{checkedItems.Count})");

            try
            {
                Directory.CreateDirectory(destinationDir);

                if (description == "USB Drive" && !string.IsNullOrWhiteSpace(_config.CopyrightFolder) && Directory.Exists(_config.CopyrightFolder))
                {
                    try
                    {
                        string? foundCopyright = new[] { "Copyright Realese.jpg", "Copyright Release.jpg" }
                            .Select(n => Path.Combine(_config.CopyrightFolder, n))
                            .FirstOrDefault(File.Exists)
                            ?? Directory.EnumerateFiles(_config.CopyrightFolder, "*Copyright*.*", SearchOption.TopDirectoryOnly).FirstOrDefault();

                        if (!string.IsNullOrEmpty(foundCopyright) && File.Exists(foundCopyright))
                            File.Copy(foundCopyright, Path.Combine(destinationDir, Path.GetFileName(foundCopyright)), true);
                    }
                    catch { }
                }

                int totalCount = checkedItems.Count;
                int copied = 0;

                await Task.Run(() =>
                {
                    long totalBytes = 0;
                    long[] sizes = new long[totalCount];
                    for (int i = 0; i < totalCount; i++)
                    {
                        try { var fi = new FileInfo(checkedItems[i].FullPath); sizes[i] = fi.Exists && fi.Length > 0 ? fi.Length : 1; }
                        catch { sizes[i] = 1; }
                        totalBytes += sizes[i];
                    }
                    if (totalBytes <= 0) totalBytes = Math.Max(1, totalCount);

                    long bytesCopied = 0;
                    int lastPct = 1, lastFiles = 0;
                    byte[] buffer = new byte[256 * 1024];

                    void Report(int pct, int done)
                    {
                        int clamped = Math.Max(1, Math.Min(100, pct));
                        if (clamped == lastPct && done == lastFiles) return;
                        lastPct = clamped;
                        lastFiles = done;
                        Dispatcher.InvokeAsync(() =>
                        {
                            ProgressBarMain.Value = clamped;
                            TxtStatusLeft.Text = $"● Copying to {description}... {clamped}% ({done}/{totalCount})";
                        });
                    }

                    for (int i = 0; i < totalCount; i++)
                    {
                        token.ThrowIfCancellationRequested();
                        var item = checkedItems[i];
                        string destFile = Path.Combine(destinationDir, item.FileName);
                        if (!File.Exists(destFile) || !LabEngine.AreFilesIdentical(item.FullPath, destFile))
                        {
                            using var src = new FileStream(item.FullPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite, buffer.Length, FileOptions.SequentialScan);
                            using var dst = new FileStream(destFile, FileMode.Create, FileAccess.Write, FileShare.None, buffer.Length);
                            int read;
                            while ((read = src.Read(buffer, 0, buffer.Length)) > 0)
                            {
                                token.ThrowIfCancellationRequested();
                                dst.Write(buffer, 0, read);
                                bytesCopied += read;
                                Report((int)Math.Round(bytesCopied * 100.0 / totalBytes), copied);
                            }
                            try { File.SetLastWriteTimeUtc(destFile, File.GetLastWriteTimeUtc(item.FullPath)); } catch { }
                        }
                        else
                        {
                            bytesCopied += sizes[i];
                        }
                        copied++;
                        Report((int)Math.Round(bytesCopied * 100.0 / totalBytes), copied);
                    }
                }, token);

                ProgressBarMain.Value = 100;
                SetStatus($"Copied {copied}/{totalCount} file(s) (100%) to {description}.");
            }
            catch (OperationCanceledException)
            {
                SetStatus("Copy cancelled.");
            }
            catch (Exception ex)
            {
                System.Windows.MessageBox.Show(this, "Copy failed: " + ex.Message, "Copy Error", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Error);
                SetStatus("Copy failed: " + ex.Message);
            }
            finally
            {
                ProgressBarMain.Visibility = Visibility.Collapsed;
            }
        }

        // ========================================================================
        // CANVAS ORDER STUDIO & HUBAPP CANVAS ORDERS
        // ========================================================================
        private void UpdateNextCanvasNumber()
        {
            try
            {
                string targetDir = _config.PrintshopFolder;
                if (string.IsNullOrWhiteSpace(targetDir) || !Directory.Exists(targetDir))
                {
                    _nextCanvasNumber = 1;
                    TxtNextCanvasNo.Text = "001";
                    return;
                }

                int highest = 0;
                foreach (string f in Directory.EnumerateFiles(targetDir, "*.*", SearchOption.TopDirectoryOnly)
                    .Where(f => LabEngine.ImageExtensions.Contains(Path.GetExtension(f))))
                {
                    string[] parts = Path.GetFileNameWithoutExtension(f).Split('_');
                    if (parts.Length > 0 && int.TryParse(parts[0], out int val) && val > highest) highest = val;
                }
                _nextCanvasNumber = highest + 1;
                TxtNextCanvasNo.Text = _nextCanvasNumber.ToString("D3");
            }
            catch
            {
                TxtNextCanvasNo.Text = "001";
            }
        }

        private async void BtnPostCanvas_Click(object sender, RoutedEventArgs e)
        {
            try
            {
                string targetDir = _config.PrintshopFolder;
                Directory.CreateDirectory(targetDir);

                var checkedItems = _fileItems.Where(f => f.IsChecked).ToList();
                if (checkedItems.Count == 0)
                {
                    System.Windows.MessageBox.Show(this, "Please check at least one file for canvas printing.", "No Selection", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Warning);
                    return;
                }

                string cabin = LabEngine.SanitizePathToken(TxtCanvasCabin.Text);
                if (string.IsNullOrWhiteSpace(cabin))
                {
                    System.Windows.MessageBox.Show(this, "Please enter a cabin number for canvas order.", "Missing Cabin", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Warning);
                    TxtCanvasCabin.Focus();
                    return;
                }

                string size = LabEngine.SanitizePathToken(GetComboText(CmbCanvasSize, "16x20"), "16x20");
                string seller = LabEngine.SanitizePathToken(TxtSeller.Text, "FREE");

                int posted = 0;
                var nums = new List<string>();
                foreach (var item in checkedItems)
                {
                    string prefix = _nextCanvasNumber.ToString("D3");
                    nums.Add(prefix);
                    string baseName = Path.GetFileNameWithoutExtension(item.FileName);
                    string destPath = Path.Combine(targetDir, $"{prefix}_{cabin}_{size}_{baseName}_{seller}.jpg");
                    File.Copy(item.FullPath, destPath, true);
                    _nextCanvasNumber++;
                    posted++;
                }

                UpdateNextCanvasNumber();
                SetStatus($"Posted {posted} canvas order(s) to Printshop.");

                var dr = System.Windows.MessageBox.Show(
                    this,
                    $"Successfully generated {posted} Canvas Order(s) in Printshop.\n\nDo you want to print the picture(s) posted as an 8x10 print as well?",
                    "Canvas Order Created",
                    System.Windows.MessageBoxButton.YesNo,
                    System.Windows.MessageBoxImage.Question);

                if (dr == System.Windows.MessageBoxResult.Yes)
                {
                    await DispatchCanvas8x10PrintAsync(cabin, seller, "Canvas NO " + string.Join(", ", nums), checkedItems.Select(x => x.FullPath).ToList());
                }
            }
            catch (Exception ex)
            {
                System.Windows.MessageBox.Show(this, "Canvas Error: " + ex.Message, "Error", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Error);
            }
        }

        private async Task DispatchCanvas8x10PrintAsync(string cabin, string seller, string canvasHeader, List<string> photoPaths)
        {
            string selectedMachine = GetComboText(CmbMachine, "Machine C");
            string machineTargetFolder = LabEngine.GetMachineFolder(_config, selectedMachine);
            Directory.CreateDirectory(machineTargetFolder);

            var sb = new StringBuilder();
            sb.AppendLine("OrderReferenceID=");
            sb.AppendLine("OrderFirstName = " + canvasHeader);
            sb.AppendLine("OrderLastName = " + seller);
            sb.AppendLine("ExtCabin = " + cabin);
            sb.AppendLine("ExtFolio = ");
            sb.AppendLine();

            foreach (string path in photoPaths)
            {
                sb.AppendLine("Qty=1");
                sb.AppendLine("Size=8x10");
                sb.AppendLine("PrintName=8x10");
                sb.AppendLine("Media=Glossy");
                sb.AppendLine("FilePath=" + path);
                sb.AppendLine();
            }

            string orderId = GetNext7CharOrderId();
            string tmp = Path.Combine(machineTargetFolder, orderId + ".tmp");
            string fin = Path.Combine(machineTargetFolder, orderId + ".txt");
            await Task.Run(() =>
            {
                Program.SafeWriteAllText(tmp, sb.ToString());
                File.Move(tmp, fin, overwrite: true);
            });

            LabEngine.AutoCopyPrintedPhotosForHybridShip(_config, cabin, photoPaths, SetStatus);
            LogOrderToAuditHistory(orderId, cabin, selectedMachine, "8x10", photoPaths.Count, seller, photoPaths.Select(Path.GetFileName).Where(n => n != null).Cast<string>().ToList());
            SetStatus($"Dispatched 8x10 canvas copy (Order {orderId}) to {selectedMachine}.");
        }

        private void RefreshHubCanvasOrdersList()
        {
            try
            {
                var items = new List<HubCanvasItem>();
                if (!string.IsNullOrWhiteSpace(_config.HubAppCanvasFolder) && Directory.Exists(_config.HubAppCanvasFolder))
                {
                    var files = Directory.EnumerateFiles(_config.HubAppCanvasFolder, "*.*", SearchOption.TopDirectoryOnly)
                        .Where(f => LabEngine.ImageExtensions.Contains(Path.GetExtension(f)))
                        .OrderByDescending(File.GetCreationTime);

                    foreach (string file in files)
                    {
                        var item = LabEngine.ParseHubCanvasFile(file);
                        items.Add(item);
                        _ = Task.Run(() =>
                        {
                            var thumb = LabEngine.LoadBitmapSafe(item.FullPath, 96);
                            if (thumb != null) Dispatcher.InvokeAsync(() => item.Thumbnail = thumb);
                        });
                    }
                }

                _hubCanvasOrders.Clear();
                foreach (var it in items) _hubCanvasOrders.Add(it);
                TxtHubCanvasHeader.Text = $"HUBAPP CANVAS ORDERS ({items.Count})";
            }
            catch { }
        }

        private void LstHubCanvasOrders_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (LstHubCanvasOrders.SelectedItem is HubCanvasItem item && File.Exists(item.FullPath))
                PreviewPhotoPath(item.FullPath);
        }

        private async void LstHubCanvasOrders_MouseDoubleClick(object sender, MouseButtonEventArgs e)
        {
            if (LstHubCanvasOrders.SelectedItem is not HubCanvasItem item) return;
            try
            {
                if (!File.Exists(item.FullPath))
                {
                    System.Windows.MessageBox.Show(this, "This canvas file is no longer in the HubApp Canvas folder.", "File Not Found", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Warning);
                    RefreshHubCanvasOrdersList();
                    return;
                }

                UpdateNextCanvasNumber();
                string numPrefix = _nextCanvasNumber.ToString("D3");
                string cabin = LabEngine.SanitizePathToken(string.IsNullOrWhiteSpace(item.Cabin) ? TxtCanvasCabin.Text : item.Cabin);
                string size = LabEngine.SanitizePathToken(item.CanvasSize, "16x20");
                string seller = LabEngine.SanitizePathToken(item.Seller, "APP");
                string photoName = LabEngine.SanitizePathToken(item.PhotoName, Path.GetFileNameWithoutExtension(item.FileName));

                if (!string.IsNullOrEmpty(cabin)) SyncCabinFields(cabin);
                SelectComboText(CmbCanvasSize, size);
                TxtSeller.Text = seller;

                var confirm = System.Windows.MessageBox.Show(
                    this,
                    $"Post this HubApp Canvas Order?\n\nCanvas No.: {numPrefix}\nCabin: {cabin}\nSize: {size}\nPhoto: {photoName}\nSeller: {seller}",
                    "Post HubApp Canvas Order",
                    System.Windows.MessageBoxButton.YesNo,
                    System.Windows.MessageBoxImage.Question);

                if (confirm != System.Windows.MessageBoxResult.Yes) return;
                if (string.IsNullOrWhiteSpace(cabin))
                {
                    System.Windows.MessageBox.Show(this, "Could not detect a Cabin number. Enter a Cabin number first.", "Missing Cabin", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Warning);
                    return;
                }

                Directory.CreateDirectory(_config.PrintshopFolder);
                string ext = Path.GetExtension(item.FullPath);
                if (string.IsNullOrEmpty(ext)) ext = ".jpg";
                string newFileName = $"{numPrefix}_{cabin}_{size}_{photoName}_{seller}{ext}";
                File.Copy(item.FullPath, Path.Combine(_config.PrintshopFolder, newFileName), true);

                string parentDir = Path.GetDirectoryName(item.FullPath) ?? _config.HubAppCanvasFolder;
                string doneDir = Path.Combine(parentDir, "Done");
                Directory.CreateDirectory(doneDir);
                string donePath = Path.Combine(doneDir, item.FileName);
                File.Move(item.FullPath, donePath, true);

                _nextCanvasNumber++;
                UpdateNextCanvasNumber();
                RefreshHubCanvasOrdersList();
                SetStatus($"Posted Canvas No. {numPrefix} ({newFileName}) and moved original to Done.");

                var printDr = System.Windows.MessageBox.Show(
                    this,
                    $"Posted Canvas No. {numPrefix} to Printshop and moved original to Done.\n\nPrint an 8x10 copy as well?",
                    "Canvas Order Created",
                    System.Windows.MessageBoxButton.YesNo,
                    System.Windows.MessageBoxImage.Question);

                if (printDr == System.Windows.MessageBoxResult.Yes)
                {
                    await DispatchCanvas8x10PrintAsync(cabin, seller, "Canvas NO " + numPrefix, new List<string> { donePath });
                }
            }
            catch (Exception ex)
            {
                System.Windows.MessageBox.Show(this, "HubApp Canvas Error: " + ex.Message, "Error", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Error);
            }
        }

        // ========================================================================
        // UNIFIED HISTORY, GLOBAL ORDER ID & DIALOG OPENERS
        // ========================================================================
        private List<HistoryRecord> LoadVoyageHistoryRecords(string? voyageOverride, bool forceDiskReload)
        {
            string ordersDir = !string.IsNullOrWhiteSpace(_config.OrdersFolder) ? _config.OrdersFolder : @"Z:\PixelsOrder\Processed";
            string voyageName = string.IsNullOrWhiteSpace(voyageOverride) ? LabEngine.GetNetworkVoyage(_config) : voyageOverride;

            lock (_historyLock)
            {
                if (!forceDiskReload && _cachedHistoryRecords != null && _cachedHistoryVoyage.Equals(voyageName, StringComparison.OrdinalIgnoreCase))
                    return new List<HistoryRecord>(_cachedHistoryRecords);

                string primaryXls = Path.Combine(ordersDir, voyageName + " Print History.xls");
                string legacyCsv = Path.Combine(ordersDir, voyageName + " Print History.csv");
                string legacyReport = Path.Combine(ordersDir, voyageName + " Print Report.xls");

                List<HistoryRecord> loaded = File.Exists(primaryXls)
                    ? LabEngine.ReadHistoryRecordsFromFile(primaryXls)
                    : (File.Exists(legacyCsv)
                        ? LabEngine.ReadHistoryRecordsFromFile(legacyCsv)
                        : (File.Exists(legacyReport) ? LabEngine.ReadHistoryRecordsFromFile(legacyReport) : new List<HistoryRecord>()));

                _cachedHistoryVoyage = voyageName;
                _cachedHistoryRecords = new List<HistoryRecord>(loaded);
                return loaded;
            }
        }

        private void LogOrderToAuditHistory(string orderId, string cabin, string machine, string size, int count, string type, List<string> fileNames)
        {
            if (string.IsNullOrWhiteSpace(_config.OrdersFolder)) return;
            string voyageName = LabEngine.GetNetworkVoyage(_config);
            var rec = new HistoryRecord
            {
                Timestamp = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"),
                OrderId = orderId,
                Cabin = cabin,
                Machine = machine,
                PrintSize = size,
                Quantity = count.ToString(),
                Category = type,
                FilesRaw = string.Join(" | ", fileNames)
            };

            _ = Task.Run(() =>
            {
                try
                {
                    lock (_historyLock)
                    {
                        var list = LoadVoyageHistoryRecords(voyageName, true);
                        list.Add(rec);
                        _cachedHistoryVoyage = voyageName;
                        _cachedHistoryRecords = new List<HistoryRecord>(list);
                        LabEngine.WriteUnifiedBorderedHistoryFile(_config, voyageName, list);
                    }
                }
                catch (Exception ex)
                {
                    SetStatus("WARNING: order dispatched, but audit history update failed: " + ex.Message);
                }
            });
        }

        private int ScanLegacyMaxOrderIdFromDisk()
        {
            int maxId = 6000000;
            try
            {
                string ordersDir = !string.IsNullOrWhiteSpace(_config.OrdersFolder) ? _config.OrdersFolder : @"Z:\PixelsOrder\Processed";
                if (Directory.Exists(ordersDir))
                {
                    var files = Directory.GetFiles(ordersDir, "*Print History.xls")
                        .Concat(Directory.GetFiles(ordersDir, "*Print History.csv"))
                        .Concat(Directory.GetFiles(ordersDir, "*Print Report.xls"));
                    foreach (string f in files)
                    {
                        foreach (var rec in LabEngine.ReadHistoryRecordsFromFile(f))
                        {
                            if (int.TryParse(rec.OrderId, out int v) && v > maxId && v <= 9999999) maxId = v;
                        }
                    }
                }
            }
            catch { }
            return maxId;
        }

        private string GetNext7CharOrderId() => _config.AllocateNextOrderId(ScanLegacyMaxOrderIdFromDisk).ToString("D7");

        private void SetNetworkVoyage(string voyage)
        {
            string clean = LabEngine.SanitizePathToken(voyage, "PO101126").ToUpperInvariant();
            _config.CurrentVoyage = clean;
            _config.Save(syncAllFoldersAcrossPcs: false);
            lock (_historyLock)
            {
                _cachedHistoryVoyage = "";
                _cachedHistoryRecords = null;
            }
            UpdateTitleBarVoyageDisplay();
        }

        private void BtnHelp_Click(object sender, RoutedEventArgs e) => OpenHelpDialog();
        private void OpenHelpDialog()
        {
            var win = new HelpWindow { Owner = this };
            win.ShowDialog();
        }

        private void BtnHistory_Click(object sender, RoutedEventArgs e) => OpenHistoryDialog();
        private void OpenHistoryDialog()
        {
            var win = new HistoryWindow(
                _config,
                (voyage, force) => LoadVoyageHistoryRecords(voyage, force),
                SetNetworkVoyage,
                (order, photos, machine) => ImportPhotosFromOrder(order, photos, machine),
                (searchStr, cabin, machine) =>
                {
                    SyncCabinFields(cabin);
                    if (!string.IsNullOrWhiteSpace(machine)) SelectComboText(CmbMachine, machine);
                    TxtSearch.Text = searchStr;
                    SearchFilesAsync(searchStr, preserveCabin: true);
                },
                GetNext7CharOrderId,
                LogOrderToAuditHistory,
                voyage =>
                {
                    lock (_historyLock)
                    {
                        _cachedHistoryVoyage = voyage;
                        _cachedHistoryRecords = new List<HistoryRecord>();
                        LabEngine.WriteUnifiedBorderedHistoryFile(_config, voyage, _cachedHistoryRecords);
                    }
                })
            { Owner = this };
            win.ShowDialog();
        }

        private void BtnSettings_Click(object sender, RoutedEventArgs e)
        {
            var win = new SettingsWindow(_config, () =>
            {
                LoadMediaSizes();
                LoadCustomTemplates();
            })
            { Owner = this };
            if (win.ShowDialog() == true)
            {
                SetupAllWatchers();
                RefreshHubCanvasOrdersList();
                UpdateNextCanvasNumber();
                CheckMachineHealthAsync();
                CheckLatestDownloadOrder();
                UpdateHybridShipBadgeDisplay();
                SetStatus(win.SyncedAllFolders
                    ? "All folder paths synced across all office PCs via ActiveVoyage.txt."
                    : "Local workstation settings saved.");
            }
        }

        private void MainWindow_Closed(object? sender, EventArgs e)
        {
            _searchCts?.Cancel();
            _copyCts?.Cancel();
            _folderWatcher?.Dispose();
            _printshopWatcher?.Dispose();
            _hubCanvasWatcher?.Dispose();
            _masterSyncWatcher?.Dispose();
            _ordersIndexWatcher?.Dispose();
            _watcherDebounceTimer?.Stop();
            _flashTimer?.Stop();
            _idlePreviewTimer?.Stop();
        }
    }
}
