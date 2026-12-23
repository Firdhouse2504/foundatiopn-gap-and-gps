import React, { useState } from 'react';
import { Student, ContentType } from '../types';
import { FOUNDATIONAL_SKILLS, LESSON_CONTENT_MAP } from '../data/skillsData';
import { TensOnesVisual } from '../components/TensOnesVisual';
import { EnglishActivityVisual } from '../components/EnglishActivityVisual';
import { CreditRewardToast } from '../components/CreditRewardToast';
import { AnimatedVideoStoryPlayer } from '../components/AnimatedVideoStoryPlayer';
import { SongMusicStudioPlayer } from '../components/SongMusicStudioPlayer';
import { soundService } from '../services/soundService';
import { storageService } from '../services/storageService';
import { firestoreService } from '../services/firestoreService';
import { apiService } from '../services/apiService';

interface LearnViewProps {
  student: Student;
  onNavigateToPractice: () => void;
  onStudentUpdated?: (updatedStudent: Student) => void;
}

export const LearnView: React.FC<LearnViewProps> = ({
  student,
  onNavigateToPractice,
  onStudentUpdated,
}) => {
  const currentSubject = student.activeSubject || 'MATH';
  const defaultSkillId = currentSubject === 'ENGLISH' ? 'nouns-pronouns' : 'place-val';

  const [selectedSkillId, setSelectedSkillId] = useState<string>(
    student.activeSkillId || defaultSkillId
  );

  const subjectSkills = FOUNDATIONAL_SKILLS.filter(
    (s) => (s.subjectType || 'MATH') === currentSubject
  );

  const activeSkill =
    FOUNDATIONAL_SKILLS.find((s) => s.id === selectedSkillId) ||
    FOUNDATIONAL_SKILLS.find((s) => s.id === defaultSkillId) ||
    FOUNDATIONAL_SKILLS[0];

  const lesson =
    LESSON_CONTENT_MAP[activeSkill.id] ||
    LESSON_CONTENT_MAP[defaultSkillId] ||
    LESSON_CONTENT_MAP['place-val'];

  const isEnglishSubject = activeSkill.subjectType === 'ENGLISH' || currentSubject === 'ENGLISH';

  const [activeTab, setActiveTab] = useState<ContentType>('WATCH');
  const [rewardToast, setRewardToast] = useState<{ points: number; message: string } | null>(null);
  const [hasCompletedDoActivity, setHasCompletedDoActivity] = useState(false);

  const handleSelectSkill = (skillId: string) => {
    soundService.playTapSound();
    setSelectedSkillId(skillId);
    const chosen = FOUNDATIONAL_SKILLS.find((s) => s.id === skillId);
    if (onStudentUpdated) {
      const updated = storageService.setActiveSkill(student, skillId);
      onStudentUpdated(updated);
      void firestoreService.logStudyActivity({
        student: updated,
        eventType: 'LESSON_STARTED',
        skillId,
        summary: `Opened lesson: ${chosen?.name || skillId}`,
      });
    }
  };

  // Log initial lesson open once per selected lesson
  React.useEffect(() => {
    void apiService.logEvent({
      studentId: student.id,
      studentName: student.name,
      eventType: 'LESSON_OPENED',
      activityName: `${activeSkill.name} lesson`,
      skillId: activeSkill.id,
      completionStatus: 'STARTED',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSkill.id]);

  // Math DO Sandbox state
  const [sandboxTens, setSandboxTens] = useState(2);
  const [sandboxOnes, setSandboxOnes] = useState(6);

  const handleGrantReward = (points: number, reason: string) => {
    soundService.playCreditRewardSound();
    setRewardToast({ points, message: `${reason} +${points} Credits Added!` });
    if (onStudentUpdated) {
      const updated = storageService.addCreditPoints(student, points);
      onStudentUpdated(updated);
    }
  };

  const handleSandboxChange = (newTens: number, newOnes: number) => {
    setSandboxTens(newTens);
    setSandboxOnes(newOnes);

    if (newTens === 3 && newOnes === 4 && !hasCompletedDoActivity) {
      setHasCompletedDoActivity(true);
      handleGrantReward(10, 'Target Built Perfectly!');
      void apiService.logEvent({
        studentId: student.id,
        studentName: student.name,
        eventType: 'LESSON_COMPLETED',
        activityName: activeSkill.name,
        skillId: activeSkill.id,
        result: 'Completed (+10 pts)',
        completionStatus: 'COMPLETED',
      });
      void firestoreService.syncStudentProfile(student, { completedLessonsDelta: 1 });
      void firestoreService.logStudyActivity({
        student,
        eventType: 'LESSON_COMPLETED',
        skillId: activeSkill.id,
        summary: `Completed interactive lesson: ${activeSkill.name}`,
        creditsAwarded: 10,
      });
    }
  };

  const handleEnglishDoComplete = () => {
    if (!hasCompletedDoActivity) {
      setHasCompletedDoActivity(true);
      handleGrantReward(10, 'Grammar Sentence Built!');
      void apiService.logEvent({
        studentId: student.id,
        studentName: student.name,
        eventType: 'LESSON_COMPLETED',
        activityName: activeSkill.name,
        skillId: activeSkill.id,
        result: 'Completed (+10 pts)',
        completionStatus: 'COMPLETED',
      });
      void firestoreService.syncStudentProfile(student, { completedLessonsDelta: 1 });
      void firestoreService.logStudyActivity({
        student,
        eventType: 'LESSON_COMPLETED',
        skillId: activeSkill.id,
        summary: `Completed English activity: ${activeSkill.name}`,
        creditsAwarded: 10,
      });
    }
  };

  return (
    <div className="flex-1 w-full max-w-4xl mx-auto px-4 md:px-8 py-6 pb-28 flex flex-col gap-6 relative">
      {rewardToast && (
        <CreditRewardToast
          points={rewardToast.points}
          message={rewardToast.message}
          onDismiss={() => setRewardToast(null)}
        />
      )}

      {/* Skill Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`px-3.5 py-1 text-xs font-bold uppercase tracking-wider rounded-full border ${
                isEnglishSubject
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
                  : 'bg-blue-50 text-blue-700 border-blue-100'
              }`}
            >
              {isEnglishSubject ? 'English Grammar' : 'Foundational Math'}
            </span>

            {activeSkill.level && (
              <span
                className={`px-3 py-1 text-xs font-black rounded-full border ${
                  activeSkill.level === 'Basic'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : activeSkill.level === 'Intermediate'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-purple-50 text-purple-700 border-purple-200'
                }`}
              >
                ⭐ {activeSkill.level} Level
              </span>
            )}

            <span className="text-xs font-bold text-green-700 bg-green-50 px-3 py-1 rounded-full border border-green-100">
              Active Focus
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 mt-2 tracking-tight">
            {lesson.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1 font-medium">{lesson.subtitle}</p>
        </div>

        {/* Listen quick trigger */}
        <button
          onClick={() => {
            soundService.playTapSound();
            setActiveTab('LISTEN');
          }}
          className="px-4 py-2.5 rounded-2xl bg-amber-50 text-amber-900 border border-amber-200 flex items-center gap-2 hover:bg-amber-100 active:scale-95 transition-all shadow-xs cursor-pointer"
          title="Jump to Song Studio"
        >
          <span className="material-symbols-outlined fill text-xl text-amber-600">music_note</span>
          <span className="text-xs font-black uppercase tracking-wider">Song Studio</span>
        </button>
      </div>

      {/* Exercise Selection Carousel / Grid */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black uppercase tracking-wider text-slate-500">
            {isEnglishSubject ? '📚 English Grammar Exercises (Watch & Learn)' : '🧮 Math Topics'}
          </span>
          <span className="text-xs font-bold text-slate-400">
            {subjectSkills.findIndex((s) => s.id === activeSkill.id) + 1} of {subjectSkills.length}
          </span>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {subjectSkills.map((skill, index) => {
            const isSelected = skill.id === activeSkill.id;
            return (
              <button
                key={skill.id}
                onClick={() => handleSelectSkill(skill.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl whitespace-nowrap text-xs font-black border transition-all cursor-pointer shrink-0 ${
                  isSelected
                    ? isEnglishSubject
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm scale-102'
                      : 'bg-blue-600 text-white border-blue-600 shadow-sm scale-102'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {index + 1}
                </span>
                <span>{skill.name}</span>
                {skill.level && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {skill.level}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Multimodal Mode Selector Tabs */}
      <div className="grid grid-cols-4 gap-2 bg-slate-100 p-1.5 rounded-2xl border border-slate-200 shadow-inner">
        <button
          onClick={() => {
            soundService.playTapSound();
            setActiveTab('WATCH');
          }}
          className={`py-3 px-1 sm:px-3 rounded-xl font-black text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'WATCH'
              ? isEnglishSubject
                ? 'bg-indigo-600 text-white shadow-sm scale-101'
                : 'bg-blue-600 text-white shadow-sm scale-101'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">smart_display</span>
          <span>WATCH 🎬</span>
        </button>

        <button
          onClick={() => {
            soundService.playTapSound();
            setActiveTab('LISTEN');
          }}
          className={`py-3 px-1 sm:px-3 rounded-xl font-black text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'LISTEN'
              ? isEnglishSubject
                ? 'bg-indigo-600 text-white shadow-sm scale-101'
                : 'bg-blue-600 text-white shadow-sm scale-101'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">headphones</span>
          <span>LISTEN 🎵</span>
        </button>

        <button
          onClick={() => {
            soundService.playTapSound();
            setActiveTab('EXPLORE');
          }}
          className={`py-3 px-1 sm:px-3 rounded-xl font-black text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'EXPLORE'
              ? isEnglishSubject
                ? 'bg-indigo-600 text-white shadow-sm scale-101'
                : 'bg-blue-600 text-white shadow-sm scale-101'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">visibility</span>
          <span>EXPLORE 🔍</span>
        </button>

        <button
          onClick={() => {
            soundService.playTapSound();
            setActiveTab('DO');
          }}
          className={`py-3 px-1 sm:px-3 rounded-xl font-black text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'DO'
              ? isEnglishSubject
                ? 'bg-indigo-600 text-white shadow-sm scale-101'
                : 'bg-blue-600 text-white shadow-sm scale-101'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">pan_tool</span>
          <span>DO 🛠️</span>
        </button>
      </div>

      {/* Main Mode Canvas Content */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200 shadow-sm">
        {/* WATCH MODE: Interactive Animated Story Video Player */}
        {activeTab === 'WATCH' && (
          <AnimatedVideoStoryPlayer
            title={lesson.watch.videoTitle}
            duration={lesson.watch.duration}
            storyType={lesson.watch.storyType || 'Animated Concept Adventure'}
            transcript={lesson.watch.transcript}
            keyTakeaway={lesson.watch.keyTakeaway}
            storyScenes={lesson.watch.storyScenes || []}
            subjectType={activeSkill.subjectType}
            language={student.language}
            onCompleted={() => handleGrantReward(10, 'Story Watched!')}
          />
        )}

        {/* LISTEN MODE: Catchy Song Music Studio Player */}
        {activeTab === 'LISTEN' && (
          <SongMusicStudioPlayer
            audioTitle={lesson.listen.audioTitle}
            songGenre={lesson.listen.songGenre || 'Catchy Nursery Learning Beat'}
            tempoBpm={lesson.listen.tempoBpm || 112}
            catchyChorus={lesson.listen.catchyChorus || ''}
            verses={lesson.listen.verses || []}
            audioScript={lesson.listen.audioScript}
            subjectType={activeSkill.subjectType}
            language={student.language}
            onRewardPoints={(pts) => handleGrantReward(pts, 'Song Jam Session!')}
          />
        )}

        {/* EXPLORE MODE */}
        {activeTab === 'EXPLORE' && (
          <div>
            {isEnglishSubject ? (
              <EnglishActivityVisual
                mode="EXPLORE"
                skillId={activeSkill.id}
                language={student.language}
              />
            ) : (
              <div className="flex flex-col items-center">
                <div className="text-center mb-6">
                  <h3 className="font-black text-2xl sm:text-3xl text-blue-600 mb-2">
                    42 = 4 Tens + 2 Ones
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 font-medium">
                    10 + 10 + 10 + 10 + 1 + 1 = 42
                  </p>
                </div>

                <TensOnesVisual tens={4} ones={2} showLabels={true} />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full mt-6">
                  <div className="p-4 rounded-2xl bg-blue-50 border border-blue-100 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold">
                      40
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-blue-900">4 Tens</h4>
                      <p className="text-xs text-slate-600">4 stacks of 10 blocks each</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-400 text-amber-950 flex items-center justify-center font-bold">
                      2
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-amber-900">2 Ones</h4>
                      <p className="text-xs text-slate-600">2 single loose blocks</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* DO MODE */}
        {activeTab === 'DO' && (
          <div>
            {isEnglishSubject ? (
              <EnglishActivityVisual
                mode="DO"
                skillId={activeSkill.id}
                interactive={true}
                onActivityComplete={handleEnglishDoComplete}
                language={student.language}
              />
            ) : (
              <div className="flex flex-col items-center">
                <div className="text-center mb-4">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <span className="inline-block px-3.5 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-full border border-blue-100">
                      Hands-On Activity
                    </span>
                    <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1 rounded-full text-xs font-black">
                      <span>🪙</span> +10 Credits
                    </span>
                  </div>
                  <h3 className="font-black text-2xl text-slate-900 mb-1">
                    Build 34 with Blocks!
                  </h3>
                  <p className="text-sm text-slate-600 font-medium">
                    Tap the buttons below to change the Tens and Ones until you make 34!
                  </p>
                </div>

                <TensOnesVisual
                  tens={sandboxTens}
                  ones={sandboxOnes}
                  showLabels={true}
                  interactive={true}
                  onTensChange={(newTens) => handleSandboxChange(newTens, sandboxOnes)}
                  onOnesChange={(newOnes) => handleSandboxChange(sandboxTens, newOnes)}
                />

                {sandboxTens === 3 && sandboxOnes === 4 ? (
                  <div className="mt-4 p-3.5 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-2xl text-center text-sm font-bold text-green-800 flex flex-col sm:flex-row items-center justify-center gap-2 animate-in fade-in">
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined fill text-green-600">check_circle</span>
                      <span>Perfect! 3 Tens (30) + 4 Ones (4) = 34!</span>
                    </div>
                    <span className="px-2.5 py-0.5 bg-amber-100 border border-amber-300 text-amber-950 rounded-full text-xs font-black">
                      🪙 +10 Credits Added!
                    </span>
                  </div>
                ) : (
                  <div className="mt-4 p-3 bg-slate-50 rounded-2xl text-center text-xs text-slate-500 border border-slate-100 font-medium">
                    Target: 3 Tens + 4 Ones (34). Currently: {sandboxTens * 10 + sandboxOnes}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main CTA: "Let's Practice" */}
      <div className="pt-2">
        <button
          onClick={() => {
            soundService.playSuccessChime();
            onNavigateToPractice();
          }}
          className={`w-full py-4 text-white font-bold text-lg sm:text-xl rounded-2xl shadow-lg active:scale-95 transition-all flex items-center justify-center gap-3 cursor-pointer ${
            isEnglishSubject
              ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200'
              : 'bg-blue-600 hover:bg-blue-700 shadow-blue-200'
          }`}
        >
          <span>Let's Practice</span>
          <span className="material-symbols-outlined text-2xl">arrow_forward</span>
        </button>
      </div>
    </div>
  );
};
