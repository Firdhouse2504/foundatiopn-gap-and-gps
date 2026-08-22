import React, { useState, useEffect, useRef } from 'react';
import { StoryScene, SubjectType } from '../types';
import {
  soundService,
  VoiceProfileId,
  VOICE_PROFILES,
  inferVoiceProfile,
} from '../services/soundService';
import { AnimatedCharacterRig } from './AnimatedCharacterRig';

interface AnimatedVideoStoryPlayerProps {
  title: string;
  duration: string;
  storyType: string;
  transcript: string;
  keyTakeaway: string;
  storyScenes: StoryScene[];
  subjectType: SubjectType;
  language: 'English' | 'Hindi';
  onCompleted?: () => void;
}

export const AnimatedVideoStoryPlayer: React.FC<AnimatedVideoStoryPlayerProps> = ({
  title,
  duration,
  storyType,
  transcript,
  keyTakeaway,
  storyScenes,
  subjectType,
  language,
  onCompleted,
}) => {
  const isEnglish = subjectType === 'ENGLISH';
  const scenes =
    storyScenes && storyScenes.length > 0
      ? storyScenes
      : [
          {
            sceneNumber: 1,
            title: 'Chapter 1: The Magic Discovery',
            narrative: transcript,
            characterName: isEnglish ? 'Word Wizard Leo' : 'Robo GPS Guide',
            characterDialogue: isEnglish
              ? 'Welcome, Young Word Explorer! Watch and learn how words work!'
              : 'Welcome, Young Number Builder!',
            visualTheme: isEnglish ? ('castle' as const) : ('lab' as const),
            animatedItems: isEnglish
              ? [
                  { id: '1', label: 'Noun Kingdom', category: 'Castle', icon: 'castle', color: 'bg-indigo-500' },
                  { id: '2', label: 'Action Rocket', category: 'Past / Present', icon: 'rocket_launch', color: 'bg-amber-500' },
                ]
              : [
                  { id: '1', label: '10 Blocks Tower', category: 'Ten', icon: 'view_column', color: 'bg-blue-500' },
                  { id: '2', label: 'Single Unit', category: 'One', icon: 'square', color: 'bg-amber-400' },
                ],
          },
        ];

  const [currentSceneIdx, setCurrentSceneIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 1.25>(1);
  const [selectedQuizOption, setSelectedQuizOption] = useState<string | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);
  const [activeItemBounce, setActiveItemBounce] = useState<string | null>(null);
  const [activeTabMode, setActiveTabMode] = useState<'STORY' | 'WORKING_EXAMPLE'>('STORY');

  // Voice Customization & Personality State for Each Video
  const defaultVoice = inferVoiceProfile(scenes[0]?.characterName, title);
  const [selectedVoiceId, setSelectedVoiceId] = useState<VoiceProfileId>(defaultVoice);
  const [isCustomVoiceSelected, setIsCustomVoiceSelected] = useState(false);
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);

  // Closed Captions (CC) States
  const [showCaptions, setShowCaptions] = useState(true);
  const [captionSize, setCaptionSize] = useState<'normal' | 'large' | 'huge'>('normal');
  const [showBilingualSubtitles, setShowBilingualSubtitles] = useState(false);
  const [showTranscriptDrawer, setShowTranscriptDrawer] = useState(false);
  const [activeSpokenCharIndex, setActiveSpokenCharIndex] = useState<number | null>(null);
  const [activeSpokenCharLength, setActiveSpokenCharLength] = useState<number>(0);
  const [wordPhonicsPopup, setWordPhonicsPopup] = useState<string | null>(null);

  // Animated Character Movement & Physics States
  const [charPositionX, setCharPositionX] = useState<number>(10);
  const [charDirection, setCharDirection] = useState<'left' | 'right'>('right');
  const [charAction, setCharAction] = useState<'idle' | 'walk' | 'cast' | 'jump' | 'dance' | 'point'>('idle');
  const [sidekickAction, setSidekickAction] = useState<'idle' | 'jump' | 'dance'>('idle');
  const [stageSparkles, setStageSparkles] = useState(false);

  // Interactive Working Example States
  const [selectedExampleItem, setSelectedExampleItem] = useState<string | null>(null);
  const [exampleResult, setExampleResult] = useState<string | null>(null);
  const [timeMode, setTimeMode] = useState<'TODAY' | 'YESTERDAY'>('TODAY');
  const [selectedPlacement, setSelectedPlacement] = useState<'IN' | 'ON' | 'UNDER' | 'BEHIND' | 'BETWEEN'>('ON');

  const currentScene = scenes[currentSceneIdx] || scenes[0];
  const activeVoiceProfile = VOICE_PROFILES[selectedVoiceId] || VOICE_PROFILES.wizard;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  // Stop speech when unmounting
  useEffect(() => {
    return () => {
      soundService.stopSpeaking();
    };
  }, []);

  // Update voice profile to match the scene's character automatically if user hasn't locked a custom choice
  useEffect(() => {
    if (!isCustomVoiceSelected) {
      const sceneVoice = inferVoiceProfile(currentScene?.characterName, `${title} ${currentScene?.title}`);
      setSelectedVoiceId(sceneVoice);
    }
  }, [currentSceneIdx, title, isCustomVoiceSelected, currentScene]);

  // Reset scene states on scene change
  useEffect(() => {
    setSelectedQuizOption(null);
    setQuizFeedback(null);
    setSelectedExampleItem(null);
    setExampleResult(null);
    setCharPositionX(12);
    setCharAction('idle');
    setActiveSpokenCharIndex(null);
    setActiveSpokenCharLength(0);
  }, [currentSceneIdx]);

  // Character walking patrol / animation loop when video is playing
  useEffect(() => {
    if (!isPlaying) {
      setCharAction('idle');
      return;
    }

    setCharAction('walk');
    const moveInterval = setInterval(() => {
      setCharPositionX((prev) => {
        if (charDirection === 'right') {
          if (prev >= 45) {
            setCharDirection('left');
            return prev - 2;
          }
          return prev + 2;
        } else {
          if (prev <= 8) {
            setCharDirection('right');
            return prev + 2;
          }
          return prev - 2;
        }
      });
    }, 300);

    return () => clearInterval(moveInterval);
  }, [isPlaying, charDirection]);

  const playSceneAudio = (sceneIndex: number, forcedVoice?: VoiceProfileId) => {
    const scene = scenes[sceneIndex];
    if (!scene) return;
    setIsPlaying(true);
    setCharAction('walk');

    const voiceToUse = forcedVoice || selectedVoiceId;
    const speechText = `${scene.title}. ${scene.narrative} ${scene.characterName} says: "${scene.characterDialogue}"`;

    soundService.speak({
      text: speechText,
      lang: language,
      voiceProfile: voiceToUse,
      rateMultiplier: playbackSpeed,
      onBoundary: (charIndex, charLength) => {
        setActiveSpokenCharIndex(charIndex);
        setActiveSpokenCharLength(charLength || 5);
      },
      onEnd: () => {
        setActiveSpokenCharIndex(null);
        if (sceneIndex < scenes.length - 1) {
          setTimeout(() => {
            if (isPlayingRef.current) {
              setCurrentSceneIdx(sceneIndex + 1);
              playSceneAudio(sceneIndex + 1, voiceToUse);
            }
          }, 1000);
        } else {
          setIsPlaying(false);
          setCharAction('jump');
          setTimeout(() => setCharAction('idle'), 1500);
          if (onCompleted) onCompleted();
        }
      },
      onError: () => {
        setIsPlaying(false);
        setCharAction('idle');
        setActiveSpokenCharIndex(null);
      },
    });
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      soundService.stopSpeaking();
      setIsPlaying(false);
      setCharAction('idle');
      setActiveSpokenCharIndex(null);
    } else {
      playSceneAudio(currentSceneIdx);
    }
  };

  const handleNextScene = () => {
    soundService.stopSpeaking();
    setIsPlaying(false);
    setActiveSpokenCharIndex(null);
    if (currentSceneIdx < scenes.length - 1) {
      setCurrentSceneIdx((prev) => prev + 1);
    }
  };

  const handlePrevScene = () => {
    soundService.stopSpeaking();
    setIsPlaying(false);
    setActiveSpokenCharIndex(null);
    if (currentSceneIdx > 0) {
      setCurrentSceneIdx((prev) => prev - 1);
    }
  };

  const handleItemTap = (itemLabel: string, itemId: string) => {
    soundService.playTapSound();
    setActiveItemBounce(itemId);
    setCharAction('cast');
    setStageSparkles(true);
    soundService.speak({
      text: itemLabel,
      lang: language,
      voiceProfile: selectedVoiceId,
    });
    setTimeout(() => {
      setActiveItemBounce(null);
      setCharAction('idle');
      setStageSparkles(false);
    }, 1000);
  };

  const handleQuizAnswer = (option: string, correct: string, feedback: string) => {
    setSelectedQuizOption(option);
    if (option === correct) {
      soundService.playSuccessChime();
      setQuizFeedback(`🌟 Correct! ${feedback}`);
      setCharAction('jump');
      setSidekickAction('jump');
      setStageSparkles(true);
      soundService.speak({
        text: `Correct! ${feedback}`,
        lang: language,
        voiceProfile: selectedVoiceId,
      });
      setTimeout(() => {
        setCharAction('idle');
        setSidekickAction('idle');
        setStageSparkles(false);
      }, 2000);
    } else {
      soundService.playTryAgainSound();
      setQuizFeedback(`💡 Check closely: ${feedback}`);
      soundService.speak({
        text: `Check closely: ${feedback}`,
        lang: language,
        voiceProfile: selectedVoiceId,
      });
    }
  };

  const handleWorkingExampleTap = (
    item: { id: string; label: string; resultText: string; subLabel?: string }
  ) => {
    soundService.playTapSound();
    setSelectedExampleItem(item.id);
    setExampleResult(item.resultText);
    setCharAction('cast');
    setStageSparkles(true);
    soundService.speak({
      text: `${item.label}. ${item.resultText}`,
      lang: language,
      voiceProfile: selectedVoiceId,
    });
    setTimeout(() => {
      setCharAction('idle');
      setStageSparkles(false);
    }, 1200);
  };

  // Sample voice preview
  const handleTestVoice = (voiceId: VoiceProfileId) => {
    soundService.playTapSound();
    const profile = VOICE_PROFILES[voiceId];
    soundService.speak({
      text: `Hello! I am ${profile.name}. Let's learn together!`,
      lang: 'English',
      voiceProfile: voiceId,
    });
  };

  // Click on word inside caption to pronounce with phonics
  const handleCaptionWordClick = (word: string) => {
    const cleanWord = word.replace(/[.,/#!$%^&*;:{}=\-_`~()"?]/g, '').trim();
    if (!cleanWord) return;
    soundService.playTapSound();
    setWordPhonicsPopup(cleanWord);
    soundService.speak({
      text: cleanWord,
      lang: language,
      voiceProfile: selectedVoiceId,
    });
    setTimeout(() => {
      setWordPhonicsPopup(null);
    }, 1500);
  };

  // Interactive Character Actions
  const handleWalkAction = () => {
    soundService.playTapSound();
    setCharAction('walk');
    soundService.speak({
      text: `${currentScene.characterName} is exploring the story scene!`,
      lang: 'English',
      voiceProfile: selectedVoiceId,
    });
    let step = 0;
    const walkTimer = setInterval(() => {
      step++;
      setCharPositionX((prev) => (prev >= 55 ? 10 : prev + 6));
      if (step > 6) {
        clearInterval(walkTimer);
        setCharAction('idle');
      }
    }, 250);
  };

  const handleDanceAction = () => {
    soundService.playCreditRewardSound();
    setCharAction('dance');
    setSidekickAction('dance');
    setStageSparkles(true);
    soundService.speak({
      text: `Dance Party! Learning is always fun and exciting!`,
      lang: 'English',
      voiceProfile: selectedVoiceId,
    });
    setTimeout(() => {
      setCharAction('idle');
      setSidekickAction('idle');
      setStageSparkles(false);
    }, 2200);
  };

  const handleSpellAction = () => {
    soundService.playSuccessChime();
    setCharAction('cast');
    setStageSparkles(true);
    soundService.speak({
      text: `Abracadabra! Magical learning power unlocked!`,
      lang: 'English',
      voiceProfile: selectedVoiceId,
    });
    setTimeout(() => {
      setCharAction('idle');
      setStageSparkles(false);
    }, 1800);
  };

  const handleJumpAction = () => {
    soundService.playCreditRewardSound();
    setCharAction('jump');
    setSidekickAction('jump');
    soundService.speak({
      text: `Woohoo! Super job understanding this concept!`,
      lang: 'English',
      voiceProfile: selectedVoiceId,
    });
    setTimeout(() => {
      setCharAction('idle');
      setSidekickAction('idle');
    }, 1500);
  };

  // Render clickable caption text with word-by-word karaoke highlight
  const renderCaptionWords = (text: string, baseOffset = 0) => {
    const words = text.split(' ');
    let currentPos = baseOffset;

    return words.map((w, idx) => {
      const start = currentPos;
      const end = currentPos + w.length;
      currentPos += w.length + 1; // plus space

      const isCurrentWordSpoken =
        activeSpokenCharIndex !== null &&
        activeSpokenCharIndex >= start - 3 &&
        activeSpokenCharIndex <= end + 3;

      return (
        <span
          key={idx}
          onClick={() => handleCaptionWordClick(w)}
          className={`inline-block px-0.5 rounded transition-all cursor-pointer select-none ${
            isCurrentWordSpoken
              ? 'bg-amber-400 text-slate-950 font-black shadow-xs scale-105 ring-2 ring-amber-300'
              : 'hover:bg-white/20 hover:text-amber-200'
          }`}
          title="Tap to pronounce word"
        >
          {w}{' '}
        </span>
      );
    });
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Video Cinema Theater Frame */}
      <div className="w-full bg-slate-950 rounded-3xl overflow-hidden shadow-2xl border-4 border-slate-900 flex flex-col relative text-white">
        
        {/* Top Video Header Bar */}
        <div className="bg-slate-900/95 px-4 py-3 border-b border-slate-800 flex items-center justify-between text-xs sm:text-sm flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-red-500 inline-block animate-pulse" />
            <span className="font-black tracking-wide uppercase text-amber-400">
              {storyType || 'Animated Concept Adventure'}
            </span>
          </div>

          {/* Sub-tab in Video: Scene Story vs Live Working Example */}
          <div className="flex items-center bg-slate-800/80 p-0.5 rounded-xl border border-slate-700">
            <button
              onClick={() => {
                soundService.playTapSound();
                setActiveTabMode('STORY');
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTabMode === 'STORY'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              🎬 Story Theater
            </button>
            <button
              onClick={() => {
                soundService.playTapSound();
                setActiveTabMode('WORKING_EXAMPLE');
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTabMode === 'WORKING_EXAMPLE'
                  ? 'bg-amber-400 text-slate-950 shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              ⚡ Live Working Example
            </button>
          </div>

          {/* Top Right: Voice Pill & Scene Time */}
          <div className="flex items-center gap-2 text-slate-400 font-medium">
            {/* Quick Voice Switcher Trigger */}
            <button
              onClick={() => setShowVoiceMenu(!showVoiceMenu)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-all active:scale-95"
              title="Change narrator / character voice for this video"
            >
              <span className="text-sm">{activeVoiceProfile.avatar}</span>
              <span className="hidden sm:inline">{activeVoiceProfile.name}</span>
              <span className="material-symbols-outlined text-xs">tune</span>
            </button>

            <span className="px-2 py-0.5 bg-slate-800 rounded-md text-slate-300 font-mono text-xs">
              {duration}
            </span>
          </div>
        </div>

        {/* Voice Selection Dropdown Modal / Bar */}
        {showVoiceMenu && (
          <div className="bg-slate-900 border-b border-indigo-500/30 p-3 sm:p-4 text-white z-40 animate-in slide-in-from-top-2">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-amber-400 text-lg">record_voice_over</span>
                <h4 className="text-xs sm:text-sm font-black text-amber-300 uppercase tracking-wide">
                  Choose Video Character Voice Profile
                </h4>
              </div>
              <button
                onClick={() => setShowVoiceMenu(false)}
                className="text-slate-400 hover:text-white text-xs font-bold px-2 py-0.5 rounded-md hover:bg-slate-800 cursor-pointer"
              >
                ✕ Close
              </button>
            </div>

            <p className="text-xs text-slate-300 mb-3">
              Each video comes with its own authentic voice! You can also pick any character voice below:
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.values(VOICE_PROFILES).map((prof) => {
                const isSelected = selectedVoiceId === prof.id;
                return (
                  <div
                    key={prof.id}
                    onClick={() => {
                      soundService.playTapSound();
                      setSelectedVoiceId(prof.id);
                      setIsCustomVoiceSelected(true);
                      handleTestVoice(prof.id);
                    }}
                    className={`p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-indigo-900/80 border-amber-400 ring-2 ring-amber-400/60 shadow-md'
                        : 'bg-slate-800/80 border-slate-700 hover:bg-slate-800 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xl">{prof.avatar}</span>
                      <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-black/40 text-amber-300">
                        {prof.toneTag}
                      </span>
                    </div>
                    <div className="text-left">
                      <span className="block text-xs font-black text-white">{prof.name}</span>
                      <span className="block text-[10px] text-slate-300 leading-tight mt-0.5">
                        {prof.description}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between pt-1 border-t border-white/10">
                      <span className="text-[9px] font-mono text-slate-400">
                        Pitch {prof.pitch}x
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTestVoice(prof.id);
                        }}
                        className="text-[10px] font-bold text-amber-300 hover:text-amber-200 flex items-center gap-0.5"
                      >
                        <span>🔊 Test</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* The Animated Stage / Visual Canvas */}
        <div
          className={`w-full min-h-[400px] sm:min-h-[480px] p-4 sm:p-6 flex flex-col justify-between relative overflow-hidden transition-all duration-500 ${
            currentScene.visualTheme === 'castle'
              ? 'bg-gradient-to-b from-indigo-950 via-purple-950 to-slate-950'
              : currentScene.visualTheme === 'space'
              ? 'bg-gradient-to-b from-slate-950 via-blue-950 to-slate-900'
              : currentScene.visualTheme === 'nature'
              ? 'bg-gradient-to-b from-emerald-950 via-teal-950 to-slate-950'
              : currentScene.visualTheme === 'classroom'
              ? 'bg-gradient-to-b from-amber-950/40 via-slate-900 to-slate-950'
              : 'bg-gradient-to-b from-blue-950 via-slate-900 to-slate-950'
          }`}
        >
          {/* Animated Background Ambience */}
          <div className="absolute inset-0 pointer-events-none opacity-30 overflow-hidden">
            <div className="absolute top-4 left-10 w-32 h-32 rounded-full bg-indigo-500/30 blur-2xl animate-pulse" />
            <div className="absolute bottom-10 right-12 w-40 h-40 rounded-full bg-amber-500/30 blur-2xl animate-pulse" />
            <div className="absolute top-1/2 left-1/3 w-28 h-28 rounded-full bg-emerald-500/30 blur-xl animate-pulse" />
            <div className="absolute top-10 right-20 text-amber-300 text-lg animate-ping">✨</div>
            <div className="absolute top-24 left-16 text-yellow-200 text-sm animate-pulse">⭐</div>
            <div className="absolute top-16 left-1/2 text-cyan-300 text-sm animate-bounce">✨</div>
          </div>

          {/* Phonics Word Floating Popup */}
          {wordPhonicsPopup && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 bg-amber-400 text-slate-950 px-4 py-2 rounded-2xl shadow-2xl font-black text-base sm:text-lg border-2 border-white animate-bounce flex items-center gap-2">
              <span>🔊</span>
              <span>"{wordPhonicsPopup}"</span>
            </div>
          )}

          {/* Magical Floating Spell Sparkles Overlay */}
          {stageSparkles && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-around z-30">
              <span className="text-3xl animate-bounce">✨</span>
              <span className="text-4xl animate-spin text-amber-400">🌟</span>
              <span className="text-3xl animate-pulse text-indigo-400">🪄</span>
              <span className="text-4xl animate-bounce text-pink-400">⭐</span>
              <span className="text-3xl animate-pulse text-emerald-400">🎉</span>
            </div>
          )}

          {/* Scene Title Banner & Action Bar */}
          <div className="relative z-20 flex items-center justify-between flex-wrap gap-2">
            <div className="bg-black/60 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-white/15 flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-400 text-sm">movie</span>
              <span className="text-xs sm:text-sm font-bold text-white tracking-wide">
                {currentScene.title}
              </span>
            </div>

            {/* Quick Character Action Bar */}
            <div className="flex items-center gap-1.5 bg-black/50 backdrop-blur-md px-2.5 py-1 rounded-2xl border border-white/15">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider hidden sm:inline mr-1">
                Make Move:
              </span>
              <button
                onClick={handleWalkAction}
                className="px-2 py-1 rounded-lg bg-blue-600/80 hover:bg-blue-500 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                title="Make character walk across stage"
              >
                <span>🚶</span>
                <span className="hidden sm:inline">Walk</span>
              </button>
              <button
                onClick={handleSpellAction}
                className="px-2 py-1 rounded-lg bg-purple-600/80 hover:bg-purple-500 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                title="Cast spell"
              >
                <span>🪄</span>
                <span className="hidden sm:inline">Spell</span>
              </button>
              <button
                onClick={handleDanceAction}
                className="px-2 py-1 rounded-lg bg-amber-500/90 hover:bg-amber-400 text-[11px] font-bold text-slate-950 flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                title="Dance Party"
              >
                <span>💃</span>
                <span className="hidden sm:inline">Dance</span>
              </button>
              <button
                onClick={handleJumpAction}
                className="px-2 py-1 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                title="Cheer and Jump"
              >
                <span>⭐</span>
                <span className="hidden sm:inline">Cheer</span>
              </button>
            </div>
          </div>

          {/* Center Stage: Interactive Animated Content */}
          <div className="relative z-20 my-2 flex flex-col items-center justify-center gap-3">
            {/* MODE 1: LIVE WORKING EXAMPLE DEMO */}
            {activeTabMode === 'WORKING_EXAMPLE' && currentScene.workingExample && (
              <div className="w-full max-w-2xl bg-black/60 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-amber-400/30 shadow-xl flex flex-col items-center text-center animate-in fade-in zoom-in-95">
                <div className="flex items-center gap-2 mb-1">
                  <span className="material-symbols-outlined text-amber-400 text-lg">science</span>
                  <h3 className="font-black text-sm sm:text-base text-amber-300">
                    {currentScene.workingExample.title}
                  </h3>
                </div>
                <p className="text-xs text-slate-300 font-medium mb-3">
                  {currentScene.workingExample.instruction}
                </p>

                {/* Interactive Items Grid */}
                {currentScene.workingExample.interactiveItems && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full mb-3">
                    {currentScene.workingExample.interactiveItems.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => handleWorkingExampleTap(item)}
                        className={`p-2.5 rounded-xl border transition-all flex flex-col items-center text-center cursor-pointer ${
                          selectedExampleItem === item.id
                            ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold scale-105 shadow-md'
                            : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center text-white mb-1.5 shadow-xs ${
                            item.badgeColor || 'bg-indigo-600'
                          }`}
                        >
                          <span className="material-symbols-outlined text-base">
                            {item.icon || 'auto_awesome'}
                          </span>
                        </div>
                        <span className="text-xs font-black leading-tight">{item.label}</span>
                        {item.subLabel && (
                          <span
                            className={`text-[10px] mt-0.5 ${
                              selectedExampleItem === item.id ? 'text-slate-800' : 'text-slate-300'
                            }`}
                          >
                            {item.subLabel}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {/* Time Machine Toggle Demo */}
                {currentScene.workingExample.type === 'time_machine' && (
                  <div className="w-full bg-slate-900/90 p-3 rounded-xl border border-indigo-500/30 flex flex-col items-center gap-2.5 mb-2">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          soundService.playTapSound();
                          setTimeMode('TODAY');
                          setCharAction('walk');
                          soundService.speak({
                            text: 'Today: Present action. I play football!',
                            lang: language,
                            voiceProfile: selectedVoiceId,
                          });
                        }}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                          timeMode === 'TODAY'
                            ? 'bg-blue-600 text-white shadow-md scale-105'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        ☀️ TODAY (Present: play)
                      </button>
                      <button
                        onClick={() => {
                          soundService.playCreditRewardSound();
                          setTimeMode('YESTERDAY');
                          setCharAction('cast');
                          setStageSparkles(true);
                          soundService.speak({
                            text: 'Yesterday: Past action with -ed! Yesterday I played football!',
                            lang: language,
                            voiceProfile: selectedVoiceId,
                          });
                          setTimeout(() => setStageSparkles(false), 1200);
                        }}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                          timeMode === 'YESTERDAY'
                            ? 'bg-emerald-500 text-slate-950 font-black shadow-md scale-105 ring-2 ring-emerald-300'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        ⏳ YESTERDAY (Past: played +ed)
                      </button>
                    </div>
                    <div className="p-2.5 bg-black/50 rounded-xl border border-white/10 w-full text-center">
                      <p className="text-xs sm:text-sm font-black text-white">
                        {timeMode === 'TODAY'
                          ? 'Today ➔ "Rahul plays football outside."'
                          : 'Yesterday ➔ "Yesterday Rahul played football with -ed!"'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Preposition Placement Sandbox Demo */}
                {currentScene.workingExample.type === 'placement' && (
                  <div className="w-full bg-slate-900/90 p-3 rounded-xl border border-purple-500/30 flex flex-col items-center gap-2 mb-2">
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {(['ON', 'IN', 'UNDER', 'BEHIND', 'BETWEEN'] as const).map((pos) => (
                        <button
                          key={pos}
                          onClick={() => {
                            soundService.playTapSound();
                            setSelectedPlacement(pos);
                            setCharAction('cast');
                            soundService.speak({
                              text: `The key is ${pos.toLowerCase()} the table`,
                              lang: language,
                              voiceProfile: selectedVoiceId,
                            });
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                            selectedPlacement === pos
                              ? 'bg-purple-600 text-white shadow-md scale-105 ring-2 ring-purple-300'
                              : 'bg-white/10 text-slate-300 hover:bg-white/20'
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                    <div className="p-2.5 bg-black/50 rounded-xl border border-white/10 w-full text-center flex items-center justify-center gap-2">
                      <span className="material-symbols-outlined text-amber-400 text-base">explore</span>
                      <p className="text-xs sm:text-sm font-black text-white">
                        "The golden key is <span className="text-amber-300 uppercase underline">{selectedPlacement}</span> the table."
                      </p>
                    </div>
                  </div>
                )}

                {/* Live Transformation Result Banner */}
                {exampleResult && (
                  <div className="w-full bg-emerald-950/80 border border-emerald-400/50 p-2.5 rounded-xl flex items-center justify-center gap-2 animate-in fade-in">
                    <span className="material-symbols-outlined text-emerald-400 text-base">check_circle</span>
                    <p className="text-xs sm:text-sm font-black text-emerald-200">
                      {exampleResult}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* MODE 2: STORY THEATER WITH ANIMATED INTERACTIVE SCENE ITEMS */}
            {activeTabMode === 'STORY' && (
              <div className="flex flex-col items-center gap-2.5 w-full">
                {/* Floating Animated Scene Elements */}
                <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 max-w-xl">
                  {currentScene.animatedItems.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => handleItemTap(item.label, item.id)}
                      className={`group px-3 py-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md shadow-lg flex items-center gap-2 transition-all transform hover:scale-105 active:scale-95 cursor-pointer ${
                        activeItemBounce === item.id ? 'scale-110 ring-4 ring-amber-400' : ''
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-md ${
                          item.color || 'bg-indigo-600'
                        }`}
                      >
                        <span className="material-symbols-outlined text-base">
                          {item.icon || 'star'}
                        </span>
                      </div>
                      <div className="text-left">
                        <span className="block text-[9px] font-bold text-slate-300 uppercase tracking-wider">
                          {item.category || 'Element'}
                        </span>
                        <span className="block text-xs sm:text-sm font-black text-white group-hover:text-amber-300 transition-colors">
                          {item.label}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Character Animated Speech Bubble with Pointer */}
                {currentScene.characterDialogue && (
                  <div className="relative bg-slate-900/90 border border-amber-400/40 rounded-2xl p-3 sm:p-3.5 max-w-md shadow-xl flex items-start gap-2.5 animate-in fade-in zoom-in-95">
                    <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shrink-0 shadow-md">
                      <span className="text-base">{activeVoiceProfile.avatar}</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                          {currentScene.characterName} ({activeVoiceProfile.name}):
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-100 font-medium leading-snug mt-0.5">
                        "{currentScene.characterDialogue}"
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* In-Scene Interactive Mini Checkpoint (Common to both modes) */}
            {currentScene.interactiveQuestion && (
              <div className="w-full max-w-md bg-black/60 backdrop-blur-md p-3 rounded-2xl border border-indigo-400/40 text-center">
                <p className="text-xs font-bold text-indigo-300 mb-1.5">
                  ❓ Checkpoint: {currentScene.interactiveQuestion.prompt}
                </p>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {currentScene.interactiveQuestion.options.map((opt, i) => (
                    <button
                      key={i}
                      onClick={() =>
                        handleQuizAnswer(
                          opt,
                          currentScene.interactiveQuestion!.correct,
                          currentScene.interactiveQuestion!.feedback
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                        selectedQuizOption === opt
                          ? opt === currentScene.interactiveQuestion!.correct
                            ? 'bg-emerald-500 text-white ring-2 ring-emerald-300'
                            : 'bg-red-500 text-white'
                          : 'bg-white/15 hover:bg-white/25 text-white'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {quizFeedback && (
                  <p className="text-[11px] font-bold mt-1.5 text-amber-300 animate-in fade-in">
                    {quizFeedback}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ========================================================================= */}
          {/* THE MOVING CHARACTERS STAGE FLOOR */}
          {/* ========================================================================= */}
          <div className="relative z-20 w-full mt-2 pt-2 border-t border-white/10 flex items-end justify-between px-2 sm:px-6">
            {/* Primary Story Character (Moving / Walking across stage) */}
            <div
              className="transition-all duration-300 ease-out"
              style={{
                transform: `translateX(${charPositionX}px)`,
              }}
            >
              <AnimatedCharacterRig
                name={currentScene.characterName}
                isSpeaking={isPlaying}
                action={charAction}
                size="md"
              />
            </div>

            {/* Walking Path Visual Sparkles & Floor Glow */}
            <div className="flex-1 mx-4 flex items-center justify-center gap-1 opacity-60">
              <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-amber-400/40 to-transparent" />
              <span className="text-[10px] text-amber-300/70 font-mono tracking-widest whitespace-nowrap hidden sm:inline">
                ✦ STORY STAGE • {activeVoiceProfile.name.toUpperCase()} ✦
              </span>
              <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-amber-400/40 to-transparent" />
            </div>

            {/* Sidekick / Student Explorer Character (Cheering alongside) */}
            <div className="shrink-0">
              <AnimatedCharacterRig
                name="Explorer Aanya"
                archetype="EXPLORER"
                isSpeaking={false}
                action={sidekickAction}
                size="sm"
              />
            </div>
          </div>

          {/* ========================================================================= */}
          {/* CLOSED CAPTIONS (CC) CINEMA SUBTITLE BOX */}
          {/* ========================================================================= */}
          {showCaptions && (
            <div className="relative z-30 mt-3 w-full bg-black/85 backdrop-blur-lg px-4 py-3 rounded-2xl border border-amber-400/40 shadow-2xl flex flex-col gap-1.5 transition-all">
              {/* Caption Top Pill: Speaker Badge & Word Phonics Hint */}
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 flex-wrap gap-1">
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 border border-amber-400/30 flex items-center gap-1">
                    <span>{activeVoiceProfile.avatar}</span>
                    <span>{currentScene.characterName}</span>
                    <span className="text-slate-400 text-[10px]">({activeVoiceProfile.toneTag})</span>
                  </span>
                  <span className="text-[10px] text-slate-400 hidden sm:inline">
                    (Tap any word to pronounce)
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const nextSize =
                        captionSize === 'normal'
                          ? 'large'
                          : captionSize === 'large'
                          ? 'huge'
                          : 'normal';
                      setCaptionSize(nextSize);
                    }}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
                    title="Toggle Caption Text Size"
                  >
                    Size: {captionSize === 'normal' ? 'Normal' : captionSize === 'large' ? 'Large' : 'Extra Large'}
                  </button>
                  <button
                    onClick={() => setShowBilingualSubtitles(!showBilingualSubtitles)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                      showBilingualSubtitles
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                    title="Toggle Bilingual Hindi Subtitle Support"
                  >
                    🌐 {showBilingualSubtitles ? 'Bilingual: ON' : 'Bilingual'}
                  </button>
                </div>
              </div>

              {/* Spoken Word-by-Word Highlighted Subtitle Stream */}
              <p
                className={`font-medium leading-relaxed text-amber-100 ${
                  captionSize === 'normal'
                    ? 'text-xs sm:text-sm'
                    : captionSize === 'large'
                    ? 'text-sm sm:text-base'
                    : 'text-base sm:text-lg font-bold'
                }`}
              >
                {renderCaptionWords(currentScene.narrative, 0)}
              </p>

              {/* Character Dialogue Quote in Subtitles */}
              {currentScene.characterDialogue && (
                <div className="pt-1.5 border-t border-white/10 flex items-start gap-1.5 text-xs text-amber-300/90 font-medium">
                  <span className="text-amber-400 font-bold shrink-0">Dialogue:</span>
                  <span>"{renderCaptionWords(currentScene.characterDialogue, currentScene.narrative.length + 10)}"</span>
                </div>
              )}

              {/* Optional Bilingual Hindi Subtitle Gloss */}
              {showBilingualSubtitles && (
                <div className="pt-1 border-t border-white/10 text-[11px] text-slate-300 italic">
                  <span>💡 Hindi Meaning / समझ: </span>
                  <span className="text-amber-200/80">
                    {isEnglish
                      ? 'कहानी को ध्यान से सुनें और व्याकरण के नियमों को समझें।'
                      : 'दस की मीनारों और एक-एक इकाइयों को ध्यान से गिनें।'}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Video Control Bar */}
        <div className="bg-slate-900 px-4 py-3 border-t border-slate-800 flex items-center justify-between gap-3 flex-wrap">
          {/* Left: Prev / Next Scene Steppers & Play/Pause */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={handlePrevScene}
              disabled={currentSceneIdx === 0}
              className={`p-2 rounded-xl border transition-colors ${
                currentSceneIdx === 0
                  ? 'border-slate-800 text-slate-600 cursor-not-allowed'
                  : 'border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer'
              }`}
              title="Previous Scene"
            >
              <span className="material-symbols-outlined text-lg">skip_previous</span>
            </button>

            {/* Play / Pause Action */}
            <button
              onClick={handleTogglePlay}
              className={`px-4 sm:px-5 py-2 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all shadow-md active:scale-95 cursor-pointer ${
                isEnglish
                  ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  : 'bg-blue-600 hover:bg-blue-500 text-white'
              }`}
            >
              <span className="material-symbols-outlined fill text-lg">
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
              <span>{isPlaying ? 'Pause Story & Characters' : 'Play Animated Story'}</span>
            </button>

            <button
              onClick={handleNextScene}
              disabled={currentSceneIdx === scenes.length - 1}
              className={`p-2 rounded-xl border transition-colors ${
                currentSceneIdx === scenes.length - 1
                  ? 'border-slate-800 text-slate-600 cursor-not-allowed'
                  : 'border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer'
              }`}
              title="Next Scene"
            >
              <span className="material-symbols-outlined text-lg">skip_next</span>
            </button>
          </div>

          {/* Right: CC Toggle, Voice, Transcript & Speed */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* CC Closed Captions Toggle */}
            <button
              onClick={() => {
                soundService.playTapSound();
                setShowCaptions(!showCaptions);
              }}
              className={`px-2.5 py-1.5 rounded-xl border font-mono text-xs font-black transition-all flex items-center gap-1 cursor-pointer ${
                showCaptions
                  ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-xs'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
              }`}
              title="Toggle Closed Captions (Subtitles)"
            >
              <span className="material-symbols-outlined text-base">closed_caption</span>
              <span>CC {showCaptions ? 'ON' : 'OFF'}</span>
            </button>

            {/* Interactive Full Transcript Modal Button */}
            <button
              onClick={() => setShowTranscriptDrawer(!showTranscriptDrawer)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
              title="View full video transcript"
            >
              <span className="material-symbols-outlined text-base">description</span>
              <span className="hidden sm:inline">Captions Script</span>
            </button>

            {/* Scene Indicators */}
            <div className="hidden md:flex items-center gap-1.5">
              {scenes.map((_, i) => (
                <button
                  key={i}
                  onClick={() => {
                    soundService.stopSpeaking();
                    setIsPlaying(false);
                    setCurrentSceneIdx(i);
                  }}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    currentSceneIdx === i
                      ? 'w-7 bg-amber-400'
                      : 'w-2.5 bg-slate-700 hover:bg-slate-600'
                  }`}
                  title={`Jump to Scene ${i + 1}`}
                />
              ))}
            </div>

            {/* Playback Speed Switcher */}
            <button
              onClick={() => {
                const nextSpeed = playbackSpeed === 1 ? 1.25 : 1;
                setPlaybackSpeed(nextSpeed);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono font-bold text-slate-300 cursor-pointer"
              title="Playback Speed"
            >
              {playbackSpeed}x
            </button>
          </div>
        </div>

        {/* Expandable Full Video Transcript Drawer */}
        {showTranscriptDrawer && (
          <div className="bg-slate-900 border-t border-slate-800 p-4 sm:p-5 max-h-72 overflow-y-auto animate-in slide-in-from-bottom-2">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-amber-400 text-lg">subtitles</span>
                <h4 className="text-sm font-black text-white uppercase tracking-wide">
                  Complete Video Story Transcript & Subtitles
                </h4>
              </div>
              <button
                onClick={() => setShowTranscriptDrawer(false)}
                className="text-xs text-slate-400 hover:text-white px-2 py-1 bg-slate-800 rounded-lg cursor-pointer"
              >
                ✕ Close Transcript
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {scenes.map((sc, sIdx) => (
                <div
                  key={sIdx}
                  onClick={() => {
                    soundService.stopSpeaking();
                    setCurrentSceneIdx(sIdx);
                    playSceneAudio(sIdx);
                  }}
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    currentSceneIdx === sIdx
                      ? 'bg-indigo-950/80 border-indigo-400 ring-1 ring-indigo-400'
                      : 'bg-slate-800/60 border-slate-700/60 hover:bg-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex-1 text-left">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-400/20 text-amber-300">
                        Scene {sIdx + 1}
                      </span>
                      <span className="text-xs font-bold text-white">{sc.title}</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{sc.narrative}</p>
                    {sc.characterDialogue && (
                      <p className="text-xs text-amber-300/90 font-medium mt-1">
                        🗣️ <span className="font-bold">{sc.characterName}:</span> "{sc.characterDialogue}"
                      </p>
                    )}
                  </div>
                  <button
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                    title="Play from this scene"
                  >
                    <span className="material-symbols-outlined text-xs">play_arrow</span>
                    <span>Play</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Key Lesson Takeaway Card */}
      <div
        className={`mt-6 w-full p-4 sm:p-5 rounded-2xl border flex items-start gap-3.5 shadow-xs ${
          isEnglish ? 'bg-indigo-50/80 border-indigo-100' : 'bg-blue-50/80 border-blue-100'
        }`}
      >
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
            isEnglish ? 'bg-indigo-600 text-white' : 'bg-blue-600 text-white'
          }`}
        >
          <span className="material-symbols-outlined text-xl">tips_and_updates</span>
        </div>
        <div>
          <h4
            className={`font-black text-sm uppercase tracking-wide ${
              isEnglish ? 'text-indigo-950' : 'text-blue-950'
            }`}
          >
            Story Moral & Key Concept Takeaway:
          </h4>
          <p className="text-sm text-slate-700 mt-0.5 font-medium leading-relaxed">
            {keyTakeaway}
          </p>
        </div>
      </div>
    </div>
  );
};
