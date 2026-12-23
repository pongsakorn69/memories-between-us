import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Lock,
  BookOpen,
  RotateCcw,
  Loader2,
  ChevronsRight,
  Sparkles,
  Volume2,
  History,
} from 'lucide-react';
import {
  RESEARCH_META,
  PARTS,
  QUESTIONS,
  ENDING_MESSAGE,
} from '../data/questionnaire';
import { AmbientAudioToggle } from './AmbientAudio';
import { StoryCanvas } from './StoryCanvas';
import { MemoryCardModal } from './MemoryCardModal';
import {
  calculateMemoryArchetype,
  computeEmotionalState,
  getChapterTransitionType,
  getPersonalizedBeatText,
  pickPersonalQuote,
} from '../utils/storyEngine';
import { submitSurveyResponse } from '../utils/sheetsClient';

const DRAFT_STORAGE_KEY = 'between_us_draft_v2';

function createAnonymousId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `MEM-${code}`;
}

function loadSavedDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.sceneIndex === 'number' &&
      parsed.sceneIndex > 0 &&
      parsed.answers &&
      typeof parsed.answers === 'object'
    ) {
      return parsed;
    }
  } catch {
    // Ignore invalid storage
  }
  return null;
}

function clearSavedDraft() {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function isQuestionVisible(question, answers) {
  if (!question.dependsOn) return true;
  const depAns = answers[question.dependsOn.questionId];
  const choice = typeof depAns === 'object' ? depAns?.choice : depAns;
  if (question.dependsOn.notEqual) {
    return choice !== question.dependsOn.notEqual;
  }
  return true;
}

/**
 * Hand-drawn organic SVG frame around open-ended textareas
 * (inspired by VichaCheewit's crayon textarea border, adapted to warm brown & dusty blue ink)
 */
function SketchyTextareaBox({ value, onChange, placeholder, rows = 5 }) {
  return (
    <div className="relative p-1">
      <svg
        viewBox="0 0 360 156"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M12 5 Q180 1 348 6 Q356 8 355 78 Q357 148 346 151 Q180 155 13 150 Q4 148 5 78 Q3 9 12 5 Z"
          fill="rgba(255, 255, 255, 0.78)"
          stroke="#6E8A9E"
          strokeWidth="1.65"
          strokeLinecap="round"
        />
        <path
          d="M16 9 Q182 5 344 10"
          fill="none"
          stroke="rgba(110, 88, 73, 0.18)"
          strokeWidth="1"
          strokeDasharray="6 6"
        />
      </svg>
      <textarea
        rows={rows}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="relative z-10 w-full px-4 py-3.5 bg-transparent text-sm text-[#3F3229] leading-relaxed placeholder:text-[#9E8B7C] focus:outline-none resize-none"
      />
    </div>
  );
}

/**
 * Organic hand-drawn tap halo prompt (inspired by VichaCheewit's touch_to_continue sprite)
 */
function HandDrawnTapPrompt({ label }) {
  return (
    <div className="inline-flex flex-col items-center gap-2 pt-2 animate-stagger-3">
      <div className="relative flex items-center justify-center w-10 h-10">
        <span className="absolute inset-0 rounded-full border border-[#6E8A9E]/45 animate-ripple-ring" />
        <span className="absolute inset-1 rounded-full border border-[#B8895E]/40 animate-ripple-ring-delay" />
        <svg viewBox="0 0 32 32" className="w-6 h-6 text-[#6E8A9E]" fill="none" aria-hidden="true">
          <path
            d="M11 19 C11 14 13 11 16 11 C19 11 21 14 21 19"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M13.5 21 C13.5 16.5 14.5 14 16 14 C17.5 14 18.5 16.5 18.5 21"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="16" cy="17.5" r="1.4" fill="currentColor" />
        </svg>
      </div>
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5B7A90] animate-tap-pulse">
        <span>{label}</span>
        <ChevronsRight className="w-3.5 h-3.5" />
      </span>
    </div>
  );
}

