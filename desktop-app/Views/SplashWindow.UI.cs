using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace LabTools.Views
{
    public partial class SplashWindow
    {
        private Grid RootGrid = null!;
        private ScaleTransform RootScale = null!;
        private StackPanel Stage1Panel = null!;
        private ScaleTransform Stage1Scale = null!;
        private StackPanel Stage2Panel = null!;
        private ScaleTransform Stage2Scale = null!;
        private Border ProgressFill = null!;

        private void InitializeComponent()
        {
            Title = "LabTools v4.0";
            Width = 500;
            Height = 310;
            WindowStyle = WindowStyle.None;
            AllowsTransparency = true;
            Background = Brushes.Transparent;
            WindowStartupLocation = WindowStartupLocation.CenterScreen;
            Topmost = true;
            ShowInTaskbar = false;
            ResizeMode = ResizeMode.NoResize;
            UseLayoutRounding = true;
            SnapsToDevicePixels = true;
            TextOptions.SetTextFormattingMode(this, TextFormattingMode.Display);
            TextOptions.SetTextRenderingMode(this, TextRenderingMode.ClearType);
            Cursor = System.Windows.Input.Cursors.Hand;

            MouseLeftButtonDown += Window_MouseLeftButtonDown;
            KeyDown += Window_KeyDown;

            var root = XamlViewHelper.LoadRoot(SplashXaml);
            Content = root;

            RootGrid = (Grid)root;
            RootScale = new ScaleTransform(0.96, 0.96);
            RootGrid.RenderTransformOrigin = new Point(0.5, 0.5);
            RootGrid.RenderTransform = RootScale;

            Stage1Panel = XamlViewHelper.Require<StackPanel>(root, "Stage1Panel");
            Stage1Scale = new ScaleTransform(1.0, 1.0);
            Stage1Panel.RenderTransformOrigin = new Point(0.5, 0.5);
            Stage1Panel.RenderTransform = Stage1Scale;

            Stage2Panel = XamlViewHelper.Require<StackPanel>(root, "Stage2Panel");
            Stage2Scale = new ScaleTransform(0.90, 0.90);
            Stage2Panel.RenderTransformOrigin = new Point(0.5, 0.5);
            Stage2Panel.RenderTransform = Stage2Scale;

            ProgressFill = XamlViewHelper.Require<Border>(root, "ProgressFill");
        }

        private const string SplashXaml = @"
<Grid xmlns=""http://schemas.microsoft.com/winfx/2006/xaml/presentation""
      xmlns:x=""http://schemas.microsoft.com/winfx/2006/xaml""
      x:Name=""RootGrid""
      Margin=""16""
      Opacity=""0""
      UseLayoutRounding=""True""
      SnapsToDevicePixels=""True"">
  <!-- 5-Stop Rainbow Rim Outer Card -->
  <Border CornerRadius=""18"" Padding=""1.5"">
    <Border.Effect>
      <DropShadowEffect Color=""#000000"" BlurRadius=""26"" ShadowDepth=""6"" Opacity=""0.55""/>
    </Border.Effect>
    <Border.Background>
      <LinearGradientBrush StartPoint=""0,0"" EndPoint=""1,1"">
        <GradientStop Color=""#EF4444"" Offset=""0.00""/>
        <GradientStop Color=""#F59E0B"" Offset=""0.25""/>
        <GradientStop Color=""#22C55E"" Offset=""0.50""/>
        <GradientStop Color=""#38BDF8"" Offset=""0.75""/>
        <GradientStop Color=""#A855F7"" Offset=""1.00""/>
      </LinearGradientBrush>
    </Border.Background>

    <!-- Obsidian Inner Card -->
    <Border CornerRadius=""16.5"" Background=""#FF0D0F14"" Padding=""34,26"">
      <Grid>
        <Grid.RowDefinitions>
          <RowDefinition Height=""*""/>
          <RowDefinition Height=""Auto""/>
        </Grid.RowDefinitions>

        <!-- STAGE 1: pixels 6-color emblem + LAB TECHNICIAN + Created by Gil / Inspired by Hassan / MTP -->
        <StackPanel x:Name=""Stage1Panel"" Grid.Row=""0"" VerticalAlignment=""Center"" HorizontalAlignment=""Center"" Opacity=""1"">
          <TextBlock Text=""pixels"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""46"" FontWeight=""Bold"" Foreground=""#FFF8FAFC"" HorizontalAlignment=""Center"" Margin=""0,-6,0,6""/>
          <UniformGrid Columns=""6"" Width=""188"" Height=""7"" Margin=""0,0,0,9"">
            <Border Background=""#EF4444"" CornerRadius=""3,0,0,3""/>
            <Border Background=""#F59E0B""/>
            <Border Background=""#22C55E""/>
            <Border Background=""#06B6D4""/>
            <Border Background=""#3B82F6""/>
            <Border Background=""#A855F7"" CornerRadius=""0,3,3,0""/>
          </UniformGrid>
          <TextBlock Text=""LAB TECHNICIAN"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""12"" FontWeight=""Bold"" Foreground=""#FF94A3B8"" HorizontalAlignment=""Center"" Margin=""0,0,0,12""/>
          <TextBlock Text=""Created by Gil"" FontFamily=""{DynamicResource LabFontBody}"" FontSize=""12.5"" FontWeight=""SemiBold"" Foreground=""#FFE2E8F0"" HorizontalAlignment=""Center""/>
          <TextBlock Text=""Inspired by Hassan / MTP"" FontFamily=""{DynamicResource LabFontBody}"" FontSize=""11"" Foreground=""#FF64748B"" HorizontalAlignment=""Center"" Margin=""0,2,0,0""/>
        </StackPanel>

        <!-- STAGE 2: Lt Monogram + Lab Tools + LABTECH ORDER PRINTING SYSTEM -->
        <StackPanel x:Name=""Stage2Panel"" Grid.Row=""0"" VerticalAlignment=""Center"" HorizontalAlignment=""Center"" Opacity=""0"">
          <Border Width=""60"" Height=""60"" CornerRadius=""16"" HorizontalAlignment=""Center"" Margin=""0,0,0,10"" BorderThickness=""1.2"" BorderBrush=""#5538BDF8"">
            <Border.Background>
              <LinearGradientBrush StartPoint=""0,0"" EndPoint=""1,1"">
                <GradientStop Color=""#FF1D4ED8"" Offset=""0""/>
                <GradientStop Color=""#FF0F766E"" Offset=""1""/>
              </LinearGradientBrush>
            </Border.Background>
            <TextBlock Text=""Lt"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""28"" FontWeight=""Bold"" Foreground=""White"" HorizontalAlignment=""Center"" VerticalAlignment=""Center""/>
          </Border>
          <TextBlock Text=""Lab Tools"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""26"" FontWeight=""Bold"" Foreground=""#FFF8FAFC"" HorizontalAlignment=""Center""/>
          <TextBlock Text=""LABTECH ORDER PRINTING SYSTEM"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10.5"" FontWeight=""Bold"" Foreground=""#FF38BDF8"" HorizontalAlignment=""Center"" Margin=""0,4,0,0""/>
        </StackPanel>

        <!-- Continuous Rainbow Loading Bar -->
        <StackPanel Grid.Row=""1"" Margin=""0,14,0,0"">
          <Grid Margin=""0,0,0,6"">
            <TextBlock Text=""LOADING WORKFLOW MODULES..."" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""9.5"" FontWeight=""SemiBold"" Foreground=""#FF94A3B8"" HorizontalAlignment=""Left""/>
            <TextBlock Text=""v4.0"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""9.5"" FontWeight=""Bold"" Foreground=""#FF38BDF8"" HorizontalAlignment=""Right""/>
          </Grid>
          <Border Width=""380"" Height=""5"" CornerRadius=""2.5"" Background=""#22FFFFFF"" HorizontalAlignment=""Center"" ClipToBounds=""True"">
            <Border x:Name=""ProgressFill"" Width=""0"" Height=""5"" CornerRadius=""2.5"" HorizontalAlignment=""Left"">
              <Border.Background>
                <LinearGradientBrush StartPoint=""0,0"" EndPoint=""1,0"">
                  <GradientStop Color=""#EF4444"" Offset=""0.00""/>
                  <GradientStop Color=""#F59E0B"" Offset=""0.25""/>
                  <GradientStop Color=""#22C55E"" Offset=""0.50""/>
                  <GradientStop Color=""#38BDF8"" Offset=""0.75""/>
                  <GradientStop Color=""#A855F7"" Offset=""1.00""/>
                </LinearGradientBrush>
              </Border.Background>
            </Border>
          </Border>
        </StackPanel>
      </Grid>
    </Border>
  </Border>
</Grid>";
    }
}
