export type VoiceProfileId =
  | 'wizard'
  | 'robot'
  | 'cheetah'
  | 'detective'
  | 'hero'
  | 'professor'
  | 'painter'
  | 'explorer';

export interface VoiceProfile {
  id: VoiceProfileId;
  name: string;
  avatar: string;
  description: string;
  pitch: number;
  rate: number;
  genderPref?: 'male' | 'female';
  toneTag: string;
  color: string;
}

export const VOICE_PROFILES: Record<VoiceProfileId, VoiceProfile> = {
  wizard: {
    id: 'wizard',
    name: 'Wizard Arthur',
    avatar: '🧙‍♂️',
    description: 'Deep, wise & mystical narrative tone',
    pitch: 0.76,
    rate: 0.86,
    genderPref: 'male',
    toneTag: 'Wise & Resonant',
    color: 'from-purple-600 to-indigo-700',
  },
  robot: {
    id: 'robot',
    name: 'Robo-GPS Guide',
    avatar: '🤖',
    description: 'Cyber synthesizer & crisp cadence',
    pitch: 0.58,
    rate: 0.94,
    toneTag: 'Cyber Synth',
    color: 'from-cyan-600 to-blue-700',
  },
  cheetah: {
    id: 'cheetah',
    name: 'Coach Cheetah',
    avatar: '🐆',
    description: 'High energy, fast & bouncy sports coach',
    pitch: 1.28,
    rate: 1.10,
    toneTag: 'High Energy',
    color: 'from-amber-500 to-orange-600',
  },
  detective: {
    id: 'detective',
    name: 'Detective Owl',
    avatar: '🦉',
    description: 'Calm, thoughtful mystery noir sleuth',
    pitch: 0.88,
    rate: 0.84,
    genderPref: 'male',
    toneTag: 'Calm Sleuth',
    color: 'from-emerald-700 to-teal-800',
  },
  hero: {
    id: 'hero',
    name: 'Conjunction Hero',
    avatar: '🦸',
    description: 'Bold, boisterous & theatrical superhero',
    pitch: 1.16,
    rate: 0.96,
    genderPref: 'male',
    toneTag: 'Bold Hero',
    color: 'from-rose-600 to-red-700',
  },
  professor: {
    id: 'professor',
    name: 'Professor Punctuation',
    avatar: '👩‍🏫',
    description: 'Crisp, articulate & scholarly teacher',
    pitch: 1.02,
    rate: 0.88,
    genderPref: 'female',
    toneTag: 'Articulate Teacher',
    color: 'from-pink-600 to-purple-700',
  },
  painter: {
    id: 'painter',
    name: 'Penny Paintbrush',
    avatar: '🎨',
    description: 'Sweet, vibrant & melodic artist',
    pitch: 1.34,
    rate: 0.92,
    genderPref: 'female',
    toneTag: 'Melodic Artist',
    color: 'from-fuchsia-500 to-pink-600',
  },
  explorer: {
    id: 'explorer',
    name: 'Explorer Aanya',
    avatar: '👧',
    description: 'Bright, cheerful & enthusiastic student',
    pitch: 1.42,
    rate: 0.96,
    genderPref: 'female',
    toneTag: 'Youthful Explorer',
    color: 'from-emerald-500 to-teal-600',
  },
};

export function inferVoiceProfile(characterName?: string, lessonTitle?: string): VoiceProfileId {
  const combined = `${characterName || ''} ${lessonTitle || ''}`.toLowerCase();
  if (combined.includes('wizard') || combined.includes('arthur') || combined.includes('leo') || combined.includes('magic') || combined.includes('noun') || combined.includes('article') || combined.includes('matrix')) {
    return 'wizard';
  }
  if (combined.includes('robo') || combined.includes('bot') || combined.includes('gps') || combined.includes('place value') || combined.includes('tower') || combined.includes('tens')) {
    return 'robot';
  }
  if (combined.includes('cheetah') || combined.includes('adverb') || combined.includes('speed') || combined.includes('fast') || combined.includes('comparison')) {
    return 'cheetah';
  }
  if (combined.includes('detective') || combined.includes('owl') || combined.includes('preposition') || combined.includes('barnaby') || combined.includes('sleuth') || combined.includes('subtraction')) {
    return 'detective';
  }
  if (combined.includes('hero') || combined.includes('conjunction') || combined.includes('captain') || combined.includes('plus') || combined.includes('addition') || combined.includes('super')) {
    return 'hero';
  }
  if (combined.includes('professor') || combined.includes('doctor') || combined.includes('punctuation') || combined.includes('speech') || combined.includes('quote') || combined.includes('dialogue') || combined.includes('sentence')) {
    return 'professor';
  }
  if (combined.includes('penny') || combined.includes('paint') || combined.includes('adjective') || combined.includes('color') || combined.includes('flora') || combined.includes('division') || combined.includes('brush')) {
    return 'painter';
  }
  if (combined.includes('aanya') || combined.includes('explorer') || combined.includes('hopper') || combined.includes('counting') || combined.includes('student') || combined.includes('num-rec')) {
    return 'explorer';
  }
  return 'wizard';
}

