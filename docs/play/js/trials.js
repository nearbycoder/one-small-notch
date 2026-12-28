// Twelve seeded valleys for after the credits. Pars come from tools/pars.mjs.
const SEED = [4100, 5103, 4174, 4211, 4248, 4285, 4322, 4359, 5804, 5906, 6001, 4507]
const PAR = [4, 5, 6, 5, 4, 6, 6, 4, 5, 7, 5, 5]
export const trials = ['First Neighbour', 'Two Doors Down', 'The Widow\'s Steps', 'Long Bottom', 'Old Tannery', 'Crooked Row', 'The Nine Pans', 'Halfway House', 'Salt Stair', 'Hewn Yard', 'The Far Side', 'Last Before the Pass'].map((name, i) => ({name, seed: SEED[i], par: PAR[i]}))
