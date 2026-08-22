import React, { useState, useEffect } from 'react';
import { StoryScene, SubjectType } from '../types';
import { soundService } from '../services/soundService';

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
  const scenes = storyScenes && storyScenes.length > 0 ? storyScenes : [
    {
      sceneNumber: 1,
      title: 'Chapter 1: The Magic Discovery',
      narrative: transcript,
      characterName: isEnglish ? 'Word Wizard Leo' : 'Robo GPS Guide',
      characterDialogue: isEnglish ? 'Welcome, Young Word Explorer!' : 'Welcome, Young Number Builder!',
      visualTheme: isEnglish ? ('castle' as const) : ('lab' as const),
      animatedItems: isEnglish ? [
        { id: '1', label: 'Noun Kingdom', category: 'Castle', icon: 'castle', color: 'bg-indigo-500' },
        { id: '2', label: 'Action Rocket', category: 'Past / Present', icon: 'rocket_launch', color: 'bg-amber-500' },
      ] : [
        { id: '1', label: '10 Blocks Tower', category: 'Ten', icon: 'view_column', color: 'bg-blue-500' },
        { id: '2', label: 'Single Unit', category: 'One', icon: 'square', color: 'bg-amber-400' },
      ],
    }
  ];

  const [currentSceneIdx, setCurrentSceneIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 1.25>(1);
  const [selectedQuizOption, setSelectedQuizOption] = useState<string | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);
  const [activeItemBounce, setActiveItemBounce] = useState<string | null>(null);

  const currentScene = scenes[currentSceneIdx] || scenes[0];

  // Stop speech when unmounting
  useEffect(() => {
    return () => {
      soundService.stopSpeaking();
    };
  }, []);

  const playSceneAudio = (sceneIndex: number) => {
    const scene = scenes[sceneIndex];
    if (!scene) return;
    setIsPlaying(true);

    const speechText = `${scene.title}. ${scene.narrative}. ${scene.characterName} says: ${scene.characterDialogue}`;
    soundService.speak(speechText, language, () => {
      // Auto-advance to next scene if not last
      if (sceneIndex < scenes.length - 1) {
        setTimeout(() => {
          setCurrentSceneIdx(sceneIndex + 1);
          playSceneAudio(sceneIndex + 1);
        }, 1000);
      } else {
        setIsPlaying(false);
        if (onCompleted) onCompleted();
      }
    });
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      soundService.stopSpeaking();
      setIsPlaying(false);
    } else {
      playSceneAudio(currentSceneIdx);
    }
  };

  const handleNextScene = () => {
    soundService.stopSpeaking();
    setIsPlaying(false);
    if (currentSceneIdx < scenes.length - 1) {
      setCurrentSceneIdx((prev) => prev + 1);
      setSelectedQuizOption(null);
      setQuizFeedback(null);
    }
  };

  const handlePrevScene = () => {
    soundService.stopSpeaking();
    setIsPlaying(false);
    if (currentSceneIdx > 0) {
      setCurrentSceneIdx((prev) => prev - 1);
      setSelectedQuizOption(null);
      setQuizFeedback(null);
    }
  };

  const handleItemTap = (itemLabel: string, itemId: string) => {
    soundService.playTapSound();
    setActiveItemBounce(itemId);
    soundService.speak(itemLabel, language);
    setTimeout(() => setActiveItemBounce(null), 800);
  };

  const handleQuizAnswer = (option: string, correct: string, feedback: string) => {
    setSelectedQuizOption(option);
    if (option === correct) {
      soundService.playSuccessChime();
      setQuizFeedback(`🌟 Correct! ${feedback}`);
    } else {
      soundService.playTryAgainSound();
      setQuizFeedback(`💡 Check closely: ${feedback}`);
    }
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Video Cinema Theater Frame */}
      <div className="w-full bg-slate-950 rounded-3xl overflow-hidden shadow-2xl border-4 border-slate-900 flex flex-col relative text-white">
        {/* Top Video Header Bar */}
        <div className="bg-slate-900/90 px-4 py-3 border-b border-slate-800 flex items-center justify-between text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-red-500 inline-block animate-pulse" />
            <span className="font-black tracking-wide uppercase text-amber-400">
              {storyType || 'Animated Concept Adventure'}
            </span>
          </div>
          <div className="flex items-center gap-3 text-slate-400 font-medium">
            <span className="hidden sm:inline">Scene {currentSceneIdx + 1} of {scenes.length}</span>
            <span className="px-2 py-0.5 bg-slate-800 rounded-md text-slate-300 font-mono text-xs">
              {duration}
            </span>
          </div>
        </div>

        {/* The Animated Stage / Visual Canvas */}
        <div
          className={`w-full min-h-[300px] sm:min-h-[360px] p-6 flex flex-col justify-between relative overflow-hidden transition-all duration-500 ${
            currentScene.visualTheme === 'castle'
              ? 'bg-gradient-to-b from-indigo-950 via-purple-950 to-slate-950'
              : currentScene.visualTheme === 'space'
              ? 'bg-gradient-to-b from-slate-950 via-blue-950 to-slate-900'
              : currentScene.visualTheme === 'nature'
              ? 'bg-gradient-to-b from-emerald-950 via-teal-950 to-slate-950'
              : 'bg-gradient-to-b from-blue-950 via-slate-900 to-slate-950'
          }`}
        >
          {/* Background Ambient Floating Stars & Shapes */}
          <div className="absolute inset-0 pointer-events-none opacity-20">
            <div className="absolute top-4 left-10 w-24 h-24 rounded-full bg-indigo-500/20 blur-xl animate-pulse" />
            <div className="absolute bottom-10 right-12 w-32 h-32 rounded-full bg-amber-500/20 blur-xl animate-pulse" />
            <div className="absolute top-1/2 left-1/3 w-16 h-16 rounded-full bg-emerald-500/20 blur-lg animate-pulse" />
          </div>

          {/* Scene Title Banner */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="bg-black/40 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-white/10 flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-400 text-sm">movie</span>
              <span className="text-xs sm:text-sm font-bold text-white tracking-wide">
                {currentScene.title}
              </span>
            </div>

            {/* Character Badge */}
            <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-3 py-1 rounded-full border border-white/15">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <span className="text-xs font-bold text-emerald-300">
                {currentScene.characterName}
              </span>
            </div>
          </div>

          {/* Center Stage: Interactive Animated Characters & Objects */}
          <div className="relative z-10 my-4 flex flex-col items-center justify-center gap-4">
            {/* Animated Floating Items in the Scene */}
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 max-w-xl">
              {currentScene.animatedItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleItemTap(item.label, item.id)}
                  className={`group px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md shadow-lg flex items-center gap-2.5 transition-all transform hover:scale-105 active:scale-95 cursor-pointer ${
                    activeItemBounce === item.id ? 'scale-110 ring-4 ring-amber-400' : ''
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md ${
                      item.color || 'bg-indigo-600'
                    }`}
                  >
                    <span className="material-symbols-outlined text-xl">
                      {item.icon || 'star'}
                    </span>
                  </div>
                  <div className="text-left">
                    <span className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                      {item.category || 'Element'}
                    </span>
                    <span className="block text-sm sm:text-base font-black text-white group-hover:text-amber-300 transition-colors">
                      {item.label}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {/* Character Animated Speech Bubble */}
            {currentScene.characterDialogue && (
              <div className="bg-slate-900/90 border border-amber-400/40 rounded-2xl p-3 sm:p-4 max-w-lg shadow-xl flex items-start gap-3 animate-in fade-in zoom-in-95">
                <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shrink-0 shadow-md">
                  <span className="material-symbols-outlined text-lg">smart_toy</span>
                </div>
                <div>
                  <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                    {currentScene.characterName} Speaks:
                  </span>
                  <p className="text-xs sm:text-sm text-slate-100 font-medium leading-relaxed mt-0.5">
                    "{currentScene.characterDialogue}"
                  </p>
                </div>
              </div>
            )}

            {/* In-Scene Interactive Mini Checkpoint (if provided) */}
            {currentScene.interactiveQuestion && (
              <div className="w-full max-w-md bg-black/60 backdrop-blur-md p-3.5 rounded-2xl border border-indigo-400/40 text-center">
                <p className="text-xs font-bold text-indigo-300 mb-2">
                  ❓ {currentScene.interactiveQuestion.prompt}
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
                  <p className="text-[11px] font-bold mt-2 text-amber-300 animate-in fade-in">
                    {quizFeedback}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Subtitle / Story Ticker */}
          <div className="relative z-10 bg-black/70 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-white/10 text-center">
            <p className="text-xs sm:text-sm text-amber-200/90 font-medium leading-relaxed">
              {currentScene.narrative}
            </p>
          </div>
        </div>

        {/* Video Control Bar */}
        <div className="bg-slate-900 px-4 py-3 border-t border-slate-800 flex items-center justify-between gap-3">
          {/* Left: Prev / Next Scene Steppers */}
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

            {/* Play / Pause Primary Action */}
            <button
              onClick={handleTogglePlay}
              className={`px-5 py-2 rounded-xl font-black text-sm flex items-center gap-2 transition-all shadow-md active:scale-95 cursor-pointer ${
                isEnglish
                  ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  : 'bg-blue-600 hover:bg-blue-500 text-white'
              }`}
            >
              <span className="material-symbols-outlined fill text-lg">
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
              <span>{isPlaying ? 'Pause Story' : 'Play Animated Story'}</span>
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

          {/* Right: Scene Indicators & Speed */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1">
              {scenes.map((_, i) => (
                <button
                  key={i}
                  onClick={() => {
                    soundService.stopSpeaking();
                    setIsPlaying(false);
                    setCurrentSceneIdx(i);
                  }}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    currentSceneIdx === i
                      ? 'w-6 bg-amber-400'
                      : 'w-2 bg-slate-700 hover:bg-slate-600'
                  }`}
                  title={`Jump to Scene ${i + 1}`}
                />
              ))}
            </div>

            <button
              onClick={() => {
                const nextSpeed = playbackSpeed === 1 ? 1.25 : 1;
                setPlaybackSpeed(nextSpeed);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono font-bold text-slate-300 cursor-pointer"
            >
              {playbackSpeed}x
            </button>
          </div>
        </div>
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
