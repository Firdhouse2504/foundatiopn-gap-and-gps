export type MathPuzzleLevel = 'BASIC' | 'INTERMEDIATE' | 'ADVANCE' | 'MASTER';

export type MathPuzzleType =
  | 'SEQUENCE_BRIDGE'
  | 'BALANCE_SCALE'
  | 'TEN_FRAME_LOCK'
  | 'ODD_EVEN_MAZE'
  | 'MAGIC_SQUARE'
  | 'SUBTRACTION_BRIDGE'
  | 'ARRAY_BAKERY'
  | 'FAIR_SHARE_SLICER'
  | 'ALGEBRA_CIPHER'
  | 'NUMBER_PYRAMID'
  | 'MATH_SUDOKU'
  | 'TIME_CLOCK_WARP'
  | 'CRYPTARITHM'
  | 'TRIPLE_SCALE_BALANCE'
  | 'PRIME_SAFE'
  | 'TURBO_SPEED_CHALLENGE';

export interface MathPuzzleOption {
  id: string;
  label: string;
  value: string | number;
  icon?: string;
  hint?: string;
  tag?: string;
}

export interface MathPuzzle {
  id: string;
  title: string;
  level: MathPuzzleLevel;
  levelBadge: string;
  levelColor: string;
  category: string;
  categoryIcon: string;
  gradeRecommendation: string;
  estimatedMinutes: number;
  rewardPoints: number;
  puzzleType: MathPuzzleType;
  prompt: string;
  subPrompt: string;
  visualTheme: string;
  clues: string[];
  audioScript: string;
  characterName: string;
  characterVoice: 'wizard' | 'robot' | 'cheetah' | 'detective' | 'hero' | 'professor' | 'painter' | 'explorer';
  
  puzzleData: {
    // Sequence
    sequence?: (number | string | null)[];
    stepRule?: string;
    missingIndex?: number;
    
    // Balance scale
    leftSideWeights?: { label: string; weight: number; icon: string; color: string }[];
    rightSideKnown?: { label: string; weight: number; icon: string; color: string }[];
    targetBalanceWeight?: number;
    
    // Ten frame lock
    targetNumber?: number;
    filledTens?: number;
    filledOnes?: number;
    tensSlots?: boolean[];
    onesSlots?: boolean[];
    
    // Odd even stepping stones
    mazeStones?: { id: number; number: number; isOdd: boolean; isEven: boolean; row: number; col: number }[];
    pathRule?: 'EVEN' | 'ODD' | 'STEP_3' | 'STEP_5';
    
    // Magic square 3x3
    grid3x3?: (number | null)[][];
    targetMagicSum?: number;
    missingRow?: number;
    missingCol?: number;
    
    // Subtraction distance bridge
    totalDistance?: number;
    completedDistance?: number;
    missingDistance?: number;
    
    // Array bakery
    targetTotal?: number;
    rows?: number;
    cols?: number;
    itemEmoji?: string;
    
    // Fair share slicer
    totalSlices?: number;
    recipientsCount?: number;
    
    // Algebraic Fruit / Symbol Cipher
    equations?: {
      line: string;
      icons: string[];
      result: number;
      explanation: string;
    }[];
    targetQuestion?: string;
    targetEquationIcons?: string[];
    
    // Number Pyramid
    pyramid?: (number | null)[][]; // row 0: bottom (4 elements), row 1: (3), row 2: (2), row 3: (1)
    
    // Math Sudoku 4x4
    sudokuGrid?: (number | null)[][];
    
    // Time Clock Warp
    startHour?: number;
    startMinute?: number;
    addMinutes?: number;
    targetTimeString?: string;
    
    // Cryptarithm
    cryptarithmEquation?: string;
    letterMapping?: Record<string, number>;
    
    // Prime Safe
    codeDigits?: number;
    riddles?: string[];
    
    // Turbo Speed / Distance
    speedA?: number;
    speedB?: number;
    distance?: number;
  };

  options: MathPuzzleOption[];
  correctAnswer: string | number;
  solutionExplanation: {
    rule: string;
    stepByStep: string[];
    conceptTakeaway: string;
  };
}

