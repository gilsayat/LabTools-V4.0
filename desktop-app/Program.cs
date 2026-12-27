using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

namespace LabTools
{
    public static partial class Program
    {
        private static readonly IntPtr DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = new IntPtr(-4);
        private const int LOGPIXELSX = 88;
        private static Mutex? _singleInstanceMutex;

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr value);

        [DllImport("user32.dll")]
        private static extern uint GetDpiForWindow(IntPtr hwnd);

        [DllImport("user32.dll")]
        private static extern uint GetDpiForSystem();

        [DllImport("user32.dll")]
        private static extern IntPtr GetDC(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);

        [DllImport("gdi32.dll")]
        private static extern int GetDeviceCaps(IntPtr hdc, int nIndex);

        /// <summary>
        /// Reads the true OS per-monitor DPI scale via Win32 APIs.
        /// On .NET Framework 4.8 without an external app.config, WinForms Control.DeviceDpi
        /// can stubbornly report 96 even when the process is PerMonitorV2 aware via app.manifest.
        /// </summary>
        internal static float GetEffectiveDpiScale(Control? control = null)
        {
            try
            {
                if (control != null && control.IsHandleCreated)
                {
                    uint winDpi = GetDpiForWindow(control.Handle);
                    if (winDpi >= 96 && winDpi <= 480)
                    {
                        return winDpi / 96.0f;
                    }
                }
            }
            catch { }

            try
            {
                uint sysDpi = GetDpiForSystem();
                if (sysDpi >= 96 && sysDpi <= 480)
                {
                    return sysDpi / 96.0f;
                }
            }
            catch { }

            IntPtr hdc = IntPtr.Zero;
            try
            {
                hdc = GetDC(IntPtr.Zero);
                if (hdc != IntPtr.Zero)
                {
                    int dcDpi = GetDeviceCaps(hdc, LOGPIXELSX);
                    if (dcDpi >= 96 && dcDpi <= 480)
                    {
                        return dcDpi / 96.0f;
                    }
                }
            }
            catch { }
            finally
            {
                if (hdc != IntPtr.Zero) ReleaseDC(IntPtr.Zero, hdc);
            }

            return Math.Max(1.0f, (control?.DeviceDpi ?? 96) / 96.0f);
        }

        [STAThread]
        public static void Main()
        {
            // Ensure PerMonitorV2 DPI awareness on Windows 10/11 (backed by app.manifest)
            try { SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2); } catch { }

            // Simple-name fallback resolver so single-file .NET 4.8 runs cleanly with zero .exe.config needed
            AppDomain.CurrentDomain.AssemblyResolve += OnSimpleNameAssemblyResolve;

            bool createdNew;
            _singleInstanceMutex = new Mutex(true, @"Local\LabTools_v4_WebView2_SingleInstance", out createdNew);
            if (!createdNew)
            {
                MessageBox.Show(
                    "LabTools v4.4 is already running on this workstation.",
                    MainForm.AppTitle,
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information
                );
                return;
            }

            try
            {
                PrepareEmbeddedWebView2Loader();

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

        private static Assembly? OnSimpleNameAssemblyResolve(object? sender, ResolveEventArgs args)
        {
            try
            {
                string simpleName = new AssemblyName(args.Name).Name;
                if (string.IsNullOrEmpty(simpleName)) return null;

                foreach (Assembly loaded in AppDomain.CurrentDomain.GetAssemblies())
                {
                    if (string.Equals(loaded.GetName().Name, simpleName, StringComparison.OrdinalIgnoreCase))
                    {
                        return loaded;
                    }
                }
            }
            catch { }
            return null;
        }

        /// <summary>
        /// Extracts the embedded ~160 KB native WebView2Loader.dll into %LocalAppData%\LabTools\Native\
        /// and registers it via Microsoft's official SetLoaderDllFolderPath API so the portable EXE
        /// requires zero loose DLL files next to it.
        /// </summary>
        private static void PrepareEmbeddedWebView2Loader()
        {
            try
            {
                const string resName = "LabTools.native.WebView2Loader.dll";
                var asm = Assembly.GetExecutingAssembly();
                using Stream? stream = asm.GetManifestResourceStream(resName);
                if (stream == null) return;

                string nativeDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "LabTools",
                    "Native",
                    "1.0.2903.40-x64"
                );
                Directory.CreateDirectory(nativeDir);

                string targetDll = Path.Combine(nativeDir, "WebView2Loader.dll");
                long expectedLen = stream.Length;

                bool needsWrite = true;
                if (File.Exists(targetDll))
                {
                    try
                    {
                        if (new FileInfo(targetDll).Length == expectedLen)
                        {
                            needsWrite = false;
                        }
                    }
                    catch { }
                }

                if (needsWrite)
                {
                    string tempDll = targetDll + "." + Guid.NewGuid().ToString("N").Substring(0, 8) + ".tmp";
                    using (var fs = new FileStream(tempDll, FileMode.Create, FileAccess.Write, FileShare.None))
                    {
                        stream.CopyTo(fs);
                    }
                    try
                    {
                        if (File.Exists(targetDll)) File.Delete(targetDll);
                        File.Move(tempDll, targetDll);
                    }
                    catch
                    {
                        try { if (File.Exists(tempDll)) File.Delete(tempDll); } catch { }
                    }
                }

                CoreWebView2Environment.SetLoaderDllFolderPath(nativeDir);
            }
            catch { }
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

                _splash.SetDockTargetProvider(
                    () => _mainForm.GetCenteredMainBounds(),
                    () => _mainForm.GetHeaderLogoTargetScreenRect()
                );

                _mainForm.AppReady += () => _splash.NotifyAppReady();
                _mainForm.StartupFailed += () => _splash.SafeClose();
                _splash.ReadyToRevealMain += (fastSkip) =>
                {
                    _mainForm.RevealWithFade(fastSkip ? 160 : 380);
                    if (fastSkip)
                    {
                        _splash.BeginFadeOut();
                    }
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
