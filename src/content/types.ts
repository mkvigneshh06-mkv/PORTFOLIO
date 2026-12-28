/** Where a statement about me comes from. `writeup` is section 6 of the design spec. */
export type Source = 'resume' | 'brief' | 'writeup';

export interface Fact {
  text: string;
  source: Source;
}

export type StationId = 'about' | 'projects' | 'research' | 'resume' | 'contact';

export interface StationCopy {
  id: StationId;
  /** Preset label, also used by the dial's spoken value. */
  name: string;
  /** The time of night this station sits at. */
  time: string;
  title: string;
  body: string;
  /** Text of the button into the full page. */
  action: string;
  /** Page description for search results and shared links. */
  description: string;
}

export interface Project {
  slug: 'cardio-sos' | 'know-your-nutrients';
  name: string;
  problem?: Fact;
  built: Fact;
  how?: Fact[];
  /** Leave out until the real status is known. The page hides the row. */
  status?: Fact;
  madeWith?: Fact;
}

export interface Baseline {
  label: string;
  note: string;
  scores: { name: string; value: string }[];
  source: Source;
  text: string;
}

export interface Study {
  slug: 'naalu-belebele' | 'trustml' | 'telkom';
  name: string;
  dates: string;
  status: 'Ongoing' | 'Complete';
  question: string;
  /** A plain explanation of a term, not a claim about the study. */
  inPlainWords?: string;
  facts: Fact[];
  baseline?: Baseline;
  next?: Fact;
  madeWith?: Fact;
}

export interface ResumeEntry {
  title: string;
  detail?: string;
  when?: string;
  points?: string[];
}

export interface ResumeSection {
  heading: string;
  text?: string;
  entries?: ResumeEntry[];
  list?: string[];
}
