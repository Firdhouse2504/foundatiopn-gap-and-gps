import React, { useState } from 'react';
import { Student, UserRole, NavigationTab, Question, SubjectType } from './types';
import { storageService } from './services/storageService';
import { soundService } from './services/soundService';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { OnboardingView } from './views/OnboardingView';
import { ProfileSetupView } from './views/ProfileSetupView';
import { SkillCheckView } from './views/SkillCheckView';
import { SkillResultView } from './views/SkillResultView';
import { HomeView } from './views/HomeView';
import { LearnView } from './views/LearnView';
import { PracticeView } from './views/PracticeView';
import { JourneyView } from './views/JourneyView';
import { ProfileView } from './views/ProfileView';
import { MathPuzzlesView } from './views/MathPuzzlesView';
import { ParentDashboardView } from './views/ParentDashboardView';
import { TeacherDashboardView } from './views/TeacherDashboardView';
import { AdaptiveRemediationModal } from './views/AdaptiveRemediationModal';
import { ReassessmentModal } from './views/ReassessmentModal';
import { MasterySuccessModal } from './views/MasterySuccessModal';

export default function App() {
  const [student, setStudent] = useState<Student>(() => storageService.getStudent());
  const [currentView, setCurrentView] = useState<'ONBOARDING' | 'PROFILE_SETUP' | 'SKILL_CHECK' | 'SKILL_RESULT' | 'MAIN'>('MAIN');
  const [currentTab, setCurrentTab] = useState<NavigationTab>('HOME');
  const [userRole, setUserRole] = useState<UserRole>('CHILD');

  // Modal states for Adaptive GPS Loop
  const [remediationQuestion, setRemediationQuestion] = useState<Question | null>(null);
  const [showReassessment, setShowReassessment] = useState(false);
  const [showMasteryCelebration, setShowMasteryCelebration] = useState(false);
  const [masteredSkillInfo, setMasteredSkillInfo] = useState<{ skillName: string; nextSkillName: string }>({
    skillName: 'Place Value',
    nextSkillName: 'Addition',
  });

  // Sync state to local storage whenever student changes
  const handleUpdateStudent = (updatedStudent: Student) => {
    setStudent(updatedStudent);
    storageService.saveStudent(updatedStudent);
  };

  // Switch subject (Math <-> English)
  const handleSwitchSubject = (subject: SubjectType) => {
    const updated = storageService.switchSubject(student, subject);
    handleUpdateStudent(updated);
  };

  // Start fresh from Onboarding
  const handleStartJourney = () => {
    setCurrentView('PROFILE_SETUP');
  };

  // Fast-track demo (Rahul - Class 5)
  const handleTryDemo = () => {
    const demo = storageService.resetToDemoStudent();
    setStudent(demo);
    setUserRole('CHILD');
    setCurrentView('MAIN');
    setCurrentTab('HOME');
  };

  // Profile setup submission
  const handleProfileComplete = (
    name: string,
    grade: 'Class 3' | 'Class 4' | 'Class 5',
    language: 'English' | 'Hindi'
  ) => {
    const newStudent = storageService.createStudent(name, grade, language);
    setStudent(newStudent);
    setCurrentView('SKILL_CHECK');
  };

  // Diagnostic completion
  const handleSkillCheckComplete = (answers: Record<string, boolean>) => {
    const updated = storageService.processDiagnosticResults(student, answers);
    setStudent(updated);
    setCurrentView('SKILL_RESULT');
  };

  // Reassessment passed
  const handleReassessmentPassed = () => {
    setShowReassessment(false);
    const activeSub = student.activeSubject || 'MATH';
    const currentSkillId = activeSub === 'ENGLISH' ? 'verbs-tenses' : 'place-val';
    const nextSkillId = activeSub === 'ENGLISH' ? 'sentence-builder' : 'add-100';

    setMasteredSkillInfo({
      skillName: activeSub === 'ENGLISH' ? 'Action Verbs & Tenses' : 'Place Value',
      nextSkillName: activeSub === 'ENGLISH' ? 'Sentence Builder' : 'Addition',
    });

    const updated = storageService.completeSkillMastery(student, currentSkillId, nextSkillId);
    setStudent(updated);
    setShowMasteryCelebration(true);
  };

  const handleRoleChange = (newRole: UserRole) => {
    soundService.playTapSound();
    setUserRole(newRole);
  };

  const handleLanguageToggle = () => {
    const nextLang = student.language === 'English' ? 'Hindi' : 'English';
    const updated = { ...student, language: nextLang };
    handleUpdateStudent(updated);
  };

  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#061d32] flex flex-col font-body selection:bg-[#d1e4ff] selection:text-[#005da7]">
      {/* Top Universal App Bar (only when in active application flow) */}
      {currentView === 'MAIN' && (
        <Header
          student={student}
          userRole={userRole}
          onRoleChange={handleRoleChange}
          language={student.language}
          onToggleLanguage={handleLanguageToggle}
          activeSubject={student.activeSubject}
          onSwitchSubject={handleSwitchSubject}
          onNavigateHome={() => {
            setCurrentTab('HOME');
            setUserRole('CHILD');
          }}
        />
      )}

      {/* Main Viewport Container */}
      <main className="flex-1 flex flex-col">
        {/* VIEW 1: ONBOARDING */}
        {currentView === 'ONBOARDING' && (
          <OnboardingView
            onStartJourney={handleStartJourney}
            onTryDemo={handleTryDemo}
            onParentLogin={() => {
              handleTryDemo();
              setUserRole('PARENT');
            }}
            onTeacherLogin={() => {
              handleTryDemo();
              setUserRole('TEACHER');
            }}
          />
        )}

        {/* VIEW 2: PROFILE SETUP */}
        {currentView === 'PROFILE_SETUP' && (
          <ProfileSetupView
            onComplete={handleProfileComplete}
            onBack={() => setCurrentView('ONBOARDING')}
          />
        )}

        {/* VIEW 3: SKILL CHECK (DIAGNOSTIC) */}
        {currentView === 'SKILL_CHECK' && (
          <SkillCheckView
            language={student.language}
            onComplete={handleSkillCheckComplete}
            onExit={() => setCurrentView('ONBOARDING')}
          />
        )}

        {/* VIEW 4: SKILL RESULTS */}
        {currentView === 'SKILL_RESULT' && (
          <SkillResultView
            student={student}
            onStartLearning={() => {
              setCurrentView('MAIN');
              setCurrentTab('LEARN');
            }}
          />
        )}

        {/* VIEW 5: MAIN APP (CHILD / PARENT / TEACHER) */}
        {currentView === 'MAIN' && (
          <>
            {/* PARENT DASHBOARD */}
            {userRole === 'PARENT' && (
              <ParentDashboardView
                student={student}
                onSwitchToChild={() => setUserRole('CHILD')}
              />
            )}

            {/* TEACHER DASHBOARD */}
            {userRole === 'TEACHER' && (
              <TeacherDashboardView
                student={student}
                onSwitchToChild={() => setUserRole('CHILD')}
              />
            )}

            {/* CHILD EXPERIENCE */}
            {userRole === 'CHILD' && (
              <>
                {currentTab === 'HOME' && (
                  <HomeView
                    student={student}
                    onNavigateTab={(tab) => setCurrentTab(tab)}
                    onStartSkillLesson={(skillId) => {
                      handleUpdateStudent({ ...student, activeSkillId: skillId });
                      setCurrentTab('LEARN');
                    }}
                    onStartQuickPractice={() => {
                      setCurrentTab('PRACTICE');
                    }}
                    onSwitchSubject={handleSwitchSubject}
                  />
                )}

                {currentTab === 'LEARN' && (
                  <LearnView
                    student={student}
                    onNavigateToPractice={() => setCurrentTab('PRACTICE')}
                    onStudentUpdated={handleUpdateStudent}
                  />
                )}

                {currentTab === 'PRACTICE' && (
                  <PracticeView
                    student={student}
                    onStudentUpdated={handleUpdateStudent}
                    onTriggerAdaptiveRemediation={(q) => setRemediationQuestion(q)}
                    onTriggerReassessment={() => setShowReassessment(true)}
                    onBackToLearn={() => setCurrentTab('LEARN')}
                  />
                )}

                {currentTab === 'PUZZLES' && (
                  <MathPuzzlesView
                    student={student}
                    onStudentUpdated={handleUpdateStudent}
                    onNavigateTab={(tab) => setCurrentTab(tab)}
                  />
                )}

                {currentTab === 'JOURNEY' && (
                  <JourneyView
                    student={student}
                    onSelectSkill={(skillId) => {
                      handleUpdateStudent({ ...student, activeSkillId: skillId });
                      setCurrentTab('LEARN');
                    }}
                    onSwitchSubject={handleSwitchSubject}
                  />
                )}

                {currentTab === 'PROFILE' && (
                  <ProfileView
                    student={student}
                    onResetDemo={handleTryDemo}
                    onLogout={() => {
                      setCurrentView('ONBOARDING');
                      setUserRole('CHILD');
                    }}
                    onSwitchToParent={() => setUserRole('PARENT')}
                    onSwitchToTeacher={() => setUserRole('TEACHER')}
                    onToggleLanguage={(lang) => {
                      handleUpdateStudent({ ...student, language: lang });
                    }}
                  />
                )}
              </>
            )}
          </>
        )}
      </main>

      {/* Floating Bottom Navigation Bar (Shown on Child view) */}
      {currentView === 'MAIN' && userRole === 'CHILD' && (
        <BottomNav currentTab={currentTab} onSelectTab={(tab) => setCurrentTab(tab)} />
      )}

      {/* MODAL 1: ADAPTIVE REMEDIATION ("Let's Try It Another Way") */}
      {remediationQuestion && (
        <AdaptiveRemediationModal
          question={remediationQuestion}
          language={student.language}
          onCloseAndRetry={() => setRemediationQuestion(null)}
        />
      )}

      {/* MODAL 2: REASSESSMENT CHALLENGE */}
      {showReassessment && (
        <ReassessmentModal
          student={student}
          onStudentUpdated={handleUpdateStudent}
          onPassed={handleReassessmentPassed}
          onClose={() => setShowReassessment(false)}
        />
      )}

      {/* MODAL 3: MASTERY SUCCESS CELEBRATION */}
      {showMasteryCelebration && (
        <MasterySuccessModal
          skillName={masteredSkillInfo.skillName}
          nextSkillName={masteredSkillInfo.nextSkillName}
          onContinueLearning={() => {
            setShowMasteryCelebration(false);
            setCurrentTab('LEARN');
          }}
          onViewJourney={() => {
            setShowMasteryCelebration(false);
            setCurrentTab('JOURNEY');
          }}
        />
      )}
    </div>
  );
}