export function SurveyFlow({ onOpenAdmin }) {
  const [respondentId, setRespondentId] = useState(() => createAnonymousId());
  const [savedDraft, setSavedDraft] = useState(() => loadSavedDraft());
  const [audioEnabled, setAudioEnabled] = useState(false);

  const startTimeRef = useRef(Date.now());
  const audioRef = useRef(null);
  const scrollAreaRef = useRef(null);

  // Transition orchestration refs (Promise-locked gate like VichaCheewit!)
  const transitionTimerRef = useRef(null);
  const safetyUnlockTimerRef = useRef(null);
  const transitionIdRef = useRef(0);
  const pendingActionRef = useRef(null);

  const [answers, setAnswers] = useState({});
  const [sceneIndex, setSceneIndex] = useState(0);
  const [screeningBlockedBy, setScreeningBlockedBy] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedResult, setSubmittedResult] = useState(null);
  const [souvenirOpen, setSouvenirOpen] = useState(false);

  const [isExiting, setIsExiting] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionSpec, setTransitionSpec] = useState(null);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      if (safetyUnlockTimerRef.current) clearTimeout(safetyUnlockTimerRef.current);
    };
  }, []);

  // Build dynamic flat list of scenes (Cover -> [Story Beats -> Questions] x 6 -> Ending)
  const scenes = useMemo(() => {
    const list = [{ type: 'cover', key: 'cover', theme: 'cover' }];

    for (const part of PARTS) {
      const beats = part.storyBeats || [];
      beats.forEach((beatText, idx) => {
        list.push({
          type: 'beat',
          key: `beat-${part.id}-${idx}`,
          part,
          beatIndex: idx,
          totalBeats: beats.length,
          beatText,
          theme: part.id,
          isChapterStart: idx === 0,
        });
      });

      const partQuestions = QUESTIONS.filter(
        (q) => q.partId === part.id && isQuestionVisible(q, answers)
      );
      for (const q of partQuestions) {
        list.push({
          type: 'question',
          key: `q-${q.id}`,
          part,
          question: q,
          theme: part.id,
        });
      }
    }

    list.push({ type: 'ending', key: 'ending', theme: 'ending', isChapterStart: true });
    return list;
  }, [answers]);

  const safeIndex = Math.min(sceneIndex, scenes.length - 1);
  const currentScene = scenes[safeIndex];

  // Auto-save progress draft to localStorage while answering
  useEffect(() => {
    if (
      currentScene.type !== 'cover' &&
      currentScene.type !== 'ending' &&
      !screeningBlockedBy &&
      !submittedResult
    ) {
      try {
        localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({
            respondentId,
            answers,
            sceneIndex: safeIndex,
            savedAt: Date.now(),
          })
        );
      } catch {
        // Ignore storage quota issues
      }
    }
  }, [answers, safeIndex, respondentId, currentScene.type, screeningBlockedBy, submittedResult]);

  // Compute live mood, character pose, paper surface tint, and ending archetype
  const effectiveScene = screeningBlockedBy
    ? { type: 'screening', theme: 'part6' }
    : currentScene;

  const emotionalState = useMemo(
    () => computeEmotionalState(answers, effectiveScene),
    [answers, effectiveScene]
  );

  const archetype = useMemo(() => calculateMemoryArchetype(answers), [answers]);
  const personalQuote = useMemo(() => pickPersonalQuote(answers), [answers]);

  // Scroll question area cleanly to top when scene changes
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
  }, [currentScene.key, screeningBlockedBy]);

  // One-shot canvas transition midpoint & completion handlers (Promise-locked gate)
  const handleCanvasTransitionMidpoint = useCallback(() => {
    if (pendingActionRef.current) {
      const action = pendingActionRef.current;
      pendingActionRef.current = null;
      action();
    }
  }, []);

  const handleCanvasTransitionComplete = useCallback(() => {
    if (safetyUnlockTimerRef.current) {
      clearTimeout(safetyUnlockTimerRef.current);
      safetyUnlockTimerRef.current = null;
    }
    if (pendingActionRef.current) {
      const action = pendingActionRef.current;
      pendingActionRef.current = null;
      action();
    }
    setIsExiting(false);
    setIsTransitioning(false);
  }, []);

  /**
   * Unified transition runner:
   * - Chapter crossings use full-card One-Shot transitions on StoryCanvas,
   *   locking clicks until the animation sweeps across and finishes.
   * - Within-chapter steps use silky sequential fade-out -> swap -> staggered fade-in.
   */
  const transitionTo = useCallback(
    (targetAction, { transitionType = null, playChime = false } = {}) => {
      if (isTransitioning || isExiting || submitting) return;

      setIsTransitioning(true);
      setIsExiting(true);

      if (transitionType) {
        audioRef.current?.playPageFlip?.();
        pendingActionRef.current = targetAction;
        transitionIdRef.current += 1;
        setTransitionSpec({
          id: transitionIdRef.current,
          type: transitionType,
        });

        // Safety unlock if browser tab was backgrounded mid-RAF
        safetyUnlockTimerRef.current = setTimeout(() => {
          if (pendingActionRef.current) {
            const act = pendingActionRef.current;
            pendingActionRef.current = null;
            act();
          }
          setIsExiting(false);
          setIsTransitioning(false);
        }, 1400);
      } else {
        if (playChime) {
          audioRef.current?.playSoftChime?.();
        }
        transitionTimerRef.current = setTimeout(() => {
          targetAction();
          setIsExiting(false);
          setIsTransitioning(false);
        }, 280);
      }
    },
    [isTransitioning, isExiting, submitting]
  );

  // Progress excludes cover & ending
  const totalSteps = Math.max(scenes.length - 2, 1);
  const progressPercent =
    currentScene.type === 'cover'
      ? 0
      : currentScene.type === 'ending'
        ? 100
        : Math.round((safeIndex / totalSteps) * 100);

  const handleSingleSelect = (qId, option) => {
    setAnswers((prev) => {
      const existing = prev[qId] || {};
      return {
        ...prev,
        [qId]: {
          ...existing,
          choice: option,
        },
      };
    });
  };

  const handleMultiToggle = (qId, option) => {
    setAnswers((prev) => {
      const existing = prev[qId] || { choices: [], otherText: '' };
      const currentChoices = Array.isArray(existing.choices) ? existing.choices : [];
      const exists = currentChoices.includes(option);
      const nextChoices = exists
        ? currentChoices.filter((c) => c !== option)
        : [...currentChoices, option];
      return {
        ...prev,
        [qId]: {
          ...existing,
          choices: nextChoices,
        },
      };
    });
  };

  const handleOtherTextChange = (qId, text) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: {
        ...(prev[qId] || {}),
        otherText: text,
      },
    }));
  };

  const handleDetailTextChange = (qId, text) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: {
        ...(prev[qId] || {}),
        detailText: text,
      },
    }));
  };

  const handleOpenTextChange = (qId, text) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: text,
    }));
  };

  const canProceedCurrentQuestion = () => {
    if (currentScene.type !== 'question') return true;
    const q = currentScene.question;
    if (!q.required) return true;
    const ans = answers[q.id];
    if (q.type === 'single') {
      return Boolean(ans?.choice);
    }
    return true;
  };

  const submitSurvey = async (passed = true) => {
    setSubmitting(true);
    setSubmitError('');
    const durationSeconds = Math.round((Date.now() - startTimeRef.current) / 1000);

    try {
      const data = await submitSurveyResponse({
        respondentId,
        answers,
        durationSeconds,
        screeningPassed: passed,
      });
      clearSavedDraft();
      setSavedDraft(null);
      setSubmittedResult(data);
      setSubmitting(false);
      transitionTo(() => setSceneIndex(scenes.length - 1), {
        transitionType: 'book_close',
      });
    } catch (err) {
      setSubmitError(err.message || 'ไม่สามารถบันทึกข้อมูลไปยัง Google Sheets ได้');
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (isTransitioning || isExiting || submitting) return;

    if (currentScene.type === 'question') {
      const q = currentScene.question;
      const ans = answers[q.id];
      if (q.screeningFailIf && ans?.choice === q.screeningFailIf) {
        transitionTo(() => setScreeningBlockedBy(q), { transitionType: 'page_flip' });
        return;
      }

      const nextScene = scenes[safeIndex + 1];
      if (nextScene && nextScene.type === 'ending') {
        submitSurvey(true);
        return;
      }
    }

    if (safeIndex < scenes.length - 1) {
      const nextScene = scenes[safeIndex + 1];
      const crossingChapter =
        Boolean(nextScene?.isChapterStart) || currentScene.type === 'cover';
      const chapterTransition = crossingChapter
        ? getChapterTransitionType(currentScene, nextScene)
        : null;

      transitionTo(
        () => setSceneIndex((idx) => Math.min(idx + 1, scenes.length - 1)),
        {
          transitionType: chapterTransition,
          playChime: currentScene.type === 'beat' && !crossingChapter,
        }
      );
    }
  };

  const handleResumeDraft = () => {
    if (!savedDraft) return;
    transitionTo(
      () => {
        if (savedDraft.respondentId) setRespondentId(savedDraft.respondentId);
        setAnswers(savedDraft.answers || {});
        setSceneIndex(savedDraft.sceneIndex || 1);
        setSavedDraft(null);
      },
      { transitionType: 'book_open' }
    );
  };

  const handleRestart = () => {
    clearSavedDraft();
    setSavedDraft(null);
    setSouvenirOpen(false);
    transitionTo(
      () => {
        setRespondentId(createAnonymousId());
        setAnswers({});
        setScreeningBlockedBy(null);
        setSubmittedResult(null);
        setSubmitError('');
        startTimeRef.current = Date.now();
        setSceneIndex(0);
      },
      { transitionType: 'page_flip' }
    );
  };

  const handleStartWithAudio = () => {
    audioRef.current?.enableAudio?.();
    handleNext();
  };

  const renderScreeningExit = () => (
    <div className="flex-1 flex flex-col justify-between pb-40 pt-6 text-center">
      <div className="my-auto space-y-5 px-2">
        <span className="inline-block px-3 py-1 rounded-full bg-[#EDE4D3] text-[#6E5849] text-xs font-medium">
          สิ้นสุดการคัดกรองเบื้องต้น
        </span>
        <h2 className="font-serif-thai text-xl font-semibold text-[#4A3B32] animate-stagger-1">
          ขอบคุณสำหรับความสนใจครับ
        </h2>
        <p className="text-sm leading-relaxed text-[#6E5849] animate-stagger-2">
          {screeningBlockedBy?.id === 'q1'
            ? 'คุณได้เลือกไม่ยินยอมเข้าร่วมการตอบแบบสอบถาม ระบบจะไม่บันทึกข้อมูลใด ๆ ของคุณ'
            : 'ขออภัย แบบสอบถามวิจัยนี้จัดทำขึ้นเฉพาะนักศึกษาวิทยาลัยเทคโนโลยีพระมหาไถ่ พัทยา ที่เคยมีความสัมพันธ์แบบคนรักที่สิ้นสุดลงแล้วเท่านั้น'}
        </p>
      </div>
      <div className="pt-4">
        <button
          type="button"
          onClick={handleRestart}
          className="w-full py-3 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0]/90 text-sm font-medium text-[#4A3B32] hover:bg-[#EDE4D3]/70 transition-colors cursor-pointer"
        >
          กลับสู่หน้าแรก
        </button>
      </div>
    </div>
  );

  const renderCover = () => (
    <div className="flex-1 flex flex-col justify-between pb-36 sm:pb-40 pt-0.5 overflow-y-auto">
      <div className="space-y-2.5 text-center">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EDE4D3]/90 text-[#6E5849] text-[11px] font-medium tracking-wide animate-stagger-1">
          <BookOpen className="w-3.5 h-3.5 text-[#6E8A9E]" />
          <span>แบบสอบถามเพื่อการวิจัย • Interactive Storytelling</span>
        </div>

        <div className="space-y-0.5 animate-stagger-1">
          <h1 className="font-serif-thai text-3xl sm:text-[34px] font-semibold text-[#4A3B32] tracking-tight">
            {RESEARCH_META.projectTitle}
          </h1>
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#6E8A9E] font-medium">
            {RESEARCH_META.projectSubtitle}
          </p>
        </div>

        <div className="bg-[#FAF6F0]/86 backdrop-blur-[2px] border border-[#DFD3C3] rounded-2xl p-3 text-left space-y-1.5 shadow-xs animate-stagger-2">
          <p className="text-xs font-semibold text-[#4A3B32] leading-snug">
            หัวข้อวิจัย: {RESEARCH_META.researchTitle}
          </p>
          <p className="text-[11.5px] text-[#6E5849] leading-relaxed">
            {RESEARCH_META.statement}
          </p>
        </div>

        {/* Resume unfinished session banner if draft exists */}
        {savedDraft && (
          <div className="bg-[#E6EDF2]/88 border border-[#6E8A9E]/35 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-left animate-stagger-2">
            <div className="flex items-center gap-2 min-w-0">
              <History className="w-4 h-4 text-[#56758C] shrink-0" />
              <span className="text-[11px] text-[#435E73] leading-snug">
                พบความคืบหน้าที่บันทึกไว้ค้างอยู่
              </span>
            </div>
            <button
              type="button"
              onClick={handleResumeDraft}
              className="shrink-0 px-2.5 py-1 rounded-lg bg-[#56758C] text-white text-[11px] font-medium hover:bg-[#466277] transition-colors cursor-pointer"
            >
              ทำต่อ
            </button>
          </div>
        )}
      </div>

      <div className="pt-4 space-y-2 animate-stagger-3">
        {!audioEnabled ? (
          <button
            type="button"
            onClick={handleStartWithAudio}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#6E5849] hover:bg-[#5A473A] active:scale-[0.99] text-[#FAF6F0] font-medium text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Volume2 className="w-4 h-4 opacity-90" />
            <span>เปิดเสียงคลอ &amp; เริ่มเปิดหน้าความทรงจำ</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleNext}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#6E5849] hover:bg-[#5A473A] active:scale-[0.99] text-[#FAF6F0] font-medium text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>เริ่มต้นเปิดหน้าความทรงจำ</span>
            <ChevronsRight className="w-4 h-4" />
          </button>
        )}

        {!audioEnabled && (
          <button
            type="button"
            onClick={handleNext}
            className="w-full py-2 rounded-xl text-xs font-medium text-[#6E5849] hover:text-[#3F3229] hover:bg-[#EDE4D3]/60 transition-colors cursor-pointer"
          >
            เข้าสู่แบบสอบถามแบบไม่เปิดเสียง →
          </button>
        )}

        <p className="text-[11px] text-center text-[#8C7768]">
          รหัสผู้ตอบของคุณ:{' '}
          <span className="font-mono font-medium text-[#4A3B32]">{respondentId}</span>{' '}
          (เก็บข้อมูลแบบไม่ระบุตัวตน)
        </p>
      </div>
    </div>
  );

  /**
   * VichaCheewit-style Tap-to-Continue Story Beat:
   * - Personalized poetic reflection text anchored in upper-middle breathing space
   * - Entire lower ~45% showcases the living hand-drawn illustrated character & pose
   * - Tap anywhere on the card to gently advance
   */
  const renderStoryBeat = () => {
    const { part, beatIndex, totalBeats, beatText } = currentScene;
    const personalizedText = getPersonalizedBeatText(part, beatIndex, beatText, answers);

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={handleNext}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleNext();
          }
        }}
        className="flex-1 flex flex-col justify-between pb-44 sm:pb-48 pt-2 text-center cursor-pointer select-none outline-none"
      >
        <div className="space-y-2.5">
          <span className="inline-block px-3 py-1 rounded-full bg-white/75 border border-[#DFD3C3]/80 text-[#4E6B80] text-[11px] font-medium tracking-wide animate-stagger-1">
            ส่วนที่ {part.partNumber} จาก {PARTS.length} • {part.title}
          </span>
          {beatIndex === 0 && (
            <h2 className="font-serif-thai text-base font-medium text-[#7C6556] animate-stagger-1">
              {part.storyTitle}
            </h2>
          )}
        </div>

        {/* Poetic beat centered in upper-middle space */}
        <div className="my-auto px-2 py-3 space-y-5">
          <p className="font-serif-thai text-[17.5px] sm:text-[18.5px] text-[#3F3229] leading-[1.9] whitespace-pre-line animate-stagger-2">
            {personalizedText}
          </p>

          <HandDrawnTapPrompt
            label={
              beatIndex + 1 < totalBeats
                ? 'แตะหน้าจอ เพื่ออ่านต่อ'
                : 'แตะหน้าจอ เพื่อเข้าสู่คำถาม'
            }
          />
        </div>

        {/* Subtle centered beat indicator dots */}
        <div className="flex items-center justify-center pt-1">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalBeats }).map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === beatIndex ? 'w-5 bg-[#6E8A9E]' : 'w-1.5 bg-[#DFD3C3]'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderQuestion = () => {
    const { question: q, part } = currentScene;
    const ans = answers[q.id];
    const isLastSceneBeforeEnd = scenes[safeIndex + 1]?.type === 'ending';

    return (
      <div className="flex-1 flex flex-col justify-between min-h-0">
        {/* Scrollable question area keeping the softened canvas art breathing underneath */}
        <div ref={scrollAreaRef} className="overflow-y-auto pr-1 space-y-4 pb-6">
          <div className="flex items-center justify-between text-[11px] text-[#7C6556]">
            <span className="px-2.5 py-1 rounded-full bg-white/70 border border-[#DFD3C3]/75 font-medium">
              {part.title}
            </span>
            {q.required ? (
              <span className="text-[#56758C] font-medium">* จำเป็น</span>
            ) : (
              <span className="text-[#8C7768]">ข้ามได้หากไม่สะดวกตอบ</span>
            )}
          </div>

          <div className="space-y-1.5 animate-stagger-1">
            <h3 className="font-serif-thai text-[17px] font-medium text-[#3F3229] leading-relaxed">
              {q.text}
            </h3>
            {q.hint && (
              <p className="text-xs text-[#56758C] font-medium">{q.hint}</p>
            )}
            {q.note && (
              <p className="text-xs text-[#7C6556] bg-white/65 px-3 py-2 rounded-xl border border-[#DFD3C3]/85">
                {q.note}
              </p>
            )}
          </div>

          {/* Single Choice & Single + Optional Text */}
          {(q.type === 'single' || q.type === 'single_with_optional_text') && (
            <div className="space-y-2 animate-stagger-2">
              {q.options.map((option) => {
                const selected = ans?.choice === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleSingleSelect(q.id, option)}
                    className={`w-full text-left px-4 py-2.5 rounded-xl border text-sm transition-all duration-200 flex items-center justify-between gap-3 cursor-pointer backdrop-blur-[3px] active:scale-[0.99] ${
                      selected
                        ? 'bg-[#6E8A9E]/18 border-[#6E8A9E] text-[#3F3229] font-medium shadow-xs animate-soft-pop'
                        : 'bg-white/76 border-[#DFD3C3] text-[#5B493E] hover:border-[#B8A392] hover:bg-white/95'
                    }`}
                  >
                    <span>{option}</span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        selected
                          ? 'border-[#6E8A9E] bg-[#6E8A9E]'
                          : 'border-[#C9B9A6]'
                      }`}
                    >
                      {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </span>
                  </button>
                );
              })}

              {q.hasOther && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleSingleSelect(q.id, q.otherLabel)}
                    className={`w-full text-left px-4 py-2.5 rounded-xl border text-sm transition-all flex items-center justify-between gap-3 cursor-pointer backdrop-blur-[3px] ${
                      ans?.choice === q.otherLabel
                        ? 'bg-[#6E8A9E]/18 border-[#6E8A9E] text-[#3F3229] font-medium'
                        : 'bg-white/76 border-[#DFD3C3] text-[#5B493E] hover:border-[#B8A392]'
                    }`}
                  >
                    <span>{q.otherLabel}</span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                        ans?.choice === q.otherLabel
                          ? 'border-[#6E8A9E] bg-[#6E8A9E]'
                          : 'border-[#C9B9A6]'
                      }`}
                    >
                      {ans?.choice === q.otherLabel && (
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </button>

                  {ans?.choice === q.otherLabel && (
                    <input
                      type="text"
                      value={ans?.otherText || ''}
                      onChange={(e) => handleOtherTextChange(q.id, e.target.value)}
                      placeholder="โปรดระบุเพิ่มเติม..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#6E8A9E] bg-white/95 text-sm text-[#3F3229] focus:outline-none focus:ring-2 focus:ring-[#6E8A9E]/25"
                    />
                  )}
                </div>
              )}

              {q.type === 'single_with_optional_text' &&
                ans?.choice === q.detailTriggerChoice && (
                  <div className="pt-1">
                    <SketchyTextareaBox
                      rows={3}
                      value={ans?.detailText || ''}
                      onChange={(e) => handleDetailTextChange(q.id, e.target.value)}
                      placeholder={q.detailPlaceholder}
                    />
                  </div>
                )}
            </div>
          )}

          {/* Multiple Choice */}
          {q.type === 'multiple' && (
            <div className="space-y-2 animate-stagger-2">
              {q.options.map((option) => {
                const selected = (ans?.choices || []).includes(option);
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleMultiToggle(q.id, option)}
                    className={`w-full text-left px-4 py-2.5 rounded-xl border text-sm transition-all duration-200 flex items-center justify-between gap-3 cursor-pointer backdrop-blur-[3px] active:scale-[0.99] ${
                      selected
                        ? 'bg-[#6E8A9E]/18 border-[#6E8A9E] text-[#3F3229] font-medium shadow-xs animate-soft-pop'
                        : 'bg-white/76 border-[#DFD3C3] text-[#5B493E] hover:border-[#B8A392] hover:bg-white/95'
                    }`}
                  >
                    <span>{option}</span>
                    <span
                      className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        selected
                          ? 'border-[#6E8A9E] bg-[#6E8A9E] text-white'
                          : 'border-[#C9B9A6]'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}

              {q.hasOther && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleMultiToggle(q.id, q.otherLabel)}
                    className={`w-full text-left px-4 py-2.5 rounded-xl border text-sm transition-all flex items-center justify-between gap-3 cursor-pointer backdrop-blur-[3px] ${
                      (ans?.choices || []).includes(q.otherLabel)
                        ? 'bg-[#6E8A9E]/18 border-[#6E8A9E] text-[#3F3229] font-medium'
                        : 'bg-white/76 border-[#DFD3C3] text-[#5B493E] hover:border-[#B8A392]'
                    }`}
                  >
                    <span>{q.otherLabel}</span>
                    <span
                      className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                        (ans?.choices || []).includes(q.otherLabel)
                          ? 'border-[#6E8A9E] bg-[#6E8A9E] text-white'
                          : 'border-[#C9B9A6]'
                      }`}
                    >
                      {(ans?.choices || []).includes(q.otherLabel) && (
                        <Check className="w-3 h-3" />
                      )}
                    </span>
                  </button>

                  {(ans?.choices || []).includes(q.otherLabel) && (
                    <input
                      type="text"
                      value={ans?.otherText || ''}
                      onChange={(e) => handleOtherTextChange(q.id, e.target.value)}
                      placeholder="โปรดระบุเพิ่มเติม..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#6E8A9E] bg-white/95 text-sm text-[#3F3229] focus:outline-none focus:ring-2 focus:ring-[#6E8A9E]/25"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {/* Open-ended Text with hand-drawn SVG border */}
          {q.type === 'text' && (
            <div className="space-y-2 pt-1 animate-stagger-2">
              <SketchyTextareaBox
                rows={5}
                value={typeof ans === 'string' ? ans : ''}
                onChange={(e) => handleOpenTextChange(q.id, e.target.value)}
                placeholder={q.placeholder}
              />
              <p className="text-[11px] text-[#8C7768] text-right">
                คำตอบของคุณจะถูกเก็บรักษาเป็นความลับและไม่ระบุตัวตน
              </p>
            </div>
          )}

          {submitError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {submitError}
            </div>
          )}
        </div>

        {/* Navigation Footer */}
        <div className="pt-3 pb-1 shrink-0">
          <button
            type="button"
            onClick={handleNext}
            disabled={!canProceedCurrentQuestion() || submitting || isTransitioning}
            className="w-full py-3 px-5 rounded-xl bg-[#6E5849] hover:bg-[#5A473A] active:scale-[0.99] disabled:bg-[#C9B9A6] text-[#FAF6F0] text-sm font-medium transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>กำลังบันทึกคำตอบ...</span>
              </>
            ) : isLastSceneBeforeEnd ? (
              <>
                <span>ส่งแบบสอบถาม</span>
                <Check className="w-4 h-4" />
              </>
            ) : (
              <>
                <span>ดำเนินการต่อ</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  const renderEnding = () => (
    <div className="flex-1 flex flex-col justify-between pb-36 sm:pb-40 pt-0.5 text-center overflow-y-auto">
      <div className="space-y-2.5 px-1">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/80 border border-[#DFD3C3] text-[#4E6B80] text-[11px] font-medium animate-stagger-1">
          <Check className="w-3 h-3" />
          <span>บันทึกคำตอบเรียบร้อยแล้ว</span>
        </span>

        {/* 5-Branch Personalized Memory Archetype Highlight */}
        <div
          className="rounded-2xl p-3 border text-center space-y-1.5 shadow-xs animate-stagger-1"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.82)',
            borderColor: `${archetype.accentHex}45`,
          }}
        >
          <span
            className="inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-medium"
            style={{
              backgroundColor: archetype.badgeBg,
              color: archetype.badgeText,
            }}
          >
            บทสรุปความทรงจำของคุณ • {archetype.hashtag}
          </span>
          <h2 className="font-serif-thai text-base sm:text-[17px] font-semibold text-[#3F3229] leading-snug">
            {archetype.title}
          </h2>
          <p className="text-[11.5px] text-[#6E5849] leading-relaxed">
            {archetype.blessing}
          </p>
        </div>

        <blockquote className="bg-white/78 border-l-4 border-[#6E8A9E] rounded-r-xl px-3 py-2 text-xs font-serif-thai text-[#4A3B32] italic shadow-xs animate-stagger-2">
          {ENDING_MESSAGE.quote}
        </blockquote>

        <p className="text-[11px] text-[#6E5849] leading-relaxed animate-stagger-3">
          ขอบคุณสำหรับทุกคำตอบและทุกความทรงจำที่คุณแบ่งปัน รหัสอ้างอิง:{' '}
          <span className="font-mono font-semibold text-[#4A3B32]">
            {submittedResult?.respondentId || respondentId}
          </span>
        </p>
      </div>

      <div className="pt-2 space-y-1.5 animate-stagger-3">
        <button
          type="button"
          onClick={() => setSouvenirOpen(true)}
          className="w-full py-3 px-4 rounded-2xl bg-[#6E5849] hover:bg-[#5A473A] active:scale-[0.99] text-[#FAF6F0] text-sm font-medium shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>เปิดดู &amp; บันทึกการ์ดของที่ระลึก (.PNG)</span>
        </button>

        <button
          type="button"
          onClick={handleRestart}
          className="w-full py-2 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0]/90 text-xs font-medium text-[#6E5849] hover:bg-[#EDE4D3]/70 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>กลับสู่หน้าเริ่มต้น</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="booklet-stage min-h-[100dvh] w-full flex items-center justify-center md:p-4 transition-colors duration-1000"
      style={{ backgroundColor: emotionalState.paperTheme.outerStage }}
    >
      {/* Mobile-first Vertical Paper Booklet with live mood-shifting surface */}
      <main
        className="relative w-full h-[100dvh] md:h-[min(770px,92dvh)] md:min-h-[590px] md:w-[426px] paper-surface md:rounded-[26px] shadow-[0_28px_70px_rgba(0,0,0,0.48)] border-0 md:border border-[#DFD3C3]/80 overflow-hidden flex flex-col"
        style={{ backgroundColor: emotionalState.paperTheme.paperBg }}
      >
        {/* Full-bleed Living Hand-Drawn Character + Transition Canvas Layer */}
        <StoryCanvas
          theme={effectiveScene.theme}
          pose={emotionalState.pose}
          mood={emotionalState.mood}
          transitionSpec={transitionSpec}
          onTransitionMidpoint={handleCanvasTransitionMidpoint}
          onTransitionComplete={handleCanvasTransitionComplete}
          dimArt={currentScene.type === 'question' && !screeningBlockedBy}
        />

        {/* Minimal Top Header: Progress Bar + Scene-Reactive Sound + Admin */}
        <header
          className="relative z-20 px-5 pt-4 pb-2.5 transition-colors duration-1000"
          style={{
            background: `linear-gradient(to bottom, ${emotionalState.paperTheme.paperBg}F2, ${emotionalState.paperTheme.paperBg}B8, transparent)`,
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-serif-thai font-semibold text-[#4A3B32] tracking-wide">
              ระหว่างเรา
            </span>
            <div className="flex items-center gap-1">
              <AmbientAudioToggle
                ref={audioRef}
                mood={emotionalState.mood}
                onEnabledChange={setAudioEnabled}
              />
              <button
                type="button"
                onClick={onOpenAdmin}
                title="เข้าสู่ระบบผู้ดูแล (Admin Dashboard)"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs text-[#7C6556] hover:text-[#4A3B32] hover:bg-[#EDE4D3]/70 transition-colors cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                <span>Admin</span>
              </button>
            </div>
          </div>

          {/* Subtle Editorial Progress Bar */}
          <div className="space-y-1">
            <div className="w-full h-1 bg-[#DFD3C3]/80 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{
                  width: `${progressPercent}%`,
                  backgroundColor: emotionalState.paperTheme.accent,
                }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-[#8C7768]">
              <span>
                {currentScene.part
                  ? `ส่วนที่ ${currentScene.part.partNumber}: ${currentScene.part.title}`
                  : currentScene.type === 'ending'
                    ? 'เสร็จสมบูรณ์ • ของที่ระลึกพร้อมแล้ว'
                    : 'ความคืบหน้า'}
              </span>
              <span>{progressPercent}%</span>
            </div>
          </div>
        </header>

        {/* Paper Content Overlay with Sequential Fade-Out -> Transition Gate -> Reveal */}
        <div
          key={screeningBlockedBy ? 'screening-exit' : currentScene.key}
          className={`relative z-10 px-6 pb-5 pt-2 flex-1 flex flex-col min-h-0 transition-all duration-300 ease-out ${
            isExiting
              ? 'opacity-0 translate-y-1.5 pointer-events-none'
              : 'opacity-100 translate-y-0 pointer-events-auto'
          }`}
        >
          {screeningBlockedBy
            ? renderScreeningExit()
            : currentScene.type === 'cover'
              ? renderCover()
              : currentScene.type === 'beat'
                ? renderStoryBeat()
                : currentScene.type === 'question'
                  ? renderQuestion()
                  : renderEnding()}
        </div>
      </main>

      {/* VichaCheewit-inspired Souvenir Card Carousel & High-DPI PNG Exporter */}
      <MemoryCardModal
        open={souvenirOpen}
        onClose={() => setSouvenirOpen(false)}
        archetype={archetype}
        personalQuote={personalQuote}
        respondentId={submittedResult?.respondentId || respondentId}
      />
    </div>
  );
}
