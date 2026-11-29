using System.Windows;
using System.Windows.Markup;

namespace LabTools.Themes
{
    public static class FluentTokens
    {
        public static ResourceDictionary LoadDictionary()
        {
            return (ResourceDictionary)XamlReader.Parse(TokensXaml);
        }

        private const string TokensXaml = @"
<ResourceDictionary xmlns=""http://schemas.microsoft.com/winfx/2006/xaml/presentation""
                    xmlns:x=""http://schemas.microsoft.com/winfx/2006/xaml"">

  <!-- TYPOGRAPHY TOKENS (Segoe UI Variable + Cascadia Mono) -->
  <FontFamily x:Key=""LabFontBody"">Segoe UI Variable Text, Segoe UI</FontFamily>
  <FontFamily x:Key=""LabFontDisplay"">Segoe UI Variable Display, Segoe UI</FontFamily>
  <FontFamily x:Key=""LabFontMono"">Cascadia Mono, Consolas</FontFamily>

  <!-- SEMANTIC THEME BRUSHES (Updated dynamically by App.ApplyLabTheme) -->
  <SolidColorBrush x:Key=""LabCanvasBrush"" Color=""#CC1E2025""/>
  <SolidColorBrush x:Key=""LabTitleBarBrush"" Color=""#D8191B20""/>
  <SolidColorBrush x:Key=""LabCardBrush"" Color=""#E6282B32""/>
  <SolidColorBrush x:Key=""LabCardBorderBrush"" Color=""#40FFFFFF""/>
  <SolidColorBrush x:Key=""LabHairlineBrush"" Color=""#24FFFFFF""/>
  <SolidColorBrush x:Key=""LabInputBgBrush"" Color=""#F01E2026""/>
  <SolidColorBrush x:Key=""LabInputBorderBrush"" Color=""#3CFFFFFF""/>
  <SolidColorBrush x:Key=""LabSecondaryBtnBrush"" Color=""#343842""/>
  <SolidColorBrush x:Key=""LabSecondaryBtnBorderBrush"" Color=""#4C5261""/>
  <SolidColorBrush x:Key=""LabTextPrimaryBrush"" Color=""#F4F6FA""/>
  <SolidColorBrush x:Key=""LabTextSecondaryBrush"" Color=""#A3AAB8""/>
  <SolidColorBrush x:Key=""LabTextMutedBrush"" Color=""#7D8595""/>
  <SolidColorBrush x:Key=""LabAccentHeaderBrush"" Color=""#73DAFF""/>
  <SolidColorBrush x:Key=""LabAccentBlueBrush"" Color=""#1884F7""/>
  <SolidColorBrush x:Key=""LabAccentTealBrush"" Color=""#0F9D8A""/>
  <SolidColorBrush x:Key=""LabStatusGreenBrush"" Color=""#3DD67B""/>
  <SolidColorBrush x:Key=""LabStatusRedBrush"" Color=""#F25F5C""/>
  <SolidColorBrush x:Key=""LabStatusAmberBrush"" Color=""#F5B82E""/>
  <SolidColorBrush x:Key=""LabStatusBarBrush"" Color=""#DC17191E""/>
  <SolidColorBrush x:Key=""LabPreviewBgBrush"" Color=""#FF111318""/>
  <SolidColorBrush x:Key=""LabListItemHoverBrush"" Color=""#241884F7""/>
  <SolidColorBrush x:Key=""LabListItemSelectedBrush"" Color=""#381884F7""/>
  <SolidColorBrush x:Key=""LabSummaryBgBrush"" Color=""#CC21242B""/>

  <!-- Subtle Card Drop Shadow -->
  <DropShadowEffect x:Key=""LabCardShadow""
                    Color=""#000000""
                    BlurRadius=""16""
                    ShadowDepth=""3""
                    Direction=""270""
                    Opacity=""0.18""/>

