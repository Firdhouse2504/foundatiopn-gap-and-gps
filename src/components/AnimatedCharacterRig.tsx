import React, { useState, useEffect } from 'react';
import { soundService } from '../services/soundService';

export type CharacterArchetype =
  | 'WIZARD'
  | 'ROBO'
  | 'CHEETAH'
  | 'DETECTIVE'
  | 'HERO'
  | 'PROFESSOR'
  | 'EXPLORER';

interface AnimatedCharacterRigProps {
  name: string;
  archetype?: CharacterArchetype;
  isSpeaking?: boolean;
  action?: 'idle' | 'walk' | 'cast' | 'jump' | 'dance' | 'point';
  size?: 'sm' | 'md' | 'lg';
  showSpeechBubble?: boolean;
  dialogue?: string;
  onTap?: () => void;
  position?: 'left' | 'center' | 'right';
}

export const AnimatedCharacterRig: React.FC<AnimatedCharacterRigProps> = ({
  name,
  archetype,
  isSpeaking = false,
  action = 'idle',
  size = 'md',
  showSpeechBubble = false,
  dialogue,
  onTap,
  position = 'left',
}) => {
  const [localAction, setLocalAction] = useState<'idle' | 'jump' | 'spin' | 'wave' | 'spell' | 'dance'>(action as any);
  const [blink, setBlink] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [stepPhase, setStepPhase] = useState(0);

  // Auto-blink timer
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 200);
    }, 3500 + Math.random() * 2000);
    return () => clearInterval(blinkInterval);
  }, []);

  // Talking mouth & walking rhythm
  useEffect(() => {
    if (isSpeaking) {
      const mouthInterval = setInterval(() => {
        setMouthOpen((prev) => !prev);
      }, 180);
      return () => clearInterval(mouthInterval);
    } else {
      setMouthOpen(false);
    }
  }, [isSpeaking]);

  // Walking step animation cycle
  useEffect(() => {
    const walkInterval = setInterval(() => {
      setStepPhase((prev) => (prev + 1) % 4);
    }, 250);
    return () => clearInterval(walkInterval);
  }, []);

  // Infer archetype from name if not explicitly set
  const resolvedArchetype: CharacterArchetype = (() => {
    if (archetype) return archetype;
    const n = name.toLowerCase();
    if (n.includes('wizard') || n.includes('arthur') || n.includes('leo') || n.includes('magic')) return 'WIZARD';
    if (n.includes('robo') || n.includes('bot') || n.includes('gps') || n.includes('guide')) return 'ROBO';
    if (n.includes('cheetah') || n.includes('coach') || n.includes('speed') || n.includes('run')) return 'CHEETAH';
    if (n.includes('detective') || n.includes('owl') || n.includes('sleuth')) return 'DETECTIVE';
    if (n.includes('captain') || n.includes('hero') || n.includes('super') || n.includes('conjunction')) return 'HERO';
    if (n.includes('professor') || n.includes('doctor') || n.includes('punctuation') || n.includes('teacher')) return 'PROFESSOR';
    if (n.includes('explorer') || n.includes('aanya') || n.includes('student')) return 'EXPLORER';
    return 'WIZARD';
  })();

  const handleCharacterClick = () => {
    soundService.playTapSound();
    // Cycle a fun interactive reaction
    const reactions: ('jump' | 'spin' | 'wave' | 'spell' | 'dance')[] = ['jump', 'spin', 'wave', 'spell', 'dance'];
    const chosen = reactions[Math.floor(Math.random() * reactions.length)];
    setLocalAction(chosen);

    if (resolvedArchetype === 'WIZARD') {
      soundService.speak(`Alakazam! ${name} is working magic!`, 'English');
    } else if (resolvedArchetype === 'ROBO') {
      soundService.speak(`BEEP BOOP! ${name} online and ready!`, 'English');
    } else if (resolvedArchetype === 'CHEETAH') {
      soundService.speak(`Fast and faster! Let's sprint to victory!`, 'English');
    } else if (resolvedArchetype === 'DETECTIVE') {
      soundService.speak(`Aha! We found the secret clue!`, 'English');
    } else if (resolvedArchetype === 'HERO') {
      soundService.speak(`To the rescue with powerful connectors!`, 'English');
    } else if (resolvedArchetype === 'PROFESSOR') {
      soundService.speak(`Attention class! Punctuation brings clarity!`, 'English');
    } else {
      soundService.speak(`Hello explorer! I am ready to learn!`, 'English');
    }

    setTimeout(() => setLocalAction('idle'), 1800);
    if (onTap) onTap();
  };

  const sizeClasses = {
    sm: 'w-24 h-32',
    md: 'w-32 h-44 sm:w-36 sm:h-48',
    lg: 'w-40 h-52 sm:w-48 sm:h-60',
  }[size];

  return (
    <div
      className={`relative flex flex-col items-center select-none cursor-pointer group transition-transform duration-300 ${
        localAction === 'jump'
          ? 'animate-bounce'
          : localAction === 'spin'
          ? 'rotate-6 scale-110'
          : localAction === 'dance'
          ? 'animate-pulse scale-105'
          : ''
      }`}
      onClick={handleCharacterClick}
      title="Tap me to make me move and talk!"
    >
      {/* Dynamic Floating Shadow Underneath */}
      <div
        className={`w-20 h-4 bg-black/40 rounded-full blur-xs transition-all duration-300 ${
          isSpeaking || localAction !== 'idle' ? 'scale-125 opacity-70' : 'scale-90 opacity-40'
        }`}
        style={{
          transform: `translateY(${stepPhase % 2 === 0 ? '2px' : '-2px'})`,
        }}
      />

      {/* Main SVG Animated Character Body Container */}
      <div
        className={`relative ${sizeClasses} flex items-center justify-center transition-all duration-300`}
        style={{
          transform: `translateY(${
            localAction === 'jump'
              ? '-20px'
              : isSpeaking
              ? (mouthOpen ? '-6px' : '0px')
              : (stepPhase % 2 === 0 ? '-3px' : '0px')
          }) rotate(${
            localAction === 'dance'
              ? (stepPhase % 2 === 0 ? '-8deg' : '8deg')
              : (stepPhase === 1 ? '-2deg' : stepPhase === 3 ? '2deg' : '0deg')
          })`,
        }}
      >
        {/* ========================================================================= */}
        {/* CHARACTER TYPE 1: WIZARD LEO / ARTHUR (Mage with hat, robe, glowing wand) */}
        {/* ========================================================================= */}
        {resolvedArchetype === 'WIZARD' && (
          <svg viewBox="0 0 160 200" className="w-full h-full drop-shadow-2xl overflow-visible">
            <defs>
              <linearGradient id="wizRobe" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6366F1" />
                <stop offset="100%" stopColor="#312E81" />
              </linearGradient>
              <linearGradient id="wizHat" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#818CF8" />
                <stop offset="100%" stopColor="#4338CA" />
              </linearGradient>
              <filter id="wandGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Glowing Spell Particle Ring when Speaking / Casting */}
            {(isSpeaking || localAction === 'spell' || localAction === 'dance') && (
              <g className="animate-spin" style={{ transformOrigin: '130px 100px', animationDuration: '4s' }}>
                <circle cx="130" cy="100" r="28" fill="none" stroke="#FDE047" strokeWidth="2" strokeDasharray="6,6" opacity="0.8" />
                <circle cx="148" cy="85" r="4" fill="#FBBF24" filter="url(#wandGlow)" />
                <circle cx="112" cy="115" r="3" fill="#A78BFA" filter="url(#wandGlow)" />
              </g>
            )}

            {/* Wizard Body / Robe */}
            <path
              d="M 50 110 Q 80 100 110 110 L 125 185 Q 80 195 35 185 Z"
              fill="url(#wizRobe)"
              stroke="#4338CA"
              strokeWidth="3"
            />
            {/* Golden Robe Trimming & Star */}
            <path d="M 80 110 L 80 188" stroke="#FDE047" strokeWidth="3" strokeDasharray="4,3" />
            <polygon points="80,140 83,148 91,148 85,153 87,161 80,156 73,161 75,153 69,148 77,148" fill="#FACC15" />

            {/* Feet / Shoes */}
            <ellipse cx="60" cy="188" rx="14" ry="7" fill="#1E1B4B" style={{ transform: `translateY(${stepPhase === 1 ? '-3px' : '0px'})` }} />
            <ellipse cx="100" cy="188" rx="14" ry="7" fill="#1E1B4B" style={{ transform: `translateY(${stepPhase === 3 ? '-3px' : '0px'})` }} />

            {/* Left Arm / Hand (Resting) */}
            <path d="M 52 115 Q 32 140 40 155" stroke="#4338CA" strokeWidth="10" strokeLinecap="round" fill="none" />
            <circle cx="40" cy="155" r="7" fill="#FED7AA" />

            {/* Right Arm Holding Glowing Magic Wand (Animated Waving / Casting) */}
            <g
              style={{
                transformOrigin: '105px 115px',
                transform: `rotate(${
                  isSpeaking
                    ? (mouthOpen ? '-25deg' : '-10deg')
                    : localAction === 'spell'
                    ? '-35deg'
                    : '0deg'
                })`,
                transition: 'transform 0.15s ease-out',
              }}
            >
              <path d="M 105 115 Q 125 130 128 115" stroke="#4338CA" strokeWidth="10" strokeLinecap="round" fill="none" />
              <circle cx="128" cy="115" r="7" fill="#FED7AA" />
              {/* Magic Wand Rod */}
              <line x1="128" y1="115" x2="148" y2="70" stroke="#78350F" strokeWidth="5" strokeLinecap="round" />
              {/* Magic Golden Star Gem Tip with Glow */}
              <g filter="url(#wandGlow)">
                <polygon points="148,60 152,68 160,69 154,75 156,83 148,78 140,83 142,75 136,69 144,68" fill="#FBBF24" />
                <circle cx="148" cy="71" r="5" fill="#FEF08A" />
              </g>
            </g>

            {/* Head & Skin */}
            <circle cx="80" cy="85" r="28" fill="#FED7AA" stroke="#FDBA74" strokeWidth="2" />

            {/* Fluffy White Wizard Beard */}
            <path
              d="M 55 88 Q 80 135 105 88 Q 95 125 80 135 Q 65 125 55 88 Z"
              fill="#F8FAFC"
              stroke="#E2E8F0"
              strokeWidth="2"
            />

            {/* Rosy Cheeks */}
            <circle cx="64" cy="88" r="4" fill="#FCA5A5" opacity="0.6" />
            <circle cx="96" cy="88" r="4" fill="#FCA5A5" opacity="0.6" />

            {/* Expressive Eyes with Blink & Twinkle */}
            {!blink ? (
              <g>
                <circle cx="68" cy="78" r="5" fill="#1E1B4B" />
                <circle cx="70" cy="76" r="2" fill="#FFFFFF" />
                <circle cx="92" cy="78" r="5" fill="#1E1B4B" />
                <circle cx="94" cy="76" r="2" fill="#FFFFFF" />
              </g>
            ) : (
              <g stroke="#1E1B4B" strokeWidth="3" strokeLinecap="round">
                <path d="M 64 78 Q 68 82 72 78" fill="none" />
                <path d="M 88 78 Q 92 82 96 78" fill="none" />
              </g>
            )}

            {/* Expressive Bushy White Eyebrows */}
            <path d="M 62 70 Q 68 67 74 71" stroke="#F8FAFC" strokeWidth="4" strokeLinecap="round" fill="none" />
            <path d="M 86 71 Q 92 67 98 70" stroke="#F8FAFC" strokeWidth="4" strokeLinecap="round" fill="none" />

            {/* Talking Mouth / Smile */}
            {isSpeaking && mouthOpen ? (
              <ellipse cx="80" cy="98" rx="6" ry="5" fill="#991B1B" />
            ) : (
              <path d="M 74 96 Q 80 102 86 96" stroke="#9A3412" strokeWidth="3" strokeLinecap="round" fill="none" />
            )}

            {/* Pointy Wizard Hat with Bouncing Tip */}
            <g
              style={{
                transformOrigin: '80px 65px',
                transform: `rotate(${isSpeaking && mouthOpen ? '-3deg' : '0deg'})`,
              }}
            >
              {/* Hat Brim */}
              <ellipse cx="80" cy="65" rx="42" ry="12" fill="#312E81" stroke="#4338CA" strokeWidth="2" />
              <ellipse cx="80" cy="65" rx="38" ry="9" fill="#4338CA" />
              {/* Hat Cone */}
              <path d="M 45 64 Q 75 10 115 15 Q 100 45 115 64 Z" fill="url(#wizHat)" stroke="#3730A3" strokeWidth="2" />
              {/* Golden Hat Belt & Buckle */}
              <path d="M 47 62 Q 80 66 113 62" stroke="#FACC15" strokeWidth="6" fill="none" />
              <rect x="74" y="58" width="12" height="8" rx="2" fill="#FEF08A" stroke="#CA8A04" strokeWidth="1.5" />
              {/* Little Golden Bell/Pompom on Hat Tip */}
              <circle cx="115" cy="15" r="6" fill="#FACC15" filter="url(#wandGlow)" />
            </g>
          </svg>
        )}

        {/* ========================================================================= */}
        {/* CHARACTER TYPE 2: ROBO GPS GUIDE (Futuristic friendly bot with jetpack) */}
        {/* ========================================================================= */}
        {resolvedArchetype === 'ROBO' && (
          <svg viewBox="0 0 160 200" className="w-full h-full drop-shadow-2xl overflow-visible">
            <defs>
              <linearGradient id="roboBody" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#0284C7" />
              </linearGradient>
              <linearGradient id="roboScreen" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#1E293B" />
              </linearGradient>
              <linearGradient id="jetFlame" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="50%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#EF4444" />
              </linearGradient>
            </defs>

            {/* Jetpack Exhaust Flames (Pulsing Fire) */}
            <g
              style={{
                transformOrigin: '80px 170px',
                transform: `scaleY(${stepPhase % 2 === 0 ? '1.2' : '0.8'})`,
              }}
            >
              <polygon points="58,165 65,195 72,165" fill="url(#jetFlame)" />
              <polygon points="88,165 95,195 102,165" fill="url(#jetFlame)" />
            </g>

            {/* Radar Antenna with Pulsing Waves */}
            <line x1="80" y1="35" x2="80" y2="15" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
            <circle cx="80" cy="15" r="6" fill="#F43F5E" className="animate-ping" />
            <circle cx="80" cy="15" r="6" fill="#F43F5E" />

            {/* Hovering Jet Thrusters on side */}
            <rect x="42" y="125" width="14" height="30" rx="5" fill="#475569" stroke="#334155" strokeWidth="2" />
            <rect x="104" y="125" width="14" height="30" rx="5" fill="#475569" stroke="#334155" strokeWidth="2" />

            {/* Main Robo Torso */}
            <rect x="46" y="95" width="68" height="60" rx="16" fill="url(#roboBody)" stroke="#0369A1" strokeWidth="3" />
            {/* Chest Gauge / Heart Meter */}
            <rect x="58" y="106" width="44" height="20" rx="6" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
            {/* Animated Audio Equalizer Bars in Chest */}
            <line x1="66" y1="120" x2="66" y2={isSpeaking ? '110' : '116'} stroke="#4ADE80" strokeWidth="3" strokeLinecap="round" />
            <line x1="74" y1="120" x2="74" y2={isSpeaking ? '108' : '114'} stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
            <line x1="82" y1="120" x2="82" y2={isSpeaking ? '109' : '115'} stroke="#FACC15" strokeWidth="3" strokeLinecap="round" />
            <line x1="90" y1="120" x2="90" y2={isSpeaking ? '111' : '117'} stroke="#F43F5E" strokeWidth="3" strokeLinecap="round" />

            {/* Left Mechanical Arm (Waving) */}
            <g
              style={{
                transformOrigin: '46px 105px',
                transform: `rotate(${localAction === 'wave' || isSpeaking ? '-25deg' : '0deg'})`,
                transition: 'transform 0.2s',
              }}
            >
              <circle cx="44" cy="105" r="7" fill="#64748B" />
              <path d="M 44 105 Q 24 125 28 140" stroke="#0284C7" strokeWidth="8" strokeLinecap="round" fill="none" />
              {/* Claw */}
              <circle cx="28" cy="140" r="6" fill="#F59E0B" />
            </g>

            {/* Right Mechanical Arm (Holding GPS Tool) */}
            <g
              style={{
                transformOrigin: '114px 105px',
                transform: `rotate(${localAction === 'dance' ? '25deg' : '-10deg'})`,
                transition: 'transform 0.2s',
              }}
            >
              <circle cx="116" cy="105" r="7" fill="#64748B" />
              <path d="M 116 105 Q 136 120 134 135" stroke="#0284C7" strokeWidth="8" strokeLinecap="round" fill="none" />
              <circle cx="134" cy="135" r="7" fill="#F59E0B" />
            </g>

            {/* Robo Head */}
            <rect x="42" y="32" width="76" height="58" rx="18" fill="url(#roboBody)" stroke="#0369A1" strokeWidth="3" />
            {/* Cyber Screen Face */}
            <rect x="50" y="40" width="60" height="42" rx="10" fill="url(#roboScreen)" stroke="#0284C7" strokeWidth="1.5" />

            {/* LED Glowing Eyes */}
            {!blink ? (
              <g>
                <circle cx="65" cy="56" r="6" fill="#38BDF8" className="animate-pulse" />
                <circle cx="65" cy="56" r="2" fill="#FFFFFF" />
                <circle cx="95" cy="56" r="6" fill="#38BDF8" className="animate-pulse" />
                <circle cx="95" cy="56" r="2" fill="#FFFFFF" />
              </g>
            ) : (
              <g stroke="#38BDF8" strokeWidth="3" strokeLinecap="round">
                <line x1="59" y1="56" x2="71" y2="56" />
                <line x1="89" y1="56" x2="101" y2="56" />
              </g>
            )}

            {/* Talking Pixel Mouth */}
            {isSpeaking && mouthOpen ? (
              <rect x="68" y="68" width="24" height="8" rx="3" fill="#4ADE80" />
            ) : (
              <line x1="70" y1="72" x2="90" y2="72" stroke="#4ADE80" strokeWidth="3" strokeLinecap="round" />
            )}
          </svg>
        )}

        {/* ========================================================================= */}
        {/* CHARACTER TYPE 3: COACH CHEETAH (Athletic runner with headband) */}
        {/* ========================================================================= */}
        {resolvedArchetype === 'CHEETAH' && (
          <svg viewBox="0 0 160 200" className="w-full h-full drop-shadow-2xl overflow-visible">
            <defs>
              <linearGradient id="cheetahFur" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FBBF24" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
            </defs>

            {/* Swishing Tail */}
            <path
              d="M 45 150 Q 15 140 10 110 Q 15 105 22 110"
              stroke="#D97706"
              strokeWidth="7"
              strokeLinecap="round"
              fill="none"
              style={{
                transformOrigin: '45px 150px',
                transform: `rotate(${stepPhase % 2 === 0 ? '-10deg' : '15deg'})`,
              }}
            />
            <circle cx="16" cy="108" r="5" fill="#1E293B" />

            {/* Running Legs (Animated Gallop) */}
            <g
              style={{
                transformOrigin: '65px 150px',
                transform: `rotate(${stepPhase === 0 ? '-20deg' : stepPhase === 2 ? '25deg' : '0deg'})`,
              }}
            >
              <path d="M 65 145 L 55 185" stroke="#D97706" strokeWidth="8" strokeLinecap="round" />
              {/* Red Running Sneaker */}
              <ellipse cx="50" cy="188" rx="12" ry="6" fill="#EF4444" />
              <ellipse cx="46" cy="188" rx="4" ry="4" fill="#FFFFFF" />
            </g>
            <g
              style={{
                transformOrigin: '95px 150px',
                transform: `rotate(${stepPhase === 0 ? '25deg' : stepPhase === 2 ? '-20deg' : '0deg'})`,
              }}
            >
              <path d="M 95 145 L 105 185" stroke="#D97706" strokeWidth="8" strokeLinecap="round" />
              {/* Red Running Sneaker */}
              <ellipse cx="110" cy="188" rx="12" ry="6" fill="#EF4444" />
              <ellipse cx="114" cy="188" rx="4" ry="4" fill="#FFFFFF" />
            </g>

            {/* Cheetah Body in Blue Athletic Jersey */}
            <rect x="52" y="100" width="56" height="52" rx="16" fill="#2563EB" stroke="#1D4ED8" strokeWidth="2" />
            <text x="80" y="132" fill="#FFFFFF" fontSize="18" fontWeight="900" textAnchor="middle">
              #1
            </text>

            {/* Athletic Arms (Pumping while running) */}
            <g
              style={{
                transformOrigin: '50px 110px',
                transform: `rotate(${stepPhase === 0 ? '30deg' : '-25deg'})`,
              }}
            >
              <path d="M 50 110 Q 30 125 35 140" stroke="#FBBF24" strokeWidth="8" strokeLinecap="round" fill="none" />
              <circle cx="35" cy="140" r="5" fill="#D97706" />
            </g>
            <g
              style={{
                transformOrigin: '110px 110px',
                transform: `rotate(${stepPhase === 0 ? '-25deg' : '30deg'})`,
              }}
            >
              <path d="M 110 110 Q 130 120 135 135" stroke="#FBBF24" strokeWidth="8" strokeLinecap="round" fill="none" />
              {/* Coach Stopwatch */}
              <circle cx="135" cy="135" r="7" fill="#64748B" />
              <circle cx="135" cy="135" r="4" fill="#FFFFFF" />
            </g>

            {/* Cheetah Head */}
            <circle cx="80" cy="70" r="30" fill="url(#cheetahFur)" stroke="#D97706" strokeWidth="2" />
            {/* Ears */}
            <polygon points="56,50 50,30 68,44" fill="#FBBF24" stroke="#D97706" strokeWidth="2" />
            <polygon points="55,46 52,34 64,43" fill="#F43F5E" />
            <polygon points="104,50 110,30 92,44" fill="#FBBF24" stroke="#D97706" strokeWidth="2" />
            <polygon points="105,46 108,34 96,43" fill="#F43F5E" />

            {/* Signature Cheetah Black Tear Spots */}
            <circle cx="66" cy="62" r="3" fill="#1E293B" />
            <circle cx="94" cy="62" r="3" fill="#1E293B" />
            <path d="M 68 76 Q 66 84 62 90" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M 92 76 Q 94 84 98 90" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" fill="none" />

            {/* Red Athletic Headband */}
            <path d="M 52 56 Q 80 50 108 56" stroke="#EF4444" strokeWidth="7" strokeLinecap="round" fill="none" />

            {/* Eyes */}
            {!blink ? (
              <g>
                <circle cx="68" cy="70" r="5" fill="#1E293B" />
                <circle cx="70" cy="68" r="2" fill="#FFFFFF" />
                <circle cx="92" cy="70" r="5" fill="#1E293B" />
                <circle cx="94" cy="68" r="2" fill="#FFFFFF" />
              </g>
            ) : (
              <g stroke="#1E293B" strokeWidth="3" strokeLinecap="round">
                <path d="M 64 70 Q 68 74 72 70" fill="none" />
                <path d="M 88 70 Q 92 74 96 70" fill="none" />
              </g>
            )}

            {/* Cute Black Snout / Nose */}
            <polygon points="76,82 84,82 80,87" fill="#1E293B" />

            {/* Mouth / Smile */}
            {isSpeaking && mouthOpen ? (
              <ellipse cx="80" cy="92" rx="6" ry="4" fill="#991B1B" />
            ) : (
              <path d="M 74 88 Q 80 94 86 88" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            )}
          </svg>
        )}

        {/* ========================================================================= */}
        {/* CHARACTER TYPE 4: DETECTIVE OWL (Sleuth with fedora hat & magnifying glass)*/}
        {/* ========================================================================= */}
        {resolvedArchetype === 'DETECTIVE' && (
          <svg viewBox="0 0 160 200" className="w-full h-full drop-shadow-2xl overflow-visible">
            <defs>
              <linearGradient id="owlFeather" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#A855F7" />
                <stop offset="100%" stopColor="#6B21A8" />
              </linearGradient>
            </defs>

            {/* Owl Body in Trench Coat */}
            <path
              d="M 50 90 Q 80 80 110 90 L 120 180 Q 80 190 40 180 Z"
              fill="#78350F"
              stroke="#451A03"
              strokeWidth="2.5"
            />
            {/* Coat Collar & Buttons */}
            <polygon points="50,90 80,120 110,90 95,90 80,110 65,90" fill="#B45309" />
            <circle cx="80" cy="135" r="3" fill="#FEF08A" />
            <circle cx="80" cy="155" r="3" fill="#FEF08A" />

            {/* Yellow Bird Claws / Feet */}
            <polygon points="56,180 50,192 62,192" fill="#FACC15" />
            <polygon points="96,180 90,192 102,192" fill="#FACC15" />

            {/* Left Flapping Wing */}
            <g
              style={{
                transformOrigin: '50px 100px',
                transform: `rotate(${isSpeaking ? '-15deg' : '0deg'})`,
              }}
            >
              <path d="M 50 100 Q 25 125 35 155 Q 50 145 55 125 Z" fill="#9333EA" stroke="#6B21A8" strokeWidth="2" />
            </g>

            {/* Right Wing Holding Magnifying Glass (Moving back and forth) */}
            <g
              style={{
                transformOrigin: '110px 100px',
                transform: `rotate(${isSpeaking ? '10deg' : '-10deg'})`,
                transition: 'transform 0.3s ease-in-out',
              }}
            >
              <path d="M 110 100 Q 135 120 125 150 Q 110 140 105 120 Z" fill="#9333EA" stroke="#6B21A8" strokeWidth="2" />
              {/* Magnifying Glass */}
              <line x1="125" y1="140" x2="145" y2="105" stroke="#78350F" strokeWidth="5" strokeLinecap="round" />
              <circle cx="145" cy="105" r="14" fill="#38BDF8" fillOpacity="0.4" stroke="#FBBF24" strokeWidth="3" />
              <circle cx="148" cy="102" r="4" fill="#FFFFFF" fillOpacity="0.7" />
            </g>

            {/* Owl Head & Feathers */}
            <circle cx="80" cy="75" r="30" fill="url(#owlFeather)" stroke="#581C87" strokeWidth="2" />

            {/* Inquisitive Big Round Detective Spectacles */}
            <circle cx="68" cy="74" r="14" fill="#FEF08A" stroke="#78350F" strokeWidth="3" />
            <circle cx="92" cy="74" r="14" fill="#FEF08A" stroke="#78350F" strokeWidth="3" />
            <line x1="82" y1="74" x2="78" y2="74" stroke="#78350F" strokeWidth="3" />

            {/* Eyes Inside Glasses */}
            {!blink ? (
              <g>
                <circle cx="68" cy="74" r="6" fill="#1E293B" />
                <circle cx="70" cy="72" r="2" fill="#FFFFFF" />
                <circle cx="92" cy="74" r="6" fill="#1E293B" />
                <circle cx="94" cy="72" r="2" fill="#FFFFFF" />
              </g>
            ) : (
              <g stroke="#1E293B" strokeWidth="3" strokeLinecap="round">
                <line x1="62" y1="74" x2="74" y2="74" />
                <line x1="86" y1="74" x2="98" y2="74" />
              </g>
            )}

            {/* Sharp Yellow Owl Beak */}
            <polygon points="76,82 84,82 80,94" fill="#F59E0B" stroke="#D97706" strokeWidth="1" />

            {/* Detective Fedora Hat */}
            <ellipse cx="80" cy="50" rx="38" ry="10" fill="#92400E" stroke="#78350F" strokeWidth="2" />
            <path d="M 56 49 Q 60 25 80 24 Q 100 25 104 49 Z" fill="#78350F" stroke="#451A03" strokeWidth="2" />
            <path d="M 57 47 Q 80 44 103 47" stroke="#FEF08A" strokeWidth="4" fill="none" />
          </svg>
        )}

        {/* ========================================================================= */}
        {/* CHARACTER TYPE 5: CAPTAIN CONJUNCTION / HERO (Superhero with flowing cape)*/}
        {/* ========================================================================= */}
        {resolvedArchetype === 'HERO' && (
          <svg viewBox="0 0 160 200" className="w-full h-full drop-shadow-2xl overflow-visible">
            <defs>
              <linearGradient id="rainbowCape" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#EF4444" />
                <stop offset="33%" stopColor="#F59E0B" />
                <stop offset="66%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#3B82F6" />
              </linearGradient>
            </defs>

            {/* Flowing Rainbow Cape (Billowing in the wind) */}
            <path
              d="M 45 85 Q 10 130 15 180 Q 80 170 145 180 Q 150 130 115 85 Z"
              fill="url(#rainbowCape)"
              opacity="0.9"
              style={{
                transformOrigin: '80px 85px',
                transform: `scaleX(${stepPhase % 2 === 0 ? '1.05' : '0.95'})`,
              }}
            />

            {/* Hero Boots */}
            <ellipse cx="60" cy="188" rx="12" ry="6" fill="#DC2626" />
            <ellipse cx="100" cy="188" rx="12" ry="6" fill="#DC2626" />

            {/* Hero Suit & Muscular Torso */}
            <path d="M 50 85 L 110 85 L 105 160 L 55 160 Z" fill="#2563EB" stroke="#1D4ED8" strokeWidth="2" />
            {/* Golden Hero Belt */}
            <rect x="52" y="152" width="56" height="10" rx="3" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.5" />
            {/* Superhero Chest Emblem: "&" Connector Star */}
            <polygon points="80,105 84,115 95,115 86,122 89,132 80,126 71,132 74,122 65,115 76,115" fill="#FACC15" />

            {/* Superhero Arms in Heroic Poses */}
            <g
              style={{
                transformOrigin: '48px 90px',
                transform: `rotate(${isSpeaking ? '-30deg' : '-10deg'})`,
              }}
            >
              <path d="M 48 90 Q 25 110 30 130" stroke="#2563EB" strokeWidth="9" strokeLinecap="round" fill="none" />
              <circle cx="30" cy="130" r="7" fill="#DC2626" />
            </g>
            <g
              style={{
                transformOrigin: '112px 90px',
                transform: `rotate(${isSpeaking ? '30deg' : '10deg'})`,
              }}
            >
              <path d="M 112 90 Q 135 110 130 130" stroke="#2563EB" strokeWidth="9" strokeLinecap="round" fill="none" />
              <circle cx="130" cy="130" r="7" fill="#DC2626" />
            </g>

            {/* Hero Head & Face */}
            <circle cx="80" cy="60" r="26" fill="#FED7AA" stroke="#FDBA74" strokeWidth="2" />

            {/* Superhero Eye Mask */}
            <path d="M 58 55 Q 80 50 102 55 Q 92 68 80 62 Q 68 68 58 55 Z" fill="#DC2626" />

            {/* Eyes */}
            {!blink ? (
              <g>
                <circle cx="68" cy="56" r="4" fill="#FFFFFF" />
                <circle cx="70" cy="55" r="2" fill="#1E293B" />
                <circle cx="92" cy="56" r="4" fill="#FFFFFF" />
                <circle cx="94" cy="55" r="2" fill="#1E293B" />
              </g>
            ) : (
              <line x1="64" y1="56" x2="72" y2="56" stroke="#FFFFFF" strokeWidth="2.5" />
            )}

            {/* Confident Hero Smile */}
            {isSpeaking && mouthOpen ? (
              <ellipse cx="80" cy="74" rx="5" ry="4" fill="#991B1B" />
            ) : (
              <path d="M 74 72 Q 80 78 86 72" stroke="#9A3412" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            )}
          </svg>
        )}

        {/* ========================================================================= */}
        {/* CHARACTER TYPE 6: PROFESSOR PUNCTUATION / EXPLORER (Friendly teacher/kid) */}
        {/* ========================================================================= */}
        {(resolvedArchetype === 'PROFESSOR' || resolvedArchetype === 'EXPLORER') && (
          <svg viewBox="0 0 160 200" className="w-full h-full drop-shadow-2xl overflow-visible">
            <defs>
              <linearGradient id="kidShirt" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#047857" />
              </linearGradient>
            </defs>

            {/* Backpack */}
            <rect x="42" y="85" width="76" height="60" rx="14" fill="#B45309" />

            {/* Legs & Shoes */}
            <rect x="60" y="145" width="12" height="40" rx="6" fill="#1E293B" />
            <ellipse cx="64" cy="188" rx="12" ry="6" fill="#059669" />
            <rect x="88" y="145" width="12" height="40" rx="6" fill="#1E293B" />
            <ellipse cx="94" cy="188" rx="12" ry="6" fill="#059669" />

            {/* Explorer Green Shirt */}
            <rect x="52" y="85" width="56" height="65" rx="14" fill="url(#kidShirt)" stroke="#065F46" strokeWidth="2" />
            {/* Pockets */}
            <rect x="58" y="105" width="18" height="16" rx="4" fill="#065F46" />
            <rect x="84" y="105" width="18" height="16" rx="4" fill="#065F46" />

            {/* Left Arm (Waving) */}
            <g
              style={{
                transformOrigin: '50px 95px',
                transform: `rotate(${isSpeaking || localAction === 'wave' ? '-35deg' : '-10deg'})`,
                transition: 'transform 0.2s',
              }}
            >
              <path d="M 50 95 Q 25 110 25 130" stroke="#10B981" strokeWidth="9" strokeLinecap="round" fill="none" />
              <circle cx="25" cy="130" r="7" fill="#FED7AA" />
            </g>

            {/* Right Arm (Holding Pointer or Signpost) */}
            <g
              style={{
                transformOrigin: '110px 95px',
                transform: `rotate(${isSpeaking ? '30deg' : '5deg'})`,
              }}
            >
              <path d="M 110 95 Q 130 110 135 125" stroke="#10B981" strokeWidth="9" strokeLinecap="round" fill="none" />
              <circle cx="135" cy="125" r="7" fill="#FED7AA" />
              {/* Golden Star Pointer */}
              <line x1="135" y1="125" x2="150" y2="85" stroke="#D97706" strokeWidth="4" strokeLinecap="round" />
              <polygon points="150,75 153,82 160,82 155,87 157,94 150,90 143,94 145,87 140,82 147,82" fill="#FACC15" />
            </g>

            {/* Friendly Kid Head */}
            <circle cx="80" cy="55" r="28" fill="#FED7AA" stroke="#FDBA74" strokeWidth="2" />
            {/* Rosy Cheeks */}
            <circle cx="62" cy="62" r="5" fill="#FCA5A5" opacity="0.6" />
            <circle cx="98" cy="62" r="5" fill="#FCA5A5" opacity="0.6" />

            {/* Explorer Hat */}
            <ellipse cx="80" cy="36" rx="38" ry="10" fill="#D97706" />
            <path d="M 55 35 Q 80 15 105 35 Z" fill="#B45309" />

            {/* Eyes */}
            {!blink ? (
              <g>
                <circle cx="68" cy="52" r="5" fill="#1E293B" />
                <circle cx="70" cy="50" r="2" fill="#FFFFFF" />
                <circle cx="92" cy="52" r="5" fill="#1E293B" />
                <circle cx="94" cy="50" r="2" fill="#FFFFFF" />
              </g>
            ) : (
              <g stroke="#1E293B" strokeWidth="3" strokeLinecap="round">
                <path d="M 64 52 Q 68 56 72 52" fill="none" />
                <path d="M 88 52 Q 92 56 96 52" fill="none" />
              </g>
            )}

            {/* Mouth / Big Smile */}
            {isSpeaking && mouthOpen ? (
              <ellipse cx="80" cy="68" rx="6" ry="5" fill="#991B1B" />
            ) : (
              <path d="M 74 65 Q 80 72 86 65" stroke="#9A3412" strokeWidth="3" strokeLinecap="round" fill="none" />
            )}
          </svg>
        )}
      </div>

      {/* Character Name Tag with Animated Live Mic Indicator */}
      <div className="mt-1 flex items-center gap-1.5 px-3 py-1 bg-slate-900/90 hover:bg-slate-800 rounded-full border border-amber-400/40 shadow-lg text-[11px] font-black text-amber-300 tracking-wide transition-all group-hover:scale-105">
        <span
          className={`w-2 h-2 rounded-full ${
            isSpeaking ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'
          }`}
        />
        <span>{name}</span>
        {isSpeaking && (
          <span className="material-symbols-outlined text-xs text-emerald-400 animate-pulse">
            volume_up
          </span>
        )}
      </div>
    </div>
  );
};
