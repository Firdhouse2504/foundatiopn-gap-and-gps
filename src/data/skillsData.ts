import { Skill, Question, LearningLesson, Student, TeacherLearnerSummary, SubjectType } from '../types';

export const MATH_SKILLS: Skill[] = [
  {
    id: 'num-rec',
    name: 'Number Recognition',
    shortDescription: 'Identify numbers from 1 to 100',
    order: 1,
    prerequisiteId: null,
    subject: 'Foundational Numeracy',
    subjectType: 'MATH',
    level: 'Basic',
    levelCategory: 'Level 1: Basic Foundations',
    icon: 'pin',
    estimatedMinutes: 4,
    targetConcept: 'Recognizing digits and double-digit numerals',
  },
  {
    id: 'counting',
    name: 'Counting & Sequences',
    shortDescription: 'Count objects forward, backward & skip count',
    order: 2,
    prerequisiteId: 'num-rec',
    subject: 'Foundational Numeracy',
    subjectType: 'MATH',
    level: 'Basic',
    levelCategory: 'Level 1: Basic Foundations',
    icon: 'counter_1',
    estimatedMinutes: 5,
    targetConcept: 'One-to-one correspondence and sequential counting',
  },
  {
    id: 'num-comp',
    name: 'Number Comparison',
    shortDescription: 'Compare greater than, less than & equal',
    order: 3,
    prerequisiteId: 'counting',
    subject: 'Foundational Numeracy',
    subjectType: 'MATH',
    level: 'Basic',
    levelCategory: 'Level 1: Basic Foundations',
    icon: 'compare_arrows',
    estimatedMinutes: 5,
    targetConcept: 'Comparing magnitudes and quantity comparison',
  },
  {
    id: 'place-val',
    name: 'Place Value (Tens & Ones)',
    shortDescription: 'Tens and Ones with building blocks',
    order: 4,
    prerequisiteId: 'num-comp',
    subject: 'Foundational Numeracy',
    subjectType: 'MATH',
    level: 'Intermediate',
    levelCategory: 'Level 2: Intermediate Math',
    icon: 'category',
    estimatedMinutes: 5,
    targetConcept: 'Decomposing 2-digit numbers into Tens and Ones',
  },
  {
    id: 'addition',
    name: '2-Digit Addition',
    shortDescription: 'Combining 2-digit numbers with carrying',
    order: 5,
    prerequisiteId: 'place-val',
    subject: 'Foundational Numeracy',
    subjectType: 'MATH',
    level: 'Intermediate',
    levelCategory: 'Level 2: Intermediate Math',
    icon: 'add_circle',
    estimatedMinutes: 6,
    targetConcept: 'Column addition with regrouping',
  },
  {
    id: 'subtraction',
    name: '2-Digit Subtraction',
    shortDescription: 'Borrowing and taking away numbers',
    order: 6,
    prerequisiteId: 'addition',
    subject: 'Foundational Numeracy',
    subjectType: 'MATH',
    level: 'Intermediate',
    levelCategory: 'Level 2: Intermediate Math',
    icon: 'remove_circle',
    estimatedMinutes: 6,
    targetConcept: 'Subtraction with regrouping/borrowing',
  },
  {
    id: 'multiplication',
    name: 'Multiplication & Arrays',
    shortDescription: 'Repeated addition and skip counting tables',
    order: 7,
    prerequisiteId: 'addition',
    subject: 'Foundational Numeracy',
    subjectType: 'MATH',
    level: 'Advance',
    levelCategory: 'Level 3: Advance Math',
    icon: 'close',
    estimatedMinutes: 8,
    targetConcept: 'Equal groups and arrays',
  },
  {
    id: 'division',
    name: 'Division & Fair Sharing',
    shortDescription: 'Fair sharing and equal distribution',
    order: 8,
    prerequisiteId: 'multiplication',
    subject: 'Foundational Numeracy',
    subjectType: 'MATH',
    level: 'Advance',
    levelCategory: 'Level 3: Advance Math',
    icon: 'pie_chart',
    estimatedMinutes: 8,
    targetConcept: 'Partitioning and inverse multiplication',
  },
];

// Structured English Grammar Curriculum from Basic to Advance Level
export const ENGLISH_SKILLS: Skill[] = [
  // LEVEL 1: BASIC GRAMMAR
  {
    id: 'nouns-pronouns',
    name: 'Nouns & Pronouns',
    shortDescription: 'Naming words (Person, Place, Animal, Thing) & He/She/It/They',
    order: 1,
    prerequisiteId: null,
    subject: 'English Grammar',
    subjectType: 'ENGLISH',
    level: 'Basic',
    levelCategory: 'Level 1: Basic Grammar',
    icon: 'group',
    estimatedMinutes: 5,
    targetConcept: 'Identifying naming words and replacing them with personal pronouns',
  },
  {
    id: 'articles-plurals',
    name: 'Articles & Plural Nouns',
    shortDescription: 'Using A, An, The & turning One to Many with -s and -es',
    order: 2,
    prerequisiteId: 'nouns-pronouns',
    subject: 'English Grammar',
    subjectType: 'ENGLISH',
    level: 'Basic',
    levelCategory: 'Level 1: Basic Grammar',
    icon: 'auto_stories',
    estimatedMinutes: 5,
    targetConcept: 'Applying indefinite/definite articles (a, an, the) and singular/plural rules (-s, -es)',
  },
  {
    id: 'adjectives',
    name: 'Describing Words (Adjectives)',
    shortDescription: 'Words describing color, size, shape, number & feelings',
    order: 3,
    prerequisiteId: 'articles-plurals',
    subject: 'English Grammar',
    subjectType: 'ENGLISH',
    level: 'Basic',
    levelCategory: 'Level 1: Basic Grammar',
    icon: 'palette',
    estimatedMinutes: 5,
    targetConcept: 'Using adjectives to modify and enrich nouns with sensory details',
  },

  // LEVEL 2: INTERMEDIATE GRAMMAR
  {
    id: 'verbs-tenses',
    name: 'Action Verbs & Tenses',
    shortDescription: 'Past (-ed), Present (-ing), Future & Helping Verbs (is/am/are)',
    order: 4,
    prerequisiteId: 'adjectives',
    subject: 'English Grammar',
    subjectType: 'ENGLISH',
    level: 'Intermediate',
    levelCategory: 'Level 2: Intermediate Grammar',
    icon: 'directions_run',
    estimatedMinutes: 6,
    targetConcept: 'Past tense -ed suffix rule, continuous -ing, and time-verb agreements',
  },
  {
    id: 'prepositions',
    name: 'Prepositions of Place & Time',
    shortDescription: 'Location & direction: in, on, under, behind, between, at, before',
    order: 5,
    prerequisiteId: 'verbs-tenses',
    subject: 'English Grammar',
    subjectType: 'ENGLISH',
    level: 'Intermediate',
    levelCategory: 'Level 2: Intermediate Grammar',
    icon: 'explore',
    estimatedMinutes: 5,
    targetConcept: 'Positioning nouns in space and time using prepositions',
  },
  {
    id: 'sentence-building',
    name: 'Sentence Construction',
    shortDescription: 'Subject + Verb + Object with Capitalization & Full Stops',
    order: 6,
    prerequisiteId: 'prepositions',
    subject: 'English Grammar',
    subjectType: 'ENGLISH',
    level: 'Intermediate',
    levelCategory: 'Level 2: Intermediate Grammar',
    icon: 'format_align_left',
    estimatedMinutes: 6,
    targetConcept: 'Building complete sentences with subject-verb-object syntax and punctuation',
  },

  // LEVEL 3: ADVANCE GRAMMAR
  {
    id: 'conjunctions',
    name: 'Conjunctions & Connectors',
    shortDescription: 'Joining ideas and sentences with and, but, because, so, or',
    order: 7,
    prerequisiteId: 'sentence-building',
    subject: 'English Grammar',
    subjectType: 'ENGLISH',
    level: 'Advance',
    levelCategory: 'Level 3: Advance Grammar',
    icon: 'cable',
    estimatedMinutes: 7,
    targetConcept: 'Compound sentence formation and logical sentence connectors',
  },
  {
    id: 'adverbs-comparison',
    name: 'Adverbs & Degrees of Comparison',
    shortDescription: 'How actions happen (quickly, softly) & Fast, Faster, Fastest',
    order: 8,
    prerequisiteId: 'conjunctions',
    subject: 'English Grammar',
    subjectType: 'ENGLISH',
    level: 'Advance',
    levelCategory: 'Level 3: Advance Grammar',
    icon: 'speed',
    estimatedMinutes: 7,
    targetConcept: 'Modifying verbs with -ly adverbs and using comparative/superlative adjectives',
  },
  {
    id: 'punctuation-dialogue',
    name: 'Advanced Punctuation & Speech',
    shortDescription: 'Commas, question marks, apostrophes & quotation marks',
    order: 9,
    prerequisiteId: 'adverbs-comparison',
    subject: 'English Grammar',
    subjectType: 'ENGLISH',
    level: 'Advance',
    levelCategory: 'Level 3: Advance Grammar',
    icon: 'format_quote',
    estimatedMinutes: 8,
    targetConcept: 'Direct dialogue formatting, possessive apostrophes, and clause commas',
  },
];

export const FOUNDATIONAL_SKILLS: Skill[] = [...MATH_SKILLS, ...ENGLISH_SKILLS];

export const getSkillsForSubject = (subject: SubjectType): Skill[] => {
  return subject === 'ENGLISH' ? ENGLISH_SKILLS : MATH_SKILLS;
};

// Initial Diagnostic Questions for Math & English
export const MATH_DIAGNOSTIC_QUESTIONS: Question[] = [
  {
    id: 'diag-1',
    skillId: 'num-rec',
    subjectType: 'MATH',
    prompt: 'Which number is thirty-six?',
    subPrompt: 'Tap the matching number below',
    questionType: 'MULTIPLE_CHOICE',
    options: [
      { id: '1a', label: '63', value: '63' },
      { id: '1b', label: '36', value: '36' },
      { id: '1c', label: '306', value: '306' },
      { id: '1d', label: '60', value: '60' },
    ],
    correctAnswer: '36',
    hint: 'Thirty has a 3 in front, and six comes right after.',
    remediationExplanation: {
      title: 'Number Recognition',
      breakdown: 'Thirty-six has 3 in the tens place and 6 in the ones place.',
      stepByStep: ['Look at the first word: Thirty -> 3', 'Look at the second word: Six -> 6', 'Combine them: 36'],
      simplerExample: 'Twenty-four is written as 24.',
    },
    difficulty: 'easy',
  },
  {
    id: 'diag-2',
    skillId: 'counting',
    subjectType: 'MATH',
    prompt: 'What comes next in the pattern? 10, 20, 30, 40, ___',
    subPrompt: 'Count by tens!',
    questionType: 'MULTIPLE_CHOICE',
    options: [
      { id: '2a', label: '45', value: '45' },
      { id: '2b', label: '50', value: '50' },
      { id: '2c', label: '60', value: '60' },
      { id: '2d', label: '100', value: '100' },
    ],
    correctAnswer: '50',
    hint: 'Add 10 more to 40.',
    remediationExplanation: {
      title: 'Skip Counting by 10s',
      breakdown: 'Each step adds one ten (10). 40 + 10 = 50.',
      stepByStep: ['10, 20, 30, 40...', '4 tens + 1 ten = 5 tens', '5 tens = 50'],
      simplerExample: '10, 20, 30...',
    },
    difficulty: 'easy',
  },
  {
    id: 'diag-3',
    skillId: 'place-val',
    subjectType: 'MATH',
    prompt: 'How many are there in total?',
    subPrompt: 'Count the 4 blue towers of 10 and 2 yellow single blocks.',
    questionType: 'MULTIPLE_CHOICE',
    tensCount: 4,
    onesCount: 2,
    options: [
      { id: '3a', label: '32', value: '32' },
      { id: '3b', label: '42', value: '42' },
      { id: '3c', label: '24', value: '24' },
      { id: '3d', label: '40', value: '40' },
    ],
    correctAnswer: '42',
    hint: 'Count the tall blue towers first: 10, 20, 30, 40. Then add the 2 yellow blocks: 41, 42!',
    remediationExplanation: {
      title: 'Understanding Tens & Ones',
      breakdown: 'Each blue tower is 10. 4 towers = 40. The 2 yellow blocks = 2. Total = 40 + 2 = 42.',
      stepByStep: [
        'Count towers: 4 Tens = 40',
        'Count single blocks: 2 Ones = 2',
        'Add together: 40 + 2 = 42',
      ],
      simplerExample: '3 towers of 10 and 1 single block = 31.',
    },
    difficulty: 'medium',
  },
];

