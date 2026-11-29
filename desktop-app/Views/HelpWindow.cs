using System.Windows;
using System.Windows.Input;

namespace LabTools.Views
{
    public partial class HelpWindow : Wpf.Ui.Controls.FluentWindow
    {
        public HelpWindow()
        {
            InitializeComponent();
            var portrait = LabEngine.LoadEmbeddedPortrait();
            if (portrait != null)
            {
                ImgCreatorPortrait.Source = portrait;
            }
        }

        private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (e.LeftButton == MouseButtonState.Pressed) DragMove();
        }

        private void BtnClose_Click(object sender, RoutedEventArgs e) => Close();
    }
}