  <!-- CRISP VECTOR PATH GEOMETRIES (Zero PNG Icons) -->
  <Geometry x:Key=""IconSearch"">M10,2 A8,8 0 1,0 10,18 A8,8 0 1,0 10,2 Z M16,16 L21,21</Geometry>
  <Geometry x:Key=""IconClear"">M6,6 L18,18 M18,6 L6,18</Geometry>
  <Geometry x:Key=""IconFolder"">M3,6 C3,4.9 3.9,4 5,4 L9.5,4 L11.5,6.5 L19,6.5 C20.1,6.5 21,7.4 21,8.5 L21,18 C21,19.1 20.1,20 19,20 L5,20 C3.9,20 3,19.1 3,18 Z</Geometry>
  <Geometry x:Key=""IconImport"">M4,4 L14,4 L19,9 L19,20 L4,20 Z M14,4 L14,9 L19,9 M8,13 L15,13 M8,16.5 L13,16.5</Geometry>
  <Geometry x:Key=""IconOrders"">M5,4 L19,4 L19,20 L5,20 Z M8,8 L16,8 M8,12 L16,12 M8,16 L13,16</Geometry>
  <Geometry x:Key=""IconPrint"">M6,9 L6,3 L18,3 L18,9 M6,18 L4,18 C2.9,18 2,17.1 2,16 L2,11 C2,9.9 2.9,9 4,9 L20,9 C21.1,9 22,9.9 22,11 L22,16 C22,17.1 21.1,18 20,18 L18,18 M6,14 L18,14 L18,21 L6,21 Z</Geometry>
  <Geometry x:Key=""IconUsb"">M12,3 L12,17 M9,6 L12,3 L15,6 M8,11 L8,13 C8,14.1 8.9,15 10,15 L12,15 M16,9 L16,12 C16,13.1 15.1,14 14,14 L12,14 M10,19 A2,2 0 1,0 14,19 A2,2 0 1,0 10,19 Z</Geometry>
  <Geometry x:Key=""IconDownload"">M12,3 L12,15 M7,10 L12,15 L17,10 M4,19 L20,19</Geometry>
  <Geometry x:Key=""IconCanvas"">M3,5 C3,3.9 3.9,3 5,3 L19,3 C20.1,3 21,3.9 21,5 L21,19 C21,20.1 20.1,21 19,21 L5,21 C3.9,21 3,20.1 3,19 Z M6,16 L10,11 L13,14.5 L15.5,12 L18,16 Z</Geometry>
  <Geometry x:Key=""IconHistory"">M12,4 A8,8 0 1,1 4.5,9.5 M4,4 L4,9.5 L9.5,9.5 M12,8 L12,12.5 L15.5,14</Geometry>
  <Geometry x:Key=""IconSettings"">M12,8.5 A3.5,3.5 0 1,0 12,15.5 A3.5,3.5 0 1,0 12,8.5 Z M12,2 L12,5 M12,19 L12,22 M4.9,4.9 L7,7 M17,17 L19.1,19.1 M2,12 L5,12 M19,12 L22,12 M4.9,19.1 L7,17 M17,7 L19.1,4.9</Geometry>
  <Geometry x:Key=""IconHelp"">M12,2 A10,10 0 1,0 12,22 A10,10 0 1,0 12,2 Z M9.5,9 C9.5,7.5 10.6,6.5 12,6.5 C13.5,6.5 14.5,7.5 14.5,8.8 C14.5,10 13.5,10.8 12.4,11.4 C12,11.7 12,12.2 12,13 M12,16.8 L12,17.2</Geometry>
  <Geometry x:Key=""IconSun"">M12,7 A5,5 0 1,0 12,17 A5,5 0 1,0 12,7 Z M12,2 L12,4 M12,20 L12,22 M4.2,4.2 L5.6,5.6 M18.4,18.4 L19.8,19.8 M2,12 L4,12 M20,12 L22,12 M4.2,19.8 L5.6,18.4 M18.4,5.6 L19.8,4.2</Geometry>
  <Geometry x:Key=""IconMoon"">M19,14.5 A7.5,7.5 0 1,1 9.5,5 A6,6 0 0,0 19,14.5 Z</Geometry>
  <Geometry x:Key=""IconMinimize"">M4,12 L20,12</Geometry>
  <Geometry x:Key=""IconClose"">M5,5 L19,19 M19,5 L5,19</Geometry>
  <Geometry x:Key=""IconSync"">M4,12 A8,8 0 0,1 18.5,7.5 M20,4 L20,8.5 L15.5,8.5 M20,12 A8,8 0 0,1 5.5,16.5 M4,20 L4,15.5 L8.5,15.5</Geometry>

  <!-- MODERN CARD SURFACE STYLE (CornerRadius=12, 1px Hairline Border, Shadow) -->
  <Style x:Key=""FluentCardStyle"" TargetType=""Border"">
    <Setter Property=""Background"" Value=""{DynamicResource LabCardBrush}""/>
    <Setter Property=""BorderBrush"" Value=""{DynamicResource LabCardBorderBrush}""/>
    <Setter Property=""BorderThickness"" Value=""1""/>
    <Setter Property=""CornerRadius"" Value=""12""/>
    <Setter Property=""Padding"" Value=""12,10""/>
    <Setter Property=""SnapsToDevicePixels"" Value=""True""/>
    <Setter Property=""UseLayoutRounding"" Value=""True""/>
    <Setter Property=""Effect"" Value=""{DynamicResource LabCardShadow}""/>
  </Style>