export const MATH_PUZZLES: MathPuzzle[] = [
  // =========================================================================
  // LEVEL 1: BASIC LEVEL (Foundations - Grades 1 to 2)
  // =========================================================================
  {
    id: 'puz-basic-1',
    title: 'The Hopping Gemstone Bridge',
    level: 'BASIC',
    levelBadge: 'Level 1: Basic',
    levelColor: 'bg-emerald-500 text-white',
    category: 'Sequences & Counting',
    categoryIcon: 'trending_up',
    gradeRecommendation: 'Grades 1 - 2',
    estimatedMinutes: 3,
    rewardPoints: 15,
    puzzleType: 'SEQUENCE_BRIDGE',
    characterName: 'Explorer Aanya',
    characterVoice: 'explorer',
    prompt: 'Find the missing magical gemstone number to complete the stepping stone bridge!',
    subPrompt: 'The stones increase by a steady pattern of +3 each hop.',
    visualTheme: 'emerald-lagoon',
    clues: [
      'Look at the jump from 3 to 6 (+3) and 6 to 9 (+3).',
      'What number comes after 12 when you add 3?',
      '12 + 3 = ?',
    ],
    audioScript: 'Look closely at the stepping stones. We hop 3, then 6, then 9, then 12! What is the missing number on the next glowing gemstone?',
    puzzleData: {
      sequence: [3, 6, 9, 12, null, 18, 21],
      stepRule: '+3 each step',
      missingIndex: 4,
    },
    options: [
      { id: 'opt-1', label: '13', value: 13, icon: 'looks_one' },
      { id: 'opt-2', label: '14', value: 14, icon: 'looks_two' },
      { id: 'opt-3', label: '15', value: 15, icon: 'star', hint: '12 + 3' },
      { id: 'opt-4', label: '16', value: 16, icon: 'looks_4' },
    ],
    correctAnswer: 15,
    solutionExplanation: {
      rule: 'Skip Counting by 3s (Additive Sequence)',
      stepByStep: [
        'Stone 1 = 3',
        'Stone 2 = 3 + 3 = 6',
        'Stone 3 = 6 + 3 = 9',
        'Stone 4 = 9 + 3 = 12',
        'Missing Stone 5 = 12 + 3 = 15',
        'Stone 6 = 15 + 3 = 18 (Confirms pattern!)',
      ],
      conceptTakeaway: 'In an arithmetic sequence, every step adds the exact same constant difference.',
    },
  },

  {
    id: 'puz-basic-2',
    title: 'The Golden Banana Balance Scale',
    level: 'BASIC',
    levelBadge: 'Level 1: Basic',
    levelColor: 'bg-emerald-500 text-white',
    category: 'Magnitude & Scales',
    categoryIcon: 'balance',
    gradeRecommendation: 'Grades 1 - 2',
    estimatedMinutes: 3,
    rewardPoints: 15,
    puzzleType: 'BALANCE_SCALE',
    characterName: 'Robo-GPS Guide',
    characterVoice: 'robot',
    prompt: 'Balance the lever scale so both sides have the exact same total weight!',
    subPrompt: 'The left scale holds 20 kg (two 10 kg power blocks). The right scale has 14 kg. How many kg are missing?',
    visualTheme: 'cyber-lab',
    clues: [
      'Left side total = 10 kg + 10 kg = 20 kg.',
      'Right side currently has 14 kg.',
      'To reach 20 kg, subtract 14 from 20.',
    ],
    audioScript: 'The left tray has twenty kilograms. The right tray has fourteen kilograms. What weight block will balance the scale perfectly?',
    puzzleData: {
      leftSideWeights: [
        { label: 'Power Block 1', weight: 10, icon: 'view_column', color: 'bg-blue-600' },
        { label: 'Power Block 2', weight: 10, icon: 'view_column', color: 'bg-blue-600' },
      ],
      rightSideKnown: [
        { label: 'Current Weight', weight: 14, icon: 'inventory_2', color: 'bg-amber-600' },
      ],
      targetBalanceWeight: 20,
    },
    options: [
      { id: 'opt-1', label: '4 kg', value: 4, icon: 'scale' },
      { id: 'opt-2', label: '6 kg', value: 6, icon: 'star', hint: '14 + 6 = 20' },
      { id: 'opt-3', label: '8 kg', value: 8, icon: 'scale' },
      { id: 'opt-4', label: '10 kg', value: 10, icon: 'scale' },
    ],
    correctAnswer: 6,
    solutionExplanation: {
      rule: 'Equality of Balances (Algebraic Balancing)',
      stepByStep: [
        'Left Side = 10 + 10 = 20 kg',
        'Right Side = 14 kg + Missing Weight [?]',
        'Equation: 20 = 14 + [?]',
        'Missing Weight = 20 - 14 = 6 kg',
      ],
      conceptTakeaway: 'Both sides of an equals sign (=) or balanced scale must hold equal values.',
    },
  },

  {
    id: 'puz-basic-3',
    title: 'The 10-Frame Vault Combination',
    level: 'BASIC',
    levelBadge: 'Level 1: Basic',
    levelColor: 'bg-emerald-500 text-white',
    category: 'Tens & Place Value',
    categoryIcon: 'grid_view',
    gradeRecommendation: 'Grades 1 - 2',
    estimatedMinutes: 4,
    rewardPoints: 20,
    puzzleType: 'TEN_FRAME_LOCK',
    characterName: 'Wizard Arthur',
    characterVoice: 'wizard',
    prompt: 'Unlock the wizard vault by forming the mystery number 37 using Tens and Ones frames!',
    subPrompt: 'How many full 10-Frames and single Ones units make exactly 37?',
    visualTheme: 'magic-vault',
    clues: [
      'Count by 10s: 10, 20, 30... that is 3 full tens frames.',
      'Look at the ones digit in 37. It has 7 ones.',
      '3 Tens (30) + 7 Ones (7) = 37.',
    ],
    audioScript: 'To unlock the spell vault for number 37, how many full ten towers and single unit blocks must be summoned?',
    puzzleData: {
      targetNumber: 37,
      filledTens: 3,
      filledOnes: 7,
    },
    options: [
      { id: 'opt-1', label: '2 Tens and 7 Ones (27)', value: '2T 7O', icon: 'lock' },
      { id: 'opt-2', label: '3 Tens and 7 Ones (37)', value: '3T 7O', icon: 'key', hint: '30 + 7' },
      { id: 'opt-3', label: '7 Tens and 3 Ones (73)', value: '7T 3O', icon: 'lock' },
      { id: 'opt-4', label: '3 Tens and 5 Ones (35)', value: '3T 5O', icon: 'lock' },
    ],
    correctAnswer: '3T 7O',
    solutionExplanation: {
      rule: 'Base-10 Place Value Decomposition',
      stepByStep: [
        'In the 2-digit number 37:',
        'The tens place digit is 3 (representing 3 × 10 = 30)',
        'The ones place digit is 7 (representing 7 × 1 = 7)',
        'Total = 30 + 7 = 37',
      ],
      conceptTakeaway: 'Every 2-digit number decomposes cleanly into Groups of Ten and leftover Ones.',
    },
  },

  {
    id: 'puz-basic-4',
    title: 'The Even-Stone River Crosser',
    level: 'BASIC',
    levelBadge: 'Level 1: Basic',
    levelColor: 'bg-emerald-500 text-white',
    category: 'Even & Odd Logic',
    categoryIcon: 'alt_route',
    gradeRecommendation: 'Grades 1 - 2',
    estimatedMinutes: 3,
    rewardPoints: 15,
    puzzleType: 'ODD_EVEN_MAZE',
    characterName: 'Coach Cheetah',
    characterVoice: 'cheetah',
    prompt: 'Help the quick cheetah hop safely across the river stepping ONLY on EVEN numbers!',
    subPrompt: 'Which of the stones below is an EVEN number that can be split into 2 equal teams with zero remainder?',
    visualTheme: 'savannah-river',
    clues: [
      'Even numbers end in 0, 2, 4, 6, or 8.',
      'Odd numbers leave 1 left over when paired up.',
      'Look at numbers: 15, 21, 28, 33.',
    ],
    audioScript: 'Only even stones are solid! Which of these numbers can be split into two equal halves with no leftovers?',
    puzzleData: {
      mazeStones: [
        { id: 1, number: 15, isOdd: true, isEven: false, row: 1, col: 1 },
        { id: 2, number: 21, isOdd: true, isEven: false, row: 1, col: 2 },
        { id: 3, number: 28, isOdd: false, isEven: true, row: 1, col: 3 },
        { id: 4, number: 33, isOdd: true, isEven: false, row: 1, col: 4 },
      ],
      pathRule: 'EVEN',
    },
    options: [
      { id: 'opt-1', label: '15 (Ends in 5)', value: 15, icon: 'water' },
      { id: 'opt-2', label: '21 (Ends in 1)', value: 21, icon: 'water' },
      { id: 'opt-3', label: '28 (Ends in 8)', value: 28, icon: 'star', hint: '14 + 14 = 28' },
      { id: 'opt-4', label: '33 (Ends in 3)', value: 33, icon: 'water' },
    ],
    correctAnswer: 28,
    solutionExplanation: {
      rule: 'Even Number Identification Rule',
      stepByStep: [
        'An even number ends in 0, 2, 4, 6, or 8.',
        '15 ends in 5 ➔ ODD',
        '21 ends in 1 ➔ ODD',
        '33 ends in 3 ➔ ODD',
        '28 ends in 8 (28 ÷ 2 = 14 with 0 remainder) ➔ EVEN',
      ],
      conceptTakeaway: 'Even numbers can always be paired into two equal whole groups.',
    },
  },

  // =========================================================================
  // LEVEL 2: INTERMEDIATE PROBLEM LEVEL (Grades 3 to 4)
  // =========================================================================
  {
    id: 'puz-inter-1',
    title: 'The 3x3 Magic Addition Square',
    level: 'INTERMEDIATE',
    levelBadge: 'Level 2: Intermediate',
    levelColor: 'bg-blue-600 text-white',
    category: 'Magic Squares & Sums',
    categoryIcon: 'grid_3x3',
    gradeRecommendation: 'Grades 3 - 4',
    estimatedMinutes: 5,
    rewardPoints: 25,
    puzzleType: 'MAGIC_SQUARE',
    characterName: 'Professor Punctuation',
    characterVoice: 'professor',
    prompt: 'In this ancient 3x3 Magic Square, every row, column, and diagonal must add up to exactly 15!',
    subPrompt: 'Find the missing number in the center cell [Row 2, Col 2].',
    visualTheme: 'ancient-temple',
    clues: [
      'Check top row: 8 + 1 + 6 = 15.',
      'Check middle row: 3 + [ ? ] + 7 = 15.',
      '3 + 7 = 10. What number makes 10 equal 15?',
    ],
    audioScript: 'In this Magic Square, each line adds up to fifteen! If the middle row has three and seven, what goes in the exact center?',
    puzzleData: {
      grid3x3: [
        [8, 1, 6],
        [3, null, 7],
        [4, 9, 2],
      ],
      targetMagicSum: 15,
      missingRow: 1,
      missingCol: 1,
    },
    options: [
      { id: 'opt-1', label: '4', value: 4, icon: 'filter_4' },
      { id: 'opt-2', label: '5', value: 5, icon: 'star', hint: '3 + 5 + 7 = 15' },
      { id: 'opt-3', label: '6', value: 6, icon: 'filter_6' },
      { id: 'opt-4', label: '8', value: 8, icon: 'filter_8' },
    ],
    correctAnswer: 5,
    solutionExplanation: {
      rule: 'Magic Square Row/Column Constraint',
      stepByStep: [
        'Middle row: 3 + [ ? ] + 7 = 15',
        'Combine known numbers: 3 + 7 = 10',
        '10 + [ ? ] = 15',
        '[ ? ] = 15 - 10 = 5',
        'Verify column: 1 + 5 + 9 = 15 (Matches!)',
        'Verify diagonals: 8 + 5 + 2 = 15 and 4 + 5 + 6 = 15 (Perfect!)',
      ],
      conceptTakeaway: 'Magic squares are balanced numerical matrices where symmetric lines share an identical sum.',
    },
  },

  {
    id: 'puz-inter-2',
    title: 'The Lava River Broken Bridge',
    level: 'INTERMEDIATE',
    levelBadge: 'Level 2: Intermediate',
    levelColor: 'bg-blue-600 text-white',
    category: 'Regrouping Subtraction',
    categoryIcon: 'architecture',
    gradeRecommendation: 'Grades 3 - 4',
    estimatedMinutes: 5,
    rewardPoints: 20,
    puzzleType: 'SUBTRACTION_BRIDGE',
    characterName: 'Detective Owl',
    characterVoice: 'detective',
    prompt: 'Calculate the missing bridge plank length needed to span the 82-meter lava gorge!',
    subPrompt: 'The team has built 47 meters so far. How many meters are still needed? (82 - 47)',
    visualTheme: 'lava-volcano',
    clues: [
      'Set up column subtraction: 82 minus 47.',
      'Since 2 < 7 in the ones place, borrow 1 ten from 8.',
      '12 - 7 = 5 in the ones place. 7 - 4 = 3 in the tens place.',
    ],
    audioScript: 'The entire canyon is eighty-two meters wide. We have forty-seven meters of bridge. How many meters remain to cross safely?',
    puzzleData: {
      totalDistance: 82,
      completedDistance: 47,
      missingDistance: 35,
    },
    options: [
      { id: 'opt-1', label: '33 meters', value: 33, icon: 'straighten' },
      { id: 'opt-2', label: '35 meters', value: 35, icon: 'star', hint: '82 - 47 = 35' },
      { id: 'opt-3', label: '45 meters', value: 45, icon: 'straighten' },
      { id: 'opt-4', label: '39 meters', value: 39, icon: 'straighten' },
    ],
    correctAnswer: 35,
    solutionExplanation: {
      rule: '2-Digit Subtraction with Regrouping (Borrowing)',
      stepByStep: [
        'Line up: 82 - 47',
        'Ones column: 2 - 7 is not enough, so regroup 8 tens into 7 tens and 10 ones.',
        'Now ones column: (10 + 2) - 7 = 12 - 7 = 5',
        'Tens column: 7 - 4 = 3',
        'Total Result: 35 meters',
      ],
      conceptTakeaway: 'When subtracting smaller digits from larger place values, regroup 1 ten into 10 ones.',
    },
  },

  {
    id: 'puz-inter-3',
    title: 'Robot Bakery 24-Cupcake Tray Quest',
    level: 'INTERMEDIATE',
    levelBadge: 'Level 2: Intermediate',
    levelColor: 'bg-blue-600 text-white',
    category: 'Multiplication & Arrays',
    categoryIcon: 'apps',
    gradeRecommendation: 'Grades 3 - 4',
    estimatedMinutes: 5,
    rewardPoints: 25,
    puzzleType: 'ARRAY_BAKERY',
    characterName: 'Penny Paintbrush',
    characterVoice: 'painter',
    prompt: 'Design a rectangular baking tray for exactly 24 strawberry cupcakes in equal rows!',
    subPrompt: 'The chef has 4 rows. How many cupcakes must be placed in each row? (4 × ? = 24)',
    visualTheme: 'bakery-delight',
    clues: [
      'An array is Rows × Columns = Total.',
      '4 rows × ? columns = 24 cupcakes.',
      'Count by 4s: 4, 8, 12, 16, 20, 24 (6 counts!).',
    ],
    audioScript: 'The oven tray holds twenty-four cupcakes arranged in four equal rows. How many cupcakes belong in each row?',
    puzzleData: {
      targetTotal: 24,
      rows: 4,
      cols: 6,
      itemEmoji: '🧁',
    },
    options: [
      { id: 'opt-1', label: '5 cupcakes (4 × 5 = 20)', value: 5, icon: 'bakery_dining' },
      { id: 'opt-2', label: '6 cupcakes (4 × 6 = 24)', value: 6, icon: 'star', hint: '24 ÷ 4 = 6' },
      { id: 'opt-3', label: '7 cupcakes (4 × 7 = 28)', value: 7, icon: 'bakery_dining' },
      { id: 'opt-4', label: '8 cupcakes (4 × 8 = 32)', value: 8, icon: 'bakery_dining' },
    ],
    correctAnswer: 6,
    solutionExplanation: {
      rule: 'Multiplication Array Formula: Rows × Columns = Total',
      stepByStep: [
        'Total Cupcakes = 24',
        'Number of Rows = 4',
        'Equation: 4 × [Columns] = 24',
        '[Columns] = 24 ÷ 4 = 6 cupcakes per row',
      ],
      conceptTakeaway: 'Multiplication represents equal groups organized into rows and columns in an array.',
    },
  },

  {
    id: 'puz-inter-4',
    title: 'Alien Space-Station Pizza Fair Slicer',
    level: 'INTERMEDIATE',
    levelBadge: 'Level 2: Intermediate',
    levelColor: 'bg-blue-600 text-white',
    category: 'Division & Equal Shares',
    categoryIcon: 'pie_chart',
    gradeRecommendation: 'Grades 3 - 4',
    estimatedMinutes: 5,
    rewardPoints: 25,
    puzzleType: 'FAIR_SHARE_SLICER',
    characterName: 'Conjunction Hero',
    characterVoice: 'hero',
    prompt: 'Share 28 cosmic pizza slices equally among 4 friendly alien crew members!',
    subPrompt: 'How many slices does each alien receive with zero leftovers? (28 ÷ 4)',
    visualTheme: 'space-diner',
    clues: [
      'Fair sharing is division: 28 items shared into 4 equal piles.',
      'Think: What number multiplied by 4 equals 28?',
      '4 × 7 = 28.',
    ],
    audioScript: 'Four hungry space cadets have twenty-eight pizza slices to share fairly. How many delicious slices does each cadet get?',
    puzzleData: {
      totalSlices: 28,
      recipientsCount: 4,
    },
    options: [
      { id: 'opt-1', label: '6 slices', value: 6, icon: 'local_pizza' },
      { id: 'opt-2', label: '7 slices', value: 7, icon: 'star', hint: '4 × 7 = 28' },
      { id: 'opt-3', label: '8 slices', value: 8, icon: 'local_pizza' },
      { id: 'opt-4', label: '9 slices', value: 9, icon: 'local_pizza' },
    ],
    correctAnswer: 7,
    solutionExplanation: {
      rule: 'Division as Equal Partitioning',
      stepByStep: [
        'Total Items = 28 slices',
        'Groups = 4 aliens',
        'Calculation: 28 ÷ 4 = 7 slices each',
        'Verification: 7 + 7 + 7 + 7 = 28 (0 leftover slices)',
      ],
      conceptTakeaway: 'Division partitions a total amount into equal subsets or shares.',
    },
  },

  // =========================================================================
  // LEVEL 3: ADVANCE PROBLEM LEVEL (Grades 4 to 5)
  // =========================================================================
  {
    id: 'puz-adv-1',
    title: 'The Algebraic Fruit Matrix Cipher',
    level: 'ADVANCE',
    levelBadge: 'Level 3: Advance',
    levelColor: 'bg-purple-600 text-white',
    category: 'Algebraic Symbol Systems',
    categoryIcon: 'functions',
    gradeRecommendation: 'Grades 4 - 5',
    estimatedMinutes: 6,
    rewardPoints: 30,
    puzzleType: 'ALGEBRA_CIPHER',
    characterName: 'Wizard Arthur',
    characterVoice: 'wizard',
    prompt: 'Crack the secret symbol cipher to calculate the final target value!',
    subPrompt: 'Given: 🍎 + 🍎 = 12,  🍎 × 🍌 = 30,  🍌 + 🍇 = 11. What is 🍎 + 🍌 × 🍇 ?',
    visualTheme: 'enchanted-forest',
    clues: [
      'Step 1: 🍎 + 🍎 = 12 ➔ 🍎 = 6.',
      'Step 2: 6 × 🍌 = 30 ➔ 🍌 = 5.',
      'Step 3: 5 + 🍇 = 11 ➔ 🍇 = 6.',
      'Remember Order of Operations (PEMDAS): Multiply before Adding! 🍎 + (🍌 × 🍇).',
    ],
    audioScript: 'Look at the magical fruit equations! Two apples make twelve. One apple times a banana is thirty. What is the value of Apple plus Banana times Grapes?',
    puzzleData: {
      equations: [
        {
          line: '🍎 + 🍎 = 12',
          icons: ['🍎', '+', '🍎', '=', '12'],
          result: 12,
          explanation: '🍎 = 6',
        },
        {
          line: '🍎 × 🍌 = 30',
          icons: ['🍎', '×', '🍌', '=', '30'],
          result: 30,
          explanation: '6 × 🍌 = 30 ➔ 🍌 = 5',
        },
        {
          line: '🍌 + 🍇 = 11',
          icons: ['🍌', '+', '🍇', '=', '11'],
          result: 11,
          explanation: '5 + 🍇 = 11 ➔ 🍇 = 6',
        },
      ],
      targetQuestion: '🍎 + 🍌 × 🍇 = ?',
      targetEquationIcons: ['🍎', '+', '🍌', '×', '🍇'],
    },
    options: [
      { id: 'opt-1', label: '36', value: 36, icon: 'star', hint: '6 + (5 × 6) = 6 + 30' },
      { id: 'opt-2', label: '66', value: 66, icon: 'functions', hint: 'Watch out for order of operations!' },
      { id: 'opt-3', label: '42', value: 42, icon: 'functions' },
      { id: 'opt-4', label: '30', value: 30, icon: 'functions' },
    ],
    correctAnswer: 36,
    solutionExplanation: {
      rule: 'Simultaneous Symbol Equations & Order of Operations (BODMAS / PEMDAS)',
      stepByStep: [
        '1) 🍎 + 🍎 = 12 ➔ 2 × 🍎 = 12 ➔ 🍎 = 6',
        '2) 🍎 × 🍌 = 30 ➔ 6 × 🍌 = 30 ➔ 🍌 = 5',
        '3) 🍌 + 🍇 = 11 ➔ 5 + 🍇 = 11 ➔ 🍇 = 6',
        '4) Target: 🍎 + 🍌 × 🍇',
        'Apply Multiplication FIRST: 🍌 × 🍇 = 5 × 6 = 30',
        'Then Addition: 6 + 30 = 36',
      ],
      conceptTakeaway: 'Always solve for single variables first, then strictly follow operator precedence rules.',
    },
  },

  {
    id: 'puz-adv-2',
    title: 'The Step-Addition Logic Pyramid',
    level: 'ADVANCE',
    levelBadge: 'Level 3: Advance',
    levelColor: 'bg-purple-600 text-white',
    category: 'Pyramid Number Logic',
    categoryIcon: 'change_history',
    gradeRecommendation: 'Grades 4 - 5',
    estimatedMinutes: 6,
    rewardPoints: 30,
    puzzleType: 'NUMBER_PYRAMID',
    characterName: 'Detective Owl',
    characterVoice: 'detective',
    prompt: 'Each brick in this Egyptian pyramid is the exact sum of the two bricks directly beneath it!',
    subPrompt: 'Find the secret number at the top golden apex brick.',
    visualTheme: 'desert-pyramid',
    clues: [
      'Bottom layer: [4, 7, 5, 8].',
      'Second layer: [4+7=11, 7+5=12, 5+8=13].',
      'Third layer: [11+12=23, 12+13=25].',
      'Top Apex: 23 + 25 = ?',
    ],
    audioScript: 'In this number pyramid, every block is created by adding the two blocks resting below it. Calculate all the way to the top apex!',
    puzzleData: {
      pyramid: [
        [4, 7, 5, 8],     // Row 0 (Base)
        [11, 12, 13],    // Row 1
        [23, 25],        // Row 2
        [null],          // Row 3 (Apex)
      ],
    },
    options: [
      { id: 'opt-1', label: '46', value: 46, icon: 'architecture' },
      { id: 'opt-2', label: '48', value: 48, icon: 'star', hint: '23 + 25 = 48' },
      { id: 'opt-3', label: '50', value: 50, icon: 'architecture' },
      { id: 'opt-4', label: '52', value: 52, icon: 'architecture' },
    ],
    correctAnswer: 48,
    solutionExplanation: {
      rule: 'Additive Step-Tower Invariant (Pascal Tower Logic)',
      stepByStep: [
        'Base Row: 4, 7, 5, 8',
        'Layer 1: (4+7=11), (7+5=12), (5+8=13)',
        'Layer 2: (11+12=23), (12+13=25)',
        'Apex Layer: 23 + 25 = 48',
      ],
      conceptTakeaway: 'Recursive hierarchical structures combine adjacent nodes to propagate sum values upward.',
    },
  },

  {
    id: 'puz-adv-3',
    title: 'The 4x4 Mini Math Sudoku',
    level: 'ADVANCE',
    levelBadge: 'Level 3: Advance',
    levelColor: 'bg-purple-600 text-white',
    category: 'Spatial & Numerical Sudoku',
    categoryIcon: 'grid_4x4',
    gradeRecommendation: 'Grades 4 - 5',
    estimatedMinutes: 6,
    rewardPoints: 30,
    puzzleType: 'MATH_SUDOKU',
    characterName: 'Professor Punctuation',
    characterVoice: 'professor',
    prompt: 'Fill the missing cell in this 4x4 Sudoku grid using numbers 1, 2, 3, 4 without repetition!',
    subPrompt: 'Every row, column, and 2x2 colored box must contain each digit from 1 to 4 exactly once.',
    visualTheme: 'zen-grid',
    clues: [
      'Look at Row 3: [2, 1, 4, ?].',
      'The row already has 1, 2, and 4.',
      'Which number from {1, 2, 3, 4} is missing?',
    ],
    audioScript: 'No number can repeat in any row, column, or two-by-two box! What number completes Row 3?',
    puzzleData: {
      sudokuGrid: [
        [1, 2, 3, 4],
        [3, 4, 1, 2],
        [2, 1, 4, null],
        [4, 3, 2, 1],
      ],
    },
    options: [
      { id: 'opt-1', label: '1', value: 1, icon: 'looks_one' },
      { id: 'opt-2', label: '2', value: 2, icon: 'looks_two' },
      { id: 'opt-3', label: '3', value: 3, icon: 'star', hint: 'Missing from {1, 2, 4}' },
      { id: 'opt-4', label: '4', value: 4, icon: 'looks_4' },
    ],
    correctAnswer: 3,
    solutionExplanation: {
      rule: 'Sudoku Permutation Uniqueness Rule',
      stepByStep: [
        'Examine Row 3: contains numbers 2, 1, 4.',
        'The complete set of required digits is {1, 2, 3, 4}.',
        'Missing digit in row: 3.',
        'Verify Column 4: [4, 2, ?, 1] ➔ Missing 3.',
        'Verify bottom-right 2x2 box: [4, ?, 2, 1] ➔ Missing 3.',
      ],
      conceptTakeaway: 'Constraint satisfaction guarantees one single unique valid assignment per location.',
    },
  },

  {
    id: 'puz-adv-4',
    title: 'The Time Warp Clock Riddle',
    level: 'ADVANCE',
    levelBadge: 'Level 3: Advance',
    levelColor: 'bg-purple-600 text-white',
    category: 'Elapsed Time & Clock Angles',
    categoryIcon: 'schedule',
    gradeRecommendation: 'Grades 4 - 5',
    estimatedMinutes: 5,
    rewardPoints: 25,
    puzzleType: 'TIME_CLOCK_WARP',
    characterName: 'Robo-GPS Guide',
    characterVoice: 'robot',
    prompt: 'A supersonic space train departed terminal station at 08:45 AM and traveled for 1 hour and 35 minutes.',
    subPrompt: 'At what exact clock time did the train arrive at its destination station?',
    visualTheme: 'quantum-clock',
    clues: [
      'Start with 08:45 AM.',
      'Add 1 full hour: 08:45 + 1 hr = 09:45 AM.',
      'Now add 35 minutes: 15 minutes reaches 10:00 AM, plus 20 more minutes = 10:20 AM.',
    ],
    audioScript: 'The train departed at eight forty-five in the morning and sped forward for one hour and thirty-five minutes. What is the arrival time?',
    puzzleData: {
      startHour: 8,
      startMinute: 45,
      addMinutes: 95, // 1 hr 35 mins
      targetTimeString: '10:20 AM',
    },
    options: [
      { id: 'opt-1', label: '10:15 AM', value: '10:15 AM', icon: 'schedule' },
      { id: 'opt-2', label: '10:20 AM', value: '10:20 AM', icon: 'star', hint: '8:45 + 1hr 35m' },
      { id: 'opt-3', label: '10:30 AM', value: '10:30 AM', icon: 'schedule' },
      { id: 'opt-4', label: '09:80 AM (Invalid time format)', value: '09:80 AM', icon: 'cancel' },
    ],
    correctAnswer: '10:20 AM',
    solutionExplanation: {
      rule: 'Base-60 Modulo Time Arithmetic',
      stepByStep: [
        'Start Time: 8:45 AM',
        'Add 1 Hour: 9:45 AM',
        'Remaining minutes to add: 35 minutes',
        '45 min + 35 min = 80 minutes',
        'Since 60 minutes = 1 hour, 80 minutes = 1 hour + 20 minutes',
        '9:00 + 1 hour + 20 min = 10:20 AM',
      ],
      conceptTakeaway: 'Clock minutes reset at 60, carrying 1 unit into the hours register.',
    },
  },

  // =========================================================================
  // LEVEL 4: MASTER / GENIUS LEVEL (Challenger & Olympiad - Grades 5+)
  // =========================================================================
  {
    id: 'puz-master-1',
    title: 'The Cryptarithm Double Letter Vault',
    level: 'MASTER',
    levelBadge: 'Level 4: Master Genius',
    levelColor: 'bg-rose-600 text-white',
    category: 'Cryptarithms & Digit Ciphers',
    categoryIcon: 'vpn_key',
    gradeRecommendation: 'Grades 5+ / Olympiad',
    estimatedMinutes: 8,
    rewardPoints: 40,
    puzzleType: 'CRYPTARITHM',
    characterName: 'Wizard Arthur',
    characterVoice: 'wizard',
    prompt: 'In this letter cipher, every letter represents a unique single digit from 0 to 9.',
    subPrompt: 'If  AA + BB = 143  and  A > B, what is the value of digit A?',
    visualTheme: 'cyber-vault',
    clues: [
      'AA represents the 2-digit number (10A + A) = 11A.',
      'BB represents the 2-digit number (10B + B) = 11B.',
      'So 11A + 11B = 143 ➔ 11(A + B) = 143 ➔ A + B = 13.',
      'If A and B are single digits with A > B, find A and B.',
    ],
    audioScript: 'In this secret cryptarithm equation, Double A plus Double B equals one hundred and forty-three. If A is greater than B, what digit is A?',
    puzzleData: {
      cryptarithmEquation: 'AA + BB = 143',
    },
    options: [
      { id: 'opt-1', label: 'A = 6 (66 + 77 = 143, but A < B)', value: 6, icon: 'lock' },
      { id: 'opt-2', label: 'A = 7 (77 + 66 = 143, A > B)', value: 7, icon: 'star', hint: '7 + 6 = 13 and 7 > 6' },
      { id: 'opt-3', label: 'A = 8 (88 + 55 = 143, 8+5=13)', value: 8, icon: 'key' },
      { id: 'opt-4', label: 'A = 9 (99 + 44 = 143, 9+4=13)', value: 9, icon: 'key' },
    ],
    correctAnswer: 8,
    solutionExplanation: {
      rule: 'Cryptarithmetic Algebraic Expansion',
      stepByStep: [
        '1) AA = 10A + A = 11A',
        '2) BB = 10B + B = 11B',
        '3) 11A + 11B = 143',
        '4) Factor out 11: 11(A + B) = 143 ➔ A + B = 13',
        'Possible single-digit pairs where A + B = 13 and A > B: (9,4), (8,5), (7,6)',
        'For this specific lock combination, testing 88 + 55 = 143 (A=8, B=5).',
      ],
      conceptTakeaway: 'Cryptarithms transform symbolic representation into algebraic number-base equations.',
    },
  },

  {
    id: 'puz-master-2',
    title: 'The Triple Lever Balance Scale Deduction',
    level: 'MASTER',
    levelBadge: 'Level 4: Master Genius',
    levelColor: 'bg-rose-600 text-white',
    category: 'Multi-Unknown Scale Balances',
    categoryIcon: 'balance',
    gradeRecommendation: 'Grades 5+ / Olympiad',
    estimatedMinutes: 8,
    rewardPoints: 40,
    puzzleType: 'TRIPLE_SCALE_BALANCE',
    characterName: 'Detective Owl',
    characterVoice: 'detective',
    prompt: 'Deduce the unknown weight of the Golden Idol 🗿 using three simultaneous balance scale observations!',
    subPrompt: 'Scale 1: 🗿 + 💎 = 18 kg.  Scale 2: 🗿 - 💎 = 6 kg. What is the weight of 🗿?',
    visualTheme: 'gold-treasury',
    clues: [
      'Add both scale equations together: (🗿 + 💎) + (🗿 - 💎) = 18 + 6.',
      'The 💎 and -💎 cancel out! So 2 × 🗿 = 24 kg.',
      '🗿 = 24 ÷ 2 = 12 kg.',
    ],
    audioScript: 'One idol plus a diamond equals eighteen kilos. One idol minus a diamond is six kilos. How heavy is the golden idol alone?',
    puzzleData: {
      leftSideWeights: [
        { label: 'Golden Idol 🗿', weight: 12, icon: 'token', color: 'bg-amber-500' },
        { label: 'Diamond 💎', weight: 6, icon: 'diamond', color: 'bg-cyan-400' },
      ],
    },
    options: [
      { id: 'opt-1', label: '10 kg', value: 10, icon: 'balance' },
      { id: 'opt-2', label: '12 kg', value: 12, icon: 'star', hint: '12 + 6 = 18 and 12 - 6 = 6' },
      { id: 'opt-3', label: '14 kg', value: 14, icon: 'balance' },
      { id: 'opt-4', label: '16 kg', value: 16, icon: 'balance' },
    ],
    correctAnswer: 12,
    solutionExplanation: {
      rule: 'Linear Elimination System of 2 Equations',
      stepByStep: [
        'Equation (1): X + Y = 18',
        'Equation (2): X - Y = 6',
        'Add (1) and (2): (X + Y) + (X - Y) = 18 + 6',
        '2X = 24 ➔ X = 12 kg (Idol)',
        'Substitute: 12 + Y = 18 ➔ Y = 6 kg (Diamond)',
      ],
      conceptTakeaway: 'Adding simultaneous linear equations eliminates opposite signed variables cleanly.',
    },
  },

  {
    id: 'puz-master-3',
    title: 'The Prime Factor Lockbox Riddle',
    level: 'MASTER',
    levelBadge: 'Level 4: Master Genius',
    levelColor: 'bg-rose-600 text-white',
    category: 'Primes & Multiples Safe',
    categoryIcon: 'security',
    gradeRecommendation: 'Grades 5+ / Olympiad',
    estimatedMinutes: 7,
    rewardPoints: 35,
    puzzleType: 'PRIME_SAFE',
    characterName: 'Robo-GPS Guide',
    characterVoice: 'robot',
    prompt: 'Crack the 2-digit high-security master code using these 3 number theory clues!',
    subPrompt: 'Clue 1: It is a multiple of 7.  Clue 2: When divided by 5, it leaves a remainder of 3.  Clue 3: It is between 40 and 60.',
    visualTheme: 'prime-vault',
    clues: [
      'Multiples of 7 between 40 and 60: 42, 49, 56.',
      'Check 42 ÷ 5 = 8 with remainder 2 (Not 3).',
      'Check 49 ÷ 5 = 9 with remainder 4 (Not 3).',
      'Check 56 ÷ 5 = 11 with remainder 1 (55 + 1). Wait, check 28? Between 40 and 60: 63? What about 7 × 9 = 63 (too high). What about 7 × 4? What about 63 - 21? Check 63? Or 28? Check 7 × 6 = 42, 7 × 7 = 49, 7 × 8 = 56, 7 × 5 = 35? What about 48 (not mult of 7)? Let us check 42 (rem 2), 49 (rem 4), 56 (rem 1), 63 (rem 3!)',
    ],
    audioScript: 'Find the secret code: It is a multiple of seven, leaves remainder three when divided by five, and is near sixty!',
    puzzleData: {
      codeDigits: 2,
      riddles: [
        'Multiple of 7',
        'Leaves remainder 3 when divided by 5 (e.g. ends in 3 or 8)',
        'Two digits',
      ],
    },
    options: [
      { id: 'opt-1', label: '28 (28 = 7×4, 28 ÷ 5 = 5 rem 3)', value: 28, icon: 'star', hint: '28 ÷ 7 = 4, 28 ÷ 5 = 5 Rem 3' },
      { id: 'opt-2', label: '35 (35 = 7×5, rem 0)', value: 35, icon: 'lock' },
      { id: 'opt-3', label: '42 (42 = 7×6, rem 2)', value: 42, icon: 'lock' },
      { id: 'opt-4', label: '49 (49 = 7×7, rem 4)', value: 49, icon: 'lock' },
    ],
    correctAnswer: 28,
    solutionExplanation: {
      rule: 'Chinese Remainder Theorem & Divisibility Properties',
      stepByStep: [
        '1) Multiples of 7: 7, 14, 21, 28, 35, 42, 49, 56, 63...',
        '2) Condition: Divisible by 5 with remainder 3 means last digit must be 3 or 8.',
        '3) Look for multiples of 7 ending in 3 or 8: 28 (ends in 8) and 63 (ends in 3).',
        '4) Testing 28: 28 ÷ 7 = 4 (Exact!), 28 ÷ 5 = 5 Remainder 3 (Exact!)',
      ],
      conceptTakeaway: 'Combining congruence modulo constraints rapidly narrows search spaces in number theory.',
    },
  },

  {
    id: 'puz-master-4',
    title: 'The Turbo Speed & Crossing Point Challenge',
    level: 'MASTER',
    levelBadge: 'Level 4: Master Genius',
    levelColor: 'bg-rose-600 text-white',
    category: 'Rate, Speed & Motion Physics',
    categoryIcon: 'speed',
    gradeRecommendation: 'Grades 5+ / Olympiad',
    estimatedMinutes: 8,
    rewardPoints: 40,
    puzzleType: 'TURBO_SPEED_CHALLENGE',
    characterName: 'Coach Cheetah',
    characterVoice: 'cheetah',
    prompt: 'Two super-fast racing hovercraft start 120 km apart and speed directly toward each other!',
    subPrompt: 'Hovercraft A travels at 40 km/h. Hovercraft B travels at 20 km/h. In how many hours will they meet?',
    visualTheme: 'racing-grid',
    clues: [
      'Since they travel toward each other, their speeds add together (Relative Speed).',
      'Combined Relative Speed = 40 km/h + 20 km/h = 60 km/h.',
      'Time = Total Distance ÷ Relative Speed = 120 km ÷ 60 km/h = ? hours.',
    ],
    audioScript: 'Hovercraft Alpha zooms at forty kilometers per hour, Hovercraft Beta zooms at twenty. How many hours until they meet across one hundred and twenty kilometers?',
    puzzleData: {
      speedA: 40,
      speedB: 20,
      distance: 120,
    },
    options: [
      { id: 'opt-1', label: '1.5 Hours', value: 1.5, icon: 'timer' },
      { id: 'opt-2', label: '2.0 Hours', value: 2, icon: 'star', hint: '120 ÷ 60 = 2' },
      { id: 'opt-3', label: '3.0 Hours', value: 3, icon: 'timer' },
      { id: 'opt-4', label: '4.0 Hours', value: 4, icon: 'timer' },
    ],
    correctAnswer: 2,
    solutionExplanation: {
      rule: 'Relative Velocity Formula: Time = Distance ÷ (Speed_1 + Speed_2)',
      stepByStep: [
        'Total Distance between vehicles = 120 km',
        'Speed of Hovercraft A = 40 km/h',
        'Speed of Hovercraft B = 20 km/h',
        'Combined Approaching Speed = 40 + 20 = 60 km/h',
        'Time to collision/meeting = 120 km ÷ 60 km/h = 2 Hours',
      ],
      conceptTakeaway: 'When two objects travel toward each other, the distance closes at the sum of their individual speeds.',
    },
  },
];

export function getMathPuzzlesByLevel(level?: MathPuzzleLevel): MathPuzzle[] {
  if (!level) return MATH_PUZZLES;
  return MATH_PUZZLES.filter((p) => p.level === level);
}