export const ENGLISH_DIAGNOSTIC_QUESTIONS: Question[] = [
  {
    id: 'diag-eng-1',
    skillId: 'nouns-pronouns',
    subjectType: 'ENGLISH',
    prompt: 'Which word in the sentence is a Noun (naming word)?',
    subPrompt: '"The playful puppy chased a ball."',
    questionType: 'MULTIPLE_CHOICE',
    options: [
      { id: 'e1a', label: 'puppy', value: 'puppy' },
      { id: 'e1b', label: 'playful', value: 'playful' },
      { id: 'e1c', label: 'chased', value: 'chased' },
      { id: 'e1d', label: 'quickly', value: 'quickly' },
    ],
    correctAnswer: 'puppy',
    hint: 'A noun is a Person, Place, Animal, or Thing. "Puppy" is a cute animal!',
    remediationExplanation: {
      title: 'Nouns are Naming Words',
      breakdown: 'Nouns name things we can see or touch, like animals (puppy), people (teacher), and toys (ball).',
      stepByStep: ['Look for the animal in the sentence: puppy', '"Playful" describes it, "chased" is the action', 'Puppy is the noun!'],
      simplerExample: 'Cat, doctor, park, and pencil are all nouns.',
    },
    difficulty: 'easy',
  },
  {
    id: 'diag-eng-2',
    skillId: 'nouns-pronouns',
    subjectType: 'ENGLISH',
    prompt: 'Which pronoun correctly replaces "Aanya" in this sentence?',
    subPrompt: '"Aanya loves painting. ___ painted a sunrise."',
    questionType: 'MULTIPLE_CHOICE',
    options: [
      { id: 'e2a', label: 'He', value: 'He' },
      { id: 'e2b', label: 'She', value: 'She' },
      { id: 'e2c', label: 'They', value: 'They' },
      { id: 'e2d', label: 'It', value: 'It' },
    ],
    correctAnswer: 'She',
    hint: 'Aanya is a girl (female noun), so we use "She".',
    remediationExplanation: {
      title: 'Pronouns for Girls & Boys',
      breakdown: 'Use "He" for one boy, and "She" for one girl.',
      stepByStep: ['Aanya is one girl.', 'The matching pronoun for a female is "She".', 'Sentence: She painted a sunrise.'],
      simplerExample: 'Rahul is playing -> He is playing.',
    },
    difficulty: 'easy',
  },
  {
    id: 'diag-eng-3',
    skillId: 'verbs-tenses',
    subjectType: 'ENGLISH',
    prompt: 'Which word correctly completes the past action?',
    subPrompt: '"Yesterday, Rahul ___ his bicycle to the park."',
    questionType: 'MULTIPLE_CHOICE',
    options: [
      { id: 'e3a', label: 'rides', value: 'rides' },
      { id: 'e3b', label: 'rode', value: 'rode' },
      { id: 'e3c', label: 'riding', value: 'riding' },
      { id: 'e3d', label: 'will ride', value: 'will ride' },
    ],
    correctAnswer: 'rode',
    hint: '"Yesterday" means the action already happened in the past.',
    remediationExplanation: {
      title: 'Action Verbs in the Past',
      breakdown: 'When an action happened yesterday, we use the past tense form of the verb.',
      stepByStep: [
        'Notice the time clue: "Yesterday" = Past.',
        'Present: ride / rides',
        'Past form: rode',
      ],
      simplerExample: 'Today I walk -> Yesterday I walked.',
    },
    difficulty: 'medium',
  },
];

export const INITIAL_DIAGNOSTIC_QUESTIONS = MATH_DIAGNOSTIC_QUESTIONS;

