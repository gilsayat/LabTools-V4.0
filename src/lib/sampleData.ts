import { CabinOrderInfo, FileItem, HistoryRecord, HubCanvasItem } from '../types';

export interface VirtualPhotoAsset {
  fileName: string;
  fullPath: string;
  cabin: string;
  title: string;
  scene: 'sunset' | 'gala' | 'atrium' | 'balcony' | 'port' | 'welcome';
  previewUrl: string;
}

const photoCache = new Map<string, string>();
const borderCache = new Map<string, string>();

/**
 * Generates crisp, realistic cruise photography sample previews on an offscreen HTML5 Canvas
 * so every pre-seeded cabin photo, order viewer item, and HubApp canvas order displays a real image.
 */
export function generateSamplePhotoDataUrl(
  fileName: string,
  cabin: string,
  title: string,
  scene: VirtualPhotoAsset['scene']
): string {
  const key = `${fileName}_${scene}`;
  if (photoCache.has(key)) return photoCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Scene-specific lighting gradients
  const palettes: Record<VirtualPhotoAsset['scene'], [string, string, string]> = {
    sunset: ['#1a2540', '#c85a32', '#f7b267'],
    gala: ['#121828', '#24355a', '#c9a65b'],
    atrium: ['#1e1b2e', '#4c3b6b', '#e2c28b'],
    balcony: ['#0b3954', '#168aad', '#8ecae6'],
    port: ['#023e8a', '#0096c7', '#f4d35e'],
    welcome: ['#102542', '#20639b', '#3caea3'],
  };
  const [c0, c1, c2] = palettes[scene];

  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, c0);
  sky.addColorStop(0.58, c1);
  sky.addColorStop(1, c2);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Horizon / ocean water
  const horizonY = 305;
  const water = ctx.createLinearGradient(0, horizonY, 0, canvas.height);
  water.addColorStop(0, 'rgba(8, 22, 42, 0.55)');
  water.addColorStop(1, 'rgba(5, 14, 28, 0.88)');
  ctx.fillStyle = water;
  ctx.fillRect(0, horizonY, canvas.width, canvas.height - horizonY);

  // Warm sun / spotlight glow
  const sunX = scene === 'sunset' ? 470 : scene === 'gala' ? 320 : 180;
  const sunY = scene === 'sunset' ? 235 : 150;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 170);
  glow.addColorStop(0, 'rgba(255, 244, 210, 0.92)');
  glow.addColorStop(0.35, 'rgba(255, 210, 140, 0.35)');
  glow.addColorStop(1, 'rgba(255, 210, 140, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle cruise deck railing & silhouette
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 355);
  ctx.lineTo(canvas.width, 355);
  ctx.moveTo(0, 388);
  ctx.lineTo(canvas.width, 388);
  ctx.stroke();

  // Stylized portrait silhouettes (couple on deck)
  ctx.fillStyle = 'rgba(18, 22, 30, 0.72)';
  // Person 1
  ctx.beginPath();
  ctx.arc(285, 212, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(285, 345, 58, 100, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(227, 345, 116, 135);

  // Person 2
  ctx.beginPath();
  ctx.arc(365, 228, 29, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(365, 352, 52, 92, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(313, 352, 104, 128);

  // Subtle corner photo studio metadata watermark
  ctx.fillStyle = 'rgba(12, 14, 18, 0.58)';
  ctx.fillRect(16, 16, 250, 56);
  ctx.strokeStyle = 'rgba(115, 218, 255, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(16, 16, 250, 56);

  ctx.fillStyle = '#F5F6F8';
  ctx.font = 'bold 16px "Segoe UI", sans-serif';
  ctx.fillText(fileName, 28, 40);
  ctx.fillStyle = '#73DAFF';
  ctx.font = '600 12px "Segoe UI", sans-serif';
  ctx.fillText(`CABIN ${cabin}  •  ${title.toUpperCase()}`, 28, 60);

  const url = canvas.toDataURL('image/jpeg', 0.9);
  photoCache.set(key, url);
  return url;
}

/**
 * Generates authentic transparent PNG nautical border overlays for Porthole & Mini Porthole
 * so the Border Adjustment Tool works immediately without external Z:\ drive files.
 */
export function generateBuiltInBorderPng(isDual: boolean): string {
  const key = isDual ? 'mini_porthole_dual' : 'porthole_single';
  if (borderCache.has(key)) return borderCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 960; // 10x8 ratio
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Deep nautical navy brushed frame background
  const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  bg.addColorStop(0, '#0d1f36');
  bg.addColorStop(0.5, '#132d4e');
  bg.addColorStop(1, '#091628');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Decorative gold outer trim
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 12;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  const drawPortholeCutout = (cx: number, cy: number, radius: number) => {
    // Punch transparent circular hole
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Brass porthole ring
    const brass = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
    brass.addColorStop(0, '#f7e199');
    brass.addColorStop(0.35, '#c89b3c');
    brass.addColorStop(0.7, '#8c6620');
    brass.addColorStop(1, '#f3d988');

    ctx.strokeStyle = brass;
    ctx.lineWidth = isDual ? 28 : 42;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + (isDual ? 14 : 21), 0, Math.PI * 2);
    ctx.stroke();

    // Rivets around brass ring
    const rivetCount = 12;
    const rivetR = radius + (isDual ? 14 : 21);
    for (let i = 0; i < rivetCount; i++) {
      const ang = (i / rivetCount) * Math.PI * 2;
      const rx = cx + Math.cos(ang) * rivetR;
      const ry = cy + Math.sin(ang) * rivetR;
      ctx.fillStyle = '#5e4312';
      ctx.beginPath();
      ctx.arc(rx, ry, isDual ? 5 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff1b8';
      ctx.beginPath();
      ctx.arc(rx - 1.5, ry - 1.5, isDual ? 2 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  if (isDual) {
    drawPortholeCutout(320, 460, 225);
    drawPortholeCutout(880, 460, 225);
  } else {
    drawPortholeCutout(600, 455, 340);
  }

  // Bottom cruise banner text
  ctx.fillStyle = '#f2d98d';
  ctx.font = 'bold 34px "Segoe UI", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(isDual ? 'MINI PORTHOLE COLLECTION  •  PIXELS PHOTOLAB' : 'MEMORIES AT SEA  •  PIXELS PHOTOLAB', 600, 902);

  const url = canvas.toDataURL('image/png');
  borderCache.set(key, url);
  return url;
}

export function getSeededPhotoCatalog(printedFolder: string, downloadsFolder: string): VirtualPhotoAsset[] {
  const base: Omit<VirtualPhotoAsset, 'previewUrl' | 'fullPath'>[] = [
    { fileName: 'P104829101.jpg', cabin: '7204', title: 'Sunset Deck Portrait', scene: 'sunset' },
    { fileName: 'P104829102.jpg', cabin: '7204', title: 'Formal Night Gala', scene: 'gala' },
    { fileName: 'P104829103.jpg', cabin: '7204', title: 'Ocean Balcony Session', scene: 'balcony' },
    { fileName: 'P104829104.jpg', cabin: '7204', title: 'Atrium Grand Staircase', scene: 'atrium' },
    { fileName: 'P104829105.jpg', cabin: '8112', title: 'Embarkation Welcome', scene: 'welcome' },
    { fileName: 'P104829106.jpg', cabin: '8112', title: 'Port of Call Pier', scene: 'port' },
    { fileName: 'P104829107.jpg', cabin: '8112', title: 'Formal Night Couple', scene: 'gala' },
    { fileName: 'P104829108.jpg', cabin: '9045', title: 'Golden Hour Promenade', scene: 'sunset' },
    { fileName: 'P104829109.jpg', cabin: '9045', title: 'Grand Atrium Family', scene: 'atrium' },
    { fileName: 'P104829110.jpg', cabin: '9045', title: 'Island Bay Overlook', scene: 'port' },
  ];

  return base.map((item) => ({
    ...item,
    fullPath: `${downloadsFolder}\\${item.cabin}\\${item.fileName}`,
    previewUrl: generateSamplePhotoDataUrl(item.fileName, item.cabin, item.title, item.scene),
  }));
}

export function getSeededCabinOrders(
  printedFolder: string,
  ordersFolder: string
): CabinOrderInfo[] {
  return [
    {
      OrderId: '2206840',
      Cabin: '7204',
      PrintSize: '8x10 and 4W on (10in)',
      OrderType: 'Package',
      Qty: 1,
      SourcePath: `${ordersFolder}\\20261128\\2206840\\2206840.txt`,
      FilePaths: [
        `${printedFolder}\\P104829101.jpg`,
        `${printedFolder}\\P104829102.jpg`,
        `${printedFolder}\\P104829103.jpg`,
      ],
    },
    {
      OrderId: '2206842',
      Cabin: '7204',
      PrintSize: '8x10',
      OrderType: 'Onboard PKG',
      Qty: 2,
      SourcePath: `${ordersFolder}\\20261128\\2206842\\2206842.txt`,
      FilePaths: [`${printedFolder}\\P104829104.jpg`],
    },
    {
      OrderId: '2206845',
      Cabin: '8112',
      PrintSize: '4-Wallets (vert)',
      OrderType: 'Pre-Paid PKG',
      Qty: 1,
      SourcePath: `${ordersFolder}\\20261128\\2206845\\2206845.txt`,
      FilePaths: [
        `${printedFolder}\\P104829105.jpg`,
        `${printedFolder}\\P104829106.jpg`,
        `${printedFolder}\\P104829107.jpg`,
      ],
    },
    {
      OrderId: '2206851',
      Cabin: '9045',
      PrintSize: '5x7 and 4-Wallet Combo (8x10)',
      OrderType: 'Manual Order',
      Qty: 1,
      SourcePath: `${ordersFolder}\\20261128\\2206851\\2206851.txt`,
      FilePaths: [
        `${printedFolder}\\P104829108.jpg`,
        `${printedFolder}\\P104829109.jpg`,
        `${printedFolder}\\P104829110.jpg`,
      ],
    },
  ];
}

export function getSeededHubCanvasOrders(hubFolder: string): HubCanvasItem[] {
  return [
    {
      id: 'hub-1',
      FileName: '7204_16x20_P104829103_APP.jpg',
      FullPath: `${hubFolder}\\7204_16x20_P104829103_APP.jpg`,
      Cabin: '7204',
      CanvasSize: '16x20',
      PhotoName: 'P104829103',
      Seller: 'APP',
      PreviewUrl: generateSamplePhotoDataUrl('P104829103.jpg', '7204', 'Ocean Balcony Session', 'balcony'),
    },
    {
      id: 'hub-2',
      FileName: '8112_20x30_P104829107_MARIA.jpg',
      FullPath: `${hubFolder}\\8112_20x30_P104829107_MARIA.jpg`,
      Cabin: '8112',
      CanvasSize: '20x30',
      PhotoName: 'P104829107',
      Seller: 'MARIA',
      PreviewUrl: generateSamplePhotoDataUrl('P104829107.jpg', '8112', 'Formal Night Couple', 'gala'),
    },
    {
      id: 'hub-3',
      FileName: '9045_11x14_P104829110_APP.jpg',
      FullPath: `${hubFolder}\\9045_11x14_P104829110_APP.jpg`,
      Cabin: '9045',
      CanvasSize: '11x14',
      PhotoName: 'P104829110',
      Seller: 'APP',
      PreviewUrl: generateSamplePhotoDataUrl('P104829110.jpg', '9045', 'Island Bay Overlook', 'port'),
    },
  ];
}

export function getSeededHistoryRecords(): HistoryRecord[] {
  return [
    {
      Timestamp: '2026-11-28 14:18:09',
      OrderId: '6000001',
      Cabin: '7204',
      Machine: 'Machine C',
      PrintSize: '8x10 and 4W on (10in)',
      Quantity: '3',
      Category: 'Package',
      FilesRaw: 'P104829101.jpg | P104829102.jpg | P104829103.jpg',
    },
    {
      Timestamp: '2026-11-28 15:42:31',
      OrderId: '6000002',
      Cabin: '8112',
      Machine: 'Machine B',
      PrintSize: '4-Wallets (vert)',
      Quantity: '2',
      Category: 'Pre-Paid PKG',
      FilesRaw: 'P104829105.jpg | P104829106.jpg',
    },
    {
      Timestamp: '2026-11-28 17:05:44',
      OrderId: '6000003',
      Cabin: '9045',
      Machine: 'Machine C',
      PrintSize: '8x10 + Auto 4W',
      Quantity: '2',
      Category: 'Onboard PKG',
      FilesRaw: 'P104829108.jpg | P104829109.jpg',
    },
  ];
}

export function getFileNameFromPath(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

export function toFileItem(asset: VirtualPhotoAsset): FileItem {
  return {
    id: `${asset.fullPath}_${Math.random().toString(36).slice(2, 7)}`,
    FileName: asset.fileName,
    FullPath: asset.fullPath,
    Checked: true,
    Cabin: asset.cabin,
    PreviewUrl: asset.previewUrl,
  };
}
