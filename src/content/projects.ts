import type { Project } from './types.ts';

export const projects: Project[] = [
  {
    slug: 'cardio-sos',
    name: 'Cardio-SOS',
    built: {
      text: 'A wearable built to predict a possible heart attack and alert an emergency contact. It’s a student project, not a medical device.',
      source: 'resume',
    },
    problem: {
      text: 'Body readings only help in an emergency if someone else can see them. I wanted heart readings, movement and location to reach a person who isn’t in the room.',
      source: 'writeup',
    },
    how: [
      {
        text: 'An ESP32 board reads three parts: an optical sensor for estimated heart rate and blood oxygen, a motion sensor for tilt, and a GPS module for position.',
        source: 'writeup',
      },
      {
        text: 'It packs the readings into one small JSON message and posts it to a server over Wi-Fi. Then it waits five seconds and does it again.',
        source: 'writeup',
      },
      {
        text: 'Every message also says whether the GPS position is valid, so a missing signal isn’t mistaken for a real location.',
        source: 'writeup',
      },
    ],
    madeWith: { text: 'Arduino C++, ESP32, MAX30102, MPU6050, GPS', source: 'writeup' },
  },
  {
    slug: 'know-your-nutrients',
    name: 'Know Your Nutrients',
    built: {
      text: 'An app that adds up the calories and nutrients in what you ate, then flags what looks low and what looks too high.',
      source: 'resume',
    },
    problem: {
      text: 'It’s hard to look at a day of meals and tell which nutrients you’re short of. It’s harder still to know when you’ve had too much of one.',
      source: 'writeup',
    },
    how: [
      {
        text: 'You enter your age, gender, weight, and whether you’re pregnant or breastfeeding. Then you add the foods you ate and how much.',
        source: 'writeup',
      },
      {
        text: 'The app looks each food up in a dataset of Indian foods, adds up the nutrients, and compares the totals with the recommended amounts for someone like you.',
        source: 'writeup',
      },
      {
        text: 'Each nutrient comes back as below, within or above range. If one passes its safe upper limit, the app warns you and explains the possible effects.',
        source: 'writeup',
      },
    ],
    madeWith: { text: 'Python, Google Colab, ipywidgets, Excel datasets', source: 'writeup' },
  },
];
