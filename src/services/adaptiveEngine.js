/**
 * @fileOverview This file contains the core logic for the adaptive learning engine.
 */

/**
 * @typedef {'easy'|'medium'|'hard'|'veryHard'} Difficulty
 */

/**
 * Determines the next difficulty level based on the previous one and the user's score.
 * @param {Difficulty} previous - The previous difficulty level.
 * @param {number} scorePercent - The user's score percentage (0-100).
 * @returns {Difficulty} The next difficulty level.
 */
export function nextDifficulty(previous, scorePercent) {
  const ladder = ['easy', 'medium', 'hard', 'veryHard'];
  // Default to medium if no previous difficulty is provided
  const prevDifficulty = previous || 'medium';
  let idx = ladder.indexOf(prevDifficulty);

  // If score is high and not at max difficulty, increase difficulty
  if (scorePercent >= 85 && idx < ladder.length - 1) {
    idx++;
  // If score is low and not at min difficulty, decrease difficulty
  } else if (scorePercent < 50 && idx > 0) {
    idx--;
  }
  return ladder[idx];
}

/**
 * Updates the predicted band score using an exponential moving average formula.
 * @param {number|undefined} prevBand - The previous band score.
 * @param {number} scorePercent - The user's score percentage (0-100).
 * @returns {number} The new predicted band score.
 */
export function updatePredictedBand(prevBand, scorePercent) {
  // Map %→band delta (gentle EMA style)
  const base = prevBand ?? 6.0; // Default to 6.0 if no previous band
  const targetBand = (scorePercent / 100) * 3 + 4.5; // Maps 0-100% to a 4.5-7.5 band range
  const alpha = 0.35; // Smoothing factor
  let next = base + alpha * (targetBand - base);
  
  // Clamp the result between 4.0 and 9.0 and round to one decimal place
  return Math.max(4.0, Math.min(9.0, Number(next.toFixed(1))));
}

/**
 * Determines the user's weakest section based on the lowest current band score.
 * If there's a tie, it chooses the one that was least recently practiced.
 * @param {Array<Object>} sectionStates - An array of section state objects.
 * @returns {'listening'|'reading'|'writing'|'speaking'|null} The weakest section or null if no states are available.
 */
export function weakestSection(sectionStates) {
  if (!sectionStates || sectionStates.length === 0) {
    // Default to listening if no data is available
    return 'listening'; 
  }

  // Sort by currentBand ascending, then by updatedAt ascending (oldest first)
  const sorted = [...sectionStates].sort((a, b) => {
    const bandA = a.currentBand ?? 0;
    const bandB = b.currentBand ?? 0;
    if (bandA < bandB) return -1;
    if (bandA > bandB) return 1;

    // If bands are equal, the one updated longer ago is "weaker"
    const dateA = a.updatedAt ? new Date(a.updatedAt) : 0;
    const dateB = b.updatedAt ? new Date(b.updatedAt) : 0;
    return dateA - dateB;
  });

  return sorted[0].section;
}
