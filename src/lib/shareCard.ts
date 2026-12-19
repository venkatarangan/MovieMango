/**
 * The "Your year in films" picture, drawn on a canvas on this device. Text, colours and the MovieMango logo only:
 * no poster or other image from TMDB (their terms are for showing artwork in the app, not in generated pictures).
 * Every step can fail (no canvas, no fonts, no sharing), and a failure just gives `null` or 'failed'.
 */
import { BRAND } from '../theme';
import { downloadBlob } from './share';
import type { YearRecap } from './yearRecap';

const W = 1080;
const H = 1350;
const TMDB_NOTE = 'Title data from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.';

type Ctx = CanvasRenderingContext2D;

function ellipsize(ctx: Ctx, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function loadLogo(): Promise<HTMLImageElement | null> {
  try {
    const img = new Image();
    img.src = '/moviemango-logo.svg';
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

async function fontsReady() {
  try {
    await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]);
  } catch {
    /* system fonts will do */
  }
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 5000);
    try {
      canvas.toBlob((b) => {
        clearTimeout(timer);
        resolve(b);
      }, 'image/png');
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

/** A 1080×1350 PNG, or null on any failure. */
export async function drawYearCard(r: YearRecap, opts: { dark: boolean }): Promise<Blob | null> {
  try {
    await fontsReady();
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const logo = await loadLogo();

    const bg = opts.dark ? '#12151A' : '#FFF8E1';
    const ink = opts.dark ? '#EEF1F5' : BRAND.navy;
    const soft = opts.dark ? '#A9B4C2' : '#5B6573';
    const display = 'Fredoka, "Inter Variable", system-ui, sans-serif';
    const body = '"Inter Variable", Inter, system-ui, sans-serif';
    const pad = 72;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'alphabetic';

    // Brand line
    if (logo) ctx.drawImage(logo, pad, 64, 84, 84);
    ctx.fillStyle = ink;
    ctx.font = `600 48px ${display}`;
    ctx.fillText('Movie', pad + (logo ? 104 : 0), 122);
    const mw = ctx.measureText('Movie').width;
    ctx.fillStyle = opts.dark ? BRAND.mango : BRAND.mangoDeep;
    ctx.fillText('Mango', pad + (logo ? 104 : 0) + mw, 122);

    // Title
    ctx.fillStyle = ink;
    ctx.font = `600 92px ${display}`;
    ctx.fillText(`My ${r.year} in films`, pad, 270);

    // Big numbers on a mango panel
    const panelY = 310;
    const panelH = 210;
    ctx.fillStyle = BRAND.mango;
    roundRect(ctx, pad, panelY, W - pad * 2, panelH, 36);
    ctx.fill();
    const stats: [string, string][] = [
      [String(r.count), r.count === 1 ? 'title watched' : 'titles watched'],
      [r.hours > 0 ? String(r.hours) : String(r.movies), r.hours > 0 ? 'hours of films' : r.movies === 1 ? 'film' : 'films'],
      [String(r.shows), r.shows === 1 ? 'show' : 'shows'],
    ];
    const colW = (W - pad * 2) / 3;
    stats.forEach(([big, label], i) => {
      const cx = pad + colW * i + colW / 2;
      ctx.textAlign = 'center';
      ctx.fillStyle = BRAND.navy;
      ctx.font = `600 120px ${display}`;
      ctx.fillText(ellipsize(ctx, big, colW - 20), cx, panelY + 120);
      ctx.font = `600 30px ${body}`;
      ctx.fillText(label, cx, panelY + 172);
    });
    ctx.textAlign = 'left';

    // Top genres and languages
    let y = panelY + panelH + 80;
    const line = (label: string, values: string[]) => {
      if (!values.length) return;
      ctx.fillStyle = soft;
      ctx.font = `600 28px ${body}`;
      ctx.fillText(label.toUpperCase(), pad, y);
      ctx.fillStyle = ink;
      ctx.font = `600 44px ${body}`;
      ctx.fillText(ellipsize(ctx, values.join('  ·  '), W - pad * 2), pad, y + 56);
      y += 112;
    };
    line('Top genres', r.topGenres.map((g) => g.name));
    line('Top languages', r.topLanguages.map((l) => l.name));

    // Month strip
    const maxMonth = Math.max(1, ...r.months);
    const stripH = 90;
    const gap = 12;
    const barW = (W - pad * 2 - gap * 11) / 12;
    r.months.forEach((n, i) => {
      const h = n ? Math.max(10, (n / maxMonth) * stripH) : 6;
      ctx.fillStyle = n ? BRAND.mango : opts.dark ? '#2A313B' : '#EAD9A0';
      roundRect(ctx, pad + i * (barW + gap), y + stripH - h, barW, h, 6);
      ctx.fill();
    });
    ctx.fillStyle = soft;
    ctx.font = `500 24px ${body}`;
    ctx.fillText('Jan', pad, y + stripH + 34);
    ctx.textAlign = 'right';
    ctx.fillText('Dec', W - pad, y + stripH + 34);
    ctx.textAlign = 'left';
    y += stripH + 88;

    // Loved titles, as text
    const loved = r.loved.slice(0, Math.max(0, Math.min(5, Math.floor((H - 110 - (y + 24)) / 48))));
    if (loved.length) {
      ctx.fillStyle = soft;
      ctx.font = `600 28px ${body}`;
      ctx.fillText('LOVED IT', pad, y);
      y += 24;
      ctx.font = `600 34px ${body}`;
      for (const t of loved) {
        y += 48;
        ctx.fillStyle = BRAND.lensRed;
        ctx.fillText('♥', pad, y);
        ctx.fillStyle = ink;
        ctx.fillText(ellipsize(ctx, t.title, W - pad * 2 - 56), pad + 56, y);
      }
    }

    // Footer
    ctx.fillStyle = ink;
    ctx.font = `600 32px ${display}`;
    ctx.fillText('watch.mangoidiots.com', pad, H - 70);
    if (loved.length) {
      ctx.fillStyle = soft;
      ctx.font = `500 19px ${body}`;
      ctx.fillText(ellipsize(ctx, TMDB_NOTE, W - pad * 2), pad, H - 32);
    }

    return await toBlob(canvas);
  } catch {
    return null;
  }
}

export type ShareImageOutcome = 'shared' | 'downloaded' | 'cancelled' | 'failed';

/** Share sheet with the picture attached where the device supports it; otherwise (or when `downloadOnly`) a download. */
export async function shareOrDownload(blob: Blob, filename: string, opts: { downloadOnly?: boolean; title?: string } = {}): Promise<ShareImageOutcome> {
  if (!opts.downloadOnly) {
    try {
      const file = new File([blob], filename, { type: 'image/png' });
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: opts.title ?? 'My year in films' });
        return 'shared';
      }
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'cancelled';
      // any other sharing problem: fall back to a download
    }
  }
  try {
    downloadBlob(blob, filename);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
