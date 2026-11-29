using System;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media.Animation;

namespace LabTools.Views
{
    public partial class SplashWindow : Window
    {
        private bool _closing;

        public SplashWindow()
        {
            InitializeComponent();
            Loaded += SplashWindow_Loaded;
        }

        private void SplashWindow_Loaded(object sender, RoutedEventArgs e)
        {
            var sb = new Storyboard();

            // Fade & gentle scale in (0 -> 180 ms)
            var fadeIn = new DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(180)) { BeginTime = TimeSpan.Zero };
            Storyboard.SetTarget(fadeIn, RootGrid);
            Storyboard.SetTargetProperty(fadeIn, new PropertyPath(OpacityProperty));
            sb.Children.Add(fadeIn);

            var scaleInX = new DoubleAnimation(0.96, 1.0, TimeSpan.FromMilliseconds(220))
            {
                BeginTime = TimeSpan.Zero,
                EasingFunction = new CubicEase { EasingMode = EasingMode.EaseOut }
            };
            Storyboard.SetTarget(scaleInX, RootGrid);
            Storyboard.SetTargetProperty(scaleInX, new PropertyPath("(UIElement.RenderTransform).(ScaleTransform.ScaleX)"));
            sb.Children.Add(scaleInX);

            var scaleInY = new DoubleAnimation(0.96, 1.0, TimeSpan.FromMilliseconds(220))
            {
                BeginTime = TimeSpan.Zero,
                EasingFunction = new CubicEase { EasingMode = EasingMode.EaseOut }
            };
            Storyboard.SetTarget(scaleInY, RootGrid);
            Storyboard.SetTargetProperty(scaleInY, new PropertyPath("(UIElement.RenderTransform).(ScaleTransform.ScaleY)"));
            sb.Children.Add(scaleInY);

            // Continuous rainbow progress bar (0 -> 380px over 1480 ms)
            var barAnim = new DoubleAnimation(0, 380, TimeSpan.FromMilliseconds(1480))
            {
                BeginTime = TimeSpan.FromMilliseconds(40),
                EasingFunction = new QuadraticEase { EasingMode = EasingMode.EaseInOut }
            };
            Storyboard.SetTarget(barAnim, ProgressFill);
            Storyboard.SetTargetProperty(barAnim, new PropertyPath(WidthProperty));
            sb.Children.Add(barAnim);

            // Stage 1 out at 720 ms
            var s1Out = new DoubleAnimation(1, 0, TimeSpan.FromMilliseconds(200)) { BeginTime = TimeSpan.FromMilliseconds(720) };
            Storyboard.SetTarget(s1Out, Stage1Panel);
            Storyboard.SetTargetProperty(s1Out, new PropertyPath(OpacityProperty));
            sb.Children.Add(s1Out);

            var s1ScaleX = new DoubleAnimation(1.0, 0.92, TimeSpan.FromMilliseconds(200)) { BeginTime = TimeSpan.FromMilliseconds(720) };
            Storyboard.SetTarget(s1ScaleX, Stage1Panel);
            Storyboard.SetTargetProperty(s1ScaleX, new PropertyPath("(UIElement.RenderTransform).(ScaleTransform.ScaleX)"));
            sb.Children.Add(s1ScaleX);

            var s1ScaleY = new DoubleAnimation(1.0, 0.92, TimeSpan.FromMilliseconds(200)) { BeginTime = TimeSpan.FromMilliseconds(720) };
            Storyboard.SetTarget(s1ScaleY, Stage1Panel);
            Storyboard.SetTargetProperty(s1ScaleY, new PropertyPath("(UIElement.RenderTransform).(ScaleTransform.ScaleY)"));
            sb.Children.Add(s1ScaleY);

            // Stage 2 in at 780 ms
            var s2In = new DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(240)) { BeginTime = TimeSpan.FromMilliseconds(780) };
            Storyboard.SetTarget(s2In, Stage2Panel);
            Storyboard.SetTargetProperty(s2In, new PropertyPath(OpacityProperty));
            sb.Children.Add(s2In);

            var s2ScaleX = new DoubleAnimation(0.90, 1.0, TimeSpan.FromMilliseconds(260))
            {
                BeginTime = TimeSpan.FromMilliseconds(780),
                EasingFunction = new CubicEase { EasingMode = EasingMode.EaseOut }
            };
            Storyboard.SetTarget(s2ScaleX, Stage2Panel);
            Storyboard.SetTargetProperty(s2ScaleX, new PropertyPath("(UIElement.RenderTransform).(ScaleTransform.ScaleX)"));
            sb.Children.Add(s2ScaleX);

            var s2ScaleY = new DoubleAnimation(0.90, 1.0, TimeSpan.FromMilliseconds(260))
            {
                BeginTime = TimeSpan.FromMilliseconds(780),
                EasingFunction = new CubicEase { EasingMode = EasingMode.EaseOut }
            };
            Storyboard.SetTarget(s2ScaleY, Stage2Panel);
            Storyboard.SetTargetProperty(s2ScaleY, new PropertyPath("(UIElement.RenderTransform).(ScaleTransform.ScaleY)"));
            sb.Children.Add(s2ScaleY);

            // Smooth fade-out at 1440 -> 1600 ms
            var fadeOut = new DoubleAnimation(1, 0, TimeSpan.FromMilliseconds(160)) { BeginTime = TimeSpan.FromMilliseconds(1440) };
            Storyboard.SetTarget(fadeOut, RootGrid);
            Storyboard.SetTargetProperty(fadeOut, new PropertyPath(OpacityProperty));
            sb.Children.Add(fadeOut);

            sb.Completed += (s, args) => CloseSafely();
            sb.Begin();
        }

        private void CloseSafely()
        {
            if (_closing) return;
            _closing = true;
            try { Close(); } catch { }
        }

        private void Window_MouseLeftButtonDown(object sender, MouseButtonEventArgs e) => CloseSafely();

        private void Window_KeyDown(object sender, KeyEventArgs e)
        {
            if (e.Key == Key.Escape || e.Key == Key.Space || e.Key == Key.Enter)
                CloseSafely();
        }
    }
}
