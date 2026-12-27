/** Shared notification sound preference + louder alert tone for staff UI. */

let soundEnabled = true;
const listeners = new Set<() => void>();
let sharedCtx: AudioContext | null = null;
let unlockBound = false;
let silentAudio: HTMLAudioElement | null = null;
let chimeAudio: HTMLAudioElement | null = null;
let lastPlayedAt = 0;
const TONE_COOLDOWN_MS = 800;

// Minimal valid WAV (1 silent sample) — unlock only, never the audible chime.
const SILENT_WAV =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

type AudioContextState = AudioContext["state"] | "interrupted";

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

function getAudioContext(): AudioContext | null {
  const AC = getAudioContextConstructor();
  if (!AC) return null;
  if (!sharedCtx || sharedCtx.state === "closed") {
    sharedCtx = new AC();
  }
  return sharedCtx;
}

async function resumeContext(ctx: AudioContext): Promise<boolean> {
  try {
    if ((ctx.state as AudioContextState) === "suspended" || (ctx.state as AudioContextState) === "interrupted") {
      await ctx.resume();
    }
  } catch {
    /* ignore */
  }
  return ctx.state === "running";
}

function playToneOnContext(ctx: AudioContext) {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.9, now + 0.02);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
  master.connect(ctx.destination);

  const playNote = (freq: number, start: number, duration: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.55, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  };

  playNote(880, now, 0.18);
  playNote(1174.66, now + 0.2, 0.28);
}

function notificationBeepDataUri(): string {
  const sampleRate = 22050;
  const duration = 0.45;
  const n = Math.floor(sampleRate * duration);
  const bytes = new Uint8Array(44 + n * 2);
  const view = new DataView(bytes.buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + n * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i += 1) {
    const t = i / sampleRate;
    const freq = t < 0.18 ? 880 : 1174.66;
    const env = t < 0.18 ? 1 - t / 0.18 : Math.max(0, 1 - (t - 0.18) / 0.27);
    const sample = Math.max(-1, Math.min(1, Math.sin(2 * Math.PI * freq * t) * env * 0.55));
    view.setInt16(44 + i * 2, sample * 32767, true);
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function getChimeAudio(): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;
  if (!chimeAudio) {
    chimeAudio = new Audio(notificationBeepDataUri());
    chimeAudio.preload = "auto";
  }
  return chimeAudio;
}

async function playChimeHtmlAudio(): Promise<boolean> {
  const audio = getChimeAudio();
  if (!audio) return false;
  try {
    audio.currentTime = 0;
    audio.volume = 1;
    await audio.play();
    return true;
  } catch {
    return false;
  }
}

async function unlockSilentHtmlAudio() {
  if (typeof Audio === "undefined") return;
  if (!silentAudio) {
    silentAudio = new Audio(SILENT_WAV);
    silentAudio.preload = "auto";
  }
  try {
    silentAudio.volume = 0;
    silentAudio.currentTime = 0;
    await silentAudio.play();
    silentAudio.pause();
    silentAudio.currentTime = 0;
  } catch {
    /* still waiting for a user gesture */
  }
}

/** Resume Web Audio after a user gesture (needed in Tauri / strict autoplay). Never plays the chime. */
export function unlockNotificationAudio() {
  const ctx = getAudioContext();
  if (ctx) void resumeContext(ctx);
  void unlockSilentHtmlAudio();
}

/** Keep audio unlock armed for the whole dashboard session (cable alerts arrive later). */
export function armNotificationAudioUnlock() {
  if (unlockBound || typeof window === "undefined") return;
  unlockBound = true;

  const unlock = () => unlockNotificationAudio();
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") unlock();
  });
}

export function isNotificationSoundEnabled() {
  return soundEnabled;
}

export function setNotificationSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
  listeners.forEach((fn) => fn());
}

export function subscribeNotificationSoundEnabled(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Play a short two-tone chime (audible on busy kitchen floors). */
export async function playNotificationTone() {
  if (!soundEnabled) return;
  const nowMs = Date.now();
  if (nowMs - lastPlayedAt < TONE_COOLDOWN_MS) return;
  armNotificationAudioUnlock();

  try {
    const shared = getAudioContext();
    if (shared && (await resumeContext(shared))) {
      playToneOnContext(shared);
      lastPlayedAt = Date.now();
      return;
    }

    if (await playChimeHtmlAudio()) {
      lastPlayedAt = Date.now();
      return;
    }

    const AC = getAudioContextConstructor();
    if (!AC) return;
    const fresh = new AC();
    if (!(await resumeContext(fresh))) {
      void fresh.close();
      return;
    }
    playToneOnContext(fresh);
    lastPlayedAt = Date.now();
    window.setTimeout(() => {
      void fresh.close();
    }, 700);
  } catch {
    /* autoplay policy or unsupported environment */
  }
}