// Comprehensive Rich Lesson Content with Animated Video Stories & Catchy Music Songs
export const LESSON_CONTENT_MAP: Record<string, LearningLesson> = {
  // ==========================================
  // MATH LESSONS
  // ==========================================
  'place-val': {
    skillId: 'place-val',
    subjectType: 'MATH',
    title: 'Place Value (Tens & Ones)',
    subtitle: 'Learn how numbers are built with towers of 10 and single unit blocks!',
    duration: '5 min',
    level: 'Intermediate',
    watch: {
      videoTitle: 'The Story of the Number Tower Builders',
      duration: '2:15',
      storyType: 'Animated Concept Adventure',
      transcript:
        'Welcome to the Number Kingdom! When builder Robo-GPS has single blocks, counting them one-by-one is slow. But when he snaps 10 blocks together, they form a tall blue Tower of Ten! 4 Towers make forty, plus 2 yellow single units makes forty-two!',
      keyTakeaway: '10 single Ones make 1 Ten tower. 4 Tens + 2 Ones = 42.',
      storyScenes: [
        {
          sceneNumber: 1,
          title: 'Scene 1: The Loose Blocks Problem',
          narrative: 'Robo-GPS has 42 loose yellow blocks scattered everywhere. Counting one by one is taking all day!',
          characterName: 'Robo-GPS',
          characterDialogue: 'Beep boop! There must be a faster way to group these blocks!',
          visualTheme: 'lab',
          animatedItems: [
            { id: '1', label: 'Loose Blocks', category: 'Ones', icon: 'apps', color: 'bg-amber-500' },
            { id: '2', label: 'Snap Machine', category: 'Converter', icon: 'build', color: 'bg-blue-600' },
          ],
          workingExample: {
            type: 'counter',
            title: 'Place Value Block Snapper',
            instruction: 'Tap a number to see how many Tens towers and Ones units it needs!',
            interactiveItems: [
              { id: 'pv1', label: 'Number 42', subLabel: '4 Tens + 2 Ones', resultText: '42 = 4 blue towers of 10 (40) + 2 yellow single units (2)!', badgeColor: 'bg-blue-600', icon: 'view_column' },
              { id: 'pv2', label: 'Number 35', subLabel: '3 Tens + 5 Ones', resultText: '35 = 3 blue towers of 10 (30) + 5 yellow single units (5)!', badgeColor: 'bg-indigo-600', icon: 'view_column' },
              { id: 'pv3', label: 'Number 60', subLabel: '6 Tens + 0 Ones', resultText: '60 = Exactly 6 blue towers of 10 with zero loose ones!', badgeColor: 'bg-emerald-600', icon: 'view_column' },
              { id: 'pv4', label: 'Number 18', subLabel: '1 Ten + 8 Ones', resultText: '18 = 1 blue tower of 10 + 8 yellow single units!', badgeColor: 'bg-amber-500', icon: 'view_column' },
            ],
          },
        },
        {
          sceneNumber: 2,
          title: 'Scene 2: Snapping Towers of Ten',
          narrative: 'Robo puts 10 blocks in the builder machine. Clack! It creates 1 tall blue Tower of Ten!',
          characterName: 'Robo-GPS',
          characterDialogue: 'Ten single ones snapped into ONE tall Ten rod!',
          visualTheme: 'lab',
          animatedItems: [
            { id: '3', label: '4 Towers of 10 (40)', category: 'Tens', icon: 'view_column', color: 'bg-blue-600' },
            { id: '4', label: '2 Single Blocks (2)', category: 'Ones', icon: 'square', color: 'bg-amber-400' },
          ],
          interactiveQuestion: {
            prompt: 'How many tens are in 42?',
            options: ['4 Tens', '2 Tens', '42 Tens'],
            correct: '4 Tens',
            feedback: '4 towers of 10 equals 40!',
          },
        },
        {
          sceneNumber: 3,
          title: 'Scene 3: The Golden Total',
          narrative: '4 Tens (40) + 2 Ones (2) = 42! Now the castle wall is completed instantly!',
          characterName: 'Robo-GPS',
          characterDialogue: '4 Tens and 2 Ones make 42! Place value unlocked!',
          visualTheme: 'castle',
          animatedItems: [
            { id: '5', label: 'Grand Castle Wall', category: 'Completed 42', icon: 'castle', color: 'bg-emerald-600' },
          ],
        },
      ],
    },
    listen: {
      audioTitle: 'The Tens & Ones Beatbox Song',
      songGenre: 'Upbeat Electronic Synth Beat',
      tempoBpm: 115,
      catchyChorus: 'Ten ones make a Ten! Stack them up tall! Count by tens: ten, twenty, thirty, forty, all!',
      verses: [
        {
          id: 1,
          label: 'Verse 1: Single Units',
          lyrics: [
            'One, two, three, four, counting on the floor,',
            'Five, six, seven, eight, nine and one more!',
            'When you get to ten, snap them in a line,',
            'Now you have a Ten rod looking mighty fine!',
          ],
        },
        {
          id: 2,
          label: 'Verse 2: Four Tens & Two Ones',
          lyrics: [
            'Four tall rods stand side by side,',
            'Ten, twenty, thirty, forty wide!',
            'Add two yellow units right on through,',
            'Forty plus two gives you forty-two!',
          ],
        },
      ],
      audioScript:
        'Ten ones make a ten! Stack them up tall! 4 tens is forty, count them all: 10, 20, 30, 40! Add two more ones, and we have forty-two!',
    },
    explore: {
      number: 42,
      tens: 4,
      ones: 2,
      explanation: '42 = 4 Tens (40) + 2 Ones (2). Look at the 4 blue rods and 2 yellow unit blocks below!',
    },
    interactiveExample: {
      targetNumber: 34,
      initialTens: 1,
      initialOnes: 2,
      instruction: 'Tap the +10 and +1 buttons to build exactly 34 (3 Tens and 4 Ones)!',
    },
  },

  // ==========================================
  // ENGLISH EXERCISE 1: Nouns & Pronouns
  // ==========================================
  'nouns-pronouns': {
    skillId: 'nouns-pronouns',
    subjectType: 'ENGLISH',
    title: 'Nouns & Pronouns (Naming Words)',
    subtitle: 'Discover the Kingdom of Nouns and the magic cape of Pronouns!',
    duration: '5 min',
    level: 'Basic',
    watch: {
      videoTitle: 'The Kingdom of Naming Words with King Leo',
      duration: '2:20',
      storyType: 'Animated Grammar Story',
      transcript:
        'In the magical Grammar Kingdom, King Leo gives special badges to everything! Every Person (teacher, doctor), Place (park, school), Animal (lion, puppy), and Thing (pencil, book) is called a NOUN! When we talk about them again, we can use magic Pronoun capes like He, She, It, and They!',
      keyTakeaway: 'A Noun names a Person, Place, Animal, or Thing. Pronouns (He/She/It/They) replace nouns to avoid repetition.',
      storyScenes: [
        {
          sceneNumber: 1,
          title: 'Scene 1: The 4 Gates of Noun Kingdom',
          narrative: 'King Leo stands in front of 4 sparkling castle gates: People, Places, Animals, and Things!',
          characterName: 'King Leo',
          characterDialogue: 'Welcome! Look around you—everything you can see and touch has a name!',
          visualTheme: 'castle',
          animatedItems: [
            { id: '1', label: 'Doctor / Teacher', category: 'Person', icon: 'person', color: 'bg-indigo-600' },
            { id: '2', label: 'Sunny School', category: 'Place', icon: 'school', color: 'bg-blue-500' },
            { id: '3', label: 'Playful Puppy', category: 'Animal', icon: 'pets', color: 'bg-amber-500' },
            { id: '4', label: 'Magic Book', category: 'Thing', icon: 'menu_book', color: 'bg-emerald-600' },
          ],
          workingExample: {
            type: 'transformer',
            title: 'The 4 Noun Gates Sorter',
            instruction: 'Tap any example word to see which Castle Gate it belongs to!',
            interactiveItems: [
              { id: 'n1', label: 'Doctor / Teacher', subLabel: 'Noun Type: Person', resultText: 'A Person noun names someone who helps or teaches (Doctor, Priya, Teacher)!', badgeColor: 'bg-indigo-600', icon: 'person' },
              { id: 'n2', label: 'Park / Taj Mahal', subLabel: 'Noun Type: Place', resultText: 'A Place noun names a location where we visit, play, or learn (School, Park, City)!', badgeColor: 'bg-blue-500', icon: 'location_on' },
              { id: 'n3', label: 'Puppy / Tiger', subLabel: 'Noun Type: Animal', resultText: 'An Animal noun names living creatures in the forest or at home (Puppy, Lion, Dolphin)!', badgeColor: 'bg-amber-500', icon: 'pets' },
              { id: 'n4', label: 'Pencil / Laptop', subLabel: 'Noun Type: Thing', resultText: 'A Thing noun names objects we hold, use, or read (Pencil, Book, Bicycle)!', badgeColor: 'bg-emerald-600', icon: 'menu_book' },
            ],
          },
          interactiveQuestion: {
            prompt: 'Which of these is a Place noun?',
            options: ['School', 'Puppy', 'Teacher'],
            correct: 'School',
            feedback: 'School is a place where you learn!',
          },
        },
        {
          sceneNumber: 2,
          title: 'Scene 2: The Magic Pronoun Capes',
          narrative: 'Saying "Priya painted a picture, and Priya smiled because Priya was happy" sounds repetitive!',
          characterName: 'Wizard Leo',
          characterDialogue: 'Put on the magic pronoun cape! Priya -> She! Rahul -> He! The book -> It!',
          visualTheme: 'castle',
          animatedItems: [
            { id: '5', label: 'He (Boy)', category: 'Pronoun', icon: 'face', color: 'bg-sky-500' },
            { id: '6', label: 'She (Girl)', category: 'Pronoun', icon: 'face_3', color: 'bg-pink-500' },
            { id: '7', label: 'It (Object)', category: 'Pronoun', icon: 'category', color: 'bg-amber-500' },
            { id: '8', label: 'They (Group)', category: 'Pronoun', icon: 'groups', color: 'bg-purple-600' },
          ],
          workingExample: {
            type: 'transformer',
            title: 'Magic Pronoun Cape Transformer',
            instruction: 'Tap a noun to see its magic Pronoun cape take over!',
            interactiveItems: [
              { id: 'p1', label: 'Rohan (Boy)', subLabel: 'Nouns ➔ Pronoun', resultText: 'Transform! "Rohan is fast" ➔ "HE is fast!"', badgeColor: 'bg-sky-500', icon: 'face' },
              { id: 'p2', label: 'Priya (Girl)', subLabel: 'Nouns ➔ Pronoun', resultText: 'Transform! "Priya reads stories" ➔ "SHE reads stories!"', badgeColor: 'bg-pink-500', icon: 'face_3' },
              { id: 'p3', label: 'Golden Clock (Thing)', subLabel: 'Nouns ➔ Pronoun', resultText: 'Transform! "The clock is ticking" ➔ "IT is ticking!"', badgeColor: 'bg-amber-500', icon: 'category' },
              { id: 'p4', label: 'Children (Group)', subLabel: 'Nouns ➔ Pronoun', resultText: 'Transform! "The children are dancing" ➔ "THEY are dancing!"', badgeColor: 'bg-purple-600', icon: 'groups' },
            ],
          },
          interactiveQuestion: {
            prompt: 'Which pronoun replaces "Aanya" in a sentence?',
            options: ['She', 'He', 'It'],
            correct: 'She',
            feedback: 'Aanya is a girl, so we use the pronoun "She"!',
          },
        },
      ],
    },
    listen: {
      audioTitle: 'The Noun & Pronoun Rhyme Time',
      songGenre: 'Upbeat Pop Nursery Rhythm',
      tempoBpm: 110,
      catchyChorus: 'Person, Place, or Thing is a Noun! Jump up high and spin around! Replace with He, She, It, or They!',
      verses: [
        {
          id: 1,
          label: 'Verse 1: What is a Noun?',
          lyrics: [
            'A teacher in the classroom, a doctor in the hall,',
            'A puppy in the garden, bouncing with a ball!',
            'Person, Place, Animal, or Thing,',
            'These are all the naming words we proudly sing!',
          ],
        },
        {
          id: 2,
          label: 'Verse 2: Magic Pronoun Capes',
          lyrics: [
            'For Rahul we say He, for Priya we say She,',
            'For a table or a flower, It is what it will be!',
            'When the friends are all together playing every day,',
            'We put our hands together and we call them THEY!',
          ],
        },
      ],
      audioScript:
        'A noun is a person, place, animal, or thing! Point to a doctor, a school, or a ring! When you want to say it again in a shorter way, use pronouns like He, She, It, and They!',
    },
    explore: {
      explanation: 'Nouns name entities, and Pronouns replace them smoothly to avoid repetition.',
      englishConcept: {
        title: 'Noun Types & Matching Pronouns',
        rule: 'Person -> He/She | Animal/Thing -> It | Many -> They',
        examples: [
          { type: 'Person (Boy)', word: 'Rohan', details: 'Pronoun: He ("He plays cricket")' },
          { type: 'Person (Girl)', word: 'Meera', details: 'Pronoun: She ("She reads a book")' },
          { type: 'Place / Thing', word: 'Park / Ball', details: 'Pronoun: It ("It is green")' },
          { type: 'Group', word: 'Children', details: 'Pronoun: They ("They are laughing")' },
        ],
      },
    },
    interactiveExample: {
      instruction: 'Match the Noun to its correct Pronoun cape!',
      englishActivity: {
        task: 'Pronoun Matching',
        targetSentence: 'She reads a story book every night',
        availableWords: ['She', 'reads', 'book', 'every', 'night', 'He', 'story', 'a'],
      },
    },
  },

  // ==========================================
  // ENGLISH EXERCISE 2: Articles & Plural Nouns
  // ==========================================
  'articles-plurals': {
    skillId: 'articles-plurals',
    subjectType: 'ENGLISH',
    title: 'Articles & Plural Nouns',
    subtitle: 'Master A, An, The and turn One into Many with -s and -es!',
    duration: '5 min',
    level: 'Basic',
    watch: {
      videoTitle: 'Arthur the Article Wizard & The Plural Wand',
      duration: '2:15',
      storyType: 'Animated Grammar Adventure',
      transcript:
        'Meet Arthur the Article Wizard! Whenever Arthur sees a single noun starting with a vowel sound (A, E, I, O, U), he casts "AN" — An Apple, An Elephant, An Umbrella! For consonant sounds, he uses "A" — A Book, A Cat, A Tiger! And when pointing to one special thing, he says "THE" — The Sun, The Moon! Wave the Plural Wand, add "-s" or "-es", and one cat becomes two cats, one box becomes three boxes!',
      keyTakeaway: 'Use "An" before vowel sounds (a, e, i, o, u), "A" before consonant sounds, and add "-s/-es" for plural (many).',
      storyScenes: [
        {
          sceneNumber: 1,
          title: 'Scene 1: The Vowel Sound Garden (A vs An vs The)',
          narrative: 'Arthur meets an Apple and an Elephant! Since their names begin with vowel sounds, we use AN!',
          characterName: 'Arthur Wizard',
          characterDialogue: 'Vowel sounds love AN! An apple, an owl, an umbrella!',
          visualTheme: 'castle',
          animatedItems: [
            { id: '1', label: 'An Apple', category: 'Vowel Sound (a)', icon: 'nutrition', color: 'bg-red-500' },
            { id: '2', label: 'An Elephant', category: 'Vowel Sound (e)', icon: 'pets', color: 'bg-indigo-500' },
            { id: '3', label: 'A Tiger', category: 'Consonant Sound (t)', icon: 'cruelty_free', color: 'bg-amber-500' },
          ],
          workingExample: {
            type: 'vowel_magnet',
            title: 'The Article Vowel Magnet',
            instruction: 'Tap words to see whether A, An, or The attaches to them!',
            interactiveItems: [
              { id: 'art1', label: 'Apple (starts with A)', subLabel: 'Vowel Sound', resultText: 'AN Apple! Starts with vowel sound /æ/, so we use AN!', badgeColor: 'bg-red-500', icon: 'nutrition' },
              { id: 'art2', label: 'Elephant (starts with E)', subLabel: 'Vowel Sound', resultText: 'AN Elephant! Starts with vowel sound /e/, so we use AN!', badgeColor: 'bg-indigo-500', icon: 'pets' },
              { id: 'art3', label: 'Book (starts with B)', subLabel: 'Consonant Sound', resultText: 'A Book! Starts with consonant sound /b/, so we use A!', badgeColor: 'bg-emerald-600', icon: 'menu_book' },
              { id: 'art4', label: 'Sun (Unique in sky)', subLabel: 'Definite Noun', resultText: 'THE Sun! Only one in our solar system, so we use THE!', badgeColor: 'bg-amber-400', icon: 'wb_sunny' },
            ],
          },
          interactiveQuestion: {
            prompt: 'Which article goes with "umbrella"?',
            options: ['An', 'A', 'The'],
            correct: 'An',
            feedback: 'Umbrella starts with the vowel sound "u", so we say "An umbrella"!',
          },
        },
        {
          sceneNumber: 2,
          title: 'Scene 2: The Plural Wand (-s & -es)',
          narrative: 'Arthur waves the Plural Wand! Adding -s or -es multiplies nouns from One into Many.',
          characterName: 'Arthur Wizard',
          characterDialogue: 'One box becomes three boxes! One star becomes five stars!',
          visualTheme: 'nature',
          animatedItems: [
            { id: '4', label: 'One Box ➔ Boxes', category: 'Plural (-es)', icon: 'inventory_2', color: 'bg-emerald-600' },
            { id: '5', label: 'One Star ➔ Stars', category: 'Plural (-s)', icon: 'star', color: 'bg-yellow-500' },
          ],
          workingExample: {
            type: 'transformer',
            title: 'Plural Wand (-s & -es Multiplier)',
            instruction: 'Tap single items to wave the wand and see their plural form!',
            interactiveItems: [
              { id: 'pl1', label: '1 Star ➔ Stars', subLabel: 'Add -s', resultText: '1 Star ➔ 5 Stars! Add "-s" for standard plural nouns.', badgeColor: 'bg-amber-400', icon: 'star' },
              { id: 'pl2', label: '1 Box ➔ Boxes', subLabel: 'Add -es (ends in -x)', resultText: '1 Box ➔ 3 Boxes! Words ending in -x, -s, -sh, -ch take "-es"!', badgeColor: 'bg-emerald-600', icon: 'inventory_2' },
              { id: 'pl3', label: '1 Bus ➔ Buses', subLabel: 'Add -es (ends in -s)', resultText: '1 Bus ➔ 2 Buses! Ends in -s, so we attach "-es"!', badgeColor: 'bg-blue-600', icon: 'directions_bus' },
              { id: 'pl4', label: '1 Cat ➔ Cats', subLabel: 'Add -s', resultText: '1 Cat ➔ 4 Cats! Add "-s" to show many friendly felines!', badgeColor: 'bg-pink-500', icon: 'pets' },
            ],
          },
        },
      ],
    },
    listen: {
      audioTitle: 'The A, An, The & Plural Party Beat',
      songGenre: 'Catchy Rhythm & Rhyme Pop',
      tempoBpm: 115,
      catchyChorus: 'A for consonants, AN for vowel sounds! Add an S or ES when more than one is found!',
      verses: [
        {
          id: 1,
          label: 'Verse 1: A vs. An Rules',
          lyrics: [
            'An apple in the tree, an owl in the night,',
            'Vowel sounds A-E-I-O-U make the AN shine bright!',
            'A puppy in the yard, a book on the stand,',
            'Consonants take letter A across the magical land!',
          ],
        },
        {
          id: 2,
          label: 'Verse 2: One to Many Plurals',
          lyrics: [
            'One shiny star turns to five shiny stars,',
            'One zooming bus turns to three zooming buses afar!',
            'Singular is one, but plural is a crowd,',
            'Add an -S or -ES and sing it right out loud!',
          ],
        },
      ],
      audioScript:
        'A book, A cat, A dog! An apple, An egg, An owl! One tree becomes two trees! One watch becomes three watches! Sing and remember the rules!',
    },
    explore: {
      explanation: 'Articles (a, an, the) specify nouns. Singular means one, plural means more than one.',
      englishConcept: {
        title: 'Articles (A / An / The) & Plural Nouns (-s / -es)',
        rule: 'Use "A" before consonants (a book, a cat). Use "An" before vowel sounds (an apple, an eagle, an umbrella). Add -s or -es for plural (one box -> two boxes).',
        examples: [
          { type: 'Article "An" (Vowels)', word: 'an apple, an egg, an owl, an umbrella', details: 'Used before vowel sounds: a, e, i, o, u' },
          { type: 'Article "A" (Consonants)', word: 'a lion, a mango, a book, a pencil', details: 'Used before consonant sounds' },
          { type: 'Definite "The"', word: 'the Sun, the Moon, the Himalayas', details: 'Used for specific or unique things' },
          { type: 'Plurals (-s & -es)', word: 'cats, dogs, boxes, watches, foxes', details: 'Add -es for words ending in -x, -s, -sh, -ch' },
        ],
      },
    },
    interactiveExample: {
      instruction: 'Build the sentence with correct articles and plural forms!',
      englishActivity: {
        task: 'Article & Plural Match',
        targetSentence: 'An owl saw three little mice',
        availableWords: ['An', 'owl', 'saw', 'three', 'little', 'mice', 'A', 'mouses'],
      },
    },
  },

  // ==========================================
  // ENGLISH EXERCISE 3: Describing Words (Adjectives)
  // ==========================================
  'adjectives': {
    skillId: 'adjectives',
    subjectType: 'ENGLISH',
    title: 'Describing Words (Adjectives)',
    subtitle: 'Bring nouns to life with colors, sizes, shapes, numbers & feelings!',
    duration: '5 min',
    level: 'Basic',
    watch: {
      videoTitle: 'The Magic Paintbrush of Adjectives',
      duration: '2:25',
      storyType: 'Animated Fairy Tale Story',
      transcript:
        'Without adjectives, the world is plain: just "a dog" or "an apple". But with the Magic Adjective Paintbrush, you can paint a "fluffy brown dog" and a "sweet, shiny red apple"! Adjectives tell us: What color? How big? How many? How does it feel?',
      keyTakeaway: 'Adjectives describe nouns: colors (blue), size (huge), feelings (happy), and numbers (three).',
      storyScenes: [
        {
          sceneNumber: 1,
          title: 'Scene 1: The Plain Sketch',
          narrative: 'Maya holds a plain black-and-white sketch of a house and balloon.',
          characterName: 'Maya the Artist',
          characterDialogue: 'It looks so boring! Let us add describing words to make it magical!',
          visualTheme: 'classroom',
          animatedItems: [
            { id: '1', label: 'Plain House', category: 'Noun', icon: 'home', color: 'bg-slate-500' },
            { id: '2', label: 'Plain Balloon', category: 'Noun', icon: 'circle', color: 'bg-slate-400' },
          ],
          workingExample: {
            type: 'brush',
            title: 'The Magic Adjective Paintbrush',
            instruction: 'Tap an adjective to paint the plain sketch with vivid details!',
            interactiveItems: [
              { id: 'adj1', label: 'Bright Yellow (Color)', subLabel: 'Color Adjective', resultText: 'Splash! "A Bright Yellow House" shines like the summer morning!', badgeColor: 'bg-amber-400', icon: 'palette' },
              { id: 'adj2', label: 'Giant Red (Size & Color)', subLabel: 'Size + Color', resultText: 'Pop! "A Giant Red Balloon" floats above the garden!', badgeColor: 'bg-red-500', icon: 'circle' },
              { id: 'adj3', label: 'Fluffy Brown (Texture)', subLabel: 'Texture Adjective', resultText: 'Sparkle! "A Fluffy Brown Puppy" wags its tail happily!', badgeColor: 'bg-amber-700', icon: 'pets' },
              { id: 'adj4', label: 'Sweet & Shiny (Taste)', subLabel: 'Quality Adjective', resultText: 'Yum! "A Sweet, Shiny Apple" is ready to eat!', badgeColor: 'bg-pink-500', icon: 'restaurant' },
            ],
          },
        },
        {
          sceneNumber: 2,
          title: 'Scene 2: Splashing Vibrant Colors & Sizes',
          narrative: 'Maya uses the Adjective Brush: "Bright Yellow House" and "Huge Red Balloon" appear with sparkling fireworks!',
          characterName: 'Maya the Artist',
          characterDialogue: 'Yellow, Huge, Fluffy, Sweet—Adjectives make everything vivid!',
          visualTheme: 'classroom',
          animatedItems: [
            { id: '3', label: 'Bright Yellow (Color)', category: 'Adjective', icon: 'palette', color: 'bg-amber-400' },
            { id: '4', label: 'Huge / Tiny (Size)', category: 'Adjective', icon: 'straighten', color: 'bg-indigo-500' },
            { id: '5', label: 'Happy (Feeling)', category: 'Adjective', icon: 'mood', color: 'bg-emerald-500' },
          ],
          interactiveQuestion: {
            prompt: 'In the phrase "three fluffy cats", which word is an adjective for texture?',
            options: ['Fluffy', 'Cats', 'Three'],
            correct: 'Fluffy',
            feedback: '"Fluffy" describes how the cats feel to touch!',
          },
        },
      ],
    },
    listen: {
      audioTitle: 'The Rainbow Adjective Parade Song',
      songGenre: 'Cheerful Folk Sing-Along',
      tempoBpm: 108,
      catchyChorus: 'Colors, shapes, and feelings too! Adjectives paint the world for you!',
      verses: [
        {
          id: 1,
          label: 'Verse 1: Painting the Nouns',
          lyrics: [
            'Red balloon flying high in the blue sky,',
            'Tiny little butterfly fluttering right on by!',
            'Sweet cold ice-cream melting in the sun,',
            'Adjectives make describing things so much fun!',
          ],
        },
      ],
      audioScript:
        'A big red ball, a tiny green frog, a happy friendly puppy, and a giant wooden log! Describing words tell us what kind, how many, or what color!',
    },
    explore: {
      explanation: 'Adjectives modify nouns to tell what kind, which one, how many, or what color.',
      englishConcept: {
        title: 'Adjective Categories',
        rule: 'Adjective + Noun = Clearer Picture',
        examples: [
          { type: 'Color', word: 'Red, Blue, Golden', details: 'The red car zoomed away.' },
          { type: 'Size & Shape', word: 'Big, Tiny, Round', details: 'A giant elephant walked by.' },
          { type: 'Emotion / Quality', word: 'Happy, Brave, Sweet', details: 'The brave knight won.' },
        ],
      },
    },
    interactiveExample: {
      instruction: 'Build a sentence with colorful describing words!',
      englishActivity: {
        task: 'Describing Sandbox',
        targetSentence: 'The happy girl has a shiny red balloon',
        availableWords: ['happy', 'shiny', 'The', 'girl', 'has', 'a', 'balloon', 'red'],
      },
    },
  },

  // ==========================================
  // ENGLISH EXERCISE 4: Action Verbs & Tenses
  // ==========================================
  'verbs-tenses': {
    skillId: 'verbs-tenses',
    subjectType: 'ENGLISH',
    title: 'Action Verbs & Tenses',
    subtitle: 'Learn how action words travel in time (Past vs. Present)!',
    duration: '6 min',
    level: 'Intermediate',
    watch: {
      videoTitle: 'The Time Machine of Action Verbs with Robo GPS',
      duration: '2:30',
      storyType: 'Sci-Fi Time Travel Adventure',
      transcript:
        'Actions are words that show what someone is doing, like jump, play, or cook! When you do it today, we say "I play football". But when it already happened yesterday, we add "-ed" to turn it into the past: "Yesterday, I played football!"',
      keyTakeaway: 'Add "-ed" to most action verbs to show they happened in the past (e.g. play -> played).',
      storyScenes: [
        {
          sceneNumber: 1,
          title: 'Scene 1: Boarding the Verb Time Machine',
          narrative: 'Robo-GPS powers on the Time Machine. On the left is TODAY (Present), on the right is YESTERDAY (Past)!',
          characterName: 'Robo-GPS',
          characterDialogue: 'Set coordinates for Yesterday! Watch how verbs change their boots with -ED!',
          visualTheme: 'space',
          animatedItems: [
            { id: '1', label: 'Today: Jump', category: 'Present Tense', icon: 'directions_run', color: 'bg-indigo-600' },
            { id: '2', label: 'Yesterday: Jumped', category: 'Past Tense (-ed)', icon: 'history', color: 'bg-emerald-500' },
          ],
          workingExample: {
            type: 'time_machine',
            title: 'Interactive Verb Time Machine',
            instruction: 'Switch between TODAY and YESTERDAY to see action verbs travel through time!',
            interactiveItems: [
              { id: 'v1', label: 'play ➔ played', subLabel: 'football', resultText: 'Present: "I play" ➔ Past: "Yesterday I PLAYED with -ed!"', badgeColor: 'bg-blue-600', icon: 'sports_soccer' },
              { id: 'v2', label: 'walk ➔ walked', subLabel: 'to school', resultText: 'Present: "I walk" ➔ Past: "Yesterday I WALKED with -ed!"', badgeColor: 'bg-emerald-600', icon: 'hiking' },
              { id: 'v3', label: 'cook ➔ cooked', subLabel: 'tasty food', resultText: 'Present: "Chef cooks" ➔ Past: "Yesterday Chef COOKED with -ed!"', badgeColor: 'bg-amber-500', icon: 'restaurant' },
              { id: 'v4', label: 'jump ➔ jumped', subLabel: 'over fence', resultText: 'Present: "Puppy jumps" ➔ Past: "Yesterday Puppy JUMPED with -ed!"', badgeColor: 'bg-purple-600', icon: 'directions_run' },
            ],
          },
        },
        {
          sceneNumber: 2,
          title: 'Scene 2: The -ed Suffix Sparkle',
          narrative: 'When an action finishes, the magic "-ed" badge snaps to the end of the word!',
          characterName: 'Robo-GPS',
          characterDialogue: 'Walk becomes Walked! Cook becomes Cooked! Play becomes Played!',
          visualTheme: 'space',
          animatedItems: [
            { id: '3', label: 'play + ed = played', category: 'Past Verb', icon: 'sports_soccer', color: 'bg-amber-500' },
            { id: '4', label: 'walk + ed = walked', category: 'Past Verb', icon: 'hiking', color: 'bg-teal-500' },
          ],
          interactiveQuestion: {
            prompt: 'What is the past tense of "kick"?',
            options: ['kicked', 'kicking', 'kicks'],
            correct: 'kicked',
            feedback: 'Kick + ed = Kicked!',
          },
        },
      ],
    },
    listen: {
      audioTitle: 'The Action Verb Time Machine Song',
      songGenre: 'Upbeat Rock & Roll Rhythm',
      tempoBpm: 120,
      catchyChorus: 'Jump today, jumped yesterday! Play today, played yesterday! When actions happen in the past, add E-D to make it last!',
      verses: [
        {
          id: 1,
          label: 'Verse 1: Traveling in Time',
          lyrics: [
            'Today I walk to school with pride,',
            'Yesterday I walked with my dog by my side!',
            'Today I paint a rainbow bright,',
            'Yesterday I painted through the night!',
          ],
        },
      ],
      audioScript:
        'Jump today, jumped yesterday! Play today, played yesterday! When actions happen in the past, add E-D to make it last!',
    },
    explore: {
      explanation: 'Verbs tell us what action is happening and WHEN it happened. Present: play, Past: played.',
      englishConcept: {
        title: 'Past Tense with -ed',
        rule: 'Base Verb + "ed" = Past Action',
        examples: [
          { present: 'play', past: 'played', sentence: 'Yesterday Rahul played football.' },
          { present: 'jump', past: 'jumped', sentence: 'The cat jumped onto the chair.' },
          { present: 'walk', past: 'walked', sentence: 'We walked to the library.' },
        ],
      },
    },
    interactiveExample: {
      instruction: 'Arrange the word tiles in order to form the past tense sentence!',
      englishActivity: {
        task: 'Build the Sentence',
        targetSentence: 'Yesterday Rahul played football',
        availableWords: ['football', 'played', 'Tomorrow', 'Rahul', 'Yesterday', 'plays'],
        verbPairs: [
          { base: 'play', past: 'played' },
          { base: 'jump', past: 'jumped' },
        ],
      },
    },
  },

  // ==========================================
  // ENGLISH EXERCISE 5: Prepositions
  // ==========================================
  'prepositions': {
    skillId: 'prepositions',
    subjectType: 'ENGLISH',
    title: 'Prepositions of Place & Time',
    subtitle: 'Show where objects are located: in, on, under, behind, between & at!',
    duration: '5 min',
    level: 'Intermediate',
    watch: {
      videoTitle: 'Detective Preposition’s Hide-and-Seek',
      duration: '2:15',
      storyType: 'Animated Detective Mystery',
      transcript:
        'Where did the golden key hide? Detective Preposition uses clue words to find it: "Look ON the table! Look UNDER the rug! Look BEHIND the door! Look BETWEEN the two books!" Prepositions tell us exactly WHERE or WHEN something is!',
      keyTakeaway: 'Prepositions (in, on, under, behind, between) connect a noun to its exact location or time.',
      storyScenes: [
        {
          sceneNumber: 1,
          title: 'Scene 1: The Missing Golden Key',
          narrative: 'Detective Owl looks for the key with a magnifying glass.',
          characterName: 'Detective Owl',
          characterDialogue: 'Hoot! Follow the preposition footprints: ON, IN, UNDER, and BEHIND!',
          visualTheme: 'castle',
          animatedItems: [
            { id: '1', label: 'On the Table', category: 'Position', icon: 'table_restaurant', color: 'bg-indigo-600' },
            { id: '2', label: 'Under the Chair', category: 'Position', icon: 'chair', color: 'bg-amber-600' },
            { id: '3', label: 'Behind the Curtain', category: 'Position', icon: 'curtains', color: 'bg-purple-600' },
          ],
          workingExample: {
            type: 'placement',
            title: 'Detective Owl Spatial Positioning Sandbox',
            instruction: 'Tap a preposition button to move the golden key into that exact physical spot!',
            interactiveItems: [
              { id: 'prep1', label: 'ON the Table', subLabel: 'Surface position', resultText: 'The golden key is sitting directly ON top of the table!', badgeColor: 'bg-indigo-600', icon: 'table_restaurant' },
              { id: 'prep2', label: 'UNDER the Rug', subLabel: 'Beneath position', resultText: 'Look beneath! The golden key is hidden UNDER the rug!', badgeColor: 'bg-amber-600', icon: 'chair' },
              { id: 'prep3', label: 'IN the Box', subLabel: 'Inside position', resultText: 'Open the lid! The key is safely stored IN the wooden chest!', badgeColor: 'bg-emerald-600', icon: 'inventory_2' },
              { id: 'prep4', label: 'BETWEEN the Books', subLabel: 'Middle position', resultText: 'Look in the middle! The key is sandwiched BETWEEN the two thick books!', badgeColor: 'bg-purple-600', icon: 'menu_book' },
            ],
          },
          interactiveQuestion: {
            prompt: 'Where is the apple if it is inside the basket?',
            options: ['IN the basket', 'ON the basket', 'UNDER the basket'],
            correct: 'IN the basket',
            feedback: 'When something is surrounded inside a container, we use "IN"!',
          },
        },
      ],
    },
    listen: {
      audioTitle: 'The Preposition Dance Groove',
      songGenre: 'Dance Party Beat',
      tempoBpm: 118,
      catchyChorus: 'In, on, under, by! Put your hands up to the sky! Behind, between, and through the door!',
      verses: [
        {
          id: 1,
          label: 'Verse 1: Where is the Cat?',
          lyrics: [
            'The cat is ON the mat, the fish is IN the bowl,',
            'The mouse is UNDER the rug, hiding in a hole!',
            'The ball is BETWEEN the shoes, ready for the score,',
            'Prepositions tell us WHERE, let us dance some more!',
          ],
        },
      ],
      audioScript:
        'In the box, on the table, under the tree, behind the chair! Prepositions show us position everywhere!',
    },
    explore: {
      explanation: 'Prepositions link nouns to express relationships of place, direction, and time.',
      englishConcept: {
        title: 'Common Location Prepositions',
        rule: 'Preposition + Noun Phrase (e.g., on the table)',
        examples: [
          { type: 'Position: ON', word: 'on', details: 'The book is on the desk.' },
          { type: 'Position: UNDER', word: 'under', details: 'The puppy slept under the bed.' },
          { type: 'Position: BETWEEN', word: 'between', details: 'Stand between your two friends.' },
        ],
      },
    },
    interactiveExample: {
      instruction: 'Build a sentence with the correct location preposition!',
      englishActivity: {
        task: 'Preposition Builder',
        targetSentence: 'The cat is sleeping under the table',
        availableWords: ['sleeping', 'The', 'is', 'cat', 'under', 'the', 'table', 'on'],
      },
    },
  },

  // ==========================================
  // ENGLISH EXERCISE 6: Sentence Construction
  // ==========================================
  'sentence-building': {
    skillId: 'sentence-building',
    subjectType: 'ENGLISH',
    title: 'Sentence Construction',
    subtitle: 'Build strong sentences with Subject, Action Verb, and Punctuation!',
    duration: '6 min',
    level: 'Intermediate',
    watch: {
      videoTitle: 'The 3 Golden Rules of Sentence Castle',
      duration: '2:30',
      storyType: 'Animated Kingdom Architecture',
      transcript:
        'Every good sentence needs 3 things: 1. Start with a Capital letter, 2. Have a naming word (Subject) and an action word (Verb), and 3. End with a full stop or question mark!',
      keyTakeaway: 'Capital letter + Subject + Verb + Object + Full Stop = A Complete Sentence.',
      storyScenes: [
        {
          sceneNumber: 1,
          title: 'Scene 1: The Three Sentence Bricks',
          narrative: 'Sentence Builder Sam stacks the 3 golden building blocks: Capital Start, Middle Action, and Punctuation Anchor!',
          characterName: 'Builder Sam',
          characterDialogue: 'A sentence without a verb is like a car with no wheels!',
          visualTheme: 'classroom',
          animatedItems: [
            { id: '1', label: '1. Capital Letter (The)', category: 'Start', icon: 'title', color: 'bg-indigo-600' },
            { id: '2', label: '2. Subject + Verb (birds fly)', category: 'Heart', icon: 'favorite', color: 'bg-emerald-500' },
            { id: '3', label: '3. Full Stop (.)', category: 'End', icon: 'stop_circle', color: 'bg-red-500' },
          ],
          workingExample: {
            type: 'sentence',
            title: 'Sentence Castle 3-Brick Builder',
            instruction: 'Tap each sentence piece to see the golden sentence engine start up and drive!',
            interactiveItems: [
              { id: 'sb1', label: '1. Capital Letter ("The")', subLabel: 'Engine Starter', resultText: 'Step 1: Every sentence MUST start with a strong capital letter (e.g., "The", "She")!', badgeColor: 'bg-indigo-600', icon: 'title' },
              { id: 'sb2', label: '2. Subject ("birds")', subLabel: 'Who/What', resultText: 'Step 2: Add the naming subject ("The little birds")!', badgeColor: 'bg-blue-500', icon: 'person' },
              { id: 'sb3', label: '3. Action Verb ("fly")', subLabel: 'Engine Heart', resultText: 'Step 3: Add the action verb! Without a verb ("fly"), the sentence cannot move!', badgeColor: 'bg-emerald-600', icon: 'directions_run' },
              { id: 'sb4', label: '4. Full Stop (".")', subLabel: 'Safety Brakes', resultText: 'Complete! "The little birds fly high." ➔ Finished with a full stop anchor!', badgeColor: 'bg-red-500', icon: 'stop_circle' },
            ],
          },
          interactiveQuestion: {
            prompt: 'Which of these is a complete, correct sentence?',
            options: ['The dog barks loudly.', 'the dog barks', 'Dog loudly'],
            correct: 'The dog barks loudly.',
            feedback: 'Starts with a Capital "T", has subject + verb, and ends with a full stop!',
          },
        },
      ],
    },
    listen: {
      audioTitle: 'The Sentence Builder Rock Song',
      songGenre: 'Upbeat Pop Nursery Rhythm',
      tempoBpm: 114,
      catchyChorus: 'Capital at the start, action in the heart, full stop at the end makes your sentence your best friend!',
      verses: [
        {
          id: 1,
          label: 'Verse 1: The Golden Formula',
          lyrics: [
            'Big capital letter standing tall and proud,',
            'Telling who is doing what, speaking clear and loud!',
            'Put an action in the middle, watch the sentence run,',
            'Full stop at the finish line and the sentence is done!',
          ],
        },
      ],
      audioScript:
        'Capital at the start, action in the heart, full stop at the end makes your sentence your best friend!',
    },
    explore: {
      explanation: 'Sentences express a complete thought in proper grammatical order.',
      englishConcept: {
        title: 'Subject + Verb + Object Formula',
        rule: 'Who (Subject) + Does What (Verb) + To What (Object)',
        examples: [
          { type: 'Example 1', word: 'The boy kicked the ball.', details: 'Boy (Subject) + Kicked (Verb) + Ball (Object)' },
          { type: 'Example 2', word: 'Birds fly high in the blue sky.', details: 'Birds (Subject) + Fly (Verb)' },
        ],
      },
    },
    interactiveExample: {
      instruction: 'Build a grammatically complete sentence with a capital letter and period!',
      englishActivity: {
        task: 'Sentence Builder',
        targetSentence: 'The birds fly high in the blue sky',
        availableWords: ['high', 'The', 'sky', 'fly', 'birds', 'in', 'the', 'blue'],
      },
    },
  },

  // ==========================================
  // ENGLISH EXERCISE 7: Conjunctions & Connectors
  // ==========================================
  'conjunctions': {
    skillId: 'conjunctions',
    subjectType: 'ENGLISH',
    title: 'Conjunctions & Connectors',
    subtitle: 'Connect thoughts and bridge sentences with and, but, because & so!',
    duration: '7 min',
    level: 'Advance',
    watch: {
      videoTitle: 'Captain Conjunction’s Rainbow Bridges',
      duration: '2:40',
      storyType: 'Animated Bridge Builder Adventure',
      transcript:
        'When two ideas live on separate islands, Captain Conjunction builds a rainbow bridge! Use AND to add more, BUT for opposites, BECAUSE for reasons, and SO for results!',
      keyTakeaway: 'Conjunctions (and, but, because, so) join words or sentences together seamlessly.',
      storyScenes: [
        {
          sceneNumber: 1,
          title: 'Scene 1: Bridging the Islands',
          narrative: 'Island 1 says "I stayed home" and Island 2 says "It was raining heavy". Captain Conjunction drops the BECAUSE bridge!',
          characterName: 'Captain Conjunction',
          characterDialogue: 'Connect! "I stayed home BECAUSE it was raining!" Two islands unite into one rich sentence!',
          visualTheme: 'nature',
          animatedItems: [
            { id: '1', label: 'AND (Addition)', category: 'Connector', icon: 'add', color: 'bg-blue-600' },
            { id: '2', label: 'BUT (Contrast)', category: 'Connector', icon: 'swap_horiz', color: 'bg-amber-500' },
            { id: '3', label: 'BECAUSE (Reason)', category: 'Connector', icon: 'psychology', color: 'bg-emerald-600' },
            { id: '4', label: 'SO (Result)', category: 'Connector', icon: 'trending_flat', color: 'bg-purple-600' },
          ],
          workingExample: {
            type: 'connector',
            title: 'Captain Conjunction Rainbow Bridge Sandbox',
            instruction: 'Tap any connector to watch it bridge two separate thoughts together!',
            interactiveItems: [
              { id: 'c1', label: 'BECAUSE (Reason)', subLabel: 'Why did it happen?', resultText: '"I wore my raincoat [BECAUSE] it was raining outside!" (Gives the reason)', badgeColor: 'bg-emerald-600', icon: 'psychology' },
              { id: 'c2', label: 'AND (Addition)', subLabel: 'Adds extra items', resultText: '"I like crunchy apples [AND] I like sweet mangoes!" (Adds extra items)', badgeColor: 'bg-blue-600', icon: 'add' },
              { id: 'c3', label: 'BUT (Contrast)', subLabel: 'Opposite or surprise', resultText: '"He ran very fast, [BUT] he missed the school bus!" (Shows contrast)', badgeColor: 'bg-amber-500', icon: 'swap_horiz' },
              { id: 'c4', label: 'SO (Result)', subLabel: 'What happened next?', resultText: '"She studied hard, [SO] she scored full marks on the quiz!" (Shows result)', badgeColor: 'bg-purple-600', icon: 'trending_flat' },
            ],
          },
          interactiveQuestion: {
            prompt: 'Which conjunction gives a reason?',
            options: ['Because', 'And', 'But'],
            correct: 'Because',
            feedback: '"Because" answers the question "Why?"!',
          },
        },
      ],
    },
    listen: {
      audioTitle: 'Conjunction Junction Connect Groove',
      songGenre: 'Upbeat Funk Pop Beat',
      tempoBpm: 116,
      catchyChorus: 'And, But, Because, and So! Build the bridge and watch it grow! Linking thoughts along the way!',
      verses: [
        {
          id: 1,
          label: 'Verse 1: Joining Thoughts',
          lyrics: [
            'I like apples AND I like pears,',
            'I wanted to run BUT there were stairs!',
            'I wore my coat BECAUSE it was cold,',
            'I studied hard SO I earned gold!',
          ],
        },
      ],
      audioScript:
        'And joins items together, But shows what is different, Because gives the reason why, and So tells the outcome!',
    },
    explore: {
      explanation: 'Conjunctions join clauses together into compound and complex sentences.',
      englishConcept: {
        title: 'The 4 Mighty Conjunctions',
        rule: 'Clause 1 + Conjunction + Clause 2',
        examples: [
          { type: 'AND', word: 'Addition', details: 'Rohan likes cricket AND football.' },
          { type: 'BUT', word: 'Contrast', details: 'He ran fast, BUT missed the bus.' },
          { type: 'BECAUSE', word: 'Reason', details: 'We smiled BECAUSE we won the trophy.' },
          { type: 'SO', word: 'Result', details: 'It started to rain, SO we opened the umbrella.' },
        ],
      },
    },
    interactiveExample: {
      instruction: 'Connect the two clauses with the correct conjunction!',
      englishActivity: {
        task: 'Conjunction Connector',
        targetSentence: 'We stayed inside because it was raining heavily',
        availableWords: ['because', 'We', 'stayed', 'inside', 'raining', 'it', 'was', 'heavily', 'but'],
      },
    },
  },

  // ==========================================
  // ENGLISH EXERCISE 8: Adverbs & Degrees of Comparison
  // ==========================================
  'adverbs-comparison': {
    skillId: 'adverbs-comparison',
    subjectType: 'ENGLISH',
    title: 'Adverbs & Degrees of Comparison',
    subtitle: 'Learn how actions happen (quickly, softly) and compare: tall, taller, tallest!',
    duration: '7 min',
    level: 'Advance',
    watch: {
      videoTitle: 'The Grand Animal Olympics of Adverbs',
      duration: '2:35',
      storyType: 'Animated Sports Championship',
      transcript:
        'At the Animal Olympics, cheetah runs QUICKLY (adverb telling HOW he runs). The giraffe is TALL, the tree is TALLER, and the mountain is the TALLEST of all (Degrees of comparison)!',
      keyTakeaway: 'Adverbs describe verbs (often ending in -ly). Degrees of comparison: Positive (fast), Comparative (faster), Superlative (fastest).',
      storyScenes: [
        {
          sceneNumber: 1,
          title: 'Scene 1: The Cheetah’s Speed (-ly Adverbs)',
          narrative: 'The Cheetah sprints down the track gracefully and quickly!',
          characterName: 'Coach Cheetah',
          characterDialogue: 'How do I run? I run QUICKLY and HAPPILY! Adverbs add flavor to action verbs!',
          visualTheme: 'nature',
          animatedItems: [
            { id: '1', label: 'Quickly (-ly)', category: 'Adverb', icon: 'speed', color: 'bg-amber-500' },
            { id: '2', label: 'Softly (-ly)', category: 'Adverb', icon: 'volume_down', color: 'bg-indigo-500' },
          ],
          workingExample: {
            type: 'comparison',
            title: 'Animal Olympics Comparison Podium',
            instruction: 'Tap each degree of speed to see the competitors on the victory podium!',
            interactiveItems: [
              { id: 'deg1', label: 'Fast (Positive)', subLabel: '1 Competitor: Rabbit', resultText: 'Degree 1 (Positive): "The rabbit is FAST!" (Basic adjective)', badgeColor: 'bg-blue-500', icon: 'looks_one' },
              { id: 'deg2', label: 'Faster (Comparative -er)', subLabel: '2 Competitors: Horse vs Rabbit', resultText: 'Degree 2 (Comparative): "The horse is FASTER than the rabbit!" (Comparing 2)', badgeColor: 'bg-teal-500', icon: 'looks_two' },
              { id: 'deg3', label: 'Fastest (Superlative -est)', subLabel: '3+ Competitors: Cheetah', resultText: 'Degree 3 (Superlative): "The cheetah is the FASTEST animal of all!" (Comparing 3+)', badgeColor: 'bg-amber-400', icon: 'workspace_premium' },
              { id: 'deg4', label: 'Quickly (-ly Adverb)', subLabel: 'Manner of action', resultText: 'Adverb: "The cheetah runs QUICKLY across the field!" (Tells HOW he runs)', badgeColor: 'bg-purple-600', icon: 'speed' },
            ],
          },
        },
        {
          sceneNumber: 2,
          title: 'Scene 2: The Victory Podium (Fast, Faster, Fastest)',
          narrative: 'Rabbit is fast, Horse is faster, and Cheetah is the fastest of all!',
          characterName: 'Coach Cheetah',
          characterDialogue: '1 is Fast, 2 is Faster (-er), 3 or more is the Fastest (-est)!',
          visualTheme: 'nature',
          animatedItems: [
            { id: '3', label: 'Fast (Positive)', category: 'Degree 1', icon: 'looks_one', color: 'bg-blue-500' },
            { id: '4', label: 'Faster (Comparative)', category: 'Degree 2', icon: 'looks_two', color: 'bg-teal-500' },
            { id: '5', label: 'Fastest (Superlative)', category: 'Degree 3', icon: 'workspace_premium', color: 'bg-amber-400' },
          ],
          interactiveQuestion: {
            prompt: 'Complete: "An airplane is _______ than a bicycle."',
            options: ['faster', 'fastest', 'fast'],
            correct: 'faster',
            feedback: 'When comparing 2 things (airplane vs bicycle), we use comparative "-er" (faster)!',
          },
        },
      ],
    },
    listen: {
      audioTitle: 'The Comparison & Adverb Beat',
      songGenre: 'Catchy Pop Groove',
      tempoBpm: 115,
      catchyChorus: 'Quickly, softly, happily! Run with energy! Fast, faster, fastest on the victory track!',
      verses: [
        {
          id: 1,
          label: 'Verse 1: Adverbs in Motion',
          lyrics: [
            'The turtle walks SLOWLY through the green grass,',
            'The cheetah runs QUICKLY as the hours pass!',
            'The choir sings SWEETLY with harmonious sound,',
            'Adverbs tell HOW the action spins around!',
          ],
        },
      ],
      audioScript:
        'Walk slowly, speak clearly, smile happily! Fast, faster, fastest! Bright, brighter, brightest!',
    },
    explore: {
      explanation: 'Adverbs explain HOW, WHEN, or WHERE an action happens. Comparison degrees compare 2 or more things.',
      englishConcept: {
        title: 'Adverbs & Degrees of Comparison',
        rule: 'Verb + Adverb (-ly) | Base -> Base + er -> Base + est',
        examples: [
          { type: 'Adverb (Manner)', word: 'Quickly', details: 'He finished his homework quickly.' },
          { type: 'Comparative (-er)', word: 'Taller', details: 'Arjun is taller than Kabir.' },
          { type: 'Superlative (-est)', word: 'Tallest', details: 'Mount Everest is the tallest mountain.' },
        ],
      },
    },
    interactiveExample: {
      instruction: 'Build a sentence using comparative degrees!',
      englishActivity: {
        task: 'Degree Builder',
        targetSentence: 'The cheetah is faster than the swift horse',
        availableWords: ['faster', 'The', 'cheetah', 'is', 'the', 'than', 'horse', 'swift', 'fastest'],
      },
    },
  },

  // ==========================================
  // ENGLISH EXERCISE 9: Advanced Punctuation & Speech
  // ==========================================
  'punctuation-dialogue': {
    skillId: 'punctuation-dialogue',
    subjectType: 'ENGLISH',
    title: 'Advanced Punctuation & Speech',
    subtitle: 'Master commas, question marks, apostrophes & quotation speech marks!',
    duration: '8 min',
    level: 'Advance',
    watch: {
      videoTitle: 'Professor Punctuation’s Speech Bubble Lab',
      duration: '2:45',
      storyType: 'Animated Laboratory Mystery',
      transcript:
        'Punctuation marks are the traffic signs of reading! Commas tell you to take a gentle breath. Question marks ask something exciting? And quotation marks (" ") frame the exact words someone speaks aloud!',
      keyTakeaway: 'Use quotation marks for exact speech: "Hello," said Ravi. Commas separate lists and clauses.',
      storyScenes: [
        {
          sceneNumber: 1,
          title: 'Scene 1: Traffic Lights of Language',
          narrative: 'Professor Punctuation points to glowing road signs on sentence highway.',
          characterName: 'Professor Punctuation',
          characterDialogue: 'Comma is a yellow slow-down light. Period is a red stop light. Quotation marks are speaker microphones!',
          visualTheme: 'lab',
          animatedItems: [
            { id: '1', label: 'Comma (,)', category: 'Pause', icon: 'pause_circle', color: 'bg-amber-500' },
            { id: '2', label: 'Quotation Marks (" ")', category: 'Dialogue', icon: 'format_quote', color: 'bg-indigo-600' },
            { id: '3', label: 'Apostrophe (\'s)', category: 'Possession', icon: 'key', color: 'bg-emerald-600' },
          ],
          workingExample: {
            type: 'traffic_lights',
            title: 'Professor Punctuation Signpost Demonstrator',
            instruction: 'Tap each punctuation symbol to see how it directs speech and reading traffic!',
            interactiveItems: [
              { id: 'punc1', label: 'Quotation Marks (" ")', subLabel: 'Direct Speech', resultText: 'Quotation Marks: "I love reading books!" said Priya. (Hugs exact spoken words)', badgeColor: 'bg-indigo-600', icon: 'format_quote' },
              { id: 'punc2', label: 'Comma (,)', subLabel: 'Take a Breath', resultText: 'Comma Pause: "I bought mangoes, apples, and bananas." (Separates items in a list)', badgeColor: 'bg-amber-500', icon: 'pause_circle' },
              { id: 'punc3', label: 'Question Mark (?)', subLabel: 'Ask for Answer', resultText: 'Question Mark: "Where is the treasure map?" (Signals curiosity and inquiry)', badgeColor: 'bg-blue-500', icon: 'help' },
              { id: 'punc4', label: 'Apostrophe (\'s)', subLabel: 'Ownership', resultText: 'Possession: "Rohan\'s bicycle is blue." (\'s shows the bicycle belongs to Rohan)', badgeColor: 'bg-emerald-600', icon: 'key' },
            ],
          },
          interactiveQuestion: {
            prompt: 'Which punctuation mark frames the exact words someone said?',
            options: ['Quotation Marks (" ")', 'Full Stop (.)', 'Comma (,)'],
            correct: 'Quotation Marks (" ")',
            feedback: 'Quotation marks hug spoken dialogue, like "Hello!"',
          },
        },
      ],
    },
    listen: {
      audioTitle: 'The Punctuation Power Rap',
      songGenre: 'Upbeat Hip-Hop Rap',
      tempoBpm: 120,
      catchyChorus: 'Comma take a breath! Period full stop! Quotation marks speak when you reach the top!',
      verses: [
        {
          id: 1,
          label: 'Verse 1: Punctuation Rules',
          lyrics: [
            'Comma gives a pause when listing things in line: Apples, oranges, grapes so fine!',
            'Quotation marks hug the words that someone said: "We won the gold!" yelled Ned!',
          ],
        },
      ],
      audioScript:
        'Commas give a gentle pause. Question marks ask for answers. Quotation marks hold direct speech!',
    },
    explore: {
      explanation: 'Punctuation provides visual structure and rhythm to written language.',
      englishConcept: {
        title: 'Direct Speech & Punctuation Rules',
        rule: '"Exact Words Spoken," said Speaker.',
        examples: [
          { type: 'Quotation Speech', word: '"I love reading," said Priya.', details: 'Comma inside quotation marks.' },
          { type: 'List Comma', word: 'I bought pens, books, and rulers.', details: 'Commas separating items in a series.' },
          { type: 'Possessive Apostrophe', word: 'Rohan\'s bicycle is blue.', details: '\'s shows ownership.' },
        ],
      },
    },
    interactiveExample: {
      instruction: 'Assemble the sentence with correct quotation marks and commas!',
      englishActivity: {
        task: 'Punctuation Master',
        targetSentence: 'She said I am ready for the adventure',
        availableWords: ['She', 'said', 'I', 'am', 'ready', 'for', 'the', 'adventure'],
      },
    },
  },
};