export interface SpeakOptions {
  text: string;
  lang?: 'English' | 'Hindi';
  voiceProfile?: VoiceProfileId;
  pitchMultiplier?: number;
  rateMultiplier?: number;
  onBoundary?: (charIndex: number, charLength?: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

class SoundService {
  private audioCtx: AudioContext | null = null;
  private isSpeechActive = false;
  private cachedVoices: SpeechSynthesisVoice[] = [];

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.cachedVoices = window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        this.cachedVoices = window.speechSynthesis.getVoices();
      };
    }
  }

  private getAudioContext(): AudioContext {
    if (!this.audioCtx) {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtxClass();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  public getAvailableVoiceProfiles(): VoiceProfile[] {
    return Object.values(VOICE_PROFILES);
  }

  public speak(
    textOrOptions: string | SpeakOptions,
    lang: 'English' | 'Hindi' = 'English',
    onEnd?: () => void
  ) {
    if (!('speechSynthesis' in window)) {
      if (typeof textOrOptions !== 'string' && textOrOptions.onEnd) {
        textOrOptions.onEnd();
      } else if (onEnd) {
        onEnd();
      }
      return;
    }

    const options: SpeakOptions =
      typeof textOrOptions === 'string'
        ? { text: textOrOptions, lang, onEnd }
        : textOrOptions;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(options.text);
    const targetLang = options.lang || lang;
    utterance.lang = targetLang === 'Hindi' ? 'hi-IN' : 'en-US';

    const profile = options.voiceProfile ? VOICE_PROFILES[options.voiceProfile] : null;
    const basePitch = profile ? profile.pitch : 1.05;
    const baseRate = profile ? profile.rate : 0.90;

    utterance.pitch = Math.max(0.4, Math.min(2.0, basePitch * (options.pitchMultiplier || 1)));
    utterance.rate = Math.max(0.5, Math.min(1.8, baseRate * (options.rateMultiplier || 1)));

    // Choose best matching browser voice for the profile
    if (this.cachedVoices.length > 0) {
      const langVoices = this.cachedVoices.filter((v) =>
        targetLang === 'Hindi'
          ? v.lang.toLowerCase().startsWith('hi')
          : v.lang.toLowerCase().startsWith('en')
      );

      if (langVoices.length > 0) {
        if (profile?.genderPref === 'female') {
          const femaleVoice = langVoices.find((v) =>
            /female|samantha|zira|victoria|karen|moira|fiona|veena/i.test(v.name)
          );
          if (femaleVoice) utterance.voice = femaleVoice;
        } else if (profile?.genderPref === 'male') {
          const maleVoice = langVoices.find((v) =>
            /male|david|daniel|alex|george|rishi|fred|arthur/i.test(v.name)
          );
          if (maleVoice) utterance.voice = maleVoice;
        } else {
          // Default selection
          utterance.voice = langVoices[0];
        }
      }
    }

    utterance.onstart = () => {
      this.isSpeechActive = true;
      if (options.onStart) options.onStart();
    };

    if (options.onBoundary) {
      utterance.onboundary = (event: SpeechSynthesisEvent) => {
        if (options.onBoundary) {
          options.onBoundary(event.charIndex, (event as unknown as { charLength?: number }).charLength || 5);
        }
      };
    }

    utterance.onend = () => {
      this.isSpeechActive = false;
      if (options.onEnd) options.onEnd();
      if (typeof textOrOptions === 'string' && onEnd) onEnd();
    };

    utterance.onerror = () => {
      this.isSpeechActive = false;
      if (options.onError) options.onError();
      if (options.onEnd) options.onEnd();
      if (typeof textOrOptions === 'string' && onEnd) onEnd();
    };

    window.speechSynthesis.speak(utterance);
  }

  public stopSpeaking() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      this.isSpeechActive = false;
    }
  }

  public isSpeaking(): boolean {
    return this.isSpeechActive || (window.speechSynthesis?.speaking ?? false);
  }

  // Pleasant chime for correct answers
  public playSuccessChime() {
    try {
      const ctx = this.getAudioContext();
      const now = ctx.currentTime;

      // Note 1 (E5 - 659.25Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(659.25, now);
      gain1.gain.setValueAtTime(0, now);
      gain1.gain.linearRampToValueAtTime(0.3, now + 0.05);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.45);

      // Note 2 (G#5 - 830.61Hz)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(830.61, now + 0.12);
      gain2.gain.setValueAtTime(0, now + 0.12);
      gain2.gain.linearRampToValueAtTime(0.35, now + 0.16);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.65);

      // Note 3 (B5 - 987.77Hz)
      const osc3 = ctx.createOscillator();
      const gain3 = ctx.createGain();
      osc3.type = 'triangle';
      osc3.frequency.setValueAtTime(987.77, now + 0.25);
      gain3.gain.setValueAtTime(0, now + 0.25);
      gain3.gain.linearRampToValueAtTime(0.4, now + 0.3);
      gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc3.connect(gain3);
      gain3.connect(ctx.destination);
      osc3.start(now + 0.25);
      osc3.stop(now + 0.95);
    } catch {
      // Audio context might be restricted before user gesture
    }
  }

  // Soft encouraging chime for try-again
  public playTryAgainSound() {
    try {
      const ctx = this.getAudioContext();
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.linearRampToValueAtTime(392, now + 0.2);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } catch {
      // Ignore
    }
  }

  // Tap button click
  public playTapSound() {
    try {
      const ctx = this.getAudioContext();
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch {
      // Ignore
    }
  }

  // Mastery celebratory fanfare
  public playCelebrationFanfare() {
    try {
      const ctx = this.getAudioContext();
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);

        gain.gain.setValueAtTime(0, now + idx * 0.12);
        gain.gain.linearRampToValueAtTime(0.3, now + idx * 0.12 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.6);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.65);
      });
    } catch {
      // Ignore
    }
  }

  // Satisfying coin / credit point reward sound (bright double chime)
  public playCreditRewardSound() {
    try {
      const ctx = this.getAudioContext();
      const now = ctx.currentTime;

      // Primary Coin Bell 1 (B5 - 987.77Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(987.77, now);
      gain1.gain.setValueAtTime(0, now);
      gain1.gain.linearRampToValueAtTime(0.35, now + 0.02);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.38);

      // Primary Coin Bell 2 (E6 - 1318.51Hz)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1318.51, now + 0.08);
      gain2.gain.setValueAtTime(0, now + 0.08);
      gain2.gain.linearRampToValueAtTime(0.4, now + 0.1);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.65);
    } catch {
      // Ignore
    }
  }

  // Interactive Kid Instrument sounds for tapping along to songs!
  public playInstrument(type: 'xylophone' | 'drum' | 'bell' | 'marimba' | 'magic') {
    try {
      const ctx = this.getAudioContext();
      const now = ctx.currentTime;

      if (type === 'xylophone') {
        const freqs = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5];
        const randomFreq = freqs[Math.floor(Math.random() * freqs.length)];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(randomFreq, now);
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.45);
      } else if (type === 'drum') {
        // Kick & pop
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.15);
        gain.gain.setValueAtTime(0.5, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.22);
      } else if (type === 'bell') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1174.66, now); // D6
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.65);
      } else if (type === 'magic') {
        // Sparkle harp arpeggio
        [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + i * 0.06);
          gain.gain.setValueAtTime(0.2, now + i * 0.06);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.4);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.06);
          osc.stop(now + i * 0.06 + 0.45);
        });
      }
    } catch {
      // Ignore
    }
  }

  // Play short melodic chord progression loop for song preview / backing beat
  private activeMusicTimer: number | null = null;

  public startSongMelody(bpm = 110, onBeat?: (beatCount: number) => void) {
    this.stopSongMelody();
    let beat = 0;
    const intervalMs = (60 / bpm) * 1000 * 0.5; // Eighth note pulse

    const chords = [
      [523.25, 659.25, 783.99], // C Major
      [440.0, 523.25, 659.25],  // A Minor
      [349.23, 440.0, 523.25],  // F Major
      [392.0, 493.88, 587.33],  // G Major
    ];

    this.activeMusicTimer = window.setInterval(() => {
      try {
        const ctx = this.getAudioContext();
        const now = ctx.currentTime;
        const chordIndex = Math.floor((beat % 16) / 4);
        const chord = chords[chordIndex];
        const noteIndex = beat % chord.length;
        const noteFreq = chord[noteIndex];

        // Soft melodic synth bell
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(noteFreq, now);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.28);

        // Light rhythm pop on every 2 beats
        if (beat % 2 === 0) {
          const bassOsc = ctx.createOscillator();
          const bassGain = ctx.createGain();
          bassOsc.type = 'triangle';
          bassOsc.frequency.setValueAtTime(130.81, now); // C3
          bassGain.gain.setValueAtTime(0.1, now);
          bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
          bassOsc.connect(bassGain);
          bassGain.connect(ctx.destination);
          bassOsc.start(now);
          bassOsc.stop(now + 0.18);
        }

        if (onBeat) onBeat(beat);
        beat++;
      } catch {
        // Ignore audio errors
      }
    }, intervalMs);
  }

  public stopSongMelody() {
    if (this.activeMusicTimer !== null) {
      clearInterval(this.activeMusicTimer);
      this.activeMusicTimer = null;
    }
  }
}

export const soundService = new SoundService();
