import type { Study } from './types.ts';

export const studies: Study[] = [
  {
    slug: 'naalu-belebele',
    name: 'Naalu-Belebele',
    dates: 'December 2026 to present',
    status: 'Ongoing',
    question: 'When a small language model is compressed, does the damage follow token count or language?',
    inPlainWords:
      'Compressing a model means storing its numbers with fewer bits, so it fits on smaller machines. Tokens are the pieces a model cuts text into. The same sentence can take many more pieces in one script than in another.',
    facts: [
      {
        text: 'I ask models the same 900 reading questions in four forms: Tamil script, romanized Tamil, Tanglish and English. “Naalu” means “four” in Tamil.',
        source: 'brief',
      },
      {
        text: 'So far I’ve run full-precision baselines for Sarvam-1, Llama-3.2-3B and Qwen2.5-3B, and compressed models to 4 and 3 bits with GPTQ.',
        source: 'resume',
      },
      {
        text: 'The scorer is backed by about 500 automated tests. I also measured how much a library upgrade changes the answers by itself: 0.33%.',
        source: 'resume',
      },
    ],
    baseline: {
      label: 'Qwen2.5-3B, full precision, before compression',
      note: 'This is the starting point, not a finding. Compression results are pending.',
      scores: [
        { name: 'English', value: '82.7%' },
        { name: 'Tamil script', value: '41.1%' },
      ],
      text: 'Baseline scores',
      source: 'resume',
    },
    next: { text: 'Code and dataset release planned for 2027.', source: 'resume' },
    madeWith: { text: 'PyTorch, Hugging Face Transformers, GPTQ', source: 'resume' },
  },
  {
    slug: 'trustml',
    name: 'TrustML',
    dates: 'November 2026 to present',
    status: 'Ongoing',
    question: 'Can AI fixes for data leakage in machine learning code be independently verified?',
    inPlainWords:
      'Data leakage is when information from the test data slips into training. The model then looks better than it really is.',
    facts: [
      {
        text: 'I’m comparing four approaches, from a rule-based baseline to retries guided by a checker.',
        source: 'resume',
      },
      {
        text: 'The rules came first: the 240-task benchmark, the checker and the analysis plan are frozen before final testing.',
        source: 'resume',
      },
      {
        text: 'The full test run is done: 160 tasks, five repeats each, with Qwen2.5-Coder 7B on a laptop GPU. Labelling is in progress and results are pending.',
        source: 'resume',
      },
    ],
    next: { text: 'Preprint planned for 2027.', source: 'resume' },
    madeWith: { text: 'Python, scikit-learn, Docker, Ollama', source: 'resume' },
  },
  {
    slug: 'telkom',
    name: 'Research internship, Telkom University, Indonesia',
    dates: 'May 2026',
    status: 'Complete',
    question: 'Can graph neural networks detect financial contagion in the Indonesian Stock Exchange?',
    inPlainWords:
      'Financial contagion is trouble that spreads from one company or market to others. A graph neural network learns from how things are connected.',
    facts: [
      {
        text: 'I applied graph neural networks to analyse and detect contagion between companies on the exchange.',
        source: 'brief',
      },
      {
        text: 'The internship was part of the International Mobility Program on Digital Innovation, AI & Smart Community Empowerment.',
        source: 'resume',
      },
    ],
  },
];

/** Shown once under the studies. */
export const howIWork = {
  text: 'I write the code for Naalu-Belebele and TrustML with AI assistants, under my direction. I lead the studies, make the research decisions and run the experiments.',
  source: 'brief' as const,
};