// Practice Questions for Math
export const MATH_PRACTICE_QUESTIONS: Question[] = [
  {
    id: 'pv-p1',
    skillId: 'place-val',
    subjectType: 'MATH',
    prompt: 'What is 3 tens + 4 ones?',
    subPrompt: 'Look at the place value breakdown',
    questionType: 'MULTIPLE_CHOICE',
    tensCount: 3,
    onesCount: 4,
    options: [
      { id: 'p1-a', label: '43', value: '43' },
      { id: 'p1-b', label: '34', value: '34' },
      { id: 'p1-c', label: '7', value: '7' },
      { id: 'p1-d', label: '304', value: '304' },
    ],
    correctAnswer: '34',
    hint: '3 tens is 30. Now count 4 more: 31, 32, 33, 34!',
    remediationExplanation: {
      title: 'Let’s Try It Another Way!',
      breakdown: 'Think of 3 tens as 3 packs of 10 candies (30) and 4 loose candies (4).',
      stepByStep: [
        '3 Tens = 10 + 10 + 10 = 30',
        '4 Ones = 1 + 1 + 1 + 1 = 4',
        '30 + 4 = 34',
      ],
      simplerExample: '2 tens + 5 ones = 25.',
    },
    difficulty: 'easy',
  },
  {
    id: 'pv-p2',
    skillId: 'place-val',
    subjectType: 'MATH',
    prompt: 'Build the number 34 using blocks',
    subPrompt: 'Choose the correct group of Tens and Ones',
    questionType: 'BUILD_NUMBER',
    tensCount: 3,
    onesCount: 4,
    options: [
      { id: 'p2-a', label: '3 Tens + 4 Ones', value: '3-4', tens: 3, ones: 4 },
      { id: 'p2-b', label: '4 Tens + 3 Ones', value: '4-3', tens: 4, ones: 3 },
      { id: 'p2-c', label: '2 Tens + 14 Ones', value: '2-14', tens: 2, ones: 14 },
      { id: 'p2-d', label: '30 Tens + 4 Ones', value: '30-4', tens: 30, ones: 4 },
    ],
    correctAnswer: '3-4',
    hint: 'The first digit (3) is the number of Tens. The second digit (4) is the number of Ones.',
    remediationExplanation: {
      title: 'Visualizing 34 with Blocks',
      breakdown: 'In the number 34, the digit in the tens place is 3 (3 towers), and in the ones place is 4 (4 single blocks).',
      stepByStep: [
        'Place the 3 towers: [10] [10] [10] = 30',
        'Place 4 cubes: [.] [.] [.] [.] = 4',
        'Result: 3 Tens + 4 Ones',
      ],
      simplerExample: '56 = 5 Tens + 6 Ones.',
    },
    difficulty: 'medium',
  },
  {
    id: 'pv-p3',
    skillId: 'place-val',
    subjectType: 'MATH',
    prompt: 'Match the number to its expanded value: 52',
    subPrompt: 'How can 52 be written in tens and ones?',
    questionType: 'MULTIPLE_CHOICE',
    tensCount: 5,
    onesCount: 2,
    options: [
      { id: 'p3-a', label: '50 + 2', value: '50+2' },
      { id: 'p3-b', label: '5 + 20', value: '5+20' },
      { id: 'p3-c', label: '500 + 2', value: '500+2' },
      { id: 'p3-d', label: '5 + 2', value: '5+2' },
    ],
    correctAnswer: '50+2',
    hint: '5 tens is worth 50, and 2 ones is worth 2.',
    remediationExplanation: {
      title: 'Expanded Form of Numbers',
      breakdown: 'Every 2-digit number is made by adding its Tens value and its Ones value.',
      stepByStep: [
        '5 in tens place = 50',
        '2 in ones place = 2',
        'Together = 50 + 2',
      ],
      simplerExample: '64 = 60 + 4.',
    },
    difficulty: 'medium',
  },
];