  <Style x:Key=""CardHeaderTextStyle"" TargetType=""TextBlock"">
    <Setter Property=""FontFamily"" Value=""{DynamicResource LabFontDisplay}""/>
    <Setter Property=""FontSize"" Value=""11""/>
    <Setter Property=""FontWeight"" Value=""Bold""/>
    <Setter Property=""Foreground"" Value=""{DynamicResource LabAccentHeaderBrush}""/>
    <Setter Property=""Margin"" Value=""0,0,0,7""/>
  </Style>

  <Style x:Key=""FieldLabelStyle"" TargetType=""TextBlock"">
    <Setter Property=""FontFamily"" Value=""{DynamicResource LabFontBody}""/>
    <Setter Property=""FontSize"" Value=""11.5""/>
    <Setter Property=""FontWeight"" Value=""SemiBold""/>
    <Setter Property=""Foreground"" Value=""{DynamicResource LabTextSecondaryBrush}""/>
    <Setter Property=""VerticalAlignment"" Value=""Center""/>
  </Style>

  <!-- FLUID COLOR-ANIMATED BUTTON STYLES -->
  <Style x:Key=""PrimaryBlueButtonStyle"" TargetType=""Button"">
    <Setter Property=""Foreground"" Value=""White""/>
    <Setter Property=""FontFamily"" Value=""{DynamicResource LabFontBody}""/>
    <Setter Property=""FontSize"" Value=""12""/>
    <Setter Property=""FontWeight"" Value=""SemiBold""/>
    <Setter Property=""Padding"" Value=""12,0""/>
    <Setter Property=""Cursor"" Value=""Hand""/>
    <Setter Property=""SnapsToDevicePixels"" Value=""True""/>
    <Setter Property=""Template"">
      <Setter.Value>
        <ControlTemplate TargetType=""Button"">
          <Border x:Name=""Bd"" CornerRadius=""8"" BorderThickness=""1"" Padding=""{TemplateBinding Padding}"">
            <Border.Background>
              <SolidColorBrush Color=""#1884F7""/>
            </Border.Background>
            <Border.BorderBrush>
              <SolidColorBrush Color=""#40FFFFFF""/>
            </Border.BorderBrush>
            <ContentPresenter HorizontalAlignment=""Center"" VerticalAlignment=""Center"" RecognizesAccessKey=""True""/>
          </Border>
          <ControlTemplate.Triggers>
            <Trigger Property=""IsMouseOver"" Value=""True"">
              <Trigger.EnterActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#2E96FF"" Duration=""0:0:0.14""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.EnterActions>
              <Trigger.ExitActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#1884F7"" Duration=""0:0:0.16""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.ExitActions>
            </Trigger>
            <Trigger Property=""IsPressed"" Value=""True"">
              <Trigger.EnterActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#0E6AD4"" Duration=""0:0:0.07""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.EnterActions>
              <Trigger.ExitActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#1884F7"" Duration=""0:0:0.12""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.ExitActions>
            </Trigger>
            <Trigger Property=""IsEnabled"" Value=""False"">
              <Setter TargetName=""Bd"" Property=""Opacity"" Value=""0.45""/>
            </Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value>
    </Setter>
  </Style>

