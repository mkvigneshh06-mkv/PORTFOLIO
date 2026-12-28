/** What the window shows at each main station. Everything between is blended. */
export interface SceneKey {
  f: number;
  /** Top, middle and horizon of the sky. */
  sky: [string, string, string];
  /** Far, middle and near buildings. */
  layers: [string, string, string];
  haze: string;
  window: string;
  /** Share of windows with a light on. */
  lit: number;
  cloud: number;
  stars: number;
  moon: number;
  /** Height of the sun over the horizon, as a share of the city's height. Below 0 is hidden. */
  sun: number;
  rain: number;
  fog: number;
  neon: number;
  traffic: number;
  /** Behind text. Must stay dark enough for pale ink. */
  panel: string;
  /** City light falling on the radio and sill. */
  rim: string;
  glow: number;
}

export const keys: SceneKey[] = [
  {
    f: 88,
    sky: ['#2a1b5c', '#96417d', '#ff9169'],
    layers: ['#a34d7a', '#5c2b61', '#2b1238'],
    haze: '#e9736f',
    window: '#ffd27a',
    lit: 0.34, cloud: 0.55, stars: 0.12, moon: 0, sun: -0.22, rain: 0, fog: 0, neon: 0.55, traffic: 0.6,
    panel: '#2b1238',
    rim: '#ff8f6b',
    glow: 0.5,
  },
  {
    f: 92.5,
    sky: ['#0f0520', '#470a3d', '#dc2150'],
    layers: ['#6b1043', '#340a31', '#14041a'],
    haze: '#a01449',
    window: '#ffc48c',
    lit: 0.58, cloud: 0.12, stars: 0.9, moon: 1, sun: -0.3, rain: 0, fog: 0, neon: 1, traffic: 1,
    panel: '#1a0618',
    rim: '#ff4a6a',
    glow: 0.6,
  },
  {
    f: 97.3,
    sky: ['#06121f', '#0f2f43', '#2f6976'],
    layers: ['#1e4c5b', '#112f3e', '#071722'],
    haze: '#2c6472',
    window: '#ffdf9e',
    lit: 0.07, cloud: 0.3, stars: 0, moon: 0, sun: -0.3, rain: 1, fog: 1, neon: 0.42, traffic: 0.35,
    panel: '#071a26',
    rim: '#78bcc6',
    glow: 0.25,
  },
  {
    f: 101.1,
    sky: ['#27366c', '#7f79a9', '#f1b4aa'],
    layers: ['#8d7da6', '#574b7a', '#282040'],
    haze: '#c79bae',
    window: '#ffe2b0',
    lit: 0.1, cloud: 0.7, stars: 0.18, moon: 0.12, sun: -0.16, rain: 0, fog: 0.12, neon: 0.2, traffic: 0.3,
    panel: '#282040',
    rim: '#f0c0b8',
    glow: 0.4,
  },
  {
    f: 105.9,
    sky: ['#5c98c8', '#ffc498', '#ffe49c'],
    layers: ['#e69c81', '#a85b65', '#4c2340'],
    haze: '#ffcf96',
    window: '#fff0c4',
    lit: 0.04, cloud: 0.85, stars: 0, moon: 0, sun: 0.3, rain: 0, fog: 0, neon: 0, traffic: 0.5,
    panel: '#47203b',
    rim: '#ffdf9a',
    glow: 0.95,
  },
];