// Practice Questions for English
export const ENGLISH_PRACTICE_QUESTIONS: Question[] = [
  {
    id: 'eng-p1',
    skillId: 'verbs-tenses',
    subjectType: 'ENGLISH',
    prompt: 'Which is the correct past tense of "jump"?',
    subPrompt: 'Look at how the verb changes when adding "-ed"',
    questionType: 'MULTIPLE_CHOICE',
    options: [
      { id: 'ep1-a', label: 'jumped', value: 'jumped' },
      { id: 'ep1-b', label: 'jumping', value: 'jumping' },
      { id: 'ep1-c', label: 'jumps', value: 'jumps' },
      { id: 'ep1-d', label: 'jumpen', value: 'jumpen' },
    ],
    correctAnswer: 'jumped',
    hint: 'Add "-ed" to the base word "jump".',
    remediationExplanation: {
      title: 'Let’s Try It Another Way: Past Tense "-ed"',
      breakdown: 'To make regular verbs past tense, simply append the letters "ed" at the end.',
      stepByStep: [
        'Start with the base verb: jump',
        'Attach "-ed": jump + ed',
        'Result = jumped (e.g. "The frog jumped into the pond")',
      ],
      simplerExample: 'walk + ed = walked.',
    },
    difficulty: 'easy',
  },
  {
    id: 'eng-p2',
    skillId: 'nouns-pronouns',
    subjectType: 'ENGLISH',
    prompt: 'Which word in the sentence is a PROPER NOUN?',
    subPrompt: '"Priya visited the Taj Mahal in Agra."',
    questionType: 'MULTIPLE_CHOICE',
    options: [
      { id: 'ep2-a', label: 'Priya', value: 'Priya' },
      { id: 'ep2-b', label: 'visited', value: 'visited' },
      { id: 'ep2-c', label: 'in', value: 'in' },
      { id: 'ep2-d', label: 'the', value: 'the' },
    ],
    correctAnswer: 'Priya',
    hint: 'Proper nouns are specific names of people or monuments, starting with a capital letter.',
    remediationExplanation: {
      title: 'Proper Nouns',
      breakdown: 'Proper nouns name specific persons or places: Priya, Rahul, Taj Mahal.',
      stepByStep: ['Priya is a specific girl’s name', 'It starts with a capital letter', 'Priya is a proper noun!'],
      simplerExample: 'India, Rohan, and London are proper nouns.',
    },
    difficulty: 'easy',
  },
  {
    id: 'eng-p3',
    skillId: 'conjunctions',
    subjectType: 'ENGLISH',
    prompt: 'Which conjunction best joins these sentences: "Ravi was hungry, ___ he ate a sandwich."',
    subPrompt: 'Choose the connector that shows the result',
    questionType: 'MULTIPLE_CHOICE',
    options: [
      { id: 'ep3-a', label: 'so', value: 'so' },
      { id: 'ep3-b', label: 'but', value: 'but' },
      { id: 'ep3-c', label: 'although', value: 'although' },
      { id: 'ep3-d', label: 'or', value: 'or' },
    ],
    correctAnswer: 'so',
    hint: 'Eating a sandwich was the natural result of being hungry, so use "so".',
    remediationExplanation: {
      title: 'Using "So" for Results',
      breakdown: '"So" shows the effect or result of an earlier condition.',
      stepByStep: ['Condition: Ravi was hungry', 'Result: He ate a sandwich', 'Joined: Ravi was hungry, SO he ate a sandwich.'],
      simplerExample: 'It was late, so we went to sleep.',
    },
    difficulty: 'medium',
  },
  {
    id: 'eng-p4',
    skillId: 'adverbs-comparison',
    subjectType: 'ENGLISH',
    prompt: 'Fill in the blank with the correct degree: "An airplane is ___ than a train."',
    subPrompt: 'Comparing two things (Airplane vs. Train)',
    questionType: 'MULTIPLE_CHOICE',
    options: [
      { id: 'ep4-a', label: 'faster', value: 'faster' },
      { id: 'ep4-b', label: 'fast', value: 'fast' },
      { id: 'ep4-c', label: 'fastest', value: 'fastest' },
      { id: 'ep4-d', label: 'more fast', value: 'more fast' },
    ],
    correctAnswer: 'faster',
    hint: 'When comparing 2 things, add "-er" to make the comparative form.',
    remediationExplanation: {
      title: 'Comparative Degree (-er)',
      breakdown: 'Use "-er" when comparing two objects with the word "than".',
      stepByStep: ['We are comparing 2 vehicles: airplane and train', 'Base word = fast', 'Comparative = faster'],
      simplerExample: 'A giraffe is taller than a horse.',
    },
    difficulty: 'medium',
  },
];