  <Style x:Key=""PrimaryTealButtonStyle"" TargetType=""Button"">
    <Setter Property=""Foreground"" Value=""White""/>
    <Setter Property=""FontFamily"" Value=""{DynamicResource LabFontBody}""/>
    <Setter Property=""FontSize"" Value=""12""/>
    <Setter Property=""FontWeight"" Value=""SemiBold""/>
    <Setter Property=""Padding"" Value=""12,0""/>
    <Setter Property=""Cursor"" Value=""Hand""/>
    <Setter Property=""SnapsToDevicePixels"" Value=""True""/>
    <Setter Property=""Template"">
      <Setter.Value>
        <ControlTemplate TargetType=""Button"">
          <Border x:Name=""Bd"" CornerRadius=""8"" BorderThickness=""1"" Padding=""{TemplateBinding Padding}"">
            <Border.Background>
              <SolidColorBrush Color=""#0F9D8A""/>
            </Border.Background>
            <Border.BorderBrush>
              <SolidColorBrush Color=""#38FFFFFF""/>
            </Border.BorderBrush>
            <ContentPresenter HorizontalAlignment=""Center"" VerticalAlignment=""Center"" RecognizesAccessKey=""True""/>
          </Border>
          <ControlTemplate.Triggers>
            <Trigger Property=""IsMouseOver"" Value=""True"">
              <Trigger.EnterActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#15B8A2"" Duration=""0:0:0.14""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.EnterActions>
              <Trigger.ExitActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#0F9D8A"" Duration=""0:0:0.16""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.ExitActions>
            </Trigger>
            <Trigger Property=""IsPressed"" Value=""True"">
              <Trigger.EnterActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#0B7D6E"" Duration=""0:0:0.07""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.EnterActions>
              <Trigger.ExitActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#0F9D8A"" Duration=""0:0:0.12""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.ExitActions>
            </Trigger>
            <Trigger Property=""IsEnabled"" Value=""False"">
              <Setter TargetName=""Bd"" Property=""Opacity"" Value=""0.45""/>
            </Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value>
    </Setter>
  </Style>

  <Style x:Key=""DangerFluentButtonStyle"" TargetType=""Button"">
    <Setter Property=""Foreground"" Value=""White""/>
    <Setter Property=""FontFamily"" Value=""{DynamicResource LabFontBody}""/>
    <Setter Property=""FontSize"" Value=""12""/>
    <Setter Property=""FontWeight"" Value=""SemiBold""/>
    <Setter Property=""Padding"" Value=""12,0""/>
    <Setter Property=""Cursor"" Value=""Hand""/>
    <Setter Property=""SnapsToDevicePixels"" Value=""True""/>
    <Setter Property=""Template"">
      <Setter.Value>
        <ControlTemplate TargetType=""Button"">
          <Border x:Name=""Bd"" CornerRadius=""8"" BorderThickness=""1"" Padding=""{TemplateBinding Padding}"">
            <Border.Background>
              <SolidColorBrush Color=""#C63D3D""/>
            </Border.Background>
            <Border.BorderBrush>
              <SolidColorBrush Color=""#30FFFFFF""/>
            </Border.BorderBrush>
            <ContentPresenter HorizontalAlignment=""Center"" VerticalAlignment=""Center"" RecognizesAccessKey=""True""/>
          </Border>
          <ControlTemplate.Triggers>
            <Trigger Property=""IsMouseOver"" Value=""True"">
              <Trigger.EnterActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#DE4B4B"" Duration=""0:0:0.14""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.EnterActions>
              <Trigger.ExitActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#C63D3D"" Duration=""0:0:0.16""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.ExitActions>
            </Trigger>
            <Trigger Property=""IsEnabled"" Value=""False"">
              <Setter TargetName=""Bd"" Property=""Opacity"" Value=""0.45""/>
            </Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value>
    </Setter>
  </Style>

  <Style x:Key=""SecondaryFluentButtonStyle"" TargetType=""Button"">
    <Setter Property=""Foreground"" Value=""{DynamicResource LabTextPrimaryBrush}""/>
    <Setter Property=""FontFamily"" Value=""{DynamicResource LabFontBody}""/>
    <Setter Property=""FontSize"" Value=""11.5""/>
    <Setter Property=""FontWeight"" Value=""SemiBold""/>
    <Setter Property=""Padding"" Value=""10,0""/>
    <Setter Property=""Cursor"" Value=""Hand""/>
    <Setter Property=""SnapsToDevicePixels"" Value=""True""/>
    <Setter Property=""Template"">
      <Setter.Value>
        <ControlTemplate TargetType=""Button"">
          <Grid>
            <Border x:Name=""BaseBd""
                    Background=""{DynamicResource LabSecondaryBtnBrush}""
                    BorderBrush=""{DynamicResource LabSecondaryBtnBorderBrush}""
                    BorderThickness=""1""
                    CornerRadius=""8""/>
            <Border x:Name=""HoverOverlay"" CornerRadius=""8"" IsHitTestVisible=""False"">
              <Border.Background>
                <SolidColorBrush Color=""#001884F7""/>
              </Border.Background>
            </Border>
            <ContentPresenter Margin=""{TemplateBinding Padding}""
                              HorizontalAlignment=""Center""
                              VerticalAlignment=""Center""
                              RecognizesAccessKey=""True""/>
          </Grid>
          <ControlTemplate.Triggers>
            <Trigger Property=""IsMouseOver"" Value=""True"">
              <Trigger.EnterActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""HoverOverlay""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#261884F7"" Duration=""0:0:0.14""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.EnterActions>
              <Trigger.ExitActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""HoverOverlay""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#001884F7"" Duration=""0:0:0.16""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.ExitActions>
            </Trigger>
            <Trigger Property=""IsPressed"" Value=""True"">
              <Trigger.EnterActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""HoverOverlay""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#401884F7"" Duration=""0:0:0.07""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.EnterActions>
              <Trigger.ExitActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""HoverOverlay""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#001884F7"" Duration=""0:0:0.12""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.ExitActions>
            </Trigger>
            <Trigger Property=""IsEnabled"" Value=""False"">
              <Setter TargetName=""BaseBd"" Property=""Opacity"" Value=""0.45""/>
            </Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value>
    </Setter>
  </Style>

