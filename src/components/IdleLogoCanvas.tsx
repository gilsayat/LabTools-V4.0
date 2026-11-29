import React, { useEffect, useRef } from 'react';

const LOGO_STRIPE_COLORS: [number, number, number][] = [
  [128, 130, 133], // #808285 Gray
  [0, 166, 206],   // #00A6CE Cyan
  [0, 118, 186],   // #0076BA Medium Blue
  [0, 66, 138],    // #00428A Deep Blue
  [72, 176, 75],   // #48B04B Green
  [244, 173, 51],  // #F4AD33 Amber
  [227, 27, 123],  // #E31B7B Magenta
];

/**
 * Direct HTML5 Canvas port of RenderIdleLogoFrame() from Program.cs:
 * Breathing viewfinder corner brackets + exact geometric "pixels" vector wordmark
 * + animated 7-swatch CMYK/RGB spectrum wave + "PHOTOLAB" sub-label.
 */
export const IdleLogoCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let startTime = performance.now();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 280;
    const h = 198;
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    const render = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      const phase = (elapsedSec / 2.1875) % 1.0;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background #121316
      ctx.fillStyle = '#121316';
      ctx.fillRect(0, 0, w, h);

      // 1. Four Breathing Corner Viewfinder Brackets
      const wave = 0.5 - 0.5 * Math.cos(phase * 2.0 * Math.PI);
      const inset = 14 - wave * 3.0;
      const alpha = (115 + wave * 125) / 255;

      ctx.strokeStyle = `rgba(138, 147, 162, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const arm = 16;
      const x0 = inset;
      const y0 = inset;
      const x1 = w - inset;
      const y1 = h - inset;

      ctx.moveTo(x0, y0 + arm);
      ctx.lineTo(x0, y0);
      ctx.lineTo(x0 + arm, y0);

      ctx.moveTo(x1 - arm, y0);
      ctx.lineTo(x1, y0);
      ctx.lineTo(x1, y0 + arm);

      ctx.moveTo(x0, y1 - arm);
      ctx.lineTo(x0, y1);
      ctx.lineTo(x0 + arm, y1);

      ctx.moveTo(x1 - arm, y1);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, y1 - arm);
      ctx.stroke();

      // Coordinate mapper matching PhotoLabPixel (2408x1760)
      const logoW = 216;
      const logoH = logoW * (1760 / 2408);
      const ox = (w - logoW) / 2;
      const oy = (h - logoH) / 2;
      const s = logoW / 2408;

      const Mx = (nx: number) => ox + nx * s;
      const My = (ny: number) => oy + ny * s;
      const fillMr = (nx0: number, ny0: number, nx1: number, ny1: number) => {
        ctx.fillRect(ox + nx0 * s, oy + ny0 * s, (nx1 - nx0) * s, (ny1 - ny0) * s);
      };

      const mainStroke = 78 * s;
      ctx.fillStyle = '#F5F6F8';
      ctx.strokeStyle = '#F5F6F8';
      ctx.lineWidth = mainStroke;
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'round';

      // 2. "pixels" Wordmark
      // 'p'
      fillMr(136, 388, 214, 1150);
      ctx.beginPath();
      ctx.ellipse(
        Mx((175 + 537) / 2),
        My((419 + 845) / 2),
        ((537 - 175) / 2) * s,
        ((845 - 419) / 2) * s,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      // 'i' diamond + stem
      ctx.beginPath();
      ctx.moveTo(Mx(688.5), My(189));
      ctx.lineTo(Mx(753), My(254));
      ctx.lineTo(Mx(688.5), My(319));
      ctx.lineTo(Mx(624), My(254));
      ctx.closePath();
      ctx.fill();
      fillMr(650, 388, 727, 874);

      // 'x'
      ctx.beginPath();
      ctx.moveTo(Mx(842), My(405));
      ctx.lineTo(Mx(1162), My(857));
      ctx.moveTo(Mx(1162), My(405));
      ctx.lineTo(Mx(842), My(857));
      ctx.stroke();

      // 'e'
      ctx.beginPath();
      ctx.ellipse(
        Mx((1267 + 1623) / 2),
        My((419 + 845) / 2),
        ((1623 - 1267) / 2) * s,
        ((845 - 419) / 2) * s,
        0,
        (38 * Math.PI) / 180,
        ((38 + 322) * Math.PI) / 180
      );
      ctx.stroke();
      fillMr(1267, 595, 1623, 667);

      // 'l'
      ctx.beginPath();
      ctx.moveTo(Mx(1785), My(157));
      ctx.lineTo(Mx(1785), My(775));
      ctx.quadraticCurveTo(Mx(1785), My(840), Mx(1850), My(840));
      ctx.lineTo(Mx(1886), My(840));
      ctx.stroke();

      // 's' cubic Bezier spline
      ctx.lineWidth = mainStroke * 0.96;
      ctx.beginPath();
      ctx.moveTo(Mx(2224), My(476));
      ctx.bezierCurveTo(Mx(2196), My(434), Mx(2154), My(419), Mx(2112), My(419));
      ctx.bezierCurveTo(Mx(2038), My(419), Mx(1992), My(462), Mx(1992), My(522));
      ctx.bezierCurveTo(Mx(1992), My(585), Mx(2062), My(608), Mx(2122), My(632));
      ctx.bezierCurveTo(Mx(2186), My(658), Mx(2242), My(686), Mx(2242), My(746));
      ctx.bezierCurveTo(Mx(2242), My(808), Mx(2182), My(845), Mx(2108), My(845));
      ctx.bezierCurveTo(Mx(2046), My(845), Mx(2002), My(822), Mx(1980), My(784));
      ctx.stroke();

      // 3. Animated 7-Swatch Spectrum Bar
      const barLeft = 291;
      const barRight = 2279;
      const swatchW = (barRight - barLeft) / 7;
      for (let i = 0; i < 7; i++) {
        const swatchPhase = (phase - i * 0.045 + 1.0) % 1.0;
        const pulse = Math.exp(-Math.pow((swatchPhase - 0.25) / 0.14, 2.0));
        const [br, bg, bb] = LOGO_STRIPE_COLORS[i];
        const r = Math.min(255, Math.round(br * (0.72 + 0.35 * pulse)));
        const gr = Math.min(255, Math.round(bg * (0.72 + 0.35 * pulse)));
        const b = Math.min(255, Math.round(bb * (0.72 + 0.35 * pulse)));

        const liftNy = -pulse * 18;
        const sx0 = barLeft + i * swatchW;
        const sx1 = sx0 + swatchW + 2;

        ctx.fillStyle = `rgb(${r}, ${gr}, ${b})`;
        fillMr(sx0, 949 + liftNy, sx1, 1152);
      }

      // 4. "PHOTOLAB" Sub-label
      ctx.fillStyle = '#84868A';
      ctx.strokeStyle = '#84868A';
      ctx.lineWidth = 40 * s;

      // P
      fillMr(145, 1223, 185, 1517);
      ctx.beginPath();
      ctx.ellipse(Mx(251), My(1314), 86 * s, 71 * s, 0, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      fillMr(165, 1223, 255, 1263);
      fillMr(165, 1365, 255, 1405);

      // H
      fillMr(413, 1223, 453, 1517);
      fillMr(592, 1223, 632, 1517);
      fillMr(433, 1350, 612, 1390);

      // O
      ctx.beginPath();
      ctx.ellipse(Mx(822.5), My(1370), 112.5 * s, 129 * s, 0, 0, Math.PI * 2);
      ctx.stroke();

      // T
      fillMr(989, 1223, 1212, 1263);
      fillMr(1080, 1243, 1120, 1517);

      // O
      ctx.beginPath();
      ctx.ellipse(Mx(1373), My(1370), 112 * s, 129 * s, 0, 0, Math.PI * 2);
      ctx.stroke();

      // L
      fillMr(1559, 1223, 1599, 1517);
      fillMr(1579, 1477, 1734, 1517);

      // A
      ctx.beginPath();
      ctx.moveTo(Mx(1775), My(1510));
      ctx.lineTo(Mx(1885), My(1235));
      ctx.lineTo(Mx(1995), My(1510));
      ctx.stroke();
      fillMr(1812, 1402, 1958, 1440);

      // B
      fillMr(2053, 1223, 2093, 1517);
      ctx.beginPath();
      ctx.ellipse(Mx(2152.5), My(1307.5), 79.5 * s, 64.5 * s, 0, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(Mx(2158.5), My(1432.5), 85.5 * s, 64.5 * s, 0, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      fillMr(2073, 1223, 2158, 1263);
      fillMr(2073, 1350, 2162, 1388);
      fillMr(2073, 1477, 2166, 1517);

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full object-contain rounded-[4px]"
    />
  );
};
