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
                Application.Run(new LabWebViewForm());
            }
            finally
            {
                try { _singleInstanceMutex.ReleaseMutex(); } catch { }
                _singleInstanceMutex.Dispose();
            }
        }
    }
}
