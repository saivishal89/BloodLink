const SOUND_PREF_KEY = 'bloodlink_alert_sound_enabled';
let sharedAudioCtx = null;
let unlockInstalled = false;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

export function isAlertSoundEnabled() {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SOUND_PREF_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setAlertSoundEnabled(enabled) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

/**
 * Unlocks Web Audio on the first user tap/click so incoming emergency alerts
 * can play the custom BloodLink chime inside mobile browsers and APK WebViews.
 */
export function installAlertSoundUnlock() {
  if (typeof window === 'undefined' || unlockInstalled) return;
  unlockInstalled = true;

  const unlock = () => {
    try {
      const ctx = getAudioContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => undefined);
      }
    } catch {
      // ignore unlock errors
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('touchstart', unlock);
    window.removeEventListener('keydown', unlock);
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

/**
 * Plays BloodLink's custom 3-tone emergency alert chime (zero external audio files needed).
 */
export function playBloodLinkAlertSound({ urgent = true, force = false } = {}) {
  if (!force && !isAlertSoundEnabled()) return false;
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => undefined);
    }

    const now = ctx.currentTime + 0.02;
    const notes = urgent
      ? [
          { freq: 880, start: 0.0, dur: 0.16, gain: 0.22 },
          { freq: 1108.73, start: 0.19, dur: 0.16, gain: 0.24 },
          { freq: 1318.51, start: 0.38, dur: 0.26, gain: 0.26 },
          { freq: 880, start: 0.72, dur: 0.14, gain: 0.2 },
          { freq: 1318.51, start: 0.89, dur: 0.32, gain: 0.26 },
        ]
      : [
          { freq: 783.99, start: 0.0, dur: 0.14, gain: 0.16 },
          { freq: 1046.5, start: 0.17, dur: 0.24, gain: 0.18 },
        ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = urgent ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(note.gain, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.dur + 0.02);
    }
    return true;
  } catch {
    return false;
  }
}
