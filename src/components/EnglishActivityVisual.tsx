import React, { useState, useEffect } from 'react';
import { soundService } from '../services/soundService';

interface EnglishActivityVisualProps {
  mode: 'EXPLORE' | 'DO';
  skillId?: string;
  interactive?: boolean;
  onActivityComplete?: () => void;
  language?: 'English' | 'Hindi';
}

// Grammar configurations for all skills
interface GrammarActivityConfig {
  skillTitle: string;
  level: string;
  exploreTitle: string;
  exploreSubtitle: string;
  ruleExplanation: string;
  exploreInteractiveType: 'NOUN_CLASSIFIER' | 'ARTICLE_WIZARD' | 'ADJECTIVE_PALETTE' | 'VERB_TIME_MACHINE' | 'PREPOSITION_STAGE' | 'SENTENCE_MAKER' | 'CONJUNCTION_BRIDGE' | 'ADVERB_SLIDER' | 'PUNCTUATION_LAB';
  doTitle: string;
  doSubtitle: string;
  targetSentence: string;
  targetWords: string[];
  availableWords: string[];
  successMessage: string;
}

const GRAMMAR_ACTIVITIES: Record<string, GrammarActivityConfig> = {
  'nouns-pronouns': {
    skillTitle: 'Nouns & Personal Pronouns',
    level: 'Level 1: Basic Grammar',
    exploreTitle: 'Nouns & Magic Pronoun Replacers 🪄',
    exploreSubtitle: 'Nouns are naming words. Pronouns take the place of nouns!',
    ruleExplanation: 'Use He for boys, She for girls, It for things/animals, and They for groups.',
    exploreInteractiveType: 'NOUN_CLASSIFIER',
    doTitle: 'Replace the Noun with a Pronoun! 🧩',
    doSubtitle: 'Tap the words in order: "She reads a story book every night"',
    targetSentence: 'She reads a story book every night',
    targetWords: ['She', 'reads', 'a', 'story', 'book', 'every', 'night'],
    availableWords: ['night', 'reads', 'He', 'She', 'book', 'a', 'story', 'every'],
    successMessage: 'Splendid! "She" correctly replaces the girl noun and completes the sentence!',
  },
  'articles-plurals': {
    skillTitle: 'Articles & Plural Nouns',
    level: 'Level 1: Basic Grammar',
    exploreTitle: 'The Article Wizard & Plural Wand 🎩',
    exploreSubtitle: 'Use "A" before consonants, "AN" before vowels (a, e, i, o, u), and "-s/-es" for many!',
    ruleExplanation: 'Singular = One. Plural = More than one. Vowels take AN: an apple, an elephant, an owl.',
    exploreInteractiveType: 'ARTICLE_WIZARD',
    doTitle: 'Assemble the Article & Plural Sentence! 🧩',
    doSubtitle: 'Tap the words in order: "An owl saw three little mice"',
    targetSentence: 'An owl saw three little mice',
    targetWords: ['An', 'owl', 'saw', 'three', 'little', 'mice'],
    availableWords: ['mice', 'saw', 'A', 'An', 'little', 'three', 'mouses', 'owl'],
    successMessage: 'Outstanding! "An owl" uses the vowel article and "mice" is the irregular plural!',
  },
  'adjectives': {
    skillTitle: 'Describing Words (Adjectives)',
    level: 'Level 1: Basic Grammar',
    exploreTitle: 'The Adjective Color & Shape Palette 🎨',
    exploreSubtitle: 'Adjectives describe size, color, texture, feelings, and numbers of nouns.',
    ruleExplanation: 'Adjectives answer: What kind? How many? Which color? Example: A shiny red apple.',
    exploreInteractiveType: 'ADJECTIVE_PALETTE',
    doTitle: 'Build a Rich Descriptive Sentence! 🧩',
    doSubtitle: 'Tap the words in order: "The fluffy puppy chased a golden ball"',
    targetSentence: 'The fluffy puppy chased a golden ball',
    targetWords: ['The', 'fluffy', 'puppy', 'chased', 'a', 'golden', 'ball'],
    availableWords: ['ball', 'puppy', 'chased', 'The', 'golden', 'a', 'fluffy', 'scary'],
    successMessage: 'Great job! "Fluffy" and "Golden" enrich the sentence as descriptive adjectives!',
  },
  'verbs-tenses': {
    skillTitle: 'Action Verbs & Tenses',
    level: 'Level 2: Intermediate Grammar',
    exploreTitle: 'The Verb Tense Time Travel Machine ⏳',
    exploreSubtitle: 'When actions happen yesterday or earlier, regular verbs add -ed!',
    ruleExplanation: 'Present: I play football. Past: Yesterday, I played football. Future: I will play football.',
    exploreInteractiveType: 'VERB_TIME_MACHINE',
    doTitle: 'Build the Past Tense Sentence! 🧩',
    doSubtitle: 'Tap the words in order: "Yesterday Rahul played football in the park"',
    targetSentence: 'Yesterday Rahul played football in the park',
    targetWords: ['Yesterday', 'Rahul', 'played', 'football', 'in', 'the', 'park'],
    availableWords: ['park', 'played', 'Yesterday', 'Rahul', 'in', 'plays', 'football', 'the'],
    successMessage: 'Brilliant! "Yesterday Rahul played" correctly uses the past tense verb with -ed!',
  },
  'prepositions': {
    skillTitle: 'Prepositions of Place & Time',
    level: 'Level 2: Intermediate Grammar',
    exploreTitle: 'Spatial Preposition Stage 🗺️',
    exploreSubtitle: 'Prepositions show where someone is or when something happens (in, on, under, behind).',
    ruleExplanation: 'Prepositions link nouns to location: The cat is ON the table, the ball is UNDER the chair.',
    exploreInteractiveType: 'PREPOSITION_STAGE',
    doTitle: 'Place the Preposition in the Right Spot! 🧩',
    doSubtitle: 'Tap the words in order: "The cat slept under the warm blanket"',
    targetSentence: 'The cat slept under the warm blanket',
    targetWords: ['The', 'cat', 'slept', 'under', 'the', 'warm', 'blanket'],
    availableWords: ['blanket', 'under', 'cat', 'slept', 'The', 'over', 'the', 'warm'],
    successMessage: 'Superb! "Under" shows the exact location of the cat under the blanket!',
  },
  'sentence-building': {
    skillTitle: 'Sentence Construction & Punctuation',
    level: 'Level 2: Intermediate Grammar',
    exploreTitle: 'Subject + Verb + Object Engine 🚂',
    exploreSubtitle: 'Every complete sentence starts with a capital letter and has a Subject, Verb, and Object!',
    ruleExplanation: 'Subject (Who) + Verb (Action) + Object (What) + Full stop (.). Example: Birds build nests.',
    exploreInteractiveType: 'SENTENCE_MAKER',
    doTitle: 'Construct the Complete Sentence! 🧩',
    doSubtitle: 'Tap the words in order: "The cheerful birds build cozy nests"',
    targetSentence: 'The cheerful birds build cozy nests',
    targetWords: ['The', 'cheerful', 'birds', 'build', 'cozy', 'nests'],
    availableWords: ['nests', 'build', 'cheerful', 'The', 'birds', 'cozy', 'building'],
    successMessage: 'Excellent structure! Subject (birds) + Verb (build) + Object (nests) with proper capitalization!',
  },
  'conjunctions': {
    skillTitle: 'Conjunctions & Connectors',
    level: 'Level 3: Advance Grammar',
    exploreTitle: 'The Conjunction Bridge Builder 🌉',
    exploreSubtitle: 'Conjunctions connect words and clauses (and, but, because, so, although).',
    ruleExplanation: 'Use "and" for addition, "but" for contrast, "because" for reasons, and "so" for results.',
    exploreInteractiveType: 'CONJUNCTION_BRIDGE',
    doTitle: 'Connect the Ideas with a Conjunction! 🧩',
    doSubtitle: 'Tap the words in order: "Ravi was hungry so he ate a sandwich"',
    targetSentence: 'Ravi was hungry so he ate a sandwich',
    targetWords: ['Ravi', 'was', 'hungry', 'so', 'he', 'ate', 'a', 'sandwich'],
    availableWords: ['sandwich', 'so', 'was', 'Ravi', 'hungry', 'because', 'he', 'ate', 'a'],
    successMessage: 'Fantastic! "So" joins the reason to the result seamlessly!',
  },
  'adverbs-comparison': {
    skillTitle: 'Adverbs & Degrees of Comparison',
    level: 'Level 3: Advance Grammar',
    exploreTitle: 'Adverbs & Comparative Degree Lab ⚡',
    exploreSubtitle: 'Adverbs describe HOW actions happen (-ly). Comparatives compare degrees (fast ➔ faster ➔ fastest).',
    ruleExplanation: 'Manner: She sang sweetly. Comparative: Airplane is faster than a train. Superlative: The fastest of all.',
    exploreInteractiveType: 'ADVERB_SLIDER',
    doTitle: 'Build the Comparison Sentence! 🧩',
    doSubtitle: 'Tap the words in order: "The cheetah ran quickly and was the fastest runner"',
    targetSentence: 'The cheetah ran quickly and was the fastest runner',
    targetWords: ['The', 'cheetah', 'ran', 'quickly', 'and', 'was', 'the', 'fastest', 'runner'],
    availableWords: ['runner', 'quickly', 'The', 'cheetah', 'ran', 'fastest', 'and', 'was', 'the', 'quicker'],
    successMessage: 'Brilliant mastery! Uses both manner adverb "quickly" and superlative "fastest"!',
  },
  'punctuation-dialogue': {
    skillTitle: 'Advanced Punctuation & Speech',
    level: 'Level 3: Advance Grammar',
    exploreTitle: 'Direct Dialogue & Quotation Studio 💬',
    exploreSubtitle: 'Use quotation marks "..." around exact spoken words, and commas before speech!',
    ruleExplanation: 'Direct speech: Rohan said, "I love reading books!" Always put punctuation inside the quotation marks.',
    exploreInteractiveType: 'PUNCTUATION_LAB',
    doTitle: 'Assemble the Quoted Dialogue! 🧩',
    doSubtitle: 'Tap the words in order: "The teacher smiled and said, \\"Keep practicing!\\""',
    targetSentence: 'The teacher smiled and said, "Keep practicing!"',
    targetWords: ['The', 'teacher', 'smiled', 'and', 'said,', '"Keep', 'practicing!"'],
    availableWords: ['smiled', '"Keep', 'The', 'teacher', 'practicing!"', 'said,', 'and', 'saying'],
    successMessage: 'Master-level punctuation! Commas and quotation marks are in perfect position!',
  },
};

