/**
 * The last value the keypad submitted for each exercise (in memory only). The skin's praiseFor receives just the
 * exercise, so this lets it praise an answer worked with g = 9.8 with its own line ("our cards round g to 10").
 */
export const submitted = new Map<string, number>();
