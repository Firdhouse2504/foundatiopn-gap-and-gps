import { Student, StudentSkill, SkillStatus, SubjectType } from '../types';
import { INITIAL_DEMO_STUDENT, FOUNDATIONAL_SKILLS, MATH_SKILLS, ENGLISH_SKILLS } from '../data/skillsData';
import { apiService } from './apiService';
import { firestoreService } from './firestoreService';

const STORAGE_KEY = 'learning_gps_student_data_v3';

class StorageService {
  public loadStudent(): Student {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (typeof parsed.creditPoints !== 'number') {
          parsed.creditPoints = 120;
        }
        if (!parsed.activeSubject) {
          parsed.activeSubject = 'MATH';
        }
        // Ensure both Math & English skills exist in student model
        FOUNDATIONAL_SKILLS.forEach((skill) => {
          if (!parsed.skills[skill.id]) {
            parsed.skills[skill.id] = {
              skillId: skill.id,
              masteryScore: 0,
              status: skill.order === 1 ? 'LEARNING' : 'LOCKED',
              attempts: 0,
              consecutiveErrors: 0,
              lastPracticed: 'Not started',
              history: [],
            };
          }
        });
        return parsed;
      }
    } catch {
      // Fallback
    }
    return JSON.parse(JSON.stringify(INITIAL_DEMO_STUDENT)) as Student;
  }

  public saveStudent(student: Student) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(student));
      // Asynchronously sync to backend data collector
      apiService.syncStudent(student);
    } catch {
      // Handle storage quota or private mode
    }
  }

  public resetToDemo(): Student {
    const demo = JSON.parse(JSON.stringify(INITIAL_DEMO_STUDENT));
    this.saveStudent(demo);
    apiService.logEvent({
      studentId: demo.id,
      studentName: demo.name,
      eventType: 'RESET_DEMO',
      details: { timestamp: new Date().toISOString() },
    });
    return demo;
  }

  public createNewStudent(
    name: string,
    grade: 'Class 3' | 'Class 4' | 'Class 5',
    language: 'English' | 'Hindi'
  ): Student {
    const skillsMap: Record<string, StudentSkill> = {};
    FOUNDATIONAL_SKILLS.forEach((skill) => {
      skillsMap[skill.id] = {
        skillId: skill.id,
        masteryScore: 0,
        status: skill.order === 1 ? 'LEARNING' : 'LOCKED',
        attempts: 0,
        consecutiveErrors: 0,
        lastPracticed: 'Not started',
        history: [],
      };
    });

    const newStudent: Student = {
      id: `student-${Date.now()}`,
      name: name.trim() || 'Young Explorer',
      grade,
      language,
      activeSubject: 'MATH',
      hasCompletedAssessment: false,
      activeSkillId: 'num-rec',
      currentScreen: 'SKILL_CHECK',
      activeTab: 'HOME',
      viewMode: 'CHILD',
      completedActivitiesCount: 0,
      creditPoints: 50, // Welcome starter credits!
      learningSessionsCount: 1,
      lastSessionDate: 'Today',
      skills: skillsMap,
    };

    this.saveStudent(newStudent);
    apiService.logEvent({
      studentId: newStudent.id,
      studentName: newStudent.name,
      eventType: 'STUDENT_ONBOARDING_CREATED',
      details: { grade, language },
    });
    void firestoreService.syncStudentProfile(newStudent);
    void firestoreService.logStudyActivity({
      student: newStudent,
      eventType: 'LESSON_STARTED',
      skillId: newStudent.activeSkillId,
      summary: `Registered ${newStudent.name} (${newStudent.grade})`,
    });
    return newStudent;
  }

  public switchSubject(student: Student, newSubject: SubjectType): Student {
    const updated = JSON.parse(JSON.stringify(student)) as Student;
    updated.activeSubject = newSubject;

    // Pick active skill for the new subject
    if (newSubject === 'ENGLISH') {
      const learningSkill = ENGLISH_SKILLS.find((s) => updated.skills[s.id]?.status === 'LEARNING');
      updated.activeSkillId = learningSkill ? learningSkill.id : 'verbs-tenses';
    } else {
      const learningSkill = MATH_SKILLS.find((s) => updated.skills[s.id]?.status === 'LEARNING');
      updated.activeSkillId = learningSkill ? learningSkill.id : 'place-val';
    }

    this.saveStudent(updated);
    apiService.logEvent({
      studentId: updated.id,
      studentName: updated.name,
      eventType: 'SUBJECT_SWITCHED',
      details: { activeSubject: newSubject, activeSkillId: updated.activeSkillId },
    });
    void firestoreService.syncStudentProfile(updated);
    void firestoreService.logStudyActivity({
      student: updated,
      eventType: 'SUBJECT_SWITCHED',
      skillId: updated.activeSkillId,
      summary: `Switched subject to ${newSubject === 'ENGLISH' ? 'English Grammar' : 'Math'}`,
    });
    return updated;
  }

  public applyAssessmentResults(student: Student, answers: Record<string, boolean>): Student {
    const updated = JSON.parse(JSON.stringify(student)) as Student;
    updated.hasCompletedAssessment = true;
    updated.currentScreen = 'SKILL_RESULT';
    updated.creditPoints = typeof updated.creditPoints === 'number' ? updated.creditPoints : 120;

    let bonusCredits = 0;

    // Math Assessment handling
    if ('diag-1' in answers || 'diag-2' in answers || 'diag-3' in answers) {
      if (answers['diag-1']) {
        updated.skills['num-rec'].masteryScore = 90;
        updated.skills['num-rec'].status = 'MASTERED';
        bonusCredits += 15;
      } else {
        updated.skills['num-rec'].masteryScore = 40;
        updated.skills['num-rec'].status = 'NEEDS_SUPPORT';
      }

      if (answers['diag-2']) {
        updated.skills['counting'].masteryScore = 85;
        updated.skills['counting'].status = 'MASTERED';
        bonusCredits += 15;
      } else {
        updated.skills['counting'].masteryScore = 45;
        updated.skills['counting'].status = 'NEEDS_SUPPORT';
      }

      updated.skills['num-comp'].masteryScore = 85;
      updated.skills['num-comp'].status = 'MASTERED';
      bonusCredits += 15;

      if (answers['diag-3']) {
        updated.skills['place-val'].masteryScore = 65;
        updated.skills['place-val'].status = 'LEARNING';
        bonusCredits += 15;
      } else {
        updated.skills['place-val'].masteryScore = 35;
        updated.skills['place-val'].status = 'NEEDS_SUPPORT';
      }

      updated.activeSkillId = 'place-val';
      updated.activeSubject = 'MATH';
    }

    // English Assessment handling
    if ('diag-eng-1' in answers || 'diag-eng-2' in answers || 'diag-eng-3' in answers) {
      if (answers['diag-eng-1']) {
        if (updated.skills['nouns-pronouns']) {
          updated.skills['nouns-pronouns'].masteryScore = 90;
          updated.skills['nouns-pronouns'].status = 'MASTERED';
        }
        bonusCredits += 15;
      } else {
        if (updated.skills['nouns-pronouns']) {
          updated.skills['nouns-pronouns'].masteryScore = 45;
          updated.skills['nouns-pronouns'].status = 'NEEDS_SUPPORT';
        }
      }

      if (answers['diag-eng-2']) {
        if (updated.skills['articles-plurals']) {
          updated.skills['articles-plurals'].masteryScore = 92;
          updated.skills['articles-plurals'].status = 'MASTERED';
        }
        bonusCredits += 15;
      } else {
        if (updated.skills['articles-plurals']) {
          updated.skills['articles-plurals'].masteryScore = 40;
          updated.skills['articles-plurals'].status = 'NEEDS_SUPPORT';
        }
      }

      if (answers['diag-eng-3']) {
        if (updated.skills['verbs-tenses']) {
          updated.skills['verbs-tenses'].masteryScore = 60;
          updated.skills['verbs-tenses'].status = 'LEARNING';
        }
        bonusCredits += 15;
      } else {
        if (updated.skills['verbs-tenses']) {
          updated.skills['verbs-tenses'].masteryScore = 35;
          updated.skills['verbs-tenses'].status = 'NEEDS_SUPPORT';
        }
      }

      updated.activeSkillId = 'verbs-tenses';
      updated.activeSubject = 'ENGLISH';
    }

    updated.creditPoints += bonusCredits;
    this.saveStudent(updated);

    apiService.logEvent({
      studentId: updated.id,
      studentName: updated.name,
      eventType: 'DIAGNOSTIC_EVALUATION_COMPLETED',
      activityName: `${updated.activeSubject === 'ENGLISH' ? 'English' : 'Maths'} Skill Check`,
      skillId: updated.activeSkillId,
      result: `${Object.values(answers).filter(Boolean).length}/${Object.keys(answers).length} (+${bonusCredits} pts)`,
      completionStatus: 'COMPLETED',
      details: {
        answers,
        bonusCreditsAwarded: bonusCredits,
        activeSubject: updated.activeSubject,
      },
    });
    void firestoreService.syncStudentProfile(updated);
    void firestoreService.logStudyActivity({
      student: updated,
      eventType: 'DIAGNOSTIC_COMPLETED',
      skillId: updated.activeSkillId,
      summary: `Completed ${updated.activeSubject === 'ENGLISH' ? 'English' : 'Math'} diagnostic (+${bonusCredits} credits)`,
      creditsAwarded: bonusCredits,
    });
    return updated;
  }

  public recordPracticeAttempt(
    student: Student,
    skillId: string,
    isCorrect: boolean,
    attemptType: 'PRACTICE' | 'REASSESSMENT' | 'REVISION',
    meta?: {
      questionId?: string;
      questionPrompt?: string;
      selectedAnswer?: string | number;
      correctAnswer?: string | number;
      timeSpentMs?: number;
    }
  ): { updatedStudent: Student; masteryAchieved: boolean; statusChanged: boolean; creditsAwarded: number } {
    const updated = JSON.parse(JSON.stringify(student)) as Student;
    if (typeof updated.creditPoints !== 'number') {
      updated.creditPoints = 120;
    }
    const skillState = updated.skills[skillId];

    if (!skillState) {
      return { updatedStudent: updated, masteryAchieved: false, statusChanged: false, creditsAwarded: 0 };
    }

    const previousStatus = skillState.status;
    skillState.attempts += 1;
    skillState.lastPracticed = 'Just now';

    let scoreDelta = 0;
    let creditsAwarded = 0;

    if (isCorrect) {
      skillState.consecutiveErrors = 0;
      scoreDelta = attemptType === 'REASSESSMENT' ? 30 : 15;
      creditsAwarded = attemptType === 'REASSESSMENT' ? 50 : 10;

      skillState.masteryScore = Math.min(100, skillState.masteryScore + scoreDelta);
      updated.completedActivitiesCount += 1;
      updated.creditPoints += creditsAwarded;
    } else {
      skillState.consecutiveErrors += 1;
      scoreDelta = -10;
      skillState.masteryScore = Math.max(10, skillState.masteryScore + scoreDelta);
    }

    // Determine status from mastery score
    let newStatus: SkillStatus = skillState.status;
    if (skillState.masteryScore >= 80) {
      newStatus = 'MASTERED';
    } else if (skillState.masteryScore >= 40) {
      newStatus = 'LEARNING';
    } else {
      newStatus = 'NEEDS_SUPPORT';
    }

    skillState.status = newStatus;
    const masteryAchieved = newStatus === 'MASTERED' && previousStatus !== 'MASTERED';
    const statusChanged = newStatus !== previousStatus;

    if (masteryAchieved) {
      // Bonus 50 credits for mastering a skill!
      updated.creditPoints += 50;
      creditsAwarded += 50;
    }

    skillState.history.unshift({
      date: 'Just now',
      action: `${attemptType} - ${isCorrect ? 'Correct (+ ' + creditsAwarded + ' Credits)' : 'Incorrect'}`,
      correct: isCorrect,
      scoreChange: scoreDelta,
    });

    // If mastery achieved, unlock the next valid skill in the appropriate subject track
    if (masteryAchieved) {
      const currentSkillDef = FOUNDATIONAL_SKILLS.find((s) => s.id === skillId);
      if (currentSkillDef) {
        const nextSkillDef = FOUNDATIONAL_SKILLS.find((s) => s.prerequisiteId === currentSkillDef.id);
        if (nextSkillDef && updated.skills[nextSkillDef.id]) {
          updated.skills[nextSkillDef.id].status = 'LEARNING';
          updated.skills[nextSkillDef.id].masteryScore = Math.max(updated.skills[nextSkillDef.id].masteryScore, 40);
          updated.activeSkillId = nextSkillDef.id; // Automatically recommend next skill in learning GPS
        }
      }
    }

    this.saveStudent(updated);

    if (masteryAchieved) {
      const skillName = FOUNDATIONAL_SKILLS.find((s) => s.id === skillId)?.name || skillId;
      void apiService.logEvent({
        studentId: updated.id,
        studentName: updated.name,
        eventType: 'ACHIEVEMENT_RECEIVED',
        activityName: `Mastered ${skillName}`,
        skillId,
        result: '+50 bonus pts',
        completionStatus: 'EARNED',
      });
    }

    // Asynchronously dispatch attempt data to backend
    const attemptPrompt = meta?.questionPrompt || `Practice problem for ${skillId}`;
    const selAnswer = meta?.selectedAnswer ?? (isCorrect ? 'Correct' : 'Incorrect');
    const corrAnswer = meta?.correctAnswer ?? 'Correct';

    apiService.recordAttempt({
      studentId: updated.id,
      studentName: updated.name,
      skillId,
      attemptType,
      questionId: meta?.questionId,
      questionPrompt: attemptPrompt,
      selectedAnswer: selAnswer,
      correctAnswer: corrAnswer,
      isCorrect,
      scoreChange: scoreDelta,
      creditsAwarded,
      timeSpentMs: meta?.timeSpentMs,
    });

    void firestoreService.logQuizAttempt({
      student: updated,
      skillId,
      attemptType,
      questionPrompt: attemptPrompt,
      selectedAnswer: selAnswer,
      correctAnswer: corrAnswer,
      isCorrect,
      scoreChange: scoreDelta,
      creditsAwarded,
      timeSpentMs: meta?.timeSpentMs,
    });
    void firestoreService.logStudyActivity({
      student: updated,
      eventType: isCorrect ? 'PRACTICE_CORRECT' : 'PRACTICE_INCORRECT',
      skillId,
      summary: `${attemptType} on ${skillId}: ${isCorrect ? 'Correct' : 'Needs retry'}`,
      isCorrect,
      creditsAwarded,
      durationSeconds: meta?.timeSpentMs ? Math.round(meta.timeSpentMs / 1000) : undefined,
    });

    return { updatedStudent: updated, masteryAchieved, statusChanged, creditsAwarded };
  }

  public getStudent(): Student {
    return this.loadStudent();
  }

  public resetToDemoStudent(): Student {
    return this.resetToDemo();
  }

  public createStudent(
    name: string,
    grade: 'Class 3' | 'Class 4' | 'Class 5',
    language: 'English' | 'Hindi'
  ): Student {
    return this.createNewStudent(name, grade, language);
  }

  public processDiagnosticResults(student: Student, answers: Record<string, boolean>): Student {
    return this.applyAssessmentResults(student, answers);
  }

  public completeSkillMastery(student: Student, currentSkillId: string, _nextSkillId: string): Student {
    const updated = JSON.parse(JSON.stringify(student)) as Student;
    if (typeof updated.creditPoints !== 'number') {
      updated.creditPoints = 120;
    }
    if (updated.skills[currentSkillId]) {
      updated.skills[currentSkillId].masteryScore = 90;
      updated.skills[currentSkillId].status = 'MASTERED';
      updated.skills[currentSkillId].lastPracticed = 'Just now';
    }

    // Unlock next skill based on current skill
    if (currentSkillId === 'place-val' && updated.skills['addition']) {
      updated.skills['addition'].status = 'LEARNING';
      updated.skills['addition'].masteryScore = 45;
      updated.activeSkillId = 'addition';
    } else if (currentSkillId === 'verbs-tenses' && updated.skills['adjectives']) {
      updated.skills['adjectives'].status = 'LEARNING';
      updated.skills['adjectives'].masteryScore = 45;
      updated.activeSkillId = 'adjectives';
    }

    // Mastery celebration bonus (+100 credit points)
    updated.creditPoints += 100;

    this.saveStudent(updated);
    const skillName = FOUNDATIONAL_SKILLS.find((s) => s.id === currentSkillId)?.name || currentSkillId;
    void apiService.logEvent({
      studentId: updated.id,
      studentName: updated.name,
      eventType: 'ACHIEVEMENT_RECEIVED',
      activityName: `Mastered ${skillName}`,
      skillId: currentSkillId,
      result: '+100 bonus pts',
      completionStatus: 'EARNED',
    });
    void firestoreService.syncStudentProfile(updated, { completedLessonsDelta: 1 });
    void firestoreService.logStudyActivity({
      student: updated,
      eventType: 'SKILL_MASTERED',
      skillId: currentSkillId,
      summary: `Mastered ${currentSkillId} (+100 bonus credits)`,
      creditsAwarded: 100,
    });
    return updated;
  }

  public setActiveSkill(student: Student, skillId: string): Student {
    const updated = JSON.parse(JSON.stringify(student)) as Student;
    updated.activeSkillId = skillId;
    this.saveStudent(updated);
    return updated;
  }

  public addCreditPoints(student: Student, points: number): Student {
    const updated = JSON.parse(JSON.stringify(student)) as Student;
    updated.creditPoints = (typeof updated.creditPoints === 'number' ? updated.creditPoints : 120) + points;
    this.saveStudent(updated);
    if (points > 0) {
      void apiService.logEvent({
        studentId: updated.id,
        studentName: updated.name,
        eventType: 'POINTS_EARNED',
        activityName: 'Learning Reward',
        skillId: updated.activeSkillId,
        result: `+${points} pts`,
        completionStatus: 'EARNED',
        details: { points, totalPoints: updated.creditPoints },
      });
    }
    return updated;
  }
}

export const storageService = new StorageService();
