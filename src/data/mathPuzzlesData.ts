import { VoiceProfileId } from '../services/soundService';

export type MathPuzzleLevel = 'BASIC' | 'INTERMEDIATE' | 'ADVANCE' | 'MASTER';

export interface MathPuzzle {
  id: string;
  level: MathPuzzleLevel;
  levelBadge: string;
  title: string;
  category: string;
  categoryIcon: string;
  prompt: string;
  subPrompt: string;
  rewardPoints: number;
  characterVoice?: VoiceProfileId;
  puzzleType:
    | 'SEQUENCE_BRIDGE'
    | 'BALANCE_SCALE'
    | 'MAGIC_SQUARE'
    | 'ALGEBRA_CIPHER'
    | 'NUMBER_PYRAMID'
    | 'MATH_SUDOKU'
    | 'ODD_EVEN_MAZE'
    | 'ARRAY_BAKERY'
    | 'SUBTRACTION_BRIDGE'
    | 'FAIR_SHARE_SLICER'
    | 'TIME_CLOCK_WARP'
    | 'CRYPTARITHM'
    | 'TRIPLE_SCALE_BALANCE'
    | 'PRIME_SAFE'
    | 'TURBO_SPEED_CHALLENGE'
    | 'TEN_FRAME_LOCK';
  puzzleData: {
    sequence?: (number | null)[];
    stepRule?: string;
    targetBalanceWeight?: number;
    leftSideWeights?: { label?: string; weight: number }[];
    targetMagicSum?: number;
    grid3x3?: (number | null)[][];
    equations?: { line: string; explanation: string }[];
    targetQuestion?: string;
    pyramid?: (number | null)[][];
    sudokuGrid?: (number | null)[][];
    cryptarithmEquation?: string;
  };
  options: {
    id: string;
    label: string;
    value: string | number;
    icon?: string;
    hint?: string;
  }[];
  correctAnswer: string | number;
  clues: string[];
  solutionExplanation: {
    rule: string;
    stepByStep: string[];
    conceptTakeaway: string;
  };
}

