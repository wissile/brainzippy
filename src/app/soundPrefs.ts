/**
 * Sound settings on this device (D-054): two independent switches.
 * - `muted`: all sound off (voice, sound effects and music). Captions still show.
 * - `musicOn`: the looping background music only; voice and sound effects ignore it.
 * Pure rules so the two top-bar buttons and the grown-ups switches behave the same everywhere (unit-tested).
 */
export interface SoundPrefs {
  muted: boolean;
  musicOn: boolean;
}

/** Music is heard only when sound is on and music is on: the Music button shows "off" otherwise. */
export const musicAudible = (p: SoundPrefs): boolean => !p.muted && p.musicOn;

/**
 * The Music button. While everything is muted, the child asked for music, so sound comes back on with music on
 * (never a dead button). Otherwise it flips music only.
 */
export function pressMusic(p: SoundPrefs): SoundPrefs {
  if (p.muted) return { muted: false, musicOn: true };
  return { muted: false, musicOn: !p.musicOn };
}

/** The Sound button: all sound off or on. Unmuting restores the saved music preference. */
export function pressSound(p: SoundPrefs): SoundPrefs {
  return { muted: !p.muted, musicOn: p.musicOn };
}
