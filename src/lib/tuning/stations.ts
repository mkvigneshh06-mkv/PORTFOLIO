export interface Station {
  id: string;
  /** Spoken name, used by the dial. */
  name: string;
  f: number;
  /** How far from the centre you can still hear it. */
  width: number;
  hidden: boolean;
}

const main = (id: string, name: string, f: number): Station => ({ id, name, f, width: 1.3, hidden: false });
const found = (id: string, name: string, f: number): Station => ({ id, name, f, width: 0.45, hidden: true });

export const stations: Station[] = [
  main('about', 'About', 88),
  found('blackout', 'Blackout, a hidden station', 90.3),
  main('projects', 'Projects', 92.5),
  found('night-shift', 'The Night Shift, a hidden station', 94.9),
  main('research', 'Research', 97.3),
  found('spot-the-leak', 'Spot the Leak, a hidden station', 99.2),
  main('resume', 'Resume', 101.1),
  main('contact', 'Contact', 105.9),
];

export const mainStations = stations.filter((s) => !s.hidden);
