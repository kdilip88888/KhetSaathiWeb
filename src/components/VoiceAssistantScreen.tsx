import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRightCircle, Hand } from 'lucide-react';
import { EVIDENCE_SHOT_ORDER, UI_COPY } from '../data/i18n';
import { createInitialChecklist, type ToolExecutionContext } from '../services/claimTools';
import { LiveVoiceController } from '../services/liveVoiceController';
import type {
  AssistantStatus,
  ChecklistItemKey,
  ChecklistItemState,
  EvidenceShotState,
  EvidenceShotType,
  LanguageCode,
  LiveErrorState,
  MediaEvidenceItem,
  SubmittedClaimReceipt,
} from '../types/khetsaathi';
import { ChecklistPanel } from './ChecklistPanel';
import { StatusChip } from './common/StatusChip';
import { LanguageSwitch } from './LanguageSwitch';
import { AppShell } from './layout/AppShell';
import { ActivePromptCard } from './voice/ActivePromptCard';
import { ErrorBanner } from './voice/ErrorBanner';
import { EvidenceModePanel } from './voice/EvidenceModePanel';
import { ReceiptBanner } from './voice/ReceiptBanner';
import { WaveformMic } from './WaveformMic';

interface VoiceAssistantScreenProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  initialIntent: 'new_claim' | 'check_status';
  autoStart?: boolean;
  onBackHome: () => void;
}

function createInitialEvidenceShots(): Record<EvidenceShotType, EvidenceShotState> {
  return {
    wide_field: { type: 'wide_field', captured: false },
    damage_closeup: { type: 'damage_closeup', captured: false },
    boundary_marker: { type: 'boundary_marker', captured: false },
    sign_of_event: { type: 'sign_of_event', captured: false },
    crop_identity: { type: 'crop_identity', captured: false },
  };
}

