import React, { useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import {
  ArrowRight,
  Menu,
  X,
  Compass,
  BookOpen,
  Sparkles,
  Trophy,
  Check,
  ShieldCheck,
  Clock3,
  Users,
} from 'lucide-react';
import { soundService } from '../services/soundService';
import { FloatingMathsBackdrop } from '../components/landing/FloatingMathsBackdrop';
import { TiltCard } from '../components/landing/TiltCard';
import { MiniBlocksDemo } from '../components/landing/MiniBlocksDemo';

import heroMathsWorld from '../assets/images/hero_maths_world_1797963361396.jpg';
import cardLearn3d from '../assets/images/card_learn_3d_1797963360967.jpg';
import cardPractice3d from '../assets/images/card_practice_3d_1797963361054.jpg';
import cardPlay3d from '../assets/images/card_play_3d_1797963361549.jpg';
import cardGrow3d from '../assets/images/card_grow_3d_1797963360235.jpg';

interface OnboardingViewProps {
  onStartJourney: () => void;
  onTryDemo: () => void;
  onParentLogin: () => void;
  onTeacherLogin: () => void;
}

interface JourneyItem {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  detail: string;
  image: string;
  imageAlt: string;
  stageBg: string;
  accentText: string;
  fallbackGradient: string;
}

const JOURNEY_CARDS: JourneyItem[] = [
  {
    id: 'learn',
    step: '01',
    title: 'LEARN',
    subtitle: 'Understand Maths concepts.',
    detail: 'Watch short story lessons, hear catchy songs, and snap colourful blocks together until tricky ideas click.',
    image: cardLearn3d,
    imageAlt: '3D open storybook with geometric solids, smiling wooden ruler, floating numbers, and warm lightbulb',
    stageBg: '#E6F1FF',
    accentText: 'text-[#0B5CAD]',
    fallbackGradient: 'from-sky-100 to-blue-200',
  },
  {
    id: 'practice',
    step: '02',
    title: 'PRACTICE',
    subtitle: 'Improve your skills.',
    detail: 'Try bite-sized questions at your own pace with friendly step-by-step hints whenever you want another try.',
    image: cardPractice3d,
    imageAlt: '3D wooden abacus, blue tens towers, yellow ones cubes, coral pencil, and emerald checkmark card',
    stageBg: '#E6F7F1',
    accentText: 'text-[#0E8360]',
    fallbackGradient: 'from-emerald-100 to-teal-200',
  },
  {
    id: 'play',
    step: '03',
    title: 'PLAY',
    subtitle: 'Enjoy Maths games and puzzles.',
    detail: 'Build daily streaks with tangram challenges, logic mazes, and quick brain teasers that make numbers fun.',
    image: cardPlay3d,
    imageAlt: '3D tangram puzzle fox, pastel wooden dice, marble maze, and smiling geometric character',
    stageBg: '#FFF1E6',
    accentText: 'text-[#C94D33]',
    fallbackGradient: 'from-orange-100 to-amber-200',
  },
  {
    id: 'grow',
    step: '04',
    title: 'GROW',
    subtitle: 'Track your learning progress.',
    detail: 'Watch every mastered skill stack up like stepping blocks as you earn points, unlock badges, and climb higher.',
    image: cardGrow3d,
    imageAlt: '3D ascending pastel wooden blocks climbing toward a glowing golden star trophy in a fluffy cloud',
    stageBg: '#EFEAFF',
    accentText: 'text-[#6238D6]',
    fallbackGradient: 'from-violet-100 to-indigo-200',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Take a friendly skill check',
    description: 'Start with a quick, calm set of questions that spots what you already know and where to begin.',
    icon: Compass,
    tint: 'bg-[#E6F1FF] text-[#0B5CAD]',
  },
  {
    num: '02',
    title: 'Learn with visual stories',
    description: 'Explore short animated lessons, read-aloud audio in English or Hindi, and hands-on number blocks.',
    icon: BookOpen,
    tint: 'bg-[#E6F7F1] text-[#0E8360]',
  },
  {
    num: '03',
    title: 'Practice and solve puzzles',
    description: 'Build real confidence through guided practice quizzes, gentle hints, and daily Maths puzzles.',
    icon: Sparkles,
    tint: 'bg-[#FFF1E6] text-[#C94D33]',
  },
  {
    num: '04',
    title: 'Celebrate steady growth',
    description: 'Earn stars, master skills step by step, and share real progress with parents and teachers.',
    icon: Trophy,
    tint: 'bg-[#EFEAFF] text-[#6238D6]',
  },
];

type GradeKey = 'class3' | 'class4' | 'class5';

const CLASS_LEVELS: Array<{
  key: GradeKey;
  label: string;
  ageRange: string;
  tagline: string;
  summary: string;
  topics: string[];
  accentBg: string;
  accentText: string;
  borderAccent: string;
  buttonBg: string;
}> = [
  {
    key: 'class3',
    label: 'Class 3',
    ageRange: 'Ages 8–9',
    tagline: 'Strong Number Foundations',
    summary: 'Build joyful confidence with number sense, skip counting, comparing quantities, and first tens-and-ones grouping.',
    topics: [
      'Number Recognition (1–100)',
      'Counting & Skip Sequences',
      'Greater Than, Less Than & Equal',
      'Intro to Tens & Ones',
    ],
    accentBg: 'bg-[#EBF5FF]',
    accentText: 'text-[#0B5CAD]',
    borderAccent: 'border-[#B9DCFF]',
    buttonBg: 'bg-[#0B5CAD] hover:bg-[#094A8D]',
  },
  {
    key: 'class4',
    label: 'Class 4',
    ageRange: 'Ages 9–10',
    tagline: 'Place Value & Fluent Operations',
    summary: 'Bridge the exact gaps that hold kids back—mastering place value, carrying addition, and borrowing subtraction.',
    topics: [
      'Place Value Decomposition',
      '2-Digit Addition with Regrouping',
      '2-Digit Subtraction & Borrowing',
      'Hands-On Word Puzzles',
    ],
    accentBg: 'bg-[#E9F9F2]',
    accentText: 'text-[#0E8360]',
    borderAccent: 'border-[#AEE8D1]',
    buttonBg: 'bg-[#0E8360] hover:bg-[#0B6D4F]',
  },
  {
    key: 'class5',
    label: 'Class 5',
    ageRange: 'Ages 10–11',
    tagline: 'Problem Solving & Big Ideas',
    summary: 'Connect multiplication arrays, fair-sharing division, and daily logic puzzles to prepare smoothly for middle school.',
    topics: [
      'Multiplication & Equal Arrays',
      'Division & Fair Sharing',
      'Multi-Step Gap Review',
      'Daily Maths Puzzle Challenges',
    ],
    accentBg: 'bg-[#F2ECFF]',
    accentText: 'text-[#6238D6]',
    borderAccent: 'border-[#CFC0FF]',
    buttonBg: 'bg-[#6238D6] hover:bg-[#502BB5]',
  },
];

const NAV_LINKS = [
  { href: '#journey', label: 'Journey' },
  { href: '#why-us', label: 'Why Us' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#classes', label: 'Classes' },
];

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  onStartJourney,
  onTryDemo,
  onParentLogin,
  onTeacherLogin,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeJourneyId, setActiveJourneyId] = useState<string>('learn');
  const [selectedGrade, setSelectedGrade] = useState<GradeKey>('class4');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const scrollToSection = (id: string) => {
    soundService.playTapSound();
    setMobileMenuOpen(false);
    const el = document.getElementById(id.replace('#', ''));
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleStart = () => {
    soundService.playTapSound();
    setMobileMenuOpen(false);
    onStartJourney();
  };

  const markImageBroken = (key: string) => {
    setBrokenImages((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen w-full maths-world-canvas text-[#0F2744] overflow-x-clip">
        {/* Layered Animated 3D Maths World Backdrop */}
        <FloatingMathsBackdrop />

        {/* Sticky Top Navigation Bar — Clean 3-Zone Contract */}
        <header className="sticky top-0 z-40 bg-white/78 backdrop-blur-md border-b border-white/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single text wordmark */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="font-display font-extrabold text-xl tracking-tight text-[#0F2744] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B5CAD] rounded"
            >
              Foundation Gap
            </a>

            {/* Zone 2: 4 concise single-line navigation links */}
            <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#334E68]">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.href);
                  }}
                  className="hover:text-[#0B5CAD] transition-colors whitespace-nowrap shrink-0 relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-0 after:h-[2px] after:bg-[#0B5CAD] hover:after:w-full after:transition-all after:duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B5CAD] rounded"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            {/* Zone 3: 1 primary CTA (+ mobile menu button on small viewports) */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleStart}
                className="px-4 sm:px-5 py-2.5 rounded-xl bg-[#0B5CAD] hover:bg-[#094A8D] text-white text-sm font-bold shadow-[0_6px_16px_rgba(11,92,173,0.22)] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5CAD]"
              >
                Start Learning
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className="md:hidden w-10 h-10 rounded-xl bg-white/90 text-[#0F2744] flex items-center justify-center border border-slate-200 cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile slide-down nav links */}
          {mobileMenuOpen && (
            <div className="md:hidden bg-white/96 backdrop-blur-md border-t border-slate-200/80 px-4 py-4 space-y-2">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.href);
                  }}
                  className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0F2744] hover:bg-[#EDF5FF]"
                >
                  {item.label}
                </a>
              ))}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3 px-3 text-xs font-semibold text-slate-600">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    soundService.playTapSound();
                    onTryDemo();
                  }}
                  className="hover:text-[#0B5CAD] cursor-pointer"
                >
                  Student Sign In
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    soundService.playTapSound();
                    onParentLogin();
                  }}
                  className="hover:text-[#0B5CAD] cursor-pointer"
                >
                  Parent Login
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    soundService.playTapSound();
                    onTeacherLogin();
                  }}
                  className="hover:text-[#0B5CAD] cursor-pointer"
                >
                  Teacher Login
                </button>
              </div>
            </div>
          )}
        </header>

        <main id="top" className="relative z-10">
          {/* HERO SECTION */}
          <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-14 sm:pb-24 lg:pt-16 lg:pb-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Copy Column */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left"
              >
                <p className="text-xs sm:text-sm font-semibold text-[#0B5CAD] mb-4 tracking-wide">
                  Classes 3, 4 &amp; 5 <span aria-hidden="true" className="mx-1.5 text-[#7B97B8]">·</span> Maths &amp; English Foundations
                </p>

                <h1
                  className="font-display font-extrabold text-[#0F2744] leading-[1.05] tracking-tight text-balance"
                  style={{ fontSize: 'clamp(2.5rem, 5vw, 4.15rem)' }}
                >
                  Make Maths Your{' '}
                  <span className="text-[#0B5CAD]">Superpower!</span>
                </h1>

                <p className="mt-5 text-base sm:text-lg text-[#334E68] leading-relaxed max-w-xl">
                  Discover, explore and enjoy the wonderful world of Mathematics. Every little step makes you smarter!
                </p>

                {/* Primary & Secondary Buttons */}
                <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={handleStart}
                    className="group px-7 py-4 rounded-2xl bg-[#0B5CAD] hover:bg-[#094A8D] text-white font-display font-bold text-lg shadow-[0_14px_30px_rgba(11,92,173,0.28)] border-b-4 border-[#063668] hover:-translate-y-0.5 active:translate-y-0.5 transition-all flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5CAD]"
                  >
                    <span>Start Learning</span>
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" />
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToSection('#journey')}
                    className="px-6 py-4 rounded-2xl bg-white/90 hover:bg-white text-[#0F2744] font-display font-bold text-base border border-[#C6DAF2] shadow-sm hover:-translate-y-0.5 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5CAD]"
                  >
                    Explore Foundation Gap
                  </button>
                </div>

                {/* Quiet Role Sign-In Links (Zero Pill Enclosures) */}
                <div className="mt-7 flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-2 text-xs sm:text-sm font-medium text-[#486581]">
                  <span>Already have an account?</span>
                  <button
                    type="button"
                    onClick={() => {
                      soundService.playTapSound();
                      onTryDemo();
                    }}
                    className="font-bold text-[#0B5CAD] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Student Sign In
                  </button>
                  <span aria-hidden="true" className="text-[#9FB3C8]">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      soundService.playTapSound();
                      onParentLogin();
                    }}
                    className="font-semibold text-[#334E68] hover:text-[#0E8360] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Parent Login
                  </button>
                  <span aria-hidden="true" className="text-[#9FB3C8]">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      soundService.playTapSound();
                      onTeacherLogin();
                    }}
                    className="font-semibold text-[#334E68] hover:text-[#6238D6] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Class Teacher Login
                  </button>
                </div>
              </motion.div>

              {/* Right 3D Floating Maths Island Visual */}
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-6 flex justify-center"
              >
                <TiltCard
                  maxTilt={6}
                  className="w-full max-w-[560px] rounded-[2.25rem] p-2.5 bg-white/65 backdrop-blur-md border border-white hero-island-shadow"
                >
                  <div className="relative aspect-[4/3] w-full rounded-[1.75rem] overflow-hidden bg-gradient-to-br from-[#DDF0FF] via-[#EDE6FF] to-[#FFF2DC]">
                    {!brokenImages.hero ? (
                      <img
                        src={heroMathsWorld}
                        alt="Floating 3D Maths adventure island with colourful number books, ringed planet, wooden blocks, compass, and friendly owl mascot"
                        referrerPolicy="no-referrer"
                        onError={() => markImageBroken('hero')}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                        <span className="font-display text-6xl font-extrabold text-[#0B5CAD] clay-symbol">
                          3 · 4 · 5
                        </span>
                        <p className="mt-3 text-sm font-bold text-[#334E68]">
                          Your 3D Maths Adventure World
                        </p>
                      </div>
                    )}
                  </div>
                </TiltCard>
              </motion.div>
            </div>
          </section>

          {/* LEARNING JOURNEY SECTION (4 Unique 3D Illustrated Interactive Cards) */}
          <section id="journey" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-22">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-2xl mx-auto text-center mb-12"
            >
              <p className="text-xs sm:text-sm font-semibold text-[#6238D6] mb-2">
                Your Learning Journey
              </p>
              <h2
                className="font-display font-extrabold text-[#0F2744] tracking-tight text-balance"
                style={{ fontSize: 'clamp(1.9rem, 3.5vw, 2.75rem)' }}
              >
                Four joyful steps to Maths confidence
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#486581] leading-relaxed">
                Tap any card to peek inside how Foundation Gap turns tricky topics into exciting adventures.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
              {JOURNEY_CARDS.map((card, index) => {
                const isSelected = activeJourneyId === card.id;
                return (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.48, delay: index * 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className="flex"
                  >
                    <TiltCard maxTilt={8} className="w-full rounded-[1.75rem] flex">
                      <button
                        type="button"
                        onClick={() => {
                          soundService.playTapSound();
                          setActiveJourneyId(card.id);
                        }}
                        className={`w-full h-full text-left bg-white/95 rounded-[1.75rem] p-3 flex flex-col journey-card-surface border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5CAD] ${
                          isSelected
                            ? 'border-[#0B5CAD]/50 ring-2 ring-[#0B5CAD]/15'
                            : 'border-white hover:border-[#C6DAF2]'
                        }`}
                      >
                        {/* Unique 3D Illustration Stage */}
                        <div
                          className={`relative aspect-[4/3] w-full rounded-[1.2rem] overflow-hidden bg-gradient-to-br ${card.fallbackGradient}`}
                          style={{ backgroundColor: card.stageBg }}
                        >
                          {!brokenImages[card.id] ? (
                            <img
                              src={card.image}
                              alt={card.imageAlt}
                              referrerPolicy="no-referrer"
                              onError={() => markImageBroken(card.id)}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <span className={`font-display text-4xl font-extrabold ${card.accentText}`}>
                                {card.step}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Card Copy */}
                        <div className="px-2 pt-4 pb-2 flex flex-col flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className={`font-display font-extrabold text-xl tracking-tight ${card.accentText}`}>
                              {card.title}
                            </h3>
                            <span className="text-xs font-bold text-slate-400 tabular-nums">
                              {card.step}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-bold text-[#0F2744]">
                            {card.subtitle}
                          </p>
                          <p className="mt-2 text-xs sm:text-[13px] text-[#486581] leading-relaxed flex-1">
                            {card.detail}
                          </p>
                        </div>
                      </button>
                    </TiltCard>
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* WHY FOUNDATION GAP? + Interactive Mini Blocks Preview */}
          <section id="why-us" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-22">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              {/* Left Explanation */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-6 flex flex-col justify-between gap-7"
              >
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-[#0E8360] mb-2">
                    Why Foundation Gap?
                  </p>
                  <h2
                    className="font-display font-extrabold text-[#0F2744] tracking-tight text-balance"
                    style={{ fontSize: 'clamp(1.9rem, 3.4vw, 2.7rem)' }}
                  >
                    Built to help every child feel proud of Maths
                  </h2>
                  <p className="mt-3 text-sm sm:text-base text-[#486581] leading-relaxed max-w-lg">
                    Most children do not dislike Maths — they simply missed one small building block along the way. We help find it gently and rebuild it through play.
                  </p>
                </div>

                <div className="divide-y divide-[#D6E4F2]">
                  <div className="pb-5 flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-[#E6F1FF] text-[#0B5CAD] flex items-center justify-center shrink-0 mt-0.5">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-lg text-[#0F2744]">
                        Finds the exact missing step
                      </h3>
                      <p className="mt-1 text-sm text-[#486581] leading-relaxed">
                        Spots foundational gaps—like Place Value before 2-digit Addition—so learners never feel stuck or rushed.
                      </p>
                    </div>
                  </div>

                  <div className="py-5 flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-[#FFF1E6] text-[#C94D33] flex items-center justify-center shrink-0 mt-0.5">
                      <Clock3 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-lg text-[#0F2744]">
                        Short, friendly 5-minute sessions
                      </h3>
                      <p className="mt-1 text-sm text-[#486581] leading-relaxed">
                        Animated stories, read-aloud voice support in English or Hindi, and tactile puzzles keep curiosity alive every day.
                      </p>
                    </div>
                  </div>

                  <div className="pt-5 flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-[#E6F7F1] text-[#0E8360] flex items-center justify-center shrink-0 mt-0.5">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-lg text-[#0F2744]">
                        Dedicated spaces for kids, parents &amp; teachers
                      </h3>
                      <p className="mt-1 text-sm text-[#486581] leading-relaxed">
                        Each role has its own protected dashboard—students enjoy a playful learning path while parents and teachers follow real progress.
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Right Interactive 10-Second Maths Spark */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-6 flex"
              >
                <div className="w-full flex flex-col justify-center">
                  <MiniBlocksDemo onStartLearning={handleStart} />
                </div>
              </motion.div>
            </div>
          </section>

          {/* HOW LEARNING WORKS */}
          <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-22">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12"
            >
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#C94D33] mb-2">
                  How Learning Works
                </p>
                <h2
                  className="font-display font-extrabold text-[#0F2744] tracking-tight text-balance"
                  style={{ fontSize: 'clamp(1.9rem, 3.4vw, 2.7rem)' }}
                >
                  A calm path from first try to mastery
                </h2>
              </div>
              <p className="text-sm text-[#486581] max-w-sm leading-relaxed">
                No confusing menus or timers—every student moves forward one clear milestone at a time.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {HOW_IT_WORKS_STEPS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.num}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className="bg-white/90 rounded-3xl p-6 border border-white journey-card-surface flex flex-col gap-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${item.tint}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="font-display font-bold text-sm text-slate-400 tabular-nums">
                        {item.num}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-lg text-[#0F2744]">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-[#486581] leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* CLASSES SUPPORTED (Class 3, Class 4, Class 5) */}
          <section id="classes" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-22">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10"
            >
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#0B5CAD] mb-2">
                  Classes Supported
                </p>
                <h2
                  className="font-display font-extrabold text-[#0F2744] tracking-tight text-balance"
                  style={{ fontSize: 'clamp(1.9rem, 3.4vw, 2.7rem)' }}
                >
                  Designed for Classes 3, 4 and 5
                </h2>
              </div>

              {/* Interactive Segmented Control */}
              <div className="inline-flex items-center p-1 bg-white/85 border border-slate-200 rounded-xl self-start md:self-auto">
                {CLASS_LEVELS.map((grade) => (
                  <button
                    key={grade.key}
                    type="button"
                    onClick={() => {
                      soundService.playTapSound();
                      setSelectedGrade(grade.key);
                    }}
                    className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                      selectedGrade === grade.key
                        ? 'bg-[#0F2744] text-white shadow-xs'
                        : 'text-[#486581] hover:text-[#0F2744]'
                    }`}
                  >
                    {grade.label}
                  </button>
                ))}
              </div>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {CLASS_LEVELS.map((grade, idx) => {
                const active = selectedGrade === grade.key;
                return (
                  <motion.div
                    key={grade.key}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                    onClick={() => {
                      soundService.playTapSound();
                      setSelectedGrade(grade.key);
                    }}
                    className={`rounded-[2rem] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all cursor-pointer journey-card-surface border ${
                      active
                        ? `${grade.accentBg} ${grade.borderAccent} -translate-y-1`
                        : 'bg-white/92 border-white hover:border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className={`font-display font-extrabold text-2xl ${grade.accentText}`}>
                          {grade.label}
                        </h3>
                        <span className="text-xs font-semibold text-[#486581]">
                          {grade.ageRange}
                        </span>
                      </div>
                      <p className="mt-1 font-display font-bold text-base text-[#0F2744]">
                        {grade.tagline}
                      </p>
                      <p className="mt-2.5 text-sm text-[#486581] leading-relaxed">
                        {grade.summary}
                      </p>

                      <ul className="mt-5 space-y-2.5">
                        {grade.topics.map((topic) => (
                          <li key={topic} className="flex items-start gap-2.5 text-sm text-[#0F2744] font-medium">
                            <Check className={`w-4 h-4 shrink-0 mt-0.5 ${grade.accentText}`} />
                            <span>{topic}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStart();
                      }}
                      className={`w-full py-3 rounded-xl text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer ${grade.buttonBg}`}
                    >
                      <span>Start {grade.label}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* FINAL CALL TO ACTION */}
          <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-20 sm:pb-24">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-[#0B4A8F] via-[#1B5FC4] to-[#5643CC] px-6 py-14 sm:px-12 sm:py-16 text-center text-white shadow-[0_28px_60px_-24px_rgba(11,74,143,0.48)]"
            >
              {/* Soft internal warm sunlight horizon glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#FFD666]/25 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#6EE0B2]/20 blur-3xl"
              />

              <div className="relative z-10 max-w-2xl mx-auto">
                <p className="text-xs sm:text-sm font-semibold text-[#D6E8FF] mb-3">
                  Ready to explore?
                </p>
                <h2
                  className="font-display font-extrabold tracking-tight text-balance leading-tight"
                  style={{ fontSize: 'clamp(2rem, 4vw, 3rem)' }}
                >
                  Start your Maths adventure today
                </h2>
                <p className="mt-4 text-sm sm:text-base text-[#E3EEFF] leading-relaxed">
                  Create your free student account in seconds, take a gentle skill check, and enjoy learning Maths at your own pace.
                </p>

                <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={handleStart}
                    className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-[#FFD666] hover:bg-[#FFC93C] text-[#0F2744] font-display font-extrabold text-lg shadow-[0_14px_28px_rgba(0,0,0,0.2)] border-b-4 border-[#D99B00] hover:-translate-y-0.5 active:translate-y-0.5 transition-all flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <span>Start Learning</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundService.playTapSound();
                      onTryDemo();
                    }}
                    className="text-sm font-bold text-white/95 hover:text-white underline underline-offset-4 whitespace-nowrap cursor-pointer py-2 px-3"
                  >
                    Already have an account? Sign In
                  </button>
                </div>
              </div>
            </motion.div>
          </section>
        </main>

        {/* Clean Footer */}
        <footer className="relative z-10 border-t border-[#D4E3F5] bg-white/75 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
              <div>
                <p className="font-display font-extrabold text-lg text-[#0F2744]">
                  Foundation Gap
                </p>
                <p className="mt-1 text-xs sm:text-sm text-[#486581]">
                  Personal Learning GPS for Classes 3, 4 and 5
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm font-medium text-[#334E68]">
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection(item.href);
                    }}
                    className="hover:text-[#0B5CAD] transition-colors whitespace-nowrap"
                  >
                    {item.label}
                  </a>
                ))}
                <button
                  type="button"
                  onClick={handleStart}
                  className="font-bold text-[#0B5CAD] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Sign Up
                </button>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E1EBF6] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#627D98]">
              <p>© 2026 Foundation Gap. All rights reserved.</p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundService.playTapSound();
                    onTryDemo();
                  }}
                  className="hover:text-[#0B5CAD] font-medium cursor-pointer"
                >
                  Student Sign In
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    soundService.playTapSound();
                    onParentLogin();
                  }}
                  className="hover:text-[#0E8360] font-medium cursor-pointer"
                >
                  Parent Login
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    soundService.playTapSound();
                    onTeacherLogin();
                  }}
                  className="hover:text-[#6238D6] font-medium cursor-pointer"
                >
                  Class Teacher Login
                </button>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
};
