import { Student } from '../types';
import { activityQueueService } from './activityQueueService';
import { getFirebaseIdTokenHeader } from './firebase';

export interface TelemetryPayload {
  studentId?: string;
  studentName?: string;
  eventType: string;
  activityName?: string;
  skillId?: string;
  result?: string;
  completionStatus?: 'STARTED' | 'COMPLETED' | 'ATTEMPTED' | 'IN_PROGRESS' | 'EARNED' | 'UPDATED';
  clientEventId?: string;
  occurredAt?: string;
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
  clientAttemptId?: string;
  occurredAt?: string;
}

class ApiService {
  private baseUrl = '/api';

  private headers = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'LearningGPS',
  };

  // Send an interaction event via reliable offline-capable queue
  public async logEvent(payload: TelemetryPayload): Promise<void> {
    await activityQueueService.sendEvent(payload);
  }

  // Send a learning question attempt via reliable offline-capable queue
  public async recordAttempt(payload: AttemptPayload): Promise<void> {
    await activityQueueService.sendAttempt(payload);
  }

  // Sync complete student state via reliable offline-capable queue
  public async syncStudent(student: Student): Promise<void> {
    await activityQueueService.sendStudentSync(student as unknown as Record<string, any>);
  }

  // Fetch backend data collection summary (Teacher ONLY — server returns 403 otherwise)
  public async getDataOverview(): Promise<any> {
    try {
      const fbHeader = await getFirebaseIdTokenHeader();
      const res = await fetch(`${this.baseUrl}/data/overview`, {
        credentials: 'include',
        headers: { ...this.headers, ...fbHeader },
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Fallback
    }
    return null;
  }

  // Fetch attempts feed (Teacher ONLY)
  public async getAttempts(limit = 50): Promise<any[]> {
    try {
      const fbHeader = await getFirebaseIdTokenHeader();
      const res = await fetch(`${this.baseUrl}/data/attempts?limit=${limit}`, {
        credentials: 'include',
        headers: { ...this.headers, ...fbHeader },
      });
      if (res.ok) {
        const data = await res.json();
        return data.attempts || [];
      }
    } catch {
      // Fallback
    }
    return [];
  }

  // Fetch events feed (Teacher ONLY)
  public async getEvents(limit = 50): Promise<any[]> {
    try {
      const fbHeader = await getFirebaseIdTokenHeader();
      const res = await fetch(`${this.baseUrl}/data/events?limit=${limit}`, {
        credentials: 'include',
        headers: { ...this.headers, ...fbHeader },
      });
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