export const MATH_PUZZLES: MathPuzzle[] = [
  // LEVEL 1: BASIC (4)
  {
    id: 'puz-basic-1',
    level: 'BASIC',
    levelBadge: 'Level 1 • Basic',
    title: 'Skip-Count Stepping Bridge',
    category: 'Patterns',
    categoryIcon: 'directions_walk',
    prompt: 'Fill the missing stone to cross the river safely!',
    subPrompt: 'Every stone jumps forward by the same amount.',
    rewardPoints: 15,
    characterVoice: 'explorer',
    puzzleType: 'SEQUENCE_BRIDGE',
    puzzleData: {
      sequence: [5, 10, 15, null, 25, 30],
      stepRule: '+5 each step',
    },
    options: [
      { id: 'b1-a', label: '18', value: 18, icon: 'filter_1' },
      { id: 'b1-b', label: '20', value: 20, icon: 'filter_2', hint: '15 + 5 = ?' },
      { id: 'b1-c', label: '22', value: 22, icon: 'filter_3' },
      { id: 'b1-d', label: '24', value: 24, icon: 'filter_4' },
    ],
    correctAnswer: 20,
    clues: [
      'Check the difference between 5 and 10.',
      'Each stone increases by 5. Add 5 to 15.',
    ],
    solutionExplanation: {
      rule: 'Constant Skip-Counting (+5)',
      stepByStep: ['5 + 5 = 10', '10 + 5 = 15', '15 + 5 = 20', '20 + 5 = 25'],
      conceptTakeaway: 'Find the jump between neighboring numbers to solve missing steps.',
    },
  },
  {
    id: 'puz-basic-2',
    level: 'BASIC',
    levelBadge: 'Level 1 • Basic',
    title: 'Ten-Frame Vault Lock',
    category: 'Place Value',
    categoryIcon: 'lock',
    prompt: 'Combine the tens towers and single units to unlock the safe!',
    subPrompt: 'Count 3 full tens towers and 7 loose blocks.',
    rewardPoints: 15,
    characterVoice: 'robot',
    puzzleType: 'TEN_FRAME_LOCK',
    puzzleData: {},
    options: [
      { id: 'b2-a', label: '37', value: 37, icon: 'key' },
      { id: 'b2-b', label: '73', value: 73, icon: 'key' },
      { id: 'b2-c', label: '10', value: 10, icon: 'key' },
      { id: 'b2-d', label: '30', value: 30, icon: 'key' },
    ],
    correctAnswer: 37,
    clues: ['3 tens towers equal 30.', 'Add 7 single units to 30.'],
    solutionExplanation: {
      rule: 'Base-Ten Composition',
      stepByStep: ['3 × 10 = 30', '7 × 1 = 7', '30 + 7 = 37'],
      conceptTakeaway: 'Put the tens count on the left and the ones count on the right.',
    },
  },
  {
    id: 'puz-basic-3',
    level: 'BASIC',
    levelBadge: 'Level 1 • Basic',
    title: 'Fair Balance Scale',
    category: 'Algebra',
    categoryIcon: 'balance',
    prompt: 'What weight makes both sides equal 20 kg?',
    subPrompt: 'The right pan already holds 14 kg.',
    rewardPoints: 20,
    characterVoice: 'professor',
    puzzleType: 'BALANCE_SCALE',
    puzzleData: {
      targetBalanceWeight: 20,
      leftSideWeights: [{ weight: 12 }, { weight: 8 }],
    },
    options: [
      { id: 'b3-a', label: '4 kg', value: 4, icon: 'scale' },
      { id: 'b3-b', label: '5 kg', value: 5, icon: 'scale' },
      { id: 'b3-c', label: '6 kg', value: 6, icon: 'scale', hint: '14 + 6 = 20' },
      { id: 'b3-d', label: '8 kg', value: 8, icon: 'scale' },
    ],
    correctAnswer: 6,
    clues: ['The left pan totals 12 + 8 = 20 kg.', 'Subtract 14 from 20 to find the missing weight.'],
    solutionExplanation: {
      rule: 'Equality Balance Equation',
      stepByStep: ['Left = 12 + 8 = 20 kg', 'Right = 14 + ? = 20 kg', '? = 20 - 14 = 6 kg'],
      conceptTakeaway: 'In a balanced equation, both sides must have the exact same total.',
    },
  },
  {
    id: 'puz-basic-4',
    level: 'BASIC',
    levelBadge: 'Level 1 • Basic',
    title: 'Cupcake Array Bakery',
    category: 'Multiplication',
    categoryIcon: 'bakery_dining',
    prompt: 'The baker arranges 24 cupcakes in 4 equal rows. How many columns?',
    subPrompt: 'Find the number that multiplies with 4 to make 24.',
    rewardPoints: 20,
    characterVoice: 'explorer',
    puzzleType: 'ARRAY_BAKERY',
    puzzleData: {},
    options: [
      { id: 'b4-a', label: '5 Columns', value: 5, icon: 'view_week' },
      { id: 'b4-b', label: '6 Columns', value: 6, icon: 'view_week' },
      { id: 'b4-c', label: '7 Columns', value: 7, icon: 'view_week' },
      { id: 'b4-d', label: '8 Columns', value: 8, icon: 'view_week' },
    ],
    correctAnswer: 6,
    clues: ['Think: 4 × ? = 24.', 'Divide 24 cupcakes equally across 4 rows.'],
    solutionExplanation: {
      rule: 'Equal-Row Arrays',
      stepByStep: ['Total = 24 cupcakes', 'Rows = 4', '24 ÷ 4 = 6 columns per row'],
      conceptTakeaway: 'Arrays connect multiplication and division visually.',
    },
  },

  // LEVEL 2: INTERMEDIATE (4)
  {
    id: 'puz-int-1',
    level: 'INTERMEDIATE',
    levelBadge: 'Level 2 • Intermediate',
    title: 'Sum Pyramid Climb',
    category: 'Addition',
    categoryIcon: 'change_history',
    prompt: 'Find the missing top brick of the addition pyramid!',
    subPrompt: 'Each upper brick is the sum of the two bricks below it.',
    rewardPoints: 25,
    characterVoice: 'detective',
    puzzleType: 'NUMBER_PYRAMID',
    puzzleData: {
      pyramid: [
        [3, 5, 4],
        [8, 9],
        [null],
      ],
    },
    options: [
      { id: 'i1-a', label: '15', value: 15, icon: 'star' },
      { id: 'i1-b', label: '16', value: 16, icon: 'star' },
      { id: 'i1-c', label: '17', value: 17, icon: 'star', hint: '8 + 9 = ?' },
      { id: 'i1-d', label: '18', value: 18, icon: 'star' },
    ],
    correctAnswer: 17,
    clues: ['Look at the second row: 8 and 9.', 'Add 8 + 9 to find the top peak.'],
    solutionExplanation: {
      rule: 'Pyramid Pair Sum',
      stepByStep: ['3 + 5 = 8', '5 + 4 = 9', '8 + 9 = 17'],
      conceptTakeaway: 'Work layer by layer from the bottom up.',
    },
  },
  {
    id: 'puz-int-2',
    level: 'INTERMEDIATE',
    levelBadge: 'Level 2 • Intermediate',
    title: 'Magic Square 15',
    category: 'Logic Grid',
    categoryIcon: 'grid_3x3',
    prompt: 'Every row, column, and diagonal adds to 15. Find the missing tile!',
    subPrompt: 'Look closely at the middle row.',
    rewardPoints: 30,
    characterVoice: 'wizard',
    puzzleType: 'MAGIC_SQUARE',
    puzzleData: {
      targetMagicSum: 15,
      grid3x3: [
        [8, 1, 6],
        [3, null, 7],
        [4, 9, 2],
      ],
    },
    options: [
      { id: 'i2-a', label: '4', value: 4, icon: 'apps' },
      { id: 'i2-b', label: '5', value: 5, icon: 'apps' },
      { id: 'i2-c', label: '6', value: 6, icon: 'apps' },
      { id: 'i2-d', label: '8', value: 8, icon: 'apps' },
    ],
    correctAnswer: 5,
    clues: ['Add 3 + 7 in the middle row.', 'Subtract that sum from 15.'],
    solutionExplanation: {
      rule: 'Magic Square Sum = 15',
      stepByStep: ['3 + ? + 7 = 15', '10 + ? = 15', '? = 5 (also checks column 1+5+9 = 15)'],
      conceptTakeaway: 'Checking two intersecting lines confirms your answer.',
    },
  },
  {
    id: 'puz-int-3',
    level: 'INTERMEDIATE',
    levelBadge: 'Level 2 • Intermediate',
    title: 'Express Train Clock Warp',
    category: 'Time',
    categoryIcon: 'schedule',
    prompt: 'The train leaves at 08:45 AM and rides for 1 hour 35 minutes. When does it arrive?',
    subPrompt: 'Add the hour first, then add the minutes.',
    rewardPoints: 30,
    characterVoice: 'robot',
    puzzleType: 'TIME_CLOCK_WARP',
    puzzleData: {},
    options: [
      { id: 'i3-a', label: '10:10 AM', value: '10:10 AM', icon: 'schedule' },
      { id: 'i3-b', label: '10:20 AM', value: '10:20 AM', icon: 'schedule' },
      { id: 'i3-c', label: '10:25 AM', value: '10:25 AM', icon: 'schedule' },
      { id: 'i3-d', label: '09:80 AM', value: '09:80 AM', icon: 'schedule' },
    ],
    correctAnswer: '10:20 AM',
    clues: ['08:45 AM + 1 hour = 09:45 AM.', 'Add 15 min to reach 10:00 AM, then 20 min more.'],
    solutionExplanation: {
      rule: '60 Minutes = 1 Hour',
      stepByStep: ['08:45 + 1h = 09:45', '09:45 + 15m = 10:00', '10:00 + 20m = 10:20 AM'],
      conceptTakeaway: 'Bridge to the nearest whole hour when adding time.',
    },
  },
  {
    id: 'puz-int-4',
    level: 'INTERMEDIATE',
    levelBadge: 'Level 2 • Intermediate',
    title: 'Doubling Pattern Bridge',
    category: 'Patterns',
    categoryIcon: 'trending_up',
    prompt: 'Each stepping stone doubles the previous number. Find the missing tile!',
    subPrompt: 'Multiply by 2 at each hop.',
    rewardPoints: 25,
    characterVoice: 'professor',
    puzzleType: 'SEQUENCE_BRIDGE',
    puzzleData: {
      sequence: [3, 6, 12, null, 48],
      stepRule: '×2 each step',
    },
    options: [
      { id: 'i4-a', label: '18', value: 18, icon: 'looks_one' },
      { id: 'i4-b', label: '22', value: 22, icon: 'looks_two' },
      { id: 'i4-c', label: '24', value: 24, icon: 'looks_3' },
      { id: 'i4-d', label: '36', value: 36, icon: 'looks_4' },
    ],
    correctAnswer: 24,
    clues: ['Double 12 to get the missing stone.', 'Check: does doubling your answer give 48?'],
    solutionExplanation: {
      rule: 'Geometric Doubling (×2)',
      stepByStep: ['3 × 2 = 6', '6 × 2 = 12', '12 × 2 = 24', '24 × 2 = 48'],
      conceptTakeaway: 'Patterns can grow by multiplying as well as adding.',
    },
  },

  // LEVEL 3: ADVANCE (4)
  {
    id: 'puz-adv-1',
    level: 'ADVANCE',
    levelBadge: 'Level 3 • Advance',
    title: 'Fruit Algebra Cipher',
    category: 'Algebra',
    categoryIcon: 'functions',
    prompt: 'Decode each fruit value and solve the final target equation!',
    subPrompt: 'Watch out for order of operations.',
    rewardPoints: 40,
    characterVoice: 'wizard',
    puzzleType: 'ALGEBRA_CIPHER',
    puzzleData: {
      equations: [
        { line: '🍎 + 🍎 + 🍎 = 18', explanation: 'Each apple = ?' },
        { line: '🍎 + 🍌 + 🍌 = 14', explanation: 'Find banana' },
      ],
      targetQuestion: '🍎 + 🍌 × 2 = ?',
    },
    options: [
      { id: 'a1-a', label: '12', value: 12, icon: 'psychology' },
      { id: 'a1-b', label: '14', value: 14, icon: 'psychology' },
      { id: 'a1-c', label: '16', value: 16, icon: 'psychology' },
      { id: 'a1-d', label: '20', value: 20, icon: 'psychology' },
    ],
    correctAnswer: 14,
    clues: ['3 apples = 18, so 🍎 = 6.', '6 + 2 bananas = 14, so 🍌 = 4. Multiply before adding!'],
    solutionExplanation: {
      rule: 'Order of Operations (Multiply before Add)',
      stepByStep: ['🍎 = 18 ÷ 3 = 6', '🍌 = (14 - 6) ÷ 2 = 4', '6 + (4 × 2) = 6 + 8 = 14'],
      conceptTakeaway: 'Always compute multiplication before addition.',
    },
  },
  {
    id: 'puz-adv-2',
    level: 'ADVANCE',
    levelBadge: 'Level 3 • Advance',
    title: 'Mini 4×4 Sudoku Lock',
    category: 'Logic Grid',
    categoryIcon: 'grid_4x4',
    prompt: 'Every row and column uses 1, 2, 3, and 4 once. Which digit belongs in the gold tile?',
    subPrompt: 'Check which digit is missing from row 2.',
    rewardPoints: 40,
    characterVoice: 'detective',
    puzzleType: 'MATH_SUDOKU',
    puzzleData: {
      sudokuGrid: [
        [1, 2, 3, 4],
        [3, null, 1, 2],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    },
    options: [
      { id: 'a2-a', label: '1', value: 1, icon: 'looks_one' },
      { id: 'a2-b', label: '2', value: 2, icon: 'looks_two' },
      { id: 'a2-c', label: '3', value: 3, icon: 'looks_3' },
      { id: 'a2-d', label: '4', value: 4, icon: 'looks_4' },
    ],
    correctAnswer: 4,
    clues: ['Row 2 already has 3, 1, and 2.', 'Column 2 already has 2, 1, and 3.'],
    solutionExplanation: {
      rule: 'Row & Column Uniqueness',
      stepByStep: ['Row 2 contains {3, ?, 1, 2}', 'Only 4 is missing', 'Check Column 2: {2, 4, 1, 3} ✓'],
      conceptTakeaway: 'Elimination makes logic grids fast and accurate.',
    },
  },
  {
    id: 'puz-adv-3',
    level: 'ADVANCE',
    levelBadge: 'Level 3 • Advance',
    title: 'Two-Step Number Pyramid',
    category: 'Problem Solving',
    categoryIcon: 'change_history',
    prompt: 'Work backwards! Which value belongs in the hidden middle brick?',
    subPrompt: 'Each brick equals the sum of the two below it.',
    rewardPoints: 35,
    characterVoice: 'professor',
    puzzleType: 'NUMBER_PYRAMID',
    puzzleData: {
      pyramid: [
        [6, 4, 7],
        [10, null],
        [21],
      ],
    },
    options: [
      { id: 'a3-a', label: '10', value: 10, icon: 'star' },
      { id: 'a3-b', label: '11', value: 11, icon: 'star' },
      { id: 'a3-c', label: '12', value: 12, icon: 'star' },
      { id: 'a3-d', label: '13', value: 13, icon: 'star' },
    ],
    correctAnswer: 11,
    clues: ['Check bottom pair: 4 + 7 = ?', 'Also verify 10 + ? = 21.'],
    solutionExplanation: {
      rule: 'Bidirectional Pyramid Check',
      stepByStep: ['4 + 7 = 11', 'Top check: 10 + 11 = 21 ✓'],
      conceptTakeaway: 'Always double-check missing values from both directions.',
    },
  },
  {
    id: 'puz-adv-4',
    level: 'ADVANCE',
    levelBadge: 'Level 3 • Advance',
    title: 'Prime Safe Combination',
    category: 'Number Theory',
    categoryIcon: 'verified_user',
    prompt: 'Only prime numbers open the vault. Which number below is prime?',
    subPrompt: 'A prime number has exactly two factors: 1 and itself.',
    rewardPoints: 40,
    characterVoice: 'robot',
    puzzleType: 'PRIME_SAFE',
    puzzleData: {},
    options: [
      { id: 'a4-a', label: '21', value: 21, icon: 'shield' },
      { id: 'a4-b', label: '27', value: 27, icon: 'shield' },
      { id: 'a4-c', label: '29', value: 29, icon: 'shield' },
      { id: 'a4-d', label: '33', value: 33, icon: 'shield' },
    ],
    correctAnswer: 29,
    clues: ['Eliminate multiples of 3 (21, 27, 33).', 'Does anything other than 1 and 29 divide 29 evenly?'],
    solutionExplanation: {
      rule: 'Prime vs Composite Numbers',
      stepByStep: ['21 = 3 × 7', '27 = 3 × 9', '33 = 3 × 11', '29 has only factors 1 and 29 → Prime!'],
      conceptTakeaway: 'Test small divisors (2, 3, 5) to spot composite numbers fast.',
    },
  },

  // LEVEL 4: MASTER (4)
  {
    id: 'puz-mas-1',
    level: 'MASTER',
    levelBadge: 'Level 4 • Master',
    title: 'Olympiad Cryptarithm',
    category: 'Cryptarithm',
    categoryIcon: 'vpn_key',
    prompt: 'In AA + BB = 143, if A = 6, what single digit is B?',
    subPrompt: 'Each repeated letter forms a two-digit number (like 66).',
    rewardPoints: 50,
    characterVoice: 'wizard',
    puzzleType: 'CRYPTARITHM',
    puzzleData: {
      cryptarithmEquation: 'AA + BB = 143 (A = 6)',
    },
    options: [
      { id: 'm1-a', label: '5', value: 5, icon: 'auto_awesome' },
      { id: 'm1-b', label: '6', value: 6, icon: 'auto_awesome' },
      { id: 'm1-c', label: '7', value: 7, icon: 'auto_awesome' },
      { id: 'm1-d', label: '8', value: 8, icon: 'auto_awesome' },
    ],
    correctAnswer: 7,
    clues: ['Replace AA with 66.', '143 - 66 = 77, so B = ?'],
    solutionExplanation: {
      rule: 'Place-Value Cryptarithm',
      stepByStep: ['AA = 66', 'BB = 143 - 66 = 77', 'Therefore B = 7'],
      conceptTakeaway: 'Repeated digits like AA are multiples of 11 (11 × A).',
    },
  },
  {
    id: 'puz-mas-2',
    level: 'MASTER',
    levelBadge: 'Level 4 • Master',
    title: 'Master Magic Square 18',
    category: 'Logic Grid',
    categoryIcon: 'grid_3x3',
    prompt: 'Every row, column, and diagonal equals 18. Find the hidden corner tile!',
    subPrompt: 'Check the bottom row or main diagonal.',
    rewardPoints: 50,
    characterVoice: 'detective',
    puzzleType: 'MAGIC_SQUARE',
    puzzleData: {
      targetMagicSum: 18,
      grid3x3: [
        [9, 2, 7],
        [4, 6, 8],
        [5, 10, null],
      ],
    },
    options: [
      { id: 'm2-a', label: '2', value: 2, icon: 'apps' },
      { id: 'm2-b', label: '3', value: 3, icon: 'apps' },
      { id: 'm2-c', label: '4', value: 4, icon: 'apps' },
      { id: 'm2-d', label: '5', value: 5, icon: 'apps' },
    ],
    correctAnswer: 3,
    clues: ['Bottom row: 5 + 10 + ? = 18.', 'Check diagonal: 9 + 6 + ? = 18.'],
    solutionExplanation: {
      rule: 'Constant Sum Invariant (18)',
      stepByStep: ['5 + 10 = 15', '18 - 15 = 3', 'Check right column: 7 + 8 + 3 = 18 ✓'],
      conceptTakeaway: 'Verify your solution using both row and column totals.',
    },
  },
  {
    id: 'puz-mas-3',
    level: 'MASTER',
    levelBadge: 'Level 4 • Master',
    title: 'Fibonacci Skybridge',
    category: 'Sequences',
    categoryIcon: 'timeline',
    prompt: 'Each stone is the sum of the two previous stones. Find the missing value!',
    subPrompt: 'Classic Fibonacci reasoning challenge.',
    rewardPoints: 50,
    characterVoice: 'professor',
    puzzleType: 'SEQUENCE_BRIDGE',
    puzzleData: {
      sequence: [2, 3, 5, 8, 13, null, 34],
      stepRule: 'Sum of previous 2',
    },
    options: [
      { id: 'm3-a', label: '19', value: 19, icon: 'looks_one' },
      { id: 'm3-b', label: '20', value: 20, icon: 'looks_two' },
      { id: 'm3-c', label: '21', value: 21, icon: 'looks_3' },
      { id: 'm3-d', label: '23', value: 23, icon: 'looks_4' },
    ],
    correctAnswer: 21,
    clues: ['Add 8 + 13.', 'Check: 13 + your answer should equal 34.'],
    solutionExplanation: {
      rule: 'Fibonacci Recurrence',
      stepByStep: ['5 + 8 = 13', '8 + 13 = 21', '13 + 21 = 34 ✓'],
      conceptTakeaway: 'Some sequences depend on the previous two terms together.',
    },
  },
  {
    id: 'puz-mas-4',
    level: 'MASTER',
    levelBadge: 'Level 4 • Master',
    title: 'Grandmaster System Cipher',
    category: 'Olympiad Algebra',
    categoryIcon: 'functions',
    prompt: 'Solve the two-step symbol system to find the star-diamond target!',
    subPrompt: 'Multiply before adding in the final expression.',
    rewardPoints: 60,
    characterVoice: 'wizard',
    puzzleType: 'ALGEBRA_CIPHER',
    puzzleData: {
      equations: [
        { line: '⭐ + ⭐ = 18', explanation: 'Find star' },
        { line: '⭐ + 💎 = 15', explanation: 'Find diamond' },
        { line: '💎 × 2 + 🔷 = 17', explanation: 'Find blue gem' },
      ],
      targetQuestion: '⭐ × 🔷 - 💎 = ?',
    },
    options: [
      { id: 'm4-a', label: '35', value: 35, icon: 'emoji_events' },
      { id: 'm4-b', label: '39', value: 39, icon: 'emoji_events' },
      { id: 'm4-c', label: '41', value: 41, icon: 'emoji_events' },
      { id: 'm4-d', label: '45', value: 45, icon: 'emoji_events' },
    ],
    correctAnswer: 39,
    clues: ['⭐ = 9 and 💎 = 6.', '6 × 2 + 🔷 = 17 → 🔷 = 5. Now compute 9 × 5 - 6.'],
    solutionExplanation: {
      rule: 'Multi-Equation Substitution & PEMDAS',
      stepByStep: ['⭐ = 9', '💎 = 15 - 9 = 6', '🔷 = 17 - 12 = 5', '9 × 5 - 6 = 45 - 6 = 39'],
      conceptTakeaway: 'Solve one unknown at a time and substitute carefully.',
    },
  },
];
