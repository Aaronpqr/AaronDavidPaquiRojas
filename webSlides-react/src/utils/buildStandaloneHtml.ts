import type { Project } from '../models/Project';
import type { Slide } from '../models/Slide';
import { formatDate } from './formatDate';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Solo admite http(s) y data:image. Descarta esquemas como javascript:. */
export function safeImageUrl(url?: string): string {
  const value = (url ?? '').trim();
  return /^(https?:\/\/|data:image\/)/i.test(value) ? value : '';
}

function imageHtml(url: string | undefined, alt: string): string {
  const safe = safeImageUrl(url);
  if (!safe) return '<div class="ph">Sin imagen</div>';
  return (
    `<img src="${escapeHtml(safe)}" alt="${escapeHtml(alt)}" referrerpolicy="no-referrer" ` +
    `onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'ph',textContent:'No se pudo cargar la imagen'}))">`
  );
}

function bodyHtml(slide: Slide): string {
  const title = `<h2>${escapeHtml(slide.title)}</h2>`;
  const text = `<p>${escapeHtml(slide.text)}</p>`;
  switch (slide.layout ?? 'text-only') {
    case 'image-only':
      return `<div class="body image-only">${title}<div class="img">${imageHtml(slide.imageUrl, slide.title)}</div></div>`;
    case 'text-and-image':
      return `<div class="body text-and-image">${title}<div class="cols">${text}<div class="img">${imageHtml(slide.imageUrl, slide.title)}</div></div></div>`;
    default:
      return `<div class="body text-only">${title}${text}</div>`;
  }
}

function slideHtml(slide: Slide, number: number, project: Project, date: string): string {
  if (slide.type === 'title') {
    return (
      `<section class="slide title"><div class="inner cover">` +
      `<h1>${escapeHtml(slide.title)}</h1><p>${escapeHtml(slide.text)}</p></div></section>`
    );
  }
  return (
    `<section class="slide content"><div class="inner">` +
    `<header><span>${escapeHtml(project.topic)}</span><span>${escapeHtml(project.author)}</span></header>` +
    bodyHtml(slide) +
    `<footer><span>${escapeHtml(date)}</span><span>${number}</span></footer>` +
    `</div></section>`
  );
}

const STYLES = `
*{box-sizing:border-box}
body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#111;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.slide{display:none;width:min(100vw,calc(100vh*16/9));aspect-ratio:16/9;container-type:inline-size;background:#fff;color:#0f172a;overflow:hidden}
.slide.active{display:block}
.inner{height:100%;display:flex;flex-direction:column}
.cover{align-items:center;justify-content:center;gap:2cqw;padding:6cqw;text-align:center;background:#4338ca;color:#fff}
.cover h1{margin:0;font-size:6cqw;line-height:1.15}
.cover p{margin:0;font-size:3cqw;color:#e0e7ff;white-space:pre-wrap}
header,footer{display:flex;justify-content:space-between;padding:1.2cqw 3cqw;font-size:1.6cqw;color:#64748b}
header{border-bottom:1px solid #e2e8f0}
footer{border-top:1px solid #e2e8f0}
.body{flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column;gap:2cqw;padding:3cqw}
.body h2{margin:0;font-size:3.5cqw;line-height:1.15}
.text-only{padding:4cqw;gap:2.5cqw}
.text-only h2{font-size:4.5cqw}
.text-only p,.cols p{margin:0;white-space:pre-wrap;line-height:1.6}
.text-only p{font-size:2.6cqw}
.cols{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:3cqw}
.cols p{font-size:2.4cqw}
.img{flex:1;min-height:0;display:flex}
.img img{width:100%;height:100%;object-fit:contain}
.ph{width:100%;height:100%;display:flex;align-items:center;justify-content:center;border:2px dashed #cbd5e1;border-radius:1cqw;font-size:2cqw;color:#94a3b8;text-align:center}
.nav{position:fixed;right:16px;bottom:16px;display:flex;gap:12px;align-items:center;padding:8px 12px;border-radius:8px;background:rgba(0,0,0,.6);color:#fff;font-size:14px;opacity:.15;transition:opacity .2s}
.nav:hover{opacity:1}
.nav button{background:none;border:0;color:#fff;font-size:18px;cursor:pointer}
@media print{
@page{size:297mm 210mm;margin:0}
body{display:block;height:auto;background:#fff}
.slide,.slide.active{display:block;width:297mm;height:210mm;aspect-ratio:auto;break-after:page;page-break-after:always;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.slide:last-child{break-after:auto;page-break-after:auto}
.nav{display:none}
}`;

const SCRIPT = `
(function(){
var s=[].slice.call(document.querySelectorAll('.slide')),i=0,c=document.getElementById('counter');
function show(n){if(n<0||n>=s.length)return;i=n;s.forEach(function(e,k){e.classList.toggle('active',k===i)});c.textContent=(i+1)+' / '+s.length}
document.addEventListener('keydown',function(e){if(e.key==='ArrowRight'||e.key===' ')show(i+1);else if(e.key==='ArrowLeft')show(i-1)});
document.getElementById('prev').onclick=function(){show(i-1)};
document.getElementById('next').onclick=function(){show(i+1)};
show(0);
})();`;

/**
 * Genera un documento HTML autónomo (CSS y JS embebidos) con todas las slides.
 * En pantalla navega con las flechas; al imprimir (@media print) cada slide es una página.
 */
export function buildStandaloneHtml(project: Project): string {
  const date = formatDate(project.createdAt);
  const slides = [...project.slides]
    .sort((a, b) => a.order - b.order)
    .map((slide, index) => slideHtml(slide, index + 1, project, date))
    .join('\n');

  return (
    `<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">\n` +
    `<title>${escapeHtml(project.name)}</title>\n<style>${STYLES}</style>\n</head>\n<body>\n` +
    `${slides}\n` +
    `<div class="nav"><button id="prev" aria-label="Anterior">‹</button><span id="counter"></span><button id="next" aria-label="Siguiente">›</button></div>\n` +
    `<script>${SCRIPT}</script>\n</body>\n</html>`
  );
}
