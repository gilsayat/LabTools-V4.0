using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows;
using System.Windows.Media;
using Wpf.Ui.Appearance;
using Wpf.Ui.Markup;
using LabTools.Themes;
using LabTools.Views;

namespace LabTools
{
    public class App : Application
    {
        private static Mutex? singleInstanceMutex;
        public static bool IsDarkMode { get; private set; } = true;

        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        private const int SW_RESTORE = 9;

        [STAThread]
        public static void Main(string[] args)
        {
            var app = new App();
            app.ShutdownMode = ShutdownMode.OnExplicitShutdown;
            app.Run();
        }

        protected override void OnStartup(StartupEventArgs e)
        {
            base.OnStartup(e);

            bool createdNew;
            try
            {
                singleInstanceMutex = new Mutex(true, "LabTools_v4_0_SingleInstance_Mutex_GilSayat", out createdNew);
            }
            catch (AbandonedMutexException)
            {
                createdNew = true;
            }

            if (!createdNew)
            {
                try
                {
                    Process current = Process.GetCurrentProcess();
                    foreach (Process proc in Process.GetProcessesByName(current.ProcessName))
                    {
                        if (proc.Id != current.Id && proc.MainWindowHandle != IntPtr.Zero)
                        {
                            ShowWindow(proc.MainWindowHandle, SW_RESTORE);
                            SetForegroundWindow(proc.MainWindowHandle);
                            break;
                        }
                    }
                }
                catch { }
                Shutdown();
                return;
            }

            // Initialize WPF-UI Fluent Design + LabTools Semantic Tokens dictionaries
            Resources.MergedDictionaries.Add(new ThemesDictionary { Theme = ApplicationTheme.Dark });
            Resources.MergedDictionaries.Add(new ControlsDictionary());
            Resources.MergedDictionaries.Add(FluentTokens.LoadDictionary());

            // Load initial theme preference before showing windows
            var initialCfg = AppConfig.Load();
            ApplyLabTheme(initialCfg.IsDarkModePreference);

            // Launch GPU-accelerated Two-Stage Splash Window first
            try
            {
                var splash = new SplashWindow();
                splash.ShowDialog();
            }
            catch { }

            var mainWindow = new MainWindow(initialCfg);
            this.MainWindow = mainWindow;
            this.ShutdownMode = ShutdownMode.OnMainWindowClose;
            mainWindow.Show();
        }

        protected override void OnExit(ExitEventArgs e)
        {
            try { singleInstanceMutex?.ReleaseMutex(); } catch { }
            try { singleInstanceMutex?.Dispose(); } catch { }
            base.OnExit(e);
        }

        public static void ApplyLabTheme(bool isDark)
        {
            IsDarkMode = isDark;
            try
            {
                ApplicationThemeManager.Apply(
                    isDark ? ApplicationTheme.Dark : ApplicationTheme.Light,
                    Wpf.Ui.Controls.WindowBackdropType.Mica,
                    true);
            }
            catch { }

            var res = Current?.Resources;
            if (res == null) return;

            if (isDark)
            {
                SetBrush(res, "LabCanvasBrush", "#C81D1F24");
                SetBrush(res, "LabTitleBarBrush", "#D8181A20");
                SetBrush(res, "LabCardBrush", "#E6282B32");
                SetBrush(res, "LabCardBorderBrush", "#33FFFFFF");
                SetBrush(res, "LabHairlineBrush", "#24FFFFFF");
                SetBrush(res, "LabInputBgBrush", "#F21E2026");
                SetBrush(res, "LabInputBorderBrush", "#3AFFFFFF");
                SetBrush(res, "LabSecondaryBtnBrush", "#343842");
                SetBrush(res, "LabSecondaryBtnBorderBrush", "#4C5261");
                SetBrush(res, "LabTextPrimaryBrush", "#F4F6FA");
                SetBrush(res, "LabTextSecondaryBrush", "#A6AEBC");
                SetBrush(res, "LabTextMutedBrush", "#7B8394");
                SetBrush(res, "LabAccentHeaderBrush", "#73DAFF");
                SetBrush(res, "LabStatusGreenBrush", "#3DD67B");
                SetBrush(res, "LabStatusRedBrush", "#F25F5C");
                SetBrush(res, "LabStatusBarBrush", "#DC16181D");
                SetBrush(res, "LabPreviewBgBrush", "#FF111318");
                SetBrush(res, "LabSummaryBgBrush", "#D421242B");
            }
            else
            {
                SetBrush(res, "LabCanvasBrush", "#CCF2F4F8");
                SetBrush(res, "LabTitleBarBrush", "#E4E8ECF4");
                SetBrush(res, "LabCardBrush", "#F5FFFFFF");
                SetBrush(res, "LabCardBorderBrush", "#CFD8E4");
                SetBrush(res, "LabHairlineBrush", "#D8E0EC");
                SetBrush(res, "LabInputBgBrush", "#FFF3F6FB");
                SetBrush(res, "LabInputBorderBrush", "#BFCAD9");
                SetBrush(res, "LabSecondaryBtnBrush", "#EDF0F5");
                SetBrush(res, "LabSecondaryBtnBorderBrush", "#CFD6E2");
                SetBrush(res, "LabTextPrimaryBrush", "#181B22");
                SetBrush(res, "LabTextSecondaryBrush", "#576070");
                SetBrush(res, "LabTextMutedBrush", "#7C8698");
                SetBrush(res, "LabAccentHeaderBrush", "#006CA3");
                SetBrush(res, "LabStatusGreenBrush", "#168A45");
                SetBrush(res, "LabStatusRedBrush", "#CC2E2E");
                SetBrush(res, "LabStatusBarBrush", "#E8EAEEF5");
                SetBrush(res, "LabPreviewBgBrush", "#FF14161B");
                SetBrush(res, "LabSummaryBgBrush", "#FFEAEFF6");
            }
        }

        private static void SetBrush(ResourceDictionary res, string key, string hex)
        {
            var color = (Color)ColorConverter.ConvertFromString(hex);
            var brush = new SolidColorBrush(color);
            brush.Freeze();
            res[key] = brush;
        }
    }
}