export function VoiceAssistantScreen({
  language,
  onLanguageChange,
  initialIntent,
  autoStart = false,
  onBackHome,
}: VoiceAssistantScreenProps) {
  const copy = UI_COPY[language];

  const [status, setStatus] = useState<AssistantStatus>('idle');
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [activePrompt, setActivePrompt] = useState<string>(copy.startMicPrompt);
  const [userTranscript, setUserTranscript] = useState<string>('');
  const [checklist, setChecklist] = useState<Record<ChecklistItemKey, ChecklistItemState>>(
    () => createInitialChecklist()
  );
  const [mediaItems, setMediaItems] = useState<MediaEvidenceItem[]>([]);
  const [evidenceOpen, setEvidenceOpen] = useState<boolean>(false);
  const [evidenceShots, setEvidenceShots] = useState<
    Record<EvidenceShotType, EvidenceShotState>
  >(() => createInitialEvidenceShots());
  const [errorState, setErrorState] = useState<LiveErrorState | null>(null);
  const [receipt, setReceipt] = useState<SubmittedClaimReceipt | null>(null);

  const checklistRef = useRef(checklist);
  checklistRef.current = checklist;

  const languageRef = useRef(language);
  languageRef.current = language;

  const mediaItemsRef = useRef<MediaEvidenceItem[]>([]);
  mediaItemsRef.current = mediaItems;

  const evidenceShotsRef = useRef(evidenceShots);
  evidenceShotsRef.current = evidenceShots;

  const latestEvidenceFrameRef = useRef<{ base64: string; dataUrl: string } | null>(null);
  const evidencePanelWrapRef = useRef<HTMLDivElement | null>(null);
  const liveCtrlRef = useRef<LiveVoiceController | null>(null);
  const sessionGenRef = useRef(0);
  const isActiveRef = useRef(false);

  const handleAutoLanguageSync = useCallback(
    (detected: LanguageCode) => {
      if (detected !== languageRef.current) {
        languageRef.current = detected;
        onLanguageChange(detected);
      }
    },
    [onLanguageChange]
  );

  const updateChecklistField = useCallback(
    (key: ChecklistItemKey, value: string, verified: boolean) => {
      setChecklist((prev) => {
        const next = {
          ...prev,
          [key]: { key, value, verified, updatedAt: Date.now() },
        };
        checklistRef.current = next;
        return next;
      });
    },
    []
  );

  const syncEvidenceChecklistItem = useCallback(
    (
      nextShots: Record<EvidenceShotType, EvidenceShotState>,
      nextItems: MediaEvidenceItem[]
    ) => {
      const capturedShots = EVIDENCE_SHOT_ORDER.filter((t) => nextShots[t]?.captured);
      const livePhotos = nextItems.filter(
        (item) =>
          item.kind === 'photo' &&
          (item.source === 'live_camera' || item.source === 'dummy_sample')
      ).length;

      if (capturedShots.length > 0 || livePhotos > 0) {
        const summary =
          capturedShots.length > 0
            ? `Evidence: ${capturedShots.length}/5 shots (${capturedShots.join(', ')})`
            : `${livePhotos} live photo(s)`;
        updateChecklistField('crop_damage_media', summary, true);
      }
    },
    [updateChecklistField]
  );

  const recordShotCapture = useCallback(
    (
      shotType: EvidenceShotType,
      observation: string,
      frameData?: { base64: string; dataUrl: string } | null
    ) => {
      const frame = frameData ?? latestEvidenceFrameRef.current;
      const capturedAt = new Date().toISOString();

      const nextShots: Record<EvidenceShotType, EvidenceShotState> = {
        ...evidenceShotsRef.current,
        [shotType]: {
          type: shotType,
          captured: true,
          observation,
          previewUrl: frame?.dataUrl,
          capturedAt,
        },
      };
      evidenceShotsRef.current = nextShots;
      setEvidenceShots(nextShots);

      let nextItems = mediaItemsRef.current;
      if (frame?.dataUrl) {
        const approxBytes = Math.round((frame.base64.length * 3) / 4);
        nextItems = [
          ...mediaItemsRef.current,
          {
            id: `evidence-${shotType}-${Date.now()}`,
            kind: 'photo',
            source: 'live_camera',
            shotType,
            name: `${shotType}.jpg`,
            mimeType: 'image/jpeg',
            sizeBytes: approxBytes,
            previewUrl: frame.dataUrl,
            capturedAt,
          },
        ];
        mediaItemsRef.current = nextItems;
        setMediaItems(nextItems);
      }

      syncEvidenceChecklistItem(nextShots, nextItems);

      const remainingShots = EVIDENCE_SHOT_ORDER.filter(
        (t) => !nextShots[t]?.captured
      );
      const capturedCount = EVIDENCE_SHOT_ORDER.length - remainingShots.length;

      if (remainingShots.length === 0) {
        setEvidenceOpen(false);
      }

      return { capturedCount, remainingShots };
    },
    [syncEvidenceChecklistItem]
  );

  const handleAddUploadedItems = useCallback(
    (added: MediaEvidenceItem[]) => {
      const nextItems = [...mediaItemsRef.current, ...added];
      mediaItemsRef.current = nextItems;
      setMediaItems(nextItems);
      syncEvidenceChecklistItem(evidenceShotsRef.current, nextItems);
    },
    [syncEvidenceChecklistItem]
  );

  const handleRemoveMediaItem = useCallback(
    (id: string) => {
      const target = mediaItemsRef.current.find((i) => i.id === id);
      if (target?.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      const nextItems = mediaItemsRef.current.filter((item) => item.id !== id);
      mediaItemsRef.current = nextItems;
      setMediaItems(nextItems);
      syncEvidenceChecklistItem(evidenceShotsRef.current, nextItems);
    },
    [syncEvidenceChecklistItem]
  );

  const handleCaptureDummyStep = useCallback(
    (
      shotType: EvidenceShotType,
      _base64Jpeg: string,
      dataUrl: string,
      sizeBytes: number,
      observation: string
    ) => {
      const nowIso = new Date().toISOString();
      const nextShots: Record<EvidenceShotType, EvidenceShotState> = {
        ...evidenceShotsRef.current,
        [shotType]: {
          type: shotType,
          captured: true,
          observation,
          previewUrl: dataUrl,
          capturedAt: nowIso,
        },
      };
      evidenceShotsRef.current = nextShots;
      setEvidenceShots(nextShots);

      const withoutThisShot = mediaItemsRef.current.filter(
        (m) => !(m.source === 'dummy_sample' && m.shotType === shotType)
      );
      const nextItems: MediaEvidenceItem[] = [
        ...withoutThisShot,
        {
          id: `dummy-photo-${shotType}-${Date.now()}`,
          kind: 'photo',
          source: 'dummy_sample',
          shotType,
          name: `dummy-${shotType}.jpg`,
          mimeType: 'image/jpeg',
          sizeBytes,
          previewUrl: dataUrl,
          capturedAt: nowIso,
        },
      ];
      mediaItemsRef.current = nextItems;
      setMediaItems(nextItems);
      syncEvidenceChecklistItem(nextShots, nextItems);
    },
    [syncEvidenceChecklistItem]
  );

  const handleAttachDummyVideo = useCallback(
    (dummyVideo: { videoUrl: string; mimeType: string; sizeBytes: number }) => {
      const nowIso = new Date().toISOString();
      const withoutDummyVideo = mediaItemsRef.current.filter(
        (m) => !(m.source === 'dummy_sample' && m.kind === 'video')
      );
      const nextItems: MediaEvidenceItem[] = [
        ...withoutDummyVideo,
        {
          id: `dummy-video-${Date.now()}`,
          kind: 'video',
          source: 'dummy_sample',
          name: 'dummy-crop-loss-walkthrough.webm',
          mimeType: dummyVideo.mimeType,
          sizeBytes: dummyVideo.sizeBytes,
          previewUrl: dummyVideo.videoUrl,
          capturedAt: nowIso,
        },
      ];
      mediaItemsRef.current = nextItems;
      setMediaItems(nextItems);
      syncEvidenceChecklistItem(evidenceShotsRef.current, nextItems);
    },
    [syncEvidenceChecklistItem]
  );

  const handleLoadDummyEvidenceAll = useCallback(
    (
      dummyPhotos: Array<{
        shotType: EvidenceShotType;
        base64Jpeg: string;
        dataUrl: string;
        sizeBytes: number;
        observation: string;
      }>,
      dummyVideo: { videoUrl: string; mimeType: string; sizeBytes: number } | null
    ) => {
      const nowIso = new Date().toISOString();
      const nextShots = { ...evidenceShotsRef.current };
      const addedMedia: MediaEvidenceItem[] = [];

      dummyPhotos.forEach((p) => {
        nextShots[p.shotType] = {
          type: p.shotType,
          captured: true,
          observation: p.observation,
          previewUrl: p.dataUrl,
          capturedAt: nowIso,
        };
        addedMedia.push({
          id: `dummy-photo-${p.shotType}-${Date.now()}`,
          kind: 'photo',
          source: 'dummy_sample',
          shotType: p.shotType,
          name: `dummy-${p.shotType}.jpg`,
          mimeType: 'image/jpeg',
          sizeBytes: p.sizeBytes,
          previewUrl: p.dataUrl,
          capturedAt: nowIso,
        });
      });

      if (dummyVideo) {
        addedMedia.push({
          id: `dummy-video-${Date.now()}`,
          kind: 'video',
          source: 'dummy_sample',
          name: 'dummy-crop-loss-walkthrough.webm',
          mimeType: dummyVideo.mimeType,
          sizeBytes: dummyVideo.sizeBytes,
          previewUrl: dummyVideo.videoUrl,
          capturedAt: nowIso,
        });
      }

      evidenceShotsRef.current = nextShots;
      setEvidenceShots(nextShots);

      const nonDummy = mediaItemsRef.current.filter(
        (m) => m.source !== 'dummy_sample'
      );
      const nextItems = [...nonDummy, ...addedMedia];
      mediaItemsRef.current = nextItems;
      setMediaItems(nextItems);
      syncEvidenceChecklistItem(nextShots, nextItems);
    },
    [syncEvidenceChecklistItem]
  );

  const toolContext: ToolExecutionContext = {
    getChecklist: () => checklistRef.current,
    getMediaCount: () => mediaItemsRef.current.length,
    getLivePhotoCount: () =>
      mediaItemsRef.current.filter(
        (item) =>
          item.kind === 'photo' &&
          (item.source === 'live_camera' || item.source === 'dummy_sample')
      ).length,
    updateChecklistItem: updateChecklistField,
    onLanguageDetected: handleAutoLanguageSync,
    onRequestEvidenceMode: () => {
      setEvidenceOpen(true);
    },
    onCaptureEvidenceShot: (shotType, observation) =>
      recordShotCapture(shotType, observation),
    recordToolLog: () => {
      // Telemetry tracked silently
    },
    onClaimSubmitted: (submitted) => {
      setReceipt(submitted);
    },
  };

  const stopSession = useCallback(async () => {
    sessionGenRef.current += 1;
    isActiveRef.current = false;
    setEvidenceOpen(false);
    const ctrl = liveCtrlRef.current;
    liveCtrlRef.current = null;
    if (ctrl) {
      await ctrl.stop();
    }
    setIsMuted(false);
    setAudioLevel(0);
  }, []);

  const startSession = useCallback(async () => {
    const myGen = ++sessionGenRef.current;
    const prevCtrl = liveCtrlRef.current;
    liveCtrlRef.current = null;
    isActiveRef.current = false;
    if (prevCtrl) {
      await prevCtrl.stop();
    }
    if (myGen !== sessionGenRef.current) {
      return;
    }

    setErrorState(null);
    setReceipt(null);
    setEvidenceOpen(false);
    setEvidenceShots(createInitialEvidenceShots());
    setMediaItems([]);
    mediaItemsRef.current = [];
    setChecklist(createInitialChecklist());
    isActiveRef.current = true;

    const intentHint =
      initialIntent === 'check_status'
        ? 'Begin the session now.'
        : 'Begin the session now.';

    const live = new LiveVoiceController({
      onStatusChange: setStatus,
      onActivePromptChange: setActivePrompt,
      onUserTranscriptChange: setUserTranscript,
      onAutoLanguageDetected: handleAutoLanguageSync,
      onAudioLevel: setAudioLevel,
      onLatencyEvent: () => {
        // Latency panel hidden
      },
      onError: (err) => {
        setErrorState(err);
        isActiveRef.current = false;
      },
      toolContext,
    });
    liveCtrlRef.current = live;
    await live.start(languageRef.current, intentHint);
  }, [handleAutoLanguageSync, initialIntent]);

  useEffect(() => {
    if (autoStart) {
      void startSession();
    }
    return () => {
      void stopSession();
    };
  }, [autoStart, startSession, stopSession]);

  const handleLanguageSwitch = (nextLang: LanguageCode) => {
    onLanguageChange(nextLang);
    if (liveCtrlRef.current && isActiveRef.current) {
      void liveCtrlRef.current.switchLanguage(nextLang);
    } else {
      setActivePrompt(UI_COPY[nextLang].startMicPrompt);
    }
  };

  const handleInterrupt = () => {
    if (liveCtrlRef.current && isActiveRef.current) {
      liveCtrlRef.current.interruptAgent();
    } else {
      setStatus('interrupted');
    }
  };

  const handleNudgeNext = () => {
    if (liveCtrlRef.current && isActiveRef.current) {
      void liveCtrlRef.current.nudgeNextQuestion();
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    liveCtrlRef.current?.setMuted(nextMuted);
  };

  const handleToggleEvidenceMode = (open: boolean) => {
    setEvidenceOpen(open);
    if (liveCtrlRef.current && isActiveRef.current) {
      const remaining = EVIDENCE_SHOT_ORDER.filter(
        (t) => !evidenceShotsRef.current[t]?.captured
      );
      void liveCtrlRef.current.notifyEvidenceModeChanged(open, remaining);
    }
  };

  const handleEvidenceFrameCaptured = (
    base64Jpeg: string,
    dataUrl: string,
    frameIndex: number
  ) => {
    latestEvidenceFrameRef.current = { base64: base64Jpeg, dataUrl };
    if (liveCtrlRef.current && isActiveRef.current) {
      void liveCtrlRef.current.sendEvidenceVideoFrame(base64Jpeg, frameIndex);
    }
  };

  const handleManualCaptureShot = (
    shotType: EvidenceShotType,
    base64Jpeg: string,
    dataUrl: string
  ) => {
    latestEvidenceFrameRef.current = { base64: base64Jpeg, dataUrl };
    const { remainingShots } = recordShotCapture(
      shotType,
      'Captured manually via Evidence Mode',
      { base64: base64Jpeg, dataUrl }
    );
    if (liveCtrlRef.current && isActiveRef.current) {
      if (remainingShots.length === 0) {
        const summary = checklistRef.current.crop_damage_media.value || 'All 5 shots captured';
        void liveCtrlRef.current.notifyStep9EvidenceComplete(summary);
      } else {
        void liveCtrlRef.current.sendPhotoEvidence(base64Jpeg, `${shotType}.jpg`, true);
      }
    }
  };

  const handleProceedToStep10 = () => {
    setEvidenceOpen(false);
    const summary =
      checklistRef.current.crop_damage_media.value || 'Live evidence captured';
    if (liveCtrlRef.current && isActiveRef.current) {
      void liveCtrlRef.current.notifyStep9EvidenceComplete(summary);
    }
  };

  const livePhotoCount = mediaItems.filter(
    (item) =>
      item.kind === 'photo' &&
      (item.source === 'live_camera' || item.source === 'dummy_sample')
  ).length;

  const isStep8Done = Boolean(checklist.affected_area_pct?.value?.trim());

  useEffect(() => {
    if ((isStep8Done || evidenceOpen) && evidenceOpen && evidencePanelWrapRef.current) {
      evidencePanelWrapRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [isStep8Done, evidenceOpen]);

  const isSessionActive =
    status === 'connecting' ||
    status === 'listening' ||
    status === 'speaking' ||
    status === 'interrupted';

  return (
    <AppShell
      title={copy.voiceAssistantTitle}
      subtitle="PM Fasal Bima Yojana"
      backLabel={copy.backHome}
      onBack={() => void stopSession().then(onBackHome)}
      rightSlot={<StatusChip status={status} language={language} />}
    >
      {receipt ? (
        <div className="py-2">
          <ReceiptBanner
            receipt={receipt}
            checklist={checklist}
            language={language}
            onStartNewClaim={() => void startSession()}
            onBackHome={() => void stopSession().then(onBackHome)}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-start">
          {/* Left Stage */}
          <div className="flex flex-col gap-4 md:sticky md:top-24 md:col-span-6 lg:col-span-5">
            <LanguageSwitch
              language={language}
              onChange={handleLanguageSwitch}
              compact
            />

            {errorState && <ErrorBanner error={errorState} />}

            <WaveformMic
              status={status}
              audioLevel={audioLevel}
              isMuted={isMuted}
              isActiveSession={isSessionActive}
              onPrimaryMicPress={() => {
                if (!isSessionActive) {
                  void startSession();
                } else {
                  handleToggleMute();
                }
              }}
              onToggleMute={handleToggleMute}
              onStopSession={() => void stopSession()}
              tapToSpeakLabel={copy.tapToSpeak}
              stopLabel={copy.stopSession}
            />

            {/* Interrupt & Continue Controls */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleInterrupt}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#C2410C] bg-orange-50 px-4 py-3 text-base font-black text-[#C2410C] shadow-sm transition-colors hover:bg-[#EA580C] hover:text-white active:scale-[0.99] focus:outline-none focus:ring-4 focus:ring-orange-300"
              >
                <Hand className="h-5 w-5" />
                <span>{copy.interruptAgent}</span>
              </button>

              <button
                type="button"
                onClick={handleNudgeNext}
                disabled={!isSessionActive}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#14532D] bg-green-50 px-4 py-3 text-base font-black text-[#14532D] shadow-sm transition-colors hover:bg-[#14532D] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ArrowRightCircle className="h-5 w-5" />
                <span>{copy.continueNudge}</span>
              </button>
            </div>

            <ActivePromptCard
              language={language}
              activePrompt={activePrompt}
              userTranscript={userTranscript}
            />
          </div>

          {/* Right Workspace */}
          <div className="flex flex-col gap-4 md:col-span-6 lg:col-span-7">
            <ChecklistPanel
              checklist={checklist}
              language={language}
              title={copy.checklistTitle}
              isSessionActive={isSessionActive}
            />

            {(isStep8Done || evidenceOpen) && (
              <div ref={evidencePanelWrapRef}>
                <EvidenceModePanel
                  language={language}
                  isOpen={evidenceOpen}
                  isSessionActive={isSessionActive}
                  shots={evidenceShots}
                  mediaItems={mediaItems}
                  livePhotoCount={livePhotoCount}
                  onToggle={handleToggleEvidenceMode}
                  onFrameCaptured={handleEvidenceFrameCaptured}
                  onManualCaptureShot={handleManualCaptureShot}
                  onAddUploadedItems={handleAddUploadedItems}
                  onRemoveMediaItem={handleRemoveMediaItem}
                  onLoadDummyEvidenceAll={handleLoadDummyEvidenceAll}
                  onCaptureDummyStep={handleCaptureDummyStep}
                  onAttachDummyVideo={handleAttachDummyVideo}
                  onProceedToStep10={handleProceedToStep10}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
