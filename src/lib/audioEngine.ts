import type { Language } from '../types/jarvis';

// 100% procedural Web Audio API sound cues + native browser Web Speech API (zero external files or APIs)

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playToneCue(kind: 'listen' | 'confirm' | 'alarm', enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  if (kind === 'listen') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  } else if (kind === 'confirm') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  } else if (kind === 'alarm') {
    [0, 0.22, 0.44].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now + offset);
      osc.frequency.setValueAtTime(1108, now + offset + 0.08);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.08, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.19);
    });
  }
}

export function speakText(
  text: string,
  lang: Language,
  rate: number,
  enabled: boolean,
  onStart?: () => void,
  onEnd?: () => void,
): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, 420);
    if (!clean) {
      onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(clean);
    const hasPersian = /[\u0600-\u06FF]/.test(clean);
    const targetLang = hasPersian ? 'fa-IR' : lang === 'fa' ? 'fa-IR' : 'en-US';
    utterance.lang = targetLang;
    utterance.rate = Math.min(1.6, Math.max(0.7, rate));

    const voices = window.speechSynthesis.getVoices();
    const prefix = targetLang.slice(0, 2);
    const matched = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (matched) {
      utterance.voice = matched;
    }

    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();

    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export interface SpeechRecognitionHandle {
  stop: () => void;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startVoiceRecognition(
  lang: Language,
  callbacks: {
    onInterim: (transcript: string) => void;
    onFinal: (transcript: string) => void;
    onError: (code: string) => void;
    onEnd: () => void;
  },
): SpeechRecognitionHandle | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = lang === 'fa' ? 'fa-IR' : 'en-US';
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  let finalized = false;

  rec.onresult = (event) => {
    let interim = '';
    let finalText = '';
    for (let i = 0; i < event.results.length; i++) {
      const res = event.results[i];
      if (res.isFinal) {
        finalText += res[0].transcript;
      } else {
        interim += res[0].transcript;
      }
    }
    if (finalText.trim()) {
      finalized = true;
      callbacks.onFinal(finalText.trim());
    } else if (interim.trim()) {
      callbacks.onInterim(interim.trim());
    }
  };

  rec.onerror = (e) => {
    callbacks.onError(e.error || 'unknown');
  };

  rec.onend = () => {
    if (!finalized) {
      callbacks.onEnd();
    } else {
      callbacks.onEnd();
    }
  };

  try {
    rec.start();
  } catch {
    callbacks.onError('start_failed');
    return null;
  }

  return {
    stop: () => {
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    },
  };
}

export interface MicMeterHandle {
  stop: () => void;
}

export async function startMicEnergyMeter(onLevel: (level: number) => void): Promise<MicMeterHandle | null> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return null;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = getAudioContext();
    if (!ctx) {
      stream.getTracks().forEach((t) => t.stop());
      return null;
    }
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);

    const data = new Uint8Array(analyser.frequencyBinCount);
    let active = true;
    let rafId = 0;

    const sample = () => {
      if (!active) return;
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      onLevel(Math.min(1, rms * 4.5));
      rafId = requestAnimationFrame(sample);
    };
    rafId = requestAnimationFrame(sample);

    return {
      stop: () => {
        active = false;
        cancelAnimationFrame(rafId);
        source.disconnect();
        stream.getTracks().forEach((t) => t.stop());
        onLevel(0);
      },
    };
  } catch {
    return null;
  }
}
