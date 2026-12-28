/** Brings the illustrations to life. Loaded when the first one comes near the screen. */
import {
  JARS, PLATE_ROOM, RANGE, START_PLATE, STATUS_WORDS,
  jarFill, nutrientStatus, packetText, plateSpot, plateTotals, possibleValues, storedPath, type Food,
} from '../illustrations.ts';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function cardio(fig: HTMLElement) {
  const $ = <T extends Element>(q: string) => fig.querySelector<T>(q)!;
  const slider = $<HTMLInputElement>('input');
  const arm = $<SVGGElement>('[data-arm]');
  const packet = $<SVGGElement>('[data-packet]');
  const light = $<SVGElement>('[data-light]');
  const svg = $<SVGSVGElement>('svg');
  let wait = 0;
  let shown = +slider.value;

  const send = () => {
    if (still()) return;
    packet.animate(
      [
        { transform: 'translate(196px, 118px) scale(0.3)', opacity: 0 },
        { transform: 'translate(240px, 82px) scale(1)', opacity: 1, offset: 0.25 },
        { transform: 'translate(300px, 72px) scale(1)', opacity: 1, offset: 0.6 },
        { transform: 'translate(372px, 100px) scale(1)', opacity: 1 },
      ],
      { duration: 700, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' },
    );
    light.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 250, delay: 700, fill: 'backwards' });
  };
  const show = () => {
    const deg = +slider.value;
    if (deg === shown) return;
    shown = deg;
    arm.setAttribute('transform', `rotate(${-deg} 60 210)`);
    slider.setAttribute('aria-valuetext', `${deg} degrees`);
    $('[data-message]').textContent = packetText(deg);
    clearTimeout(wait);
    wait = window.setTimeout(send, 180);
  };
  slider.addEventListener('input', show);

  const angleAt = (e: PointerEvent) => {
    const r = svg.getBoundingClientRect();
    const k = 480 / r.width;
    return (-Math.atan2((e.clientY - r.top) * k - 210, (e.clientX - r.left) * k - 60) * 180) / Math.PI;
  };
  let grip: number | null = null;
  arm.addEventListener('pointerdown', (e) => {
    if (grip !== null) return;
    grip = angleAt(e) - +slider.value;
    arm.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  arm.addEventListener('pointermove', (e) => {
    if (grip === null || !arm.hasPointerCapture(e.pointerId)) return;
    slider.value = String(angleAt(e) - grip);
    show();
  });
  arm.addEventListener('lostpointercapture', () => (grip = null));
}

function nutrients(fig: HTMLElement) {
  let plate: Food[] = [...START_PLATE];
  const said = fig.querySelector<HTMLElement>('[data-said]')!;
  const draw = () => {
    const spots = fig.querySelector('[data-plate]')!;
    while (spots.children.length > plate.length) spots.lastChild!.remove();
    plate.slice(spots.children.length).forEach((food) => {
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      const at = plateSpot(spots.children.length);
      use.setAttribute('href', `#food-${food}`);
      use.setAttribute('x', String(at.x));
      use.setAttribute('y', String(at.y));
      spots.append(use);
    });
    const totals = plateTotals(plate);
    for (const j of JARS) {
      const jar = fig.querySelector<HTMLElement>(`[data-jar=${j}]`)!;
      const status = nutrientStatus(totals[j], RANGE.low, RANGE.upper);
      jar.dataset.status = status;
      jar.querySelector<SVGElement>('[data-fill]')!.style.transform = `scaleY(${jarFill(totals[j]).toFixed(3)})`;
      jar.querySelector('[data-word]')!.textContent = STATUS_WORDS[status];
    }
    return JARS.map((j) => `Nutrient ${j.toUpperCase()}: ${STATUS_WORDS[nutrientStatus(totals[j], RANGE.low, RANGE.upper)].toLowerCase()}`).join('. ');
  };
  for (const b of fig.querySelectorAll<HTMLElement>('[data-add]')) {
    b.addEventListener('click', () => {
      if (plate.length >= PLATE_ROOM) {
        said.textContent = 'The plate is full. Clear it to start again.';
        return;
      }
      plate.push(b.dataset.add as Food);
      said.textContent = `Added ${b.dataset.add}. ${draw()}.`;
    });
  }
  fig.querySelector('[data-clear]')!.addEventListener('click', () => {
    plate = [];
    draw();
    said.textContent = 'The plate is empty.';
  });
}

function bits(fig: HTMLElement) {
  fig.addEventListener('change', (e) => {
    const n = +(e.target as HTMLInputElement).value;
    fig.querySelector('[data-stored]')!.setAttribute('d', storedPath(n));
    fig.querySelector('[data-said]')!.textContent = `${n} bits: ${possibleValues(n)}`;
  });
}

export function startFigure(fig: HTMLElement) {
  ({ cardio, nutrients, bits })[fig.dataset.figure as 'cardio' | 'nutrients' | 'bits'](fig);
  fig.dataset.live = '';
}
