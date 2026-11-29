using System.Windows;
using System.Windows.Controls;

namespace LabTools.Views
{
    public partial class BorderAdjustWindow
    {
        private TextBlock TxtTitle = null!;
        private TextBlock TxtInstructions = null!;
        private Border CanvasHost = null!;
        private Image ImgCompositePreview = null!;
        private Slider SldZoom = null!;
        private TextBlock TxtZoomPct = null!;

        private void InitializeComponent()
        {
            XamlViewHelper.ConfigureFluentWindow(this, "Border Adjust Studio", 840, 680, ResizeMode.CanMinimize, WindowStartupLocation.CenterOwner);
            var root = XamlViewHelper.LoadRoot(BorderAdjustXaml);
            Content = root;

            TxtTitle = XamlViewHelper.Require<TextBlock>(root, "TxtTitle");
            TxtInstructions = XamlViewHelper.Require<TextBlock>(root, "TxtInstructions");
            CanvasHost = XamlViewHelper.Require<Border>(root, "CanvasHost");
            ImgCompositePreview = XamlViewHelper.Require<Image>(root, "ImgCompositePreview");
            SldZoom = XamlViewHelper.Require<Slider>(root, "SldZoom");
            TxtZoomPct = XamlViewHelper.Require<TextBlock>(root, "TxtZoomPct");

            XamlViewHelper.Require<Grid>(root, "TitleBarGrid").MouseLeftButtonDown += TitleBar_MouseLeftButtonDown;
            XamlViewHelper.Require<Button>(root, "BtnCloseTop").Click += BtnCancel_Click;
            CanvasHost.SizeChanged += CanvasHost_SizeChanged;
            CanvasHost.MouseLeftButtonDown += CanvasHost_MouseLeftButtonDown;
            CanvasHost.MouseLeftButtonUp += CanvasHost_MouseLeftButtonUp;
            CanvasHost.MouseMove += CanvasHost_MouseMove;
            CanvasHost.MouseWheel += CanvasHost_MouseWheel;
            SldZoom.ValueChanged += SldZoom_ValueChanged;
            XamlViewHelper.Require<Button>(root, "BtnCancel").Click += BtnCancel_Click;
            XamlViewHelper.Require<Button>(root, "BtnApply").Click += BtnApply_Click;
        }

        private const string BorderAdjustXaml = @"
<Grid xmlns=""http://schemas.microsoft.com/winfx/2006/xaml/presentation""
      xmlns:x=""http://schemas.microsoft.com/winfx/2006/xaml""
      Background=""{DynamicResource LabCanvasBrush}""
      UseLayoutRounding=""True""
      SnapsToDevicePixels=""True"">
  <Grid.RowDefinitions>
    <RowDefinition Height=""42""/>
    <RowDefinition Height=""Auto""/>
    <RowDefinition Height=""*""/>
    <RowDefinition Height=""Auto""/>
  </Grid.RowDefinitions>

  <Grid x:Name=""TitleBarGrid"" Grid.Row=""0"" Background=""{DynamicResource LabTitleBarBrush}"">
    <Border BorderBrush=""{DynamicResource LabHairlineBrush}"" BorderThickness=""0,0,0,1"" IsHitTestVisible=""False""/>
    <TextBlock x:Name=""TxtTitle"" Text=""Border Adjust Studio"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""13.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" VerticalAlignment=""Center"" Margin=""16,0""/>
    <Button x:Name=""BtnCloseTop"" Style=""{DynamicResource ChromeCloseButtonStyle}"" HorizontalAlignment=""Right"" Margin=""0,0,6,0"">
      <Path Data=""{DynamicResource IconClose}"" Stroke=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=Button}}"" StrokeThickness=""1.6"" Width=""10"" Height=""10"" Stretch=""Uniform""/>
    </Button>
  </Grid>

  <TextBlock x:Name=""TxtInstructions"" Grid.Row=""1"" Text=""Scroll Mouse Wheel to Zoom • Click &amp; Drag to Move"" FontSize=""12"" FontWeight=""SemiBold"" Foreground=""{DynamicResource LabTextSecondaryBrush}"" HorizontalAlignment=""Center"" Margin=""0,10,0,6""/>

  <Border x:Name=""CanvasHost"" Grid.Row=""2"" Margin=""16,4"" Background=""#FF0B0C10"" BorderBrush=""{DynamicResource LabCardBorderBrush}"" BorderThickness=""1"" CornerRadius=""12"" ClipToBounds=""True"" Cursor=""SizeAll"">
    <Image x:Name=""ImgCompositePreview"" Stretch=""Fill""/>
  </Border>

  <Grid Grid.Row=""3"" Margin=""16,10,16,14"">
    <StackPanel Orientation=""Horizontal"" VerticalAlignment=""Center"" HorizontalAlignment=""Left"">
      <TextBlock Text=""Zoom:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,8,0""/>
      <Slider x:Name=""SldZoom"" Width=""220"" Minimum=""20"" Maximum=""300"" Value=""100"" VerticalAlignment=""Center""/>
      <TextBlock x:Name=""TxtZoomPct"" Text=""100%"" FontFamily=""{DynamicResource LabFontMono}"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" VerticalAlignment=""Center"" Margin=""10,0,0,0""/>
    </StackPanel>

    <StackPanel Orientation=""Horizontal"" HorizontalAlignment=""Right"">
      <Button x:Name=""BtnCancel"" Content=""Cancel"" Width=""96"" Height=""34"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" Margin=""0,0,8,0""/>
      <Button x:Name=""BtnApply"" Content=""Apply &amp; Flatten"" Width=""140"" Height=""34"" Style=""{DynamicResource PrimaryTealButtonStyle}""/>
    </StackPanel>
  </Grid>
</Grid>";
    }
}
