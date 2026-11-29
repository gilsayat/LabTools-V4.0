using System;
using System.Collections.Generic;
using System.IO;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace LabTools.Views
{
    public partial class BorderAdjustWindow : Wpf.Ui.Controls.FluentWindow
    {
        private sealed class PhotoSlotState
        {
            public double Zoom = 1.0;
            public double PanX = 0.0;
            public double PanY = 0.0;
            public Rect ClipBounds;
        }

        public BitmapSource? FlattenedBitmap { get; private set; }

        private readonly BitmapImage _originalPhoto;
        private readonly BitmapImage _borderLayer;
        private readonly List<PhotoSlotState> _slots = new List<PhotoSlotState>();
        private int _activeIndex = 0;
        private bool _isDragging = false;
        private bool _suppressSlider = false;
        private Point _lastMousePos;

        public BorderAdjustWindow(string photoPath, string borderPath, bool dualPhoto)
        {
            InitializeComponent();
            TxtTitle.Text = "Adjust Photo Border — " + Path.GetFileName(photoPath);
            TxtInstructions.Text = dualPhoto
                ? "Click a side to select • Scroll Wheel to Zoom • Click & Drag to Move"
                : "Scroll Mouse Wheel to Zoom • Click & Drag to Move";

            _originalPhoto = LabEngine.LoadBitmapSafe(photoPath) ?? throw new InvalidOperationException("Could not load photo: " + photoPath);
            _borderLayer = LabEngine.LoadBitmapSafe(borderPath) ?? throw new InvalidOperationException("Could not load border PNG: " + borderPath);

            double bw = _borderLayer.PixelWidth;
            double bh = _borderLayer.PixelHeight;

            if (dualPhoto)
            {
                if (bw > bh)
                {
                    _slots.Add(new PhotoSlotState { ClipBounds = new Rect(0, 0, bw / 2.0, bh) });
                    _slots.Add(new PhotoSlotState { ClipBounds = new Rect(bw / 2.0, 0, bw / 2.0, bh) });
                }
                else
                {
                    _slots.Add(new PhotoSlotState { ClipBounds = new Rect(0, 0, bw, bh / 2.0) });
                    _slots.Add(new PhotoSlotState { ClipBounds = new Rect(0, bh / 2.0, bw, bh / 2.0) });
                }
            }
            else
            {
                _slots.Add(new PhotoSlotState { ClipBounds = new Rect(0, 0, bw, bh) });
            }

            foreach (var slot in _slots)
            {
                double rX = slot.ClipBounds.Width / _originalPhoto.PixelWidth;
                double rY = slot.ClipBounds.Height / _originalPhoto.PixelHeight;
                slot.Zoom = Math.Max(rX, rY);
            }

            SyncZoomSlider();
            Loaded += (s, e) => RenderPreview();
        }

        private double GetUiScale(out double offsetX, out double offsetY)
        {
            double cw = Math.Max(100, CanvasHost.ActualWidth);
            double ch = Math.Max(100, CanvasHost.ActualHeight);
            double uiScale = Math.Min(cw / _borderLayer.PixelWidth, ch / _borderLayer.PixelHeight);
            double drawW = _borderLayer.PixelWidth * uiScale;
            double drawH = _borderLayer.PixelHeight * uiScale;
            offsetX = (cw - drawW) / 2.0;
            offsetY = (ch - drawH) / 2.0;
            return uiScale;
        }

        private void SyncZoomSlider()
        {
            _suppressSlider = true;
            double val = Math.Max(SldZoom.Minimum, Math.Min(SldZoom.Maximum, _slots[_activeIndex].Zoom * 100.0));
            SldZoom.Value = val;
            TxtZoomPct.Text = $"{(int)Math.Round(val)}%";
            _suppressSlider = false;
        }

        private void RenderPreview()
        {
            if (CanvasHost.ActualWidth < 10 || CanvasHost.ActualHeight < 10) return;

            int cw = Math.Max(1, (int)Math.Round(CanvasHost.ActualWidth));
            int ch = Math.Max(1, (int)Math.Round(CanvasHost.ActualHeight));
            double uiScale = GetUiScale(out double offsetX, out double offsetY);

            var dv = new DrawingVisual();
            using (DrawingContext dc = dv.RenderOpen())
            {
                dc.DrawRectangle(Brushes.Black, null, new Rect(0, 0, cw, ch));
                dc.PushTransform(new TranslateTransform(offsetX, offsetY));
                dc.PushTransform(new ScaleTransform(uiScale, uiScale));

                foreach (var slot in _slots)
                {
                    dc.PushClip(new RectangleGeometry(slot.ClipBounds));
                    double photoW = _originalPhoto.PixelWidth * slot.Zoom;
                    double photoH = _originalPhoto.PixelHeight * slot.Zoom;
                    double photoX = slot.ClipBounds.X + (slot.ClipBounds.Width - photoW) / 2.0 + (slot.PanX / uiScale);
                    double photoY = slot.ClipBounds.Y + (slot.ClipBounds.Height - photoH) / 2.0 + (slot.PanY / uiScale);
                    dc.DrawImage(_originalPhoto, new Rect(photoX, photoY, photoW, photoH));
                    dc.Pop();
                }

                dc.DrawImage(_borderLayer, new Rect(0, 0, _borderLayer.PixelWidth, _borderLayer.PixelHeight));
                dc.Pop();
                dc.Pop();
            }

            var rtb = new RenderTargetBitmap(cw, ch, 96, 96, PixelFormats.Pbgra32);
            rtb.Render(dv);
            rtb.Freeze();
            ImgCompositePreview.Source = rtb;
        }

        private void CanvasHost_SizeChanged(object sender, SizeChangedEventArgs e) => RenderPreview();

        private void SldZoom_ValueChanged(object sender, RoutedPropertyChangedEventArgs<double> e)
        {
            if (_suppressSlider || _slots.Count == 0) return;
            _slots[_activeIndex].Zoom = SldZoom.Value / 100.0;
            TxtZoomPct.Text = $"{(int)Math.Round(SldZoom.Value)}%";
            RenderPreview();
        }

        private void CanvasHost_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            _isDragging = true;
            _lastMousePos = e.GetPosition(CanvasHost);
            CanvasHost.CaptureMouse();

            double uiScale = GetUiScale(out double offsetX, out double offsetY);
            double clickX = (_lastMousePos.X - offsetX) / uiScale;
            double clickY = (_lastMousePos.Y - offsetY) / uiScale;

            for (int i = 0; i < _slots.Count; i++)
            {
                if (_slots[i].ClipBounds.Contains(new Point(clickX, clickY)))
                {
                    _activeIndex = i;
                    SyncZoomSlider();
                    break;
                }
            }
        }

        private void CanvasHost_MouseLeftButtonUp(object sender, MouseButtonEventArgs e)
        {
            _isDragging = false;
            CanvasHost.ReleaseMouseCapture();
        }

        private void CanvasHost_MouseMove(object sender, MouseEventArgs e)
        {
            if (!_isDragging) return;
            Point curr = e.GetPosition(CanvasHost);
            _slots[_activeIndex].PanX += (curr.X - _lastMousePos.X);
            _slots[_activeIndex].PanY += (curr.Y - _lastMousePos.Y);
            _lastMousePos = curr;
            RenderPreview();
        }

        private void CanvasHost_MouseWheel(object sender, MouseWheelEventArgs e)
        {
            double next = Math.Max(SldZoom.Minimum, Math.Min(SldZoom.Maximum, _slots[_activeIndex].Zoom * 100.0 + (e.Delta > 0 ? 10 : -10)));
            SldZoom.Value = next;
        }

        private void BtnApply_Click(object sender, RoutedEventArgs e)
        {
            int bw = _borderLayer.PixelWidth;
            int bh = _borderLayer.PixelHeight;
            double uiScale = GetUiScale(out _, out _);

            var dv = new DrawingVisual();
            using (DrawingContext dc = dv.RenderOpen())
            {
                dc.DrawRectangle(Brushes.White, null, new Rect(0, 0, bw, bh));
                foreach (var slot in _slots)
                {
                    dc.PushClip(new RectangleGeometry(slot.ClipBounds));
                    double photoW = _originalPhoto.PixelWidth * slot.Zoom;
                    double photoH = _originalPhoto.PixelHeight * slot.Zoom;
                    double photoX = slot.ClipBounds.X + (slot.ClipBounds.Width - photoW) / 2.0 + (slot.PanX / uiScale);
                    double photoY = slot.ClipBounds.Y + (slot.ClipBounds.Height - photoH) / 2.0 + (slot.PanY / uiScale);
                    dc.DrawImage(_originalPhoto, new Rect(photoX, photoY, photoW, photoH));
                    dc.Pop();
                }
                dc.DrawImage(_borderLayer, new Rect(0, 0, bw, bh));
            }

            var finalRtb = new RenderTargetBitmap(bw, bh, 96, 96, PixelFormats.Pbgra32);
            finalRtb.Render(dv);
            finalRtb.Freeze();
            FlattenedBitmap = finalRtb;
            DialogResult = true;
            Close();
        }

        private void BtnCancel_Click(object sender, RoutedEventArgs e)
        {
            DialogResult = false;
            Close();
        }

        private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (e.LeftButton == MouseButtonState.Pressed) DragMove();
        }
    }
}
