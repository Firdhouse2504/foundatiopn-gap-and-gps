import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';

interface TelemetryEvent {
  id: string;
  studentId: string;
  studentName?: string;
  eventType: string;
  skillId?: string;
  details?: Record<string, any>;
  timestamp: string;
}

interface QuestionAttemptRecord {
  id: string;
  studentId: string;
  studentName?: string;
  skillId: string;
  attemptType: 'PRACTICE' | 'DIAGNOSTIC' | 'REASSESSMENT' | 'REVISION' | 'SANDBOX';
  questionId?: string;
  questionPrompt?: string;
  selectedAnswer: any;
  correctAnswer: any;
  isCorrect: boolean;
  scoreChange: number;
  creditsAwarded: number;
  timeSpentMs?: number;
  timestamp: string;
}

interface StudentStateRecord {
  id: string;
  name: string;
  grade: string;
  language: string;
  activeSkillId: string;
  creditPoints: number;
  completedActivitiesCount: number;
  skills: Record<string, any>;
  lastActive: string;
  updatedAt: string;
}

// In-Memory Database Store for Collected Data
const collectedEvents: TelemetryEvent[] = [
  {
    id: 'evt-init-1',
    studentId: 'stud-1',
    studentName: 'Aarav Kumar',
    eventType: 'SESSION_START',
    skillId: 'place-val',
    details: { platform: 'web', browser: 'Chrome', viewport: 'desktop' },
    timestamp: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'evt-init-2',
    studentId: 'stud-1',
    studentName: 'Aarav Kumar',
    eventType: 'DIAGNOSTIC_COMPLETED',
    skillId: 'place-val',
    details: { identifiedGap: 'place-val', gapScore: 35 },
    timestamp: new Date(Date.now() - 3000000).toISOString(),
  },
];

const collectedAttempts: QuestionAttemptRecord[] = [
  {
    id: 'att-init-1',
    studentId: 'stud-1',
    studentName: 'Aarav Kumar',
    skillId: 'num-rec',
    attemptType: 'DIAGNOSTIC',
    questionPrompt: 'Which number is 47?',
    selectedAnswer: 47,
    correctAnswer: 47,
    isCorrect: true,
    scoreChange: 15,
    creditsAwarded: 15,
    timeSpentMs: 4200,
    timestamp: new Date(Date.now() - 3200000).toISOString(),
  },
  {
    id: 'att-init-2',
    studentId: 'stud-1',
    studentName: 'Aarav Kumar',
    skillId: 'place-val',
    attemptType: 'PRACTICE',
    questionPrompt: 'In the number 53, what is the value of 5?',
    selectedAnswer: 5,
    correctAnswer: 50,
    isCorrect: false,
    scoreChange: -10,
    creditsAwarded: 0,
    timeSpentMs: 8100,
    timestamp: new Date(Date.now() - 1800000).toISOString(),
  },
  {
    id: 'att-init-3',
    studentId: 'stud-1',
    studentName: 'Aarav Kumar',
    skillId: 'place-val',
    attemptType: 'PRACTICE',
    questionPrompt: 'How many tens are in 40?',
    selectedAnswer: 4,
    correctAnswer: 4,
    isCorrect: true,
    scoreChange: 15,
    creditsAwarded: 10,
    timeSpentMs: 3900,
    timestamp: new Date(Date.now() - 900000).toISOString(),
  },
];

