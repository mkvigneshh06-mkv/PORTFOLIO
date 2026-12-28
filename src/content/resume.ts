import type { ResumeSection } from './types.ts';

/** Mirrors the PDF. Change both together, then run scripts/public-pdf.py. */
export const resume: ResumeSection[] = [
  {
    heading: 'Summary',
    text: 'I am a passionate B.Tech student specializing in Artificial Intelligence and Data Science, with a strong foundation in programming, machine learning and data analytics. I enjoy solving real-world problems through data-driven approaches and intelligent systems. My interests include developing AI-based applications, exploring emerging technologies and continuously improving my technical and analytical skills.',
  },
  {
    heading: 'Education',
    entries: [
      {
        title: 'B.Tech, Artificial Intelligence and Data Science',
        detail: 'Coimbatore Institute of Technology, Coimbatore. GPA: 8.3/10',
        when: 'Expected 2028',
      },
      { title: 'Higher Secondary Education', detail: 'DAV Sr. Sec. School, Chennai', when: '2024' },
    ],
  },
  {
    heading: 'Research experience',
    entries: [
      {
        title: 'Research Intern, Telkom University, Indonesia',
        detail: 'International Mobility Program on Digital Innovation, AI & Smart Community Empowerment',
        when: 'May 2026',
        points: ['Applied Graph Neural Networks to detect financial contagion in the Indonesian Stock Exchange.'],
      },
    ],
  },
  {
    heading: 'Projects',
    entries: [
      {
        title: 'Naalu-Belebele, independent research project',
        detail: 'Ongoing. PyTorch, Hugging Face Transformers, GPTQ. Code and dataset release planned for 2027.',
        when: 'Dec 2026 – Present',
        points: [
          'Designed a study testing whether accuracy loss in small language models compressed to 4 or 3 bits follows token count or language, using 900 questions in four forms of Tamil and English.',
          'Ran full-precision (FP16) baselines for Sarvam-1, Llama-3.2-3B and Qwen2.5-3B on Kaggle GPUs, using a scorer backed by ~500 automated tests; Qwen2.5-3B scored 82.7% in English and 41.1% in Tamil script.',
          'Ran GPTQ 4-bit and 3-bit quantization, and measured a 0.33% change in answers from a library upgrade.',
          'As a native Tamil speaker, set the spelling rules for a romanization pipeline covering 72,441 words.',
        ],
      },
      {
        title: 'TrustML, independent research project',
        detail: 'Ongoing. Python, scikit-learn, Docker, Ollama. Preprint planned for 2027.',
        when: 'Nov 2026 – Present',
        points: [
          'Leading a study of whether AI fixes for data leakage in machine learning code can be independently verified, comparing four approaches from a rule-based baseline to checker-guided retries.',
          'Set the study rules: freeze the 240-task benchmark, checker and analysis plan before final testing.',
          'Completed the full test run (160 tasks × 5 repeats) with Qwen2.5-Coder 7B on a laptop GPU; labelling is in progress and results are pending.',
        ],
      },
      {
        title: 'Know Your Nutrients',
        detail: 'Machine learning, health app',
        points: [
          'Built an app that calculates calorie and macronutrient intake and uses machine learning to flag possible nutrient deficiencies and related disease risks.',
        ],
      },
      {
        title: 'Cardio-SOS',
        detail: 'Wearable device, predictive health, IoT',
        points: ['Developed a wearable device that predicts a possible heart attack and alerts an emergency contact.'],
      },
    ],
  },
  {
    heading: 'Skills',
    list: [
      'Python',
      'Hugging Face Transformers',
      'Machine learning',
      'Data analytics',
      'Generative AI',
      'LLM quantization & evaluation',
      'Full-stack development',
      'Docker',
      'Git',
      'pytest',
    ],
  },
  {
    heading: 'Certifications',
    list: ['Python Full Stack Development, Revature', 'Full Stack Generative AI Systems Engineer, Revature'],
  },
  {
    heading: 'Achievements and events',
    entries: [
      { title: 'Finalist, AICRAFT 2.0', detail: 'Technical event at Amity University, Noida' },
      { title: 'Perpetual Fest', detail: 'IoT project expo at Coimbatore Institute of Technology' },
      {
        title: 'Transforming Healthcare with AI',
        detail: '3-day workshop by Amrita Vishwa Vidyapeetham, Coimbatore',
      },
    ],
  },
];
