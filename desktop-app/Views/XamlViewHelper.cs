using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;

namespace LabTools.Views
{
    internal static class XamlViewHelper
    {
        public static void ConfigureFluentWindow(
            Wpf.Ui.Controls.FluentWindow win,
            string title,
            double width,
            double height,
            ResizeMode resizeMode = ResizeMode.CanMinimize,
            WindowStartupLocation startupLocation = WindowStartupLocation.CenterScreen)
        {
            win.Title = title;
            win.Width = width;
            win.Height = height;
            win.ResizeMode = resizeMode;
            win.WindowStartupLocation = startupLocation;
            win.ExtendsContentIntoTitleBar = true;
            win.WindowBackdropType = Wpf.Ui.Controls.WindowBackdropType.Mica;
            win.WindowCornerPreference = Wpf.Ui.Controls.WindowCornerPreference.Round;
            win.UseLayoutRounding = true;
            win.SnapsToDevicePixels = true;
            TextOptions.SetTextFormattingMode(win, TextFormattingMode.Display);
            TextOptions.SetTextRenderingMode(win, TextRenderingMode.ClearType);
            win.SetResourceReference(Control.FontFamilyProperty, "LabFontBody");
        }

        public static FrameworkElement LoadRoot(string xaml)
        {
            return (FrameworkElement)XamlReader.Parse(xaml);
        }

        public static T Require<T>(FrameworkElement root, string name) where T : class
        {
            if (root.FindName(name) is T found)
                return found;
            throw new InvalidOperationException($"UI element '{name}' of type {typeof(T).Name} was not found.");
        }
    }
}
