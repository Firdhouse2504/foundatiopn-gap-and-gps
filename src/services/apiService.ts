import { Student } from '../types';

export interface TelemetryPayload {
  studentId?: string;
  studentName?: string;
  eventType: string;
  skillId?: string;
  details?: Record<string, any>;
}

export interface AttemptPayload {
  studentId?: string;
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
}

class ApiService {
  private baseUrl = '/api';

  // Send an interaction event to backend data collector
  public async logEvent(payload: TelemetryPayload): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/telemetry/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      // Graceful offline degradation
    }
  }

  // Send a learning question attempt to backend
  public async recordAttempt(payload: AttemptPayload): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/telemetry/attempt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      // Graceful offline degradation
    }
  }

  // Sync complete student state to backend
  public async syncStudent(student: Student): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/students/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(student),
      });
    } catch {
      // Graceful offline degradation
    }
  }

  // Fetch backend data collection summary
  public async getDataOverview(): Promise<any> {
    try {
      const res = await fetch(`${this.baseUrl}/data/overview`);
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Fallback
    }
    return null;
  }

  // Fetch attempts feed
  public async getAttempts(limit = 50): Promise<any[]> {
    try {
      const res = await fetch(`${this.baseUrl}/data/attempts?limit=${limit}`);
      if (res.ok) {
        const data = await res.json();
        return data.attempts || [];
      }
    } catch {
      // Fallback
    }
    return [];
  }

  // Fetch events feed
  public async getEvents(limit = 50): Promise<any[]> {
    try {
      const res = await fetch(`${this.baseUrl}/data/events?limit=${limit}`);
      if (res.ok) {
        const data = await res.json();
        return data.events || [];
      }
    } catch {
      // Fallback
    }
    return [];
  }
}

export const apiService = new ApiService();
