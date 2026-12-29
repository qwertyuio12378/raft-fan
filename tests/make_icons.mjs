import { chromium } from 'playwright-core';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const art = join(root, 'android', 'art');

const raft = (scale, cx, cy) => `
<g transform="translate(${cx} ${cy}) rotate(-10) scale(${scale})">
  <ellipse cx="0" cy="92" rx="150" ry="26" fill="#052a44" opacity="0.45"/>
  <!-- 木板 -->
  <g stroke="#4a2a10" stroke-width="7" stroke-linejoin="round">
    <rect x="-142" y="-58" width="60" height="120" rx="9" fill="#d79a55"/>
    <rect x="-78" y="-58" width="54" height="120" rx="9" fill="#c88a46"/>
    <rect x="-20" y="-58" width="46" height="120" rx="9" fill="#dba05c"/>
    <rect x="30" y="-58" width="44" height="120" rx="9" fill="#c5853f"/>
    <rect x="78" y="-58" width="62" height="120" rx="9" fill="#d2924e"/>
  </g>
  <!-- 木纹 -->
  <g stroke="#8f5a28" stroke-width="3" opacity="0.55" fill="none">
    <path d="M-112 -40 C -104 -10, -120 20, -112 52"/><path d="M-52 -40 C -44 -8, -58 24, -50 52"/>
    <path d="M4 -40 C 12 -12, 0 18, 6 50"/><path d="M52 -40 C 58 -10, 46 20, 53 50"/>
    <path d="M108 -40 C 116 -10, 104 22, 110 52"/><path d="M-88 62 L 92 62" stroke-width="0"/>
  </g>
  <!-- 横梁 -->
  <g stroke="#4a2a10" stroke-width="6" fill="#b4762f">
    <rect x="-118" y="-46" width="236" height="20" rx="8"/>
    <rect x="-118" y="26" width="236" height="20" rx="8"/>
  </g>
  <!-- 绳结 -->
  <g fill="#e9d2a4" stroke="#7a5a2c" stroke-width="4">
    <circle cx="-110" cy="-36" r="10"/><circle cx="110" cy="-36" r="10"/>
    <circle cx="-110" cy="36" r="10"/><circle cx="110" cy="36" r="10"/>
  </g>
  <!-- 铁钩 -->
  <g transform="translate(128 -72) rotate(24)">
    <path d="M0 -12 C 26 -12, 44 8, 44 30 C 44 50, 28 62, 10 60 C -4 58, -10 48, -4 40" fill="none" stroke="#2b3440" stroke-width="13" stroke-linecap="round"/>
    <path d="M0 -12 C 26 -12, 44 8, 44 30 C 44 50, 28 62, 10 60" fill="none" stroke="#8fa2b3" stroke-width="5" stroke-linecap="round"/>
    <path d="M-6 -22 L 8 -12 L -2 2" fill="#2b3440"/>
  </g>
  <!-- 垂下的绳子 -->
  <path d="M118 -52 C 132 -30, 150 -20, 156 -2" fill="none" stroke="#e3c58a" stroke-width="9" stroke-linecap="round"/>
</g>`;

const full = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0e4f9e"/><stop offset="0.42" stop-color="#2f93dc"/><stop offset="0.62" stop-color="#a6e4f4"/>
    </linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1b9cc9"/><stop offset="0.5" stop-color="#0f6fa6"/><stop offset="1" stop-color="#0a3f6e"/>
    </linearGradient>
    <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff7cf"/><stop offset="0.55" stop-color="#ffd977"/><stop offset="1" stop-color="#ffb84d" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vig" cx="0.5" cy="0.45" r="0.75">
      <stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#041a33" stop-opacity="0.55"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <circle cx="372" cy="150" r="118" fill="url(#sun)"/>
  <circle cx="372" cy="150" r="46" fill="#fff2c2"/>
  <!-- 云 -->
  <g fill="#ffffff" opacity="0.85">
    <ellipse cx="120" cy="128" rx="66" ry="20"/><ellipse cx="162" cy="112" rx="42" ry="18"/>
    <ellipse cx="404" cy="222" rx="58" ry="15"/><ellipse cx="364" cy="212" rx="34" ry="13"/>
  </g>
  <!-- 海 -->
  <path d="M0 300 C 90 284, 170 316, 260 302 C 350 288, 430 314, 512 298 L512 512 L0 512 Z" fill="url(#sea)"/>
  <path d="M0 300 C 90 284, 170 316, 260 302 C 350 288, 430 314, 512 298" fill="none" stroke="#dff7ff" stroke-width="7" opacity="0.75"/>
  <g fill="none" stroke="#bfefff" stroke-linecap="round" opacity="0.5">
    <path d="M40 372 C 74 360, 104 384, 140 372" stroke-width="7"/>
    <path d="M356 398 C 396 384, 430 410, 474 396" stroke-width="7"/>
    <path d="M70 448 C 108 436, 140 460, 182 448" stroke-width="6"/>
    <path d="M300 462 C 340 450, 372 472, 416 460" stroke-width="6"/>
  </g>
  <!-- 木筏 -->
  ${raft(1.02, 256, 318)}
  <!-- 太阳反光 -->
  <g fill="#ffe9a8" opacity="0.75">
    <ellipse cx="372" cy="336" rx="34" ry="6"/><ellipse cx="360" cy="362" rx="22" ry="5"/><ellipse cx="384" cy="386" rx="16" ry="4"/>
  </g>
  <rect width="512" height="512" fill="url(#vig)"/>
</svg>`;

const fg = `<svg xmlns="http://www.w3.org/2000/svg" width="432" height="432" viewBox="0 0 432 432">
  <!-- 轻微水波底盘 -->
  <ellipse cx="216" cy="292" rx="150" ry="34" fill="#dff6ff" opacity="0.0"/>
  ${raft(0.86, 210, 230)}
</svg>`;

writeFileSync(join(art, 'icon_full.svg'), full);
writeFileSync(join(art, 'icon_fg.svg'), fg);
const browser = await chromium.launch({ executablePath: '/usr/local/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
for (const [name, svg, size, bg] of [['icon_full', full, 512, '#0f4f9e'], ['icon_fg', fg, 432, null]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<html><body style="margin:0;background:${bg || 'transparent'}">${svg}</body></html>`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(art, name + '.png'), omitBackground: !bg });
  await page.close();
}
await browser.close();
console.log('icons rendered');