  <Style x:Key=""ChromeIconButtonStyle"" TargetType=""Button"">
    <Setter Property=""Width"" Value=""38""/>
    <Setter Property=""Height"" Value=""32""/>
    <Setter Property=""Foreground"" Value=""{DynamicResource LabTextSecondaryBrush}""/>
    <Setter Property=""Cursor"" Value=""Hand""/>
    <Setter Property=""Template"">
      <Setter.Value>
        <ControlTemplate TargetType=""Button"">
          <Border x:Name=""Bd"" CornerRadius=""6"">
            <Border.Background>
              <SolidColorBrush Color=""#00FFFFFF""/>
            </Border.Background>
            <ContentPresenter HorizontalAlignment=""Center"" VerticalAlignment=""Center""/>
          </Border>
          <ControlTemplate.Triggers>
            <Trigger Property=""IsMouseOver"" Value=""True"">
              <Setter Property=""Foreground"" Value=""{DynamicResource LabTextPrimaryBrush}""/>
              <Trigger.EnterActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#22FFFFFF"" Duration=""0:0:0.12""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.EnterActions>
              <Trigger.ExitActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#00FFFFFF"" Duration=""0:0:0.14""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.ExitActions>
            </Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value>
    </Setter>
  </Style>

  <Style x:Key=""ChromeCloseButtonStyle"" TargetType=""Button"">
    <Setter Property=""Width"" Value=""38""/>
    <Setter Property=""Height"" Value=""32""/>
    <Setter Property=""Foreground"" Value=""{DynamicResource LabTextSecondaryBrush}""/>
    <Setter Property=""Cursor"" Value=""Hand""/>
    <Setter Property=""Template"">
      <Setter.Value>
        <ControlTemplate TargetType=""Button"">
          <Border x:Name=""Bd"" CornerRadius=""6"">
            <Border.Background>
              <SolidColorBrush Color=""#00E81123""/>
            </Border.Background>
            <ContentPresenter HorizontalAlignment=""Center"" VerticalAlignment=""Center""/>
          </Border>
          <ControlTemplate.Triggers>
            <Trigger Property=""IsMouseOver"" Value=""True"">
              <Setter Property=""Foreground"" Value=""White""/>
              <Trigger.EnterActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#E81123"" Duration=""0:0:0.12""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.EnterActions>
              <Trigger.ExitActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Bd""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#00E81123"" Duration=""0:0:0.14""/>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.ExitActions>
            </Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value>
    </Setter>
  </Style>

