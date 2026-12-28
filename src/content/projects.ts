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
      text: 'You can’t see how someone is doing from another place. The aim was to let heart readings, movement and location be followed from far away.',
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
      text: 'A plate of food doesn’t list its nutrients. The aim was to show people what they may be short of, and what they may be getting too much of.',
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
