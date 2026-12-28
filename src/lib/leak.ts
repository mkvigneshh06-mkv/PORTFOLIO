/** Spot the Leak: a general teaching example, made up for this page. */
export const SCRIPT = [
  { code: 'data = load("houses.csv")', why: 'Loading is fine. Nothing has been split yet.' },
  { code: 'scaler = Scaler().fit(data)', why: '' },
  { code: 'train, test = split(data)', why: 'Splitting is right. Look at what happened before it.' },
  { code: 'model = Model()', why: 'A new model hasn’t seen anything yet.' },
  { code: 'model.fit(scaler(train))', why: 'Fitting on the training part is right. Ask what made the scaler.' },
  { code: 'model.score(scaler(test))', why: 'Scoring on the test part is right. Ask what made the scaler.' },
];
export const LEAK = 1;
export const FIXED = SCRIPT.map((l) => l.code);
FIXED[1] = 'train, test = split(data)';
FIXED[2] = 'scaler = Scaler().fit(train)';
export const SOLVED = 'That’s the leak. In this made-up script, the scaler learned from the test rows too. Split first, then fit on the training part.';