  <!-- MODERN TEXTBOX INPUT STYLE (Crisp Medium Weight + Soft Gray Placeholder) -->
  <Style x:Key=""FluentInputTextBoxStyle"" TargetType=""TextBox"">
    <Setter Property=""Background"" Value=""{DynamicResource LabInputBgBrush}""/>
    <Setter Property=""Foreground"" Value=""{DynamicResource LabTextPrimaryBrush}""/>
    <Setter Property=""CaretBrush"" Value=""{DynamicResource LabAccentHeaderBrush}""/>
    <Setter Property=""BorderBrush"" Value=""{DynamicResource LabInputBorderBrush}""/>
    <Setter Property=""BorderThickness"" Value=""1""/>
    <Setter Property=""FontFamily"" Value=""{DynamicResource LabFontBody}""/>
    <Setter Property=""FontSize"" Value=""12.5""/>
    <Setter Property=""FontWeight"" Value=""Medium""/>
    <Setter Property=""Padding"" Value=""8,0""/>
    <Setter Property=""VerticalContentAlignment"" Value=""Center""/>
    <Setter Property=""SnapsToDevicePixels"" Value=""True""/>
    <Setter Property=""Template"">
      <Setter.Value>
        <ControlTemplate TargetType=""TextBox"">
          <Border x:Name=""Bd""
                  Background=""{TemplateBinding Background}""
                  BorderBrush=""{TemplateBinding BorderBrush}""
                  BorderThickness=""{TemplateBinding BorderThickness}""
                  CornerRadius=""8""
                  SnapsToDevicePixels=""True"">
            <Grid>
              <ScrollViewer x:Name=""PART_ContentHost""
                            Focusable=""False""
                            HorizontalScrollBarVisibility=""Hidden""
                            VerticalScrollBarVisibility=""Hidden""
                            Margin=""2,0""/>
              <TextBlock x:Name=""PlaceholderText""
                         Text=""{Binding Tag, RelativeSource={RelativeSource TemplatedParent}}""
                         Foreground=""{DynamicResource LabTextMutedBrush}""
                         FontFamily=""{TemplateBinding FontFamily}""
                         FontSize=""12""
                         FontWeight=""Normal""
                         Margin=""10,0,8,0""
                         VerticalAlignment=""Center""
                         IsHitTestVisible=""False""
                         Visibility=""Collapsed""/>
            </Grid>
          </Border>
          <ControlTemplate.Triggers>
            <Trigger Property=""Text"" Value="""">
              <Setter TargetName=""PlaceholderText"" Property=""Visibility"" Value=""Visible""/>
            </Trigger>
            <Trigger Property=""IsKeyboardFocused"" Value=""True"">
              <Setter TargetName=""Bd"" Property=""BorderBrush"" Value=""#1884F7""/>
            </Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value>
    </Setter>
  </Style>

  <!-- CRISP COMPACT CHECKBOX (15x15 Blue Check + Inherits Row Foreground) -->
  <Style x:Key=""CompactCheckBoxStyle"" TargetType=""CheckBox"">
    <Setter Property=""Foreground"" Value=""{DynamicResource LabTextPrimaryBrush}""/>
    <Setter Property=""FontFamily"" Value=""{DynamicResource LabFontBody}""/>
    <Setter Property=""FontSize"" Value=""12""/>
    <Setter Property=""FontWeight"" Value=""Medium""/>
    <Setter Property=""MinHeight"" Value=""0""/>
    <Setter Property=""MinWidth"" Value=""0""/>
    <Setter Property=""Padding"" Value=""0""/>
    <Setter Property=""VerticalAlignment"" Value=""Center""/>
    <Setter Property=""HorizontalAlignment"" Value=""Left""/>
    <Setter Property=""Cursor"" Value=""Hand""/>
    <Setter Property=""SnapsToDevicePixels"" Value=""True""/>
    <Setter Property=""Template"">
      <Setter.Value>
        <ControlTemplate TargetType=""CheckBox"">
          <Grid Background=""Transparent"" SnapsToDevicePixels=""True"">
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""Auto""/>
              <ColumnDefinition Width=""*""/>
            </Grid.ColumnDefinitions>
            <Border x:Name=""CheckBoxBorder""
                    Grid.Column=""0""
                    Width=""15""
                    Height=""15""
                    CornerRadius=""4""
                    Background=""{DynamicResource LabInputBgBrush}""
                    BorderBrush=""{DynamicResource LabInputBorderBrush}""
                    BorderThickness=""1.3""
                    VerticalAlignment=""Center"">
              <Path x:Name=""CheckMark""
                    Data=""M2.5,6.8 L5.6,9.8 L11.2,3.4""
                    Stroke=""White""
                    StrokeThickness=""1.9""
                    StrokeStartLineCap=""Round""
                    StrokeEndLineCap=""Round""
                    StrokeLineJoin=""Round""
                    Visibility=""Collapsed""
                    HorizontalAlignment=""Center""
                    VerticalAlignment=""Center""/>
            </Border>
            <ContentPresenter Grid.Column=""1""
                              Margin=""7,0,0,0""
                              VerticalAlignment=""Center""
                              HorizontalAlignment=""Left""
                              RecognizesAccessKey=""True""/>
          </Grid>
          <ControlTemplate.Triggers>
            <Trigger Property=""IsChecked"" Value=""True"">
              <Setter TargetName=""CheckBoxBorder"" Property=""Background"" Value=""#1884F7""/>
              <Setter TargetName=""CheckBoxBorder"" Property=""BorderBrush"" Value=""#1884F7""/>
              <Setter TargetName=""CheckMark"" Property=""Visibility"" Value=""Visible""/>
            </Trigger>
            <Trigger Property=""IsMouseOver"" Value=""True"">
              <Setter TargetName=""CheckBoxBorder"" Property=""BorderBrush"" Value=""#38BDF8""/>
            </Trigger>
            <Trigger Property=""IsEnabled"" Value=""False"">
              <Setter Property=""Opacity"" Value=""0.5""/>
            </Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value>
    </Setter>
  </Style>

  <!-- COMPACT 26px HIGH-CONTRAST LISTBOX ITEM (White-on-Blue Selection in Light & Dark) -->
  <Style x:Key=""CompactListBoxItemStyle"" TargetType=""ListBoxItem"">
    <Setter Property=""Height"" Value=""26""/>
    <Setter Property=""MinHeight"" Value=""26""/>
    <Setter Property=""Padding"" Value=""6,0""/>
    <Setter Property=""Margin"" Value=""2,1""/>
    <Setter Property=""Foreground"" Value=""{DynamicResource LabTextPrimaryBrush}""/>
    <Setter Property=""HorizontalContentAlignment"" Value=""Stretch""/>
    <Setter Property=""VerticalContentAlignment"" Value=""Center""/>
    <Setter Property=""Cursor"" Value=""Hand""/>
    <Setter Property=""SnapsToDevicePixels"" Value=""True""/>
    <Setter Property=""Template"">
      <Setter.Value>
        <ControlTemplate TargetType=""ListBoxItem"">
          <Border x:Name=""Bd""
                  Background=""Transparent""
                  CornerRadius=""5""
                  Padding=""{TemplateBinding Padding}""
                  SnapsToDevicePixels=""True"">
            <ContentPresenter HorizontalAlignment=""{TemplateBinding HorizontalContentAlignment}""
                              VerticalAlignment=""{TemplateBinding VerticalContentAlignment}""/>
          </Border>
          <ControlTemplate.Triggers>
            <Trigger Property=""IsMouseOver"" Value=""True"">
              <Setter TargetName=""Bd"" Property=""Background"" Value=""#241884F7""/>
            </Trigger>
            <Trigger Property=""IsSelected"" Value=""True"">
              <Setter TargetName=""Bd"" Property=""Background"" Value=""#1884F7""/>
              <Setter Property=""Foreground"" Value=""White""/>
            </Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value>
    </Setter>
  </Style>

  <!-- COMPACT 44px THUMBNAIL LISTBOX ITEM FOR HUBAPP CANVAS ORDERS -->
  <Style x:Key=""HubCanvasListBoxItemStyle"" TargetType=""ListBoxItem"">
    <Setter Property=""Height"" Value=""44""/>
    <Setter Property=""MinHeight"" Value=""44""/>
    <Setter Property=""Padding"" Value=""6,3""/>
    <Setter Property=""Margin"" Value=""2,2""/>
    <Setter Property=""Foreground"" Value=""{DynamicResource LabTextPrimaryBrush}""/>
    <Setter Property=""HorizontalContentAlignment"" Value=""Stretch""/>
    <Setter Property=""VerticalContentAlignment"" Value=""Center""/>
    <Setter Property=""Cursor"" Value=""Hand""/>
    <Setter Property=""SnapsToDevicePixels"" Value=""True""/>
    <Setter Property=""Template"">
      <Setter.Value>
        <ControlTemplate TargetType=""ListBoxItem"">
          <Border x:Name=""Bd""
                  Background=""Transparent""
                  CornerRadius=""6""
                  Padding=""{TemplateBinding Padding}""
                  SnapsToDevicePixels=""True"">
            <ContentPresenter HorizontalAlignment=""{TemplateBinding HorizontalContentAlignment}""
                              VerticalAlignment=""{TemplateBinding VerticalContentAlignment}""/>
          </Border>
          <ControlTemplate.Triggers>
            <Trigger Property=""IsMouseOver"" Value=""True"">
              <Setter TargetName=""Bd"" Property=""Background"" Value=""#241884F7""/>
            </Trigger>
            <Trigger Property=""IsSelected"" Value=""True"">
              <Setter TargetName=""Bd"" Property=""Background"" Value=""#1884F7""/>
              <Setter Property=""Foreground"" Value=""White""/>
            </Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value>
    </Setter>
  </Style>

  <!-- Sleek Animated Capsule Toggle Switch -->
  <Style x:Key=""FluentCapsuleToggleStyle"" TargetType=""CheckBox"">
    <Setter Property=""Cursor"" Value=""Hand""/>
    <Setter Property=""SnapsToDevicePixels"" Value=""True""/>
    <Setter Property=""Template"">
      <Setter.Value>
        <ControlTemplate TargetType=""CheckBox"">
          <StackPanel Orientation=""Horizontal"" VerticalAlignment=""Center"">
            <Border x:Name=""Track"" Width=""44"" Height=""22"" CornerRadius=""11"" BorderThickness=""1"" BorderBrush=""#38FFFFFF"">
              <Border.Background>
                <SolidColorBrush Color=""#4A505D""/>
              </Border.Background>
              <Canvas Width=""42"" Height=""20"">
                <Ellipse x:Name=""Thumb"" Width=""16"" Height=""16"" Canvas.Left=""2"" Canvas.Top=""2"" Fill=""White"">
                  <Ellipse.Effect>
                    <DropShadowEffect BlurRadius=""4"" ShadowDepth=""1"" Opacity=""0.35""/>
                  </Ellipse.Effect>
                </Ellipse>
              </Canvas>
            </Border>
            <ContentPresenter Margin=""8,0,0,0"" VerticalAlignment=""Center""/>
          </StackPanel>
          <ControlTemplate.Triggers>
            <Trigger Property=""IsChecked"" Value=""True"">
              <Trigger.EnterActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Track""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#1884F7"" Duration=""0:0:0.16""/>
                    <DoubleAnimation Storyboard.TargetName=""Thumb""
                                     Storyboard.TargetProperty=""(Canvas.Left)""
                                     To=""24"" Duration=""0:0:0.16"">
                      <DoubleAnimation.EasingFunction>
                        <CubicEase EasingMode=""EaseOut""/>
                      </DoubleAnimation.EasingFunction>
                    </DoubleAnimation>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.EnterActions>
              <Trigger.ExitActions>
                <BeginStoryboard>
                  <Storyboard>
                    <ColorAnimation Storyboard.TargetName=""Track""
                                    Storyboard.TargetProperty=""(Border.Background).(SolidColorBrush.Color)""
                                    To=""#4A505D"" Duration=""0:0:0.16""/>
                    <DoubleAnimation Storyboard.TargetName=""Thumb""
                                     Storyboard.TargetProperty=""(Canvas.Left)""
                                     To=""2"" Duration=""0:0:0.16"">
                      <DoubleAnimation.EasingFunction>
                        <CubicEase EasingMode=""EaseOut""/>
                      </DoubleAnimation.EasingFunction>
                    </DoubleAnimation>
                  </Storyboard>
                </BeginStoryboard>
              </Trigger.ExitActions>
            </Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value>
    </Setter>
  </Style>

  <!-- Sleek 6px Accent Progress Bar -->
  <Style x:Key=""SleekProgressBarStyle"" TargetType=""ProgressBar"">
    <Setter Property=""Height"" Value=""6""/>
    <Setter Property=""Foreground"" Value=""#1884F7""/>
    <Setter Property=""Background"" Value=""#26808A9B""/>
    <Setter Property=""SnapsToDevicePixels"" Value=""True""/>
    <Setter Property=""Template"">
      <Setter.Value>
        <ControlTemplate TargetType=""ProgressBar"">
          <Border x:Name=""PART_Track""
                  Background=""{TemplateBinding Background}""
                  CornerRadius=""3""
                  ClipToBounds=""True"">
            <Grid>
              <Border x:Name=""PART_Indicator""
                      HorizontalAlignment=""Left""
                      CornerRadius=""3"">
                <Border.Background>
                  <LinearGradientBrush StartPoint=""0,0"" EndPoint=""1,0"">
                    <GradientStop Color=""#1884F7"" Offset=""0""/>
                    <GradientStop Color=""#38BDF8"" Offset=""1""/>
                  </LinearGradientBrush>
                </Border.Background>
              </Border>
              <Border x:Name=""PART_GlowRect""
                      HorizontalAlignment=""Left""
                      Width=""120""
                      CornerRadius=""3""
                      Visibility=""Collapsed"">
                <Border.Background>
                  <LinearGradientBrush StartPoint=""0,0"" EndPoint=""1,0"">
                    <GradientStop Color=""#0038BDF8"" Offset=""0""/>
                    <GradientStop Color=""#FF38BDF8"" Offset=""0.5""/>
                    <GradientStop Color=""#0038BDF8"" Offset=""1""/>
                  </LinearGradientBrush>
                </Border.Background>
              </Border>
            </Grid>
          </Border>
          <ControlTemplate.Triggers>
            <Trigger Property=""IsIndeterminate"" Value=""True"">
              <Setter TargetName=""PART_GlowRect"" Property=""Visibility"" Value=""Visible""/>
            </Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value>
    </Setter>
  </Style>

</ResourceDictionary>";
    }
}
