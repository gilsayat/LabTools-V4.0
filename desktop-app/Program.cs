using System;
using System.Threading;
using System.Windows.Forms;

namespace LabTools
{
    public static partial class Program
    {
        private static Mutex? _singleInstanceMutex;

        [STAThread]
        public static void Main()
        {
            bool createdNew;
            _singleInstanceMutex = new Mutex(true, @"Local\LabTools_v4_WebView2_SingleInstance", out createdNew);
            if (!createdNew)
            {
                MessageBox.Show(
                    "LabTools v4.1 is already running on this workstation.",
                    MainForm.AppTitle,
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information
                );
                return;
            }

            try
            {
                Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new LabStartupContext());
            }
            finally
            {
                try { _singleInstanceMutex.ReleaseMutex(); } catch { }
                _singleInstanceMutex.Dispose();
            }
        }

        /// <summary>
        /// Coordinates the instant per-pixel transparent floating logo splash with silent
        /// background initialization of the main WebView2 workspace so zero black screen appears.
        /// </summary>
        private sealed class LabStartupContext : ApplicationContext
        {
            private readonly SplashForm _splash;
            private readonly LabWebViewForm _mainForm;

            public LabStartupContext()
            {
                _splash = new SplashForm();
                _mainForm = new LabWebViewForm(startHiddenForSplash: true);

                _mainForm.AppReady += () => _splash.NotifyAppReady();
                _mainForm.StartupFailed += () => _splash.SafeClose();
                _splash.ReadyToRevealMain += () =>
                {
                    _mainForm.RevealWithFade();
                    _splash.BeginFadeOut();
                };
                _mainForm.FormClosed += (_, _) =>
                {
                    _splash.SafeClose();
                    ExitThread();
                };

                // 1. Show only the floating transparent logo immediately (<30ms)
                _splash.Show();

                // 2. Start the hidden WebView2 workspace silently behind the scenes
                _mainForm.Show();
            }
        }
    }
}