export const PRACTICE_QUESTIONS = MATH_PRACTICE_QUESTIONS;

export const getPracticeQuestionsForSubject = (subject: SubjectType): Question[] => {
  return subject === 'ENGLISH' ? ENGLISH_PRACTICE_QUESTIONS : MATH_PRACTICE_QUESTIONS;
};

// Reassessment Questions
export const MATH_REASSESSMENT_QUESTION: Question = {
  id: 'pv-reassess-1',
  skillId: 'place-val',
  subjectType: 'MATH',
  prompt: 'What is the value of 5 in the number 53?',
  subPrompt: 'Is it 5 ones or 5 tens?',
  questionType: 'MULTIPLE_CHOICE',
  tensCount: 5,
  onesCount: 3,
  options: [
    { id: 'r1', label: '5', value: '5' },
    { id: 'r2', label: '50', value: '50' },
    { id: 'r3', label: '53', value: '53' },
    { id: 'r4', label: '3', value: '3' },
  ],
  correctAnswer: '50',
  hint: 'The 5 is in the tens place, so it means 5 tens!',
  remediationExplanation: {
    title: 'Value of Digits',
    breakdown: 'Since 5 is in the Tens position, it stands for 5 tens = 50.',
    stepByStep: [
      'In 53, 5 is on the left (Tens place)',
      '5 tens = 10 + 10 + 10 + 10 + 10 = 50',
      'The value of 5 is 50',
    ],
    simplerExample: 'In 72, the value of 7 is 70.',
  },
  difficulty: 'medium',
  isReassessment: true,
};