const studentRecords: Record<string, StudentStateRecord> = {
  'stud-1': {
    id: 'stud-1',
    name: 'Aarav Kumar',
    grade: 'Class 5',
    language: 'EN',
    activeSkillId: 'place-val',
    creditPoints: 130,
    completedActivitiesCount: 7,
    skills: {
      'place-val': { status: 'LEARNING', masteryScore: 50 },
      'num-rec': { status: 'MASTERED', masteryScore: 85 },
      'counting': { status: 'MASTERED', masteryScore: 85 },
      'num-comp': { status: 'MASTERED', masteryScore: 85 },
    },
    lastActive: 'Just now',
    updatedAt: new Date().toISOString(),
  },
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middlewares
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // CORS headers for local/dev tools if needed
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });

  // ==========================================
  // BACKEND REST APIs FOR DATA COLLECTION
  // ==========================================

  // 1. Health Check
  app.get('/api/health', (req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'Numeracy GPS Data Collection Backend',
      version: '1.0.0',
      uptimeSeconds: Math.floor(process.uptime()),
      stats: {
        totalEventsCollected: collectedEvents.length,
        totalAttemptsCollected: collectedAttempts.length,
        syncedStudents: Object.keys(studentRecords).length,
      },
    });
  });

  // 2. Telemetry Event Collection Endpoint
  app.post('/api/telemetry/event', (req: Request, res: Response) => {
    try {
      const { studentId, studentName, eventType, skillId, details } = req.body;
      if (!eventType) {
        return res.status(400).json({ error: 'Missing required field: eventType' });
      }

      const eventRecord: TelemetryEvent = {
        id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        studentId: studentId || 'stud-anonymous',
        studentName: studentName || 'Learner',
        eventType,
        skillId,
        details: details || {},
        timestamp: new Date().toISOString(),
      };

      collectedEvents.unshift(eventRecord);
      // Keep in-memory buffer bounded to last 5000 events
      if (collectedEvents.length > 5000) {
        collectedEvents.pop();
      }

      return res.status(201).json({
        success: true,
        message: 'Telemetry event recorded successfully',
        event: eventRecord,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Internal Server Error' });
    }
  });

  // 3. Question Attempt & Learning Action Collection Endpoint
  app.post('/api/telemetry/attempt', (req: Request, res: Response) => {
    try {
      const {
        studentId,
        studentName,
        skillId,
        attemptType,
        questionId,
        questionPrompt,
        selectedAnswer,
        correctAnswer,
        isCorrect,
        scoreChange,
        creditsAwarded,
        timeSpentMs,
      } = req.body;

      if (!skillId || isCorrect === undefined) {
        return res.status(400).json({ error: 'Missing required fields: skillId, isCorrect' });
      }

      const attemptRecord: QuestionAttemptRecord = {
        id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        studentId: studentId || 'stud-1',
        studentName: studentName || 'Learner',
        skillId,
        attemptType: attemptType || 'PRACTICE',
        questionId,
        questionPrompt: questionPrompt || 'Math Problem',
        selectedAnswer,
        correctAnswer,
        isCorrect: Boolean(isCorrect),
        scoreChange: Number(scoreChange) || 0,
        creditsAwarded: Number(creditsAwarded) || 0,
        timeSpentMs: Number(timeSpentMs) || 0,
        timestamp: new Date().toISOString(),
      };

      collectedAttempts.unshift(attemptRecord);
      // Keep bounded to last 5000 attempts
      if (collectedAttempts.length > 5000) {
        collectedAttempts.pop();
      }

      // Also log an accompanying telemetry event
      collectedEvents.unshift({
        id: `evt-${Date.now()}-att`,
        studentId: attemptRecord.studentId,
        studentName: attemptRecord.studentName,
        eventType: isCorrect ? 'QUESTION_CORRECT' : 'QUESTION_INCORRECT',
        skillId,
        details: {
          attemptType: attemptRecord.attemptType,
          creditsAwarded: attemptRecord.creditsAwarded,
          scoreChange: attemptRecord.scoreChange,
        },
        timestamp: attemptRecord.timestamp,
      });

      return res.status(201).json({
        success: true,
        message: 'Question attempt recorded successfully',
        attempt: attemptRecord,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Internal Server Error' });
    }
  });

  // 4. Student State Synchronization Endpoint
  app.post('/api/students/sync', (req: Request, res: Response) => {
    try {
      const student = req.body;
      if (!student || !student.id) {
        return res.status(400).json({ error: 'Missing valid student payload' });
      }

      studentRecords[student.id] = {
        id: student.id,
        name: student.name || 'Learner',
        grade: student.grade || 'Class 5',
        language: student.language || 'EN',
        activeSkillId: student.activeSkillId || 'place-val',
        creditPoints: Number(student.creditPoints) || 0,
        completedActivitiesCount: Number(student.completedActivitiesCount) || 0,
        skills: student.skills || {},
        lastActive: 'Just now',
        updatedAt: new Date().toISOString(),
      };

      return res.json({
        success: true,
        message: 'Student state synchronized successfully',
        student: studentRecords[student.id],
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Internal Server Error' });
    }
  });

  // 5. Retrieve Individual Student Profile & Telemetry
  app.get('/api/students/:id', (req: Request, res: Response) => {
    const student = studentRecords[req.params.id];
    if (!student) {
      return res.status(404).json({ error: 'Student not found in backend store' });
    }

    const studentAttempts = collectedAttempts.filter((a) => a.studentId === req.params.id);
    const studentEvents = collectedEvents.filter((e) => e.studentId === req.params.id);

    const totalAttempts = studentAttempts.length;
    const correctCount = studentAttempts.filter((a) => a.isCorrect).length;
    const accuracyRate = totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : 0;

    return res.json({
      student,
      metrics: {
        totalAttempts,
        correctCount,
        accuracyRate,
        eventsCount: studentEvents.length,
      },
      recentAttempts: studentAttempts.slice(0, 20),
    });
  });

  // 6. Aggregated Analytics & Data Collection Overview
  app.get('/api/data/overview', (req: Request, res: Response) => {
    const totalAttempts = collectedAttempts.length;
    const correctAttempts = collectedAttempts.filter((a) => a.isCorrect).length;
    const accuracy = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;

    // Skill breakdown
    const skillStats: Record<string, { total: number; correct: number; incorrect: number }> = {};
    collectedAttempts.forEach((att) => {
      if (!skillStats[att.skillId]) {
        skillStats[att.skillId] = { total: 0, correct: 0, incorrect: 0 };
      }
      skillStats[att.skillId].total += 1;
      if (att.isCorrect) {
        skillStats[att.skillId].correct += 1;
      } else {
        skillStats[att.skillId].incorrect += 1;
      }
    });

    // Total credits awarded across all attempts
    const totalCreditsDistributed = collectedAttempts.reduce(
      (sum, att) => sum + (att.creditsAwarded || 0),
      0
    );

    // Event type distribution
    const eventCounts: Record<string, number> = {};
    collectedEvents.forEach((e) => {
      eventCounts[e.eventType] = (eventCounts[e.eventType] || 0) + 1;
    });

    return res.json({
      summary: {
        totalEvents: collectedEvents.length,
        totalAttempts,
        correctAttempts,
        accuracyPercent: accuracy,
        totalCreditsDistributed,
        activeLearnersCount: Object.keys(studentRecords).length,
      },
      skillBreakdown: skillStats,
      eventBreakdown: eventCounts,
      recentAttempts: collectedAttempts.slice(0, 15),
      recentEvents: collectedEvents.slice(0, 15),
    });
  });

  // 7. List Collected Attempts (Filterable)
  app.get('/api/data/attempts', (req: Request, res: Response) => {
    let results = [...collectedAttempts];
    const { skillId, isCorrect, attemptType, limit } = req.query;

    if (skillId) {
      results = results.filter((a) => a.skillId === skillId);
    }
    if (isCorrect !== undefined) {
      const boolCorrect = isCorrect === 'true';
      results = results.filter((a) => a.isCorrect === boolCorrect);
    }
    if (attemptType) {
      results = results.filter((a) => a.attemptType === attemptType);
    }

    const maxLimit = limit ? Math.min(Number(limit), 500) : 100;
    return res.json({
      count: results.length,
      attempts: results.slice(0, maxLimit),
    });
  });

  // 8. List Collected Events
  app.get('/api/data/events', (req: Request, res: Response) => {
    let results = [...collectedEvents];
    const { eventType, skillId, limit } = req.query;

    if (eventType) {
      results = results.filter((e) => e.eventType === eventType);
    }
    if (skillId) {
      results = results.filter((e) => e.skillId === skillId);
    }

    const maxLimit = limit ? Math.min(Number(limit), 500) : 100;
    return res.json({
      count: results.length,
      events: results.slice(0, maxLimit),
    });
  });

  // 9. Full JSON Export Endpoint
  app.get('/api/data/export/json', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="numeracy_gps_dataset_${Date.now()}.json"`
    );
    return res.json({
      exportedAt: new Date().toISOString(),
      service: 'Numeracy GPS Analytics & Data Pipeline',
      dataset: {
        students: studentRecords,
        questionAttempts: collectedAttempts,
        telemetryEvents: collectedEvents,
      },
    });
  });

  // 10. CSV Export Endpoint (For Teachers & Researchers)
  app.get('/api/data/export/csv', (req: Request, res: Response) => {
    const headers = [
      'AttemptID',
      'Timestamp',
      'StudentID',
      'StudentName',
      'SkillID',
      'AttemptType',
      'QuestionPrompt',
      'SelectedAnswer',
      'CorrectAnswer',
      'IsCorrect',
      'ScoreChange',
      'CreditsAwarded',
      'TimeSpentMs',
    ];

    const rows = collectedAttempts.map((a) => [
      a.id,
      `"${a.timestamp}"`,
      `"${a.studentId}"`,
      `"${a.studentName || 'Learner'}"`,
      `"${a.skillId}"`,
      `"${a.attemptType}"`,
      `"${(a.questionPrompt || '').replace(/"/g, '""')}"`,
      `"${String(a.selectedAnswer).replace(/"/g, '""')}"`,
      `"${String(a.correctAnswer).replace(/"/g, '""')}"`,
      a.isCorrect ? '1' : '0',
      a.scoreChange,
      a.creditsAwarded,
      a.timeSpentMs || 0,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="numeracy_gps_attempts_${Date.now()}.csv"`
    );
    return res.send(csvContent);
  });

  // 11. Clear Data / Reset
  app.post('/api/data/clear', (req: Request, res: Response) => {
    collectedEvents.length = 0;
    collectedAttempts.length = 0;
    return res.json({ success: true, message: 'Collected dataset cleared successfully' });
  });

  // ==========================================
  // VITE MIDDLEWARE & STATIC ASSET SERVING
  // ==========================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Backend Data Collection Server] running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
