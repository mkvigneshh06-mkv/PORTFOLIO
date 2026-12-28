import type { StationCopy } from './types.ts';

/** The five main stations, in dial order. Frequencies live in src/lib/tuning/stations.ts. */
export const stationCopy: StationCopy[] = [
  {
    id: 'about',
    name: 'About',
    time: '8 pm, dusk',
    title: 'Good evening.',
    body: 'I’m Vignesh, a B.Tech student in AI and data science at Coimbatore Institute of Technology. You’re listening to my portfolio. Turn the dial and the night moves on.',
    action: 'Read about me',
    description:
      'M K Vignesh is a B.Tech student in Artificial Intelligence and Data Science at Coimbatore Institute of Technology, running two independent studies.',
  },
  {
    id: 'projects',
    name: 'Projects',
    time: 'Midnight',
    title: 'Things I’ve built',
    body: 'A wearable health monitor and a nutrition app. Each has a small illustration you can play with.',
    action: 'See the projects',
    description:
      'Two projects by M K Vignesh: Cardio-SOS, a wearable health monitor, and Know Your Nutrients, a nutrition app. How each one works.',
  },
  {
    id: 'research',
    name: 'Research',
    time: '3 am, raining',
    title: 'Still awake, still asking',
    body: 'Two studies in progress: one on compressed language models, one on AI fixes for machine learning code. Before that, a research internship in Indonesia.',
    action: 'Read the research',
    description:
      'Research by M K Vignesh: compressed language models across four forms of Tamil and English, verifying AI fixes for data leakage, and financial contagion.',
  },
  {
    id: 'resume',
    name: 'Resume',
    time: '5 am, almost light',
    title: 'The short version',
    body: 'B.Tech expected 2028. Research intern at Telkom University. AICRAFT 2.0 finalist.',
    action: 'Open my resume',
    description: 'The resume of M K Vignesh: education, research, projects, skills and certifications. Read it here or download the PDF.',
  },
  {
    id: 'contact',
    name: 'Contact',
    time: 'Sunrise',
    title: 'You made it to morning',
    body: 'Thanks for staying up. Say hello before you go.',
    action: 'Get in touch',
    description: 'How to reach M K Vignesh: email, LinkedIn and GitHub.',
  },
];

export const notFound = {
  time: 'Off the dial',
  title: 'Dead air',
  body: 'There’s no station at this address.',
  action: 'Back to the radio',
};