export const EnglishActivityVisual: React.FC<EnglishActivityVisualProps> = ({
  mode,
  skillId = 'nouns-pronouns',
  interactive = false,
  onActivityComplete,
  language = 'English',
}) => {
  const config = GRAMMAR_ACTIVITIES[skillId] || GRAMMAR_ACTIVITIES['nouns-pronouns'];

  // State for DO interactive sentence puzzle
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);

  // State for interactive Explore widgets
  const [activeExploreIndex, setActiveExploreIndex] = useState(0);

  // Reset when skillId changes
  useEffect(() => {
    setSelectedWords([]);
    setIsCompleted(false);
    setActiveExploreIndex(0);
  }, [skillId]);

  const handleWordClick = (word: string) => {
    soundService.playTapSound();
    if (selectedWords.includes(word)) {
      setSelectedWords(selectedWords.filter((w) => w !== word));
    } else {
      const newSelected = [...selectedWords, word];
      setSelectedWords(newSelected);

      if (newSelected.length === config.targetWords.length) {
        const matches = newSelected.every((w, idx) => w === config.targetWords[idx]);
        if (matches && !isCompleted) {
          setIsCompleted(true);
          soundService.playCreditRewardSound();
          if (onActivityComplete) {
            onActivityComplete();
          }
        }
      }
    }
  };

  const handleResetPuzzle = () => {
    soundService.playTapSound();
    setSelectedWords([]);
    setIsCompleted(false);
  };

  // EXPLORE MODE
  if (mode === 'EXPLORE') {
    return (
      <div className="w-full flex flex-col items-center gap-6">
        {/* Concept Header */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold uppercase tracking-wider rounded-full border border-indigo-100">
              {config.level}
            </span>
            <span className="px-3 py-1 bg-purple-50 text-purple-700 text-xs font-bold rounded-full border border-purple-100">
              Grammar Workbench 🔍
            </span>
          </div>
          <h3 className="font-black text-2xl sm:text-3xl text-slate-900 tracking-tight">
            {config.exploreTitle}
          </h3>
          <p className="text-sm sm:text-base text-slate-600 font-medium max-w-lg mx-auto mt-1">
            {config.exploreSubtitle}
          </p>
        </div>

        {/* Dynamic Interactive Grammar Explorer Card */}
        <div className="w-full max-w-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Interactive Examples for Nouns & Pronouns */}
          {config.exploreInteractiveType === 'NOUN_CLASSIFIER' && (
            <div>
              <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
                {[
                  { noun: 'Rahul (Boy)', pronoun: 'He', sentence: 'Rahul plays. ➔ He plays.', icon: 'boy' },
                  { noun: 'Aanya (Girl)', pronoun: 'She', sentence: 'Aanya paints. ➔ She paints.', icon: 'girl' },
                  { noun: 'Puppy (Animal)', pronoun: 'It', sentence: 'The puppy barks. ➔ It barks.', icon: 'pets' },
                  { noun: 'Friends (Group)', pronoun: 'They', sentence: 'Friends study. ➔ They study.', icon: 'groups' },
                ].map((item, idx) => (
                  <button
                    key={item.noun}
                    onClick={() => {
                      soundService.playTapSound();
                      setActiveExploreIndex(idx);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                      activeExploreIndex === idx
                        ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/30 scale-105'
                        : 'bg-white/10 text-white/70 hover:bg-white/20'
                    }`}
                  >
                    {item.pronoun} ({item.noun})
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-5 border border-white/15 text-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300 bg-emerald-950/60 px-2.5 py-0.5 rounded-full mb-2 inline-block">
                    Original Noun
                  </span>
                  <div className="text-2xl font-black text-white mt-1">
                    {[
                      'Rahul is reading a book.',
                      'Aanya won the gold medal.',
                      'The puppy wagged its tail.',
                      'The children are playing outside.',
                    ][activeExploreIndex]}
                  </div>
                </div>

                <div className="bg-indigo-600/30 backdrop-blur-md rounded-2xl p-5 border border-indigo-400/40 text-center ring-2 ring-indigo-400/30">
                  <span className="text-[10px] font-black uppercase tracking-widest text-amber-300 bg-amber-950/60 px-2.5 py-0.5 rounded-full mb-2 inline-block">
                    With Magic Pronoun
                  </span>
                  <div className="text-2xl font-black text-amber-300 mt-1">
                    {[
                      'He is reading a book.',
                      'She won the gold medal.',
                      'It wagged its tail.',
                      'They are playing outside.',
                    ][activeExploreIndex]}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Examples for Articles & Plurals */}
          {config.exploreInteractiveType === 'ARTICLE_WIZARD' && (
            <div>
              <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
                {[
                  { title: 'An Apple (Vowel A)', article: 'AN', word: 'Apple', plural: 'Apples' },
                  { title: 'An Elephant (Vowel E)', article: 'AN', word: 'Elephant', plural: 'Elephants' },
                  { title: 'A Tiger (Consonant T)', article: 'A', word: 'Tiger', plural: 'Tigers' },
                  { title: 'A Box (Plural -es)', article: 'A', word: 'Box', plural: 'Boxes' },
                ].map((item, idx) => (
                  <button
                    key={item.title}
                    onClick={() => {
                      soundService.playTapSound();
                      setActiveExploreIndex(idx);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                      activeExploreIndex === idx
                        ? 'bg-amber-500 text-slate-950 shadow-md scale-105'
                        : 'bg-white/10 text-white/70 hover:bg-white/20'
                    }`}
                  >
                    {item.article} {item.word}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-5 border border-white/15 text-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300 bg-emerald-950/60 px-2.5 py-0.5 rounded-full mb-2 inline-block">
                    Singular (One Object)
                  </span>
                  <div className="text-3xl font-black text-white mt-1">
                    {[
                      'An Apple 🍎',
                      'An Elephant 🐘',
                      'A Tiger 🐅',
                      'A Box 📦',
                    ][activeExploreIndex]}
                  </div>
                  <p className="text-xs text-slate-300 mt-2">
                    {activeExploreIndex < 2 ? 'Uses "An" because of initial vowel sound' : 'Uses "A" because of consonant sound'}
                  </p>
                </div>

                <div className="bg-indigo-600/30 backdrop-blur-md rounded-2xl p-5 border border-indigo-400/40 text-center ring-2 ring-indigo-400/30">
                  <span className="text-[10px] font-black uppercase tracking-widest text-amber-300 bg-amber-950/60 px-2.5 py-0.5 rounded-full mb-2 inline-block">
                    Plural (Many Objects)
                  </span>
                  <div className="text-3xl font-black text-amber-300 mt-1">
                    {[
                      'Three Apples 🍎🍎🍎',
                      'Two Elephants 🐘🐘',
                      'Four Tigers 🐅🐅🐅🐅',
                      'Five Boxes 📦📦📦',
                    ][activeExploreIndex]}
                  </div>
                  <p className="text-xs text-amber-100 mt-2 font-bold">
                    {activeExploreIndex === 3 ? 'Add "-es" for words ending in -x (Boxes)' : 'Add "-s" to make plural'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Verb Tense Time Machine or other Fallback */}
          {config.exploreInteractiveType !== 'NOUN_CLASSIFIER' && config.exploreInteractiveType !== 'ARTICLE_WIZARD' && (
            <div>
              <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
                {['Present (Today)', 'Past (Yesterday)', 'Future (Tomorrow)'].map((t, idx) => (
                  <button
                    key={t}
                    onClick={() => {
                      soundService.playTapSound();
                      setActiveExploreIndex(idx);
                    }}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                      activeExploreIndex === idx
                        ? 'bg-indigo-500 text-white shadow-md scale-105'
                        : 'bg-white/10 text-white/70 hover:bg-white/20'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/15 text-center">
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-300 bg-amber-950/60 px-3 py-1 rounded-full mb-3 inline-block">
                  Grammar Transformation
                </span>
                <p className="text-xl sm:text-2xl font-black text-white">
                  {[
                    'Today: "Rahul plays football in the park."',
                    'Yesterday: "Rahul played football in the park."',
                    'Tomorrow: "Rahul will play football in the park."',
                  ][activeExploreIndex]}
                </p>
              </div>
            </div>
          )}

          {/* Grammar Rule Bar */}
          <div className="mt-6 pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-300">
            <span className="flex items-center gap-1.5 font-bold">
              <span className="material-symbols-outlined text-indigo-400 text-sm">auto_stories</span>
              <span>Rule: {config.ruleExplanation}</span>
            </span>
            <button
              onClick={() => {
                soundService.speak(config.ruleExplanation, (language as 'English' | 'Hindi') || 'English');
              }}
              className="px-4 py-2 bg-white/15 hover:bg-white/25 text-white font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer self-stretch sm:self-auto justify-center"
            >
              <span className="material-symbols-outlined text-sm">volume_up</span>
              <span>Hear Rule</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // DO MODE (Interactive Sentence Builder Sandbox)
  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center">
      {/* Activity Header */}
      <div className="text-center mb-6">
        <div className="flex items-center justify-center gap-2 mb-2">
          <span className="inline-block px-3.5 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-full border border-indigo-100">
            {config.level}
          </span>
          <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1 rounded-full text-xs font-black">
            <span>🪙</span> +10 Credits
          </span>
        </div>
        <h3 className="font-black text-2xl text-slate-900 mb-1">
          {config.doTitle}
        </h3>
        <p className="text-sm text-slate-600 font-medium">
          {config.doSubtitle}
        </p>
      </div>

      {/* Target Goal Banner */}
      <div className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl mb-4 text-center">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
          Target Sentence to Build
        </span>
        <p className="text-base sm:text-lg font-bold text-slate-800">
          "{config.targetSentence}"
        </p>
      </div>

      {/* Sentence Dropzone / Construction Tray */}
      <div className="w-full min-h-[90px] p-4 bg-indigo-50/70 border-2 border-dashed border-indigo-300 rounded-2xl flex flex-wrap items-center justify-center gap-2.5 mb-6 transition-all">
        {selectedWords.length === 0 ? (
          <span className="text-sm text-indigo-400 font-bold italic">
            Tap word tiles below to place them in order...
          </span>
        ) : (
          selectedWords.map((word, idx) => (
            <button
              key={`${word}-${idx}`}
              onClick={() => handleWordClick(word)}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-red-500 text-white font-black text-base rounded-xl shadow-md transition-all active:scale-95 cursor-pointer flex items-center gap-1.5 group"
              title="Tap to remove"
            >
              <span>{word}</span>
              <span className="text-xs opacity-70 group-hover:opacity-100">✕</span>
            </button>
          ))
        )}
      </div>

      {/* Available Word Bank */}
      <div className="w-full flex flex-col items-center">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
          Available Word Tiles:
        </span>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {config.availableWords.map((word) => {
            const isUsed = selectedWords.includes(word);
            return (
              <button
                key={word}
                disabled={isUsed || isCompleted}
                onClick={() => handleWordClick(word)}
                className={`px-5 py-3 rounded-2xl font-black text-base sm:text-lg border-2 transition-all cursor-pointer ${
                  isUsed
                    ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed scale-95'
                    : 'bg-white text-slate-800 border-slate-300 shadow-sm hover:border-indigo-500 hover:bg-indigo-50/50 hover:scale-105 active:scale-95'
                }`}
              >
                {word}
              </button>
            );
          })}
        </div>
      </div>

      {/* Success Banner / Reset */}
      {isCompleted ? (
        <div className="mt-6 w-full p-4 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-2xl text-center text-green-800 font-bold text-sm flex flex-col sm:flex-row items-center justify-center gap-3 animate-in zoom-in-95">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined fill text-2xl text-green-600">check_circle</span>
            <span>{config.successMessage}</span>
          </div>
          <span className="px-3 py-1 bg-amber-100 border border-amber-300 text-amber-950 rounded-full text-xs font-black">
            🪙 +10 Credits Added!
          </span>
        </div>
      ) : (
        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={handleResetPuzzle}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-sm">restart_alt</span>
            <span>Clear Sentence</span>
          </button>
        </div>
      )}
    </div>
  );
};