export const ENGLISH_REASSESSMENT_QUESTION: Question = {
  id: 'eng-reassess-1',
  skillId: 'nouns-pronouns',
  subjectType: 'ENGLISH',
  prompt: 'Select the sentence with the correct pronoun replacement:',
  subPrompt: 'Which sentence correctly replaces "Kavya" and "Rohan"?',
  questionType: 'MULTIPLE_CHOICE',
  options: [
    { id: 'er1', label: 'Kavya and Rohan played cricket. They won the match.', value: 'They' },
    { id: 'er2', label: 'Kavya and Rohan played cricket. He won the match.', value: 'He' },
    { id: 'er3', label: 'Kavya and Rohan played cricket. It won the match.', value: 'It' },
    { id: 'er4', label: 'Kavya and Rohan played cricket. She won the match.', value: 'She' },
  ],
  correctAnswer: 'They',
  hint: 'Kavya and Rohan are two people (plural group), so we use "They".',
  remediationExplanation: {
    title: 'Mastering Pronouns for Groups',
    breakdown: 'When referring to multiple people together, use the plural pronoun "They".',
    stepByStep: [
      'Two people: Kavya + Rohan',
      'Plural pronoun = They',
      'Sentence: They won the match!',
    ],
    simplerExample: 'My friends arrived -> They arrived.',
  },
  difficulty: 'medium',
  isReassessment: true,
};

