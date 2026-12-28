import type { Fact } from './types.ts';

export const profile = {
  name: 'M K Vignesh',
  shortName: 'Vignesh',
  siteDescription:
    'M K Vignesh studies artificial intelligence and data science at Coimbatore Institute of Technology. Tune the radio to hear about his research, projects and resume.',

  /** The About page, one paragraph per entry. */
  about: [
    {
      text: 'I’m a B.Tech student in Artificial Intelligence and Data Science at Coimbatore Institute of Technology. I expect to graduate in 2028.',
      source: 'resume',
    },
    {
      text: 'I’m running two studies of my own right now. One asks what drives the damage when a small language model is compressed: the number of tokens, or the language. The other asks whether AI fixes for data leakage in machine learning code can be independently verified.',
      source: 'resume',
    },
    {
      text: 'I’m a native Tamil speaker, and that turned out to be useful. For the first study I set the spelling rules for writing 72,441 Tamil words in Roman letters.',
      source: 'resume',
    },
    {
      text: 'In May 2026 I was a research intern at Telkom University in Indonesia. I used graph neural networks to look for financial contagion in the Indonesian Stock Exchange.',
      source: 'resume',
    },
    {
      text: 'I write the code for both studies with AI assistants. I lead the studies, make the research decisions and run the experiments.',
      source: 'brief',
    },
  ] satisfies Fact[],

  onRepeat: {
    label: 'Dawn FM by The Weeknd',
    url: 'https://open.spotify.com/album/2nLOHgzXzwFEpl62zAgCEC',
  },

  links: {
    email: 'mkvigneshh06@gmail.com',
    linkedin: 'https://www.linkedin.com/in/mk-vignesh/',
    github: 'https://github.com/mkvigneshh06-mkv',
  },

  resumePdf: '/MK_Vignesh_Resume.pdf',
};
