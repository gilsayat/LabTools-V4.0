using System.Windows;
using System.Windows.Input;
using System.Windows.Media;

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
                PortraitCircle.Fill = new ImageBrush(portrait)
                {
                    Stretch = Stretch.UniformToFill,
                    AlignmentX = AlignmentX.Center,
                    AlignmentY = AlignmentY.Top
                };
            }
        }

        private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (e.LeftButton == MouseButtonState.Pressed) DragMove();
        }

        private void BtnClose_Click(object sender, RoutedEventArgs e) => Close();
    }
}