export const REASSESSMENT_QUESTION = MATH_REASSESSMENT_QUESTION;

export const getReassessmentQuestionForSubject = (subject: SubjectType): Question => {
  return subject === 'ENGLISH' ? ENGLISH_REASSESSMENT_QUESTION : MATH_REASSESSMENT_QUESTION;
};

// Initial Demo Student State (Rahul, Class 5, with both Math & English)
export const INITIAL_DEMO_STUDENT: Student = {
  id: 'student-rahul-01',
  name: 'Rahul',
  grade: 'Class 5',
  language: 'English',
  activeSubject: 'ENGLISH',
  hasCompletedAssessment: true,
  activeSkillId: 'nouns-pronouns',
  currentScreen: 'MAIN_APP',
  activeTab: 'HOME',
  viewMode: 'CHILD',
  completedActivitiesCount: 8,
  creditPoints: 140,
  learningSessionsCount: 5,
  lastSessionDate: 'Today',
  skills: {
    // MATH SKILLS
    'num-rec': {
      skillId: 'num-rec',
      masteryScore: 92,
      status: 'MASTERED',
      attempts: 4,
      consecutiveErrors: 0,
      lastPracticed: '3 days ago',
      history: [{ date: '3 days ago', action: 'Initial Assessment', correct: true, scoreChange: 92 }],
    },
    'counting': {
      skillId: 'counting',
      masteryScore: 88,
      status: 'MASTERED',
      attempts: 5,
      consecutiveErrors: 0,
      lastPracticed: '2 days ago',
      history: [{ date: '2 days ago', action: 'Counting Practice', correct: true, scoreChange: 88 }],
    },
    'num-comp': {
      skillId: 'num-comp',
      masteryScore: 85,
      status: 'MASTERED',
      attempts: 3,
      consecutiveErrors: 0,
      lastPracticed: 'Yesterday',
      history: [{ date: 'Yesterday', action: 'Comparison Challenge', correct: true, scoreChange: 85 }],
    },
    'place-val': {
      skillId: 'place-val',
      masteryScore: 55,
      status: 'LEARNING',
      attempts: 2,
      consecutiveErrors: 0,
      lastPracticed: 'Today',
      history: [{ date: 'Today', action: 'Diagnostic Check', correct: false, scoreChange: 55 }],
    },
    'addition': {
      skillId: 'addition',
      masteryScore: 0,
      status: 'LOCKED',
      attempts: 0,
      consecutiveErrors: 0,
      lastPracticed: 'Not started',
      history: [],
    },
    'subtraction': {
      skillId: 'subtraction',
      masteryScore: 0,
      status: 'LOCKED',
      attempts: 0,
      consecutiveErrors: 0,
      lastPracticed: 'Not started',
      history: [],
    },
    'multiplication': {
      skillId: 'multiplication',
      masteryScore: 0,
      status: 'LOCKED',
      attempts: 0,
      consecutiveErrors: 0,
      lastPracticed: 'Not started',
      history: [],
    },
    'division': {
      skillId: 'division',
      masteryScore: 0,
      status: 'LOCKED',
      attempts: 0,
      consecutiveErrors: 0,
      lastPracticed: 'Not started',
      history: [],
    },

    // ENGLISH SKILLS (Level 1 to Level 3)
    'nouns-pronouns': {
      skillId: 'nouns-pronouns',
      masteryScore: 60,
      status: 'LEARNING',
      attempts: 3,
      consecutiveErrors: 0,
      lastPracticed: 'Today',
      history: [{ date: 'Today', action: 'Nouns Lesson & Practice', correct: true, scoreChange: 60 }],
    },
    'articles-plurals': {
      skillId: 'articles-plurals',
      masteryScore: 95,
      status: 'MASTERED',
      attempts: 3,
      consecutiveErrors: 0,
      lastPracticed: '4 days ago',
      history: [{ date: '4 days ago', action: 'Articles & Plurals Mastery', correct: true, scoreChange: 95 }],
    },
    'adjectives': {
      skillId: 'adjectives',
      masteryScore: 85,
      status: 'MASTERED',
      attempts: 3,
      consecutiveErrors: 0,
      lastPracticed: '2 days ago',
      history: [{ date: '2 days ago', action: 'Adjective Palette', correct: true, scoreChange: 85 }],
    },
    'verbs-tenses': {
      skillId: 'verbs-tenses',
      masteryScore: 45,
      status: 'LEARNING',
      attempts: 2,
      consecutiveErrors: 0,
      lastPracticed: 'Today',
      history: [{ date: 'Today', action: 'Action Verb Check', correct: false, scoreChange: 45 }],
    },
    'prepositions': {
      skillId: 'prepositions',
      masteryScore: 0,
      status: 'LOCKED',
      attempts: 0,
      consecutiveErrors: 0,
      lastPracticed: 'Not started',
      history: [],
    },
    'sentence-building': {
      skillId: 'sentence-building',
      masteryScore: 0,
      status: 'LOCKED',
      attempts: 0,
      consecutiveErrors: 0,
      lastPracticed: 'Not started',
      history: [],
    },
    'conjunctions': {
      skillId: 'conjunctions',
      masteryScore: 0,
      status: 'LOCKED',
      attempts: 0,
      consecutiveErrors: 0,
      lastPracticed: 'Not started',
      history: [],
    },
    'adverbs-comparison': {
      skillId: 'adverbs-comparison',
      masteryScore: 0,
      status: 'LOCKED',
      attempts: 0,
      consecutiveErrors: 0,
      lastPracticed: 'Not started',
      history: [],
    },
    'punctuation-dialogue': {
      skillId: 'punctuation-dialogue',
      masteryScore: 0,
      status: 'LOCKED',
      attempts: 0,
      consecutiveErrors: 0,
      lastPracticed: 'Not started',
      history: [],
    },
  },
};

// Teacher class overview demo data across both Math & English
export const TEACHER_CLASS_LEARNERS: TeacherLearnerSummary[] = [
  { id: '1', name: 'Rahul M.', grade: 'Class 5', subject: 'ENGLISH', currentSkill: 'Nouns & Pronouns', masteryPercent: 60, status: 'Learning', strugglingSkill: 'Action Verbs & Tenses' },
  { id: '2', name: 'Aanya S.', grade: 'Class 5', subject: 'MATH', currentSkill: 'Addition', masteryPercent: 62, status: 'Learning', strugglingSkill: 'Addition' },
  { id: '3', name: 'Kabir P.', grade: 'Class 5', subject: 'MATH', currentSkill: 'Place Value', masteryPercent: 35, status: 'Needs Support', strugglingSkill: 'Place Value' },
  { id: '4', name: 'Pooja K.', grade: 'Class 5', subject: 'MATH', currentSkill: 'Multiplication', masteryPercent: 90, status: 'Mastered' },
  { id: '5', name: 'Dev R.', grade: 'Class 5', subject: 'MATH', currentSkill: 'Place Value', masteryPercent: 38, status: 'Needs Support', strugglingSkill: 'Place Value' },
  { id: '6', name: 'Meera N.', grade: 'Class 5', subject: 'ENGLISH', currentSkill: 'Action Verbs & Tenses', masteryPercent: 42, status: 'Needs Support', strugglingSkill: 'Action Verbs & Tenses' },
  { id: '7', name: 'Arjun B.', grade: 'Class 5', subject: 'ENGLISH', currentSkill: 'Sentence Construction', masteryPercent: 78, status: 'Learning' },
  { id: '8', name: 'Siddharth T.', grade: 'Class 5', subject: 'ENGLISH', currentSkill: 'Action Verbs & Tenses', masteryPercent: 30, status: 'Needs Support', strugglingSkill: 'Action Verbs & Tenses' },
  { id: '9', name: 'Diya G.', grade: 'Class 5', subject: 'ENGLISH', currentSkill: 'Conjunctions & Connectors', masteryPercent: 88, status: 'Mastered' },
  { id: '10', name: 'Rohan C.', grade: 'Class 5', subject: 'ENGLISH', currentSkill: 'Nouns & Pronouns', masteryPercent: 95, status: 'Mastered' },
];
