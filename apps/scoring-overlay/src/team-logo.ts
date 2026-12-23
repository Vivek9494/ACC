import './team-logo.css';
import type { MatchContext } from './types';

export function teamLogoUrl(
  ctx: MatchContext | null,
  teamId: string | null,
): string | null {
  return (teamId && ctx?.logosByTeamId[teamId]?.trim()) || null;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Initials square drawn in a 100×100 viewBox; text is 40% of the square. */
const INITIALS_FONT = "800 40px 'Barlow Condensed', 'Barlow', sans-serif";
const INITIALS_MAX_WIDTH = 84;

let measureCtx: CanvasRenderingContext2D | null | undefined;

function initialsWidth(text: string): number {
  if (measureCtx === undefined) {
    measureCtx = document.createElement('canvas').getContext('2d');
  }
  if (!measureCtx) {
    return 0;
  }
  measureCtx.font = INITIALS_FONT;
  return measureCtx.measureText(text).width;
}

/**
 * Square initials fallback. The SVG fills the badge box and scales its square
 * viewBox like the logo's `object-fit: contain`, so it sits exactly where a square logo would.
 */
function setInitials(shield: HTMLElement, initials: string): void {
  let svg = shield.querySelector<SVGSVGElement>(':scope > .team-initials');
  if (!svg) {
    svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'team-initials');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    const bg = document.createElementNS(SVG_NS, 'rect');
    bg.setAttribute('class', 'team-initials-bg');
    bg.setAttribute('width', '100');
    bg.setAttribute('height', '100');
    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('class', 'team-initials-text');
    label.setAttribute('x', '50');
    label.setAttribute('y', '50');
    label.setAttribute('dy', '0.35em');
    label.setAttribute('text-anchor', 'middle');
    svg.append(bg, label);
    shield.prepend(svg);
  }
  const label = svg.querySelector('text');
  const text = initials.trim() || '?';
  if (!label || label.textContent === text) {
    return;
  }
  label.textContent = text;
  if (initialsWidth(text) > INITIALS_MAX_WIDTH) {
    label.setAttribute('textLength', String(INITIALS_MAX_WIDTH));
    label.setAttribute('lengthAdjust', 'spacingAndGlyphs');
  } else {
    label.removeAttribute('textLength');
    label.removeAttribute('lengthAdjust');
  }
}

/** Presigned URLs change signature on every context fetch; the object path identifies the logo. */
function logoIdentity(url: string): string {
  return url.startsWith('data:') ? url : url.split('?')[0];
}

/**
 * Puts a team logo inside an initials badge. The badge gets `has-logo` only once the
 * image has loaded; with no URL or a failed load the initials square stays. The same logo
 * with a re-signed URL is left alone so it never blinks.
 */
export function setTeamLogo(shield: HTMLElement, logoUrl: string | null, initials: string): void {
  setInitials(shield, initials);
  const existing = shield.querySelector<HTMLImageElement>(':scope > .team-logo');
  const current = existing?.dataset.logoId ?? null;
  const next = logoUrl ? logoIdentity(logoUrl) : null;
  if (current === next) {
    return;
  }
  existing?.remove();
  shield.classList.remove('has-logo');
  if (!logoUrl || !next) {
    return;
  }
  const logo = document.createElement('img');
  logo.className = 'team-logo';
  logo.alt = '';
  logo.decoding = 'async';
  logo.dataset.logoId = next;
  logo.onload = () => {
    if (logo.isConnected) {
      shield.classList.add('has-logo');
    }
  };
  // A failed image stays hidden in place so score updates don't re-request it.
  logo.onerror = () => {
    if (logo.isConnected) {
      shield.classList.remove('has-logo');
    }
  };
  logo.src = logoUrl;
  shield.appendChild(logo);
}
