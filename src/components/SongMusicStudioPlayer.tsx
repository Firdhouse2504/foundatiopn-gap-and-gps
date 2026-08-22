import React, { useState, useEffect } from 'react';
import { SongVerse, SubjectType } from '../types';
import { soundService } from '../services/soundService';

interface SongMusicStudioPlayerProps {
  audioTitle: string;
  songGenre: string;
  tempoBpm: number;
  catchyChorus: string;
  verses: SongVerse[];
  audioScript: string;
  subjectType: SubjectType;
  language: 'English' | 'Hindi';
  onRewardPoints?: (points: number) => void;
}

export const SongMusicStudioPlayer: React.FC<SongMusicStudioPlayerProps> = ({
  audioTitle,
  songGenre,
  tempoBpm = 110,
  catchyChorus,
  verses,
  audioScript,
  subjectType,
  language,
  onRewardPoints,
}) => {
  const isEnglish = subjectType === 'ENGLISH';
  const songVerses = verses && verses.length > 0 ? verses : [
    {
      id: 1,
      label: 'Verse 1',
      lyrics: [audioScript || 'Sing along with the cheerful learning beat!'],
    }
  ];

  const [isPlayingSong, setIsPlayingSong] = useState(false);
  const [activeVerseIdx, setActiveVerseIdx] = useState(0);
  const [activeLineIdx, setActiveLineIdx] = useState(0);
  const [beatCount, setBeatCount] = useState(0);
  const [tempoMode, setTempoMode] = useState<'calm' | 'normal' | 'upbeat'>('normal');
  const [karaokeMode, setKaraokeMode] = useState<'sing' | 'instrumental'>('sing');
  const [instrumentTapsCount, setInstrumentTapsCount] = useState(0);

  // Stop music on unmount
  useEffect(() => {
    return () => {
      soundService.stopSongMelody();
      soundService.stopSpeaking();
    };
  }, []);

  const getBpmForMode = () => {
    if (tempoMode === 'calm') return Math.round(tempoBpm * 0.85);
    if (tempoMode === 'upbeat') return Math.round(tempoBpm * 1.2);
    return tempoBpm;
  };

  const handleTogglePlaySong = () => {
    if (isPlayingSong) {
      soundService.stopSongMelody();
      soundService.stopSpeaking();
      setIsPlayingSong(false);
    } else {
      setIsPlayingSong(true);
      const currentBpm = getBpmForMode();

      // Start backing melodic beats
      soundService.startSongMelody(currentBpm, (b) => {
        setBeatCount(b);
      });

      if (karaokeMode === 'sing') {
        // Read through verses sequentially
        const fullLyrics = songVerses
          .map((v) => `${v.label}. ${v.lyrics.join('. ')}`)
          .join('. Chorus: ') + `. Chorus: ${catchyChorus}`;

        soundService.speak(fullLyrics, language, () => {
          soundService.stopSongMelody();
          setIsPlayingSong(false);
          if (onRewardPoints) onRewardPoints(15);
        });
      }
    }
  };

  const handlePlayInstrument = (type: 'xylophone' | 'drum' | 'bell' | 'magic') => {
    soundService.playInstrument(type);
    setInstrumentTapsCount((prev) => {
      const next = prev + 1;
      if (next % 6 === 0 && onRewardPoints) {
        soundService.playCreditRewardSound();
        onRewardPoints(5);
      }
      return next;
    });
  };

  const handleSpeakLine = (line: string, vIdx: number, lIdx: number) => {
    setActiveVerseIdx(vIdx);
    setActiveLineIdx(lIdx);
    soundService.speak(line, language);
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Vinyl Record / Music Studio Card */}
      <div
        className={`w-full rounded-3xl p-6 sm:p-8 shadow-xl border relative overflow-hidden text-center ${
          isEnglish
            ? 'bg-gradient-to-b from-indigo-900 via-indigo-950 to-slate-950 border-indigo-700/50 text-white'
            : 'bg-gradient-to-b from-amber-900 via-amber-950 to-slate-950 border-amber-700/50 text-white'
        }`}
      >
        {/* Background glow discs */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Top Genre & Tempo Badges */}
        <div className="flex items-center justify-between gap-2 mb-6 relative z-10 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-black uppercase tracking-wider text-amber-300 border border-white/10 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-sm">music_note</span>
              <span>{songGenre || 'Catchy Learning Song'}</span>
            </span>
            <span className="px-2.5 py-1 bg-white/10 rounded-full text-xs font-mono text-slate-300">
              {getBpmForMode()} BPM
            </span>
          </div>

          <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
            <button
              onClick={() => {
                setTempoMode('calm');
                soundService.playTapSound();
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                tempoMode === 'calm' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Calm
            </button>
            <button
              onClick={() => {
                setTempoMode('normal');
                soundService.playTapSound();
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                tempoMode === 'normal' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Normal
            </button>
            <button
              onClick={() => {
                setTempoMode('upbeat');
                soundService.playTapSound();
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                tempoMode === 'upbeat' ? 'bg-amber-400 text-slate-950 font-black' : 'text-slate-400 hover:text-white'
              }`}
            >
              Dance Beat ⚡
            </button>
          </div>
        </div>

        {/* Center Animated Turntable & Equalizer */}
        <div className="flex flex-col items-center justify-center my-2 relative z-10">
          {/* Animated Vinyl Disc */}
          <div
            className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full border-4 border-slate-700 bg-slate-950 flex items-center justify-center shadow-2xl relative transition-transform ${
              isPlayingSong ? 'animate-spin' : ''
            }`}
            style={{ animationDuration: tempoMode === 'upbeat' ? '2s' : '4s' }}
          >
            {/* Vinyl grooves */}
            <div className="absolute inset-3 rounded-full border border-slate-800" />
            <div className="absolute inset-6 rounded-full border border-slate-800" />
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center shadow-inner font-black text-xs ${
                isEnglish ? 'bg-indigo-600 text-white' : 'bg-amber-400 text-slate-950'
              }`}
            >
              <span className="material-symbols-outlined text-xl">
                {isPlayingSong ? 'graphic_eq' : 'album'}
              </span>
            </div>
          </div>

          {/* Equalizer Visualizer Bars */}
          <div className="flex items-end justify-center gap-1.5 h-10 mt-5">
            {Array.from({ length: 14 }).map((_, i) => {
              const heightMultiplier = isPlayingSong
                ? Math.sin((beatCount + i) * 0.8) * 50 + 50
                : 20;
              return (
                <div
                  key={i}
                  className={`w-1.5 sm:w-2 rounded-full transition-all duration-150 ${
                    i % 2 === 0 ? 'bg-amber-400' : 'bg-indigo-400'
                  }`}
                  style={{ height: `${Math.max(15, heightMultiplier)}%` }}
                />
              );
            })}
          </div>

          {/* Song Title */}
          <h3 className="font-black text-xl sm:text-2xl text-white mt-4 tracking-tight">
            {audioTitle}
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-md font-medium">
            Listen, sing along, and tap the instruments below to feel the rhythm!
          </p>
        </div>

        {/* Catchy Chorus Golden Ribbon */}
        {catchyChorus && (
          <div className="my-5 p-3.5 sm:p-4 bg-gradient-to-r from-amber-500/20 via-amber-400/30 to-amber-500/20 border border-amber-400/40 rounded-2xl text-amber-200 text-center relative z-10">
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 block mb-1">
              ✨ Catchy Sing-Along Chorus:
            </span>
            <p className="text-sm sm:text-base font-black text-amber-100 tracking-wide">
              "{catchyChorus}"
            </p>
          </div>
        )}

        {/* Karaoke Interactive Lyrics Box */}
        <div className="bg-black/50 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/10 text-left my-4 max-h-56 overflow-y-auto space-y-4 relative z-10">
          <div className="flex items-center justify-between text-xs text-slate-400 font-bold border-b border-white/10 pb-2">
            <span>KARAOKE RHYME LYRICS (TAP TO SING ANY LINE)</span>
            <span className="text-amber-400">🎤 Click line to hear</span>
          </div>

          {songVerses.map((verse, vIdx) => (
            <div key={verse.id} className="space-y-1.5">
              <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider">
                {verse.label}
              </span>
              {verse.lyrics.map((line, lIdx) => {
                const isActive = activeVerseIdx === vIdx && activeLineIdx === lIdx && isPlayingSong;
                return (
                  <button
                    key={lIdx}
                    onClick={() => handleSpeakLine(line, vIdx, lIdx)}
                    className={`w-full text-left p-2 rounded-xl transition-all font-medium text-sm flex items-center justify-between gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-amber-400 text-slate-950 font-black shadow-md scale-101'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <span>🎶 {line}</span>
                    <span className="material-symbols-outlined text-sm opacity-60">volume_up</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Primary Play Button & Mode Toggle */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6 relative z-10">
          <button
            onClick={handleTogglePlaySong}
            className={`w-full sm:w-auto px-8 py-3.5 rounded-2xl font-black text-base flex items-center justify-center gap-2.5 shadow-xl active:scale-95 transition-all cursor-pointer ${
              isPlayingSong
                ? 'bg-red-500 hover:bg-red-600 text-white'
                : isEnglish
                ? 'bg-indigo-500 hover:bg-indigo-400 text-white'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
            }`}
          >
            <span className="material-symbols-outlined fill text-2xl">
              {isPlayingSong ? 'pause' : 'play_arrow'}
            </span>
            <span>{isPlayingSong ? 'Pause Song Studio' : 'Play Catchy Song & Melody'}</span>
          </button>

          <button
            onClick={() => {
              setKaraokeMode((prev) => (prev === 'sing' ? 'instrumental' : 'sing'));
              soundService.playTapSound();
            }}
            className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">
              {karaokeMode === 'sing' ? 'mic' : 'piano'}
            </span>
            <span>{karaokeMode === 'sing' ? 'Singing Voice: ON' : 'Instrumental Beat: ON'}</span>
          </button>
        </div>

        {/* Interactive Tap-Along Music Instrument Pads */}
        <div className="mt-8 pt-6 border-t border-white/10 relative z-10 text-left">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-black tracking-wider uppercase text-amber-300 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-sm">touch_app</span>
              <span>Tap Along Instrument Pads (Earn Sparkle Points!)</span>
            </span>
            {instrumentTapsCount > 0 && (
              <span className="text-xs font-bold text-emerald-300">
                ✨ {instrumentTapsCount} Beats Tapped
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              onClick={() => handlePlayInstrument('xylophone')}
              className="p-3 bg-white/10 hover:bg-white/20 active:bg-amber-400 active:text-slate-950 active:scale-95 rounded-2xl border border-white/15 flex items-center gap-2.5 transition-all text-white cursor-pointer font-bold text-xs sm:text-sm"
            >
              <span className="w-8 h-8 rounded-xl bg-purple-500 flex items-center justify-center text-white text-base">
                🎹
              </span>
              <span>Xylophone</span>
            </button>

            <button
              onClick={() => handlePlayInstrument('drum')}
              className="p-3 bg-white/10 hover:bg-white/20 active:bg-amber-400 active:text-slate-950 active:scale-95 rounded-2xl border border-white/15 flex items-center gap-2.5 transition-all text-white cursor-pointer font-bold text-xs sm:text-sm"
            >
              <span className="w-8 h-8 rounded-xl bg-red-500 flex items-center justify-center text-white text-base">
                🥁
              </span>
              <span>Beat Drum</span>
            </button>

            <button
              onClick={() => handlePlayInstrument('bell')}
              className="p-3 bg-white/10 hover:bg-white/20 active:bg-amber-400 active:text-slate-950 active:scale-95 rounded-2xl border border-white/15 flex items-center gap-2.5 transition-all text-white cursor-pointer font-bold text-xs sm:text-sm"
            >
              <span className="w-8 h-8 rounded-xl bg-yellow-500 flex items-center justify-center text-white text-base">
                🔔
              </span>
              <span>Bell Chime</span>
            </button>

            <button
              onClick={() => handlePlayInstrument('magic')}
              className="p-3 bg-white/10 hover:bg-white/20 active:bg-amber-400 active:text-slate-950 active:scale-95 rounded-2xl border border-white/15 flex items-center gap-2.5 transition-all text-white cursor-pointer font-bold text-xs sm:text-sm"
            >
              <span className="w-8 h-8 rounded-xl bg-emerald-500 flex items-center justify-center text-white text-base">
                ✨
              </span>
              <span>Magic Harp</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
