import type { FunctionResponse, LiveSession } from 'firebase/ai';
import {
  KHETSAATHI_FUNCTION_DECLARATIONS,
  executeClaimTool,
  getChecklistProgress,
  type ToolExecutionContext,
} from './claimTools';
import { createKhetSaathiLiveModel, ensureAnonymousAuth } from './firebaseClient';
import {
  clearLastWsClose,
  getLastWsClose,
  installWsCloseObserver,
} from './wsCloseObserver';
import type {
  AssistantStatus,
  LanguageCode,
  LatencyEvent,
  LiveErrorState,
} from '../types/khetsaathi';

const SERVER_INPUT_SAMPLE_RATE = 16000;
const SERVER_OUTPUT_SAMPLE_RATE = 24000;
const WORKLET_NAME = 'khetsaathi-pcm-processor';

const PCM_WORKLET_CODE = `
class KhetSaathiPcmProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.targetSampleRate = options.processorOptions.targetSampleRate || 16000;
    this.inputSampleRate = sampleRate;
  }

  process(inputs) {
    const input = inputs[0];
    if (input && input.length > 0 && input[0].length > 0) {
      const pcmData = input[0];
      let sumSquares = 0;
      for (let i = 0; i < pcmData.length; i++) {
        sumSquares += pcmData[i] * pcmData[i];
      }
      const rms = Math.sqrt(sumSquares / pcmData.length);

      const outLen = Math.max(1, Math.round((pcmData.length * this.targetSampleRate) / this.inputSampleRate));
      const resampledInt16 = new Int16Array(outLen);
      const ratio = pcmData.length / outLen;
      for (let i = 0; i < outLen; i++) {
        const s = Math.max(-1, Math.min(1, pcmData[Math.floor(i * ratio)]));
        resampledInt16[i] = s < 0 ? s * 32768 : s * 32767;
      }

      this.port.postMessage({ pcm16: resampledInt16.buffer, rms }, [resampledInt16.buffer]);
    }
    return true;
  }
}
registerProcessor('${WORKLET_NAME}', KhetSaathiPcmProcessor);
`;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export interface LiveVoiceCallbacks {
  onStatusChange: (status: AssistantStatus) => void;
  onActivePromptChange: (text: string) => void;
  onUserTranscriptChange: (text: string) => void;
  onAutoLanguageDetected: (language: LanguageCode) => void;
  onAudioLevel: (level: number) => void;
  onLatencyEvent: (event: LatencyEvent) => void;
  onError: (err: LiveErrorState) => void;
  toolContext: ToolExecutionContext;
}

const MARATHI_MARKERS = [
  'आहे',
  'आहेत',
  'माझं',
  'माझे',
  'माझा',
  'माझी',
  'तुम्ही',
  'मी',
  'होय',
  'नाही',
  'कशामुळे',
  'गाव',
  'शेत',
  'पीक',
  'गट',
  'किती',
  'झाले',
  'झाली',
  'म्हणजे',
  'नमस्कार',
  'सांगा',
  'हो',
];

const HINDI_MARKERS = [
  'है',
  'हैं',
  'हूँ',
  'मेरा',
  'मेरी',
  'मेरे',
  'नाम',
  'हाँ',
  'नहीं',
  'कैसे',
  'गाँव',
  'फसल',
  'खसरा',
  'हुआ',
  'हुई',
  'नमस्ते',
  'बताइए',
  'जी',
];

function detectSpokenLanguageFromTranscript(text: string): LanguageCode | null {
  const trimmed = text.trim();
  if (trimmed.length < 3) return null;

  const hasDevanagari = /[\u0900-\u097F]/.test(trimmed);
  if (hasDevanagari) {
    const words = trimmed.split(/\s+/);
    let mrScore = 0;
    let hiScore = 0;
    for (const w of words) {
      if (MARATHI_MARKERS.some((m) => w === m || w.includes(m))) mrScore += 1;
      if (HINDI_MARKERS.some((h) => w === h || w.includes(h))) hiScore += 1;
    }
    if (mrScore > hiScore) return 'mr';
    if (hiScore > mrScore) return 'hi';
    return null;
  }

  // English detection only when clear English words are spoken (ignore pure policy/number codes)
  const englishWords = trimmed.match(/\b[A-Za-z]{2,}\b/g) ?? [];
  const meaningfulWords = englishWords.filter((w) => w.toUpperCase() !== 'PMFBY');
  if (meaningfulWords.length >= 2) {
    return 'en';
  }
  return null;
}

const SWITCH_LANG_MESSAGES: Record<LanguageCode, string> = {
  en: 'The farmer switched to English. Continue speaking in English in short calm sentences and ask the next missing checklist item.',
  hi: 'The farmer switched to Hindi. Continue speaking in Hindi in short calm sentences and ask the next missing checklist item.',
  mr: 'The farmer switched to Marathi. Continue speaking in Marathi in short calm sentences and ask the next missing checklist item.',
};

export class LiveVoiceController {
  private callbacks: LiveVoiceCallbacks;
  private session: LiveSession | null = null;
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private workletUrl: string | null = null;

  private playbackQueue: ArrayBuffer[] = [];
  private scheduledSources: AudioBufferSourceNode[] = [];
  private nextStartTime = 0;
  private isPlaybackLoopRunning = false;
  private isStopped = false;
  private isMuted = false;

  private activePromptBuffer = '';
  private userTranscriptBuffer = '';
  private consecutiveSpeechFrames = 0;
  private isAssistantSpeaking = false;
  private speakingStartedAt = 0;
  private playbackEndedAt = 0;
  private playbackEpoch = 0;
  private shouldResetPromptOnNextTurn = false;
  private awaitingInitialGreeting = false;
  private initialGreetingTimer: number | null = null;
  private currentTurnHadAudio = false;

  // Latency instrumentation state
  private isUserSpeakingVad = false;
  private vadSpeechFrames = 0;
  private lastSpeechActivePerfAt = 0;
  private lastSpeechActiveWallAt = 0;
  private pendingUtteranceEndAt: number | null = null;
  private pendingFrameSentAt: number | null = null;
  private pendingFrameIndex = 0;

  constructor(callbacks: LiveVoiceCallbacks) {
    this.callbacks = callbacks;
    installWsCloseObserver();
  }

  async start(language: LanguageCode, initialIntentPrompt?: string): Promise<void> {
    this.isStopped = false;
    this.activePromptBuffer = '';
    this.userTranscriptBuffer = '';
    clearLastWsClose();
    this.callbacks.onStatusChange('connecting');

    try {
      if (
        typeof AudioWorkletNode === 'undefined' ||
        typeof AudioContext === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        throw new Error(
          'Browser Web Audio API / AudioWorklet / Microphone access is not supported in this environment.'
        );
      }

      await ensureAnonymousAuth();
      if (this.isStopped) {
        await this.cleanupResources();
        return;
      }

      this.audioContext = new AudioContext();
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }
      if (this.isStopped) {
        await this.cleanupResources();
        return;
      }

      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (this.isStopped) {
        await this.cleanupResources();
        return;
      }

      const blob = new Blob([PCM_WORKLET_CODE], { type: 'application/javascript' });
      this.workletUrl = URL.createObjectURL(blob);
      await this.audioContext.audioWorklet.addModule(this.workletUrl);

      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.workletNode = new AudioWorkletNode(this.audioContext, WORKLET_NAME, {
        processorOptions: { targetSampleRate: SERVER_INPUT_SAMPLE_RATE },
      });
      this.sourceNode.connect(this.workletNode);

      const liveModel = createKhetSaathiLiveModel(
        language,
        KHETSAATHI_FUNCTION_DECLARATIONS
      );
      this.session = await liveModel.connect();

      if (this.isStopped) {
        await this.stop();
        return;
      }

      if (initialIntentPrompt) {
        this.awaitingInitialGreeting = true;
        this.initialGreetingTimer = window.setTimeout(() => {
          this.awaitingInitialGreeting = false;
        }, 4500);
      }

      this.callbacks.onStatusChange('listening');

      this.workletNode.port.onmessage = (
        event: MessageEvent<{ pcm16: ArrayBuffer; rms: number }>
      ) => {
        if (this.isStopped || !this.session || this.session.isClosed) {
          return;
        }

        const { pcm16, rms } = event.data;
        const normalizedLevel = this.isMuted ? 0 : Math.min(1, rms * 8);
        this.callbacks.onAudioLevel(normalizedLevel);

        if (this.isMuted) {
          return;
        }

        // Do not stream room noise during initial greeting handshake before assistant finishes greeting
        if (this.awaitingInitialGreeting) {
          return;
        }

        // Acoustic echo gate: do not stream speaker audio/echo back to Gemini while
        // the assistant is speaking or during the 450ms room-echo tail after playback.
        // Local barge-in detection still listens for loud sustained user speech.
        const pastStartGrace = Date.now() - this.speakingStartedAt > 350;
        const inEchoTail =
          !this.isAssistantSpeaking && Date.now() - this.playbackEndedAt < 450;

        if (this.isAssistantSpeaking) {
          if (pastStartGrace && rms > 0.14) {
            this.consecutiveSpeechFrames += 1;
            if (this.consecutiveSpeechFrames >= 24) {
              this.consecutiveSpeechFrames = 0;
              this.handleInterruption('user_spoke_over');
              // Fall through to send this interrupted speech frame
            } else {
              return;
            }
          } else {
            this.consecutiveSpeechFrames = 0;
            return;
          }
        } else if (inEchoTail) {
          this.consecutiveSpeechFrames = 0;
          return;
        }

        // Client-side speech activity tracking for utterance-end -> first-audio latency
        const nowPerf = performance.now();
        const nowWall = Date.now();
        if (rms > 0.04) {
          this.vadSpeechFrames += 1;
          this.lastSpeechActivePerfAt = nowPerf;
          this.lastSpeechActiveWallAt = nowWall;
          if (this.vadSpeechFrames >= 4) {
            this.isUserSpeakingVad = true;
            this.pendingUtteranceEndAt = null;
          }
        } else {
          this.vadSpeechFrames = 0;
          if (
            this.isUserSpeakingVad &&
            nowWall - this.lastSpeechActiveWallAt >= 550
          ) {
            this.isUserSpeakingVad = false;
            this.pendingUtteranceEndAt = this.lastSpeechActivePerfAt;
          }
        }

        // (Echo gate above handles barge-in while speaking)

        const base64 = arrayBufferToBase64(pcm16);
        void this.session.sendAudioRealtime({
          mimeType: 'audio/pcm',
          data: base64,
        });
      };

      void this.runReceiveLoop();

      if (initialIntentPrompt) {
        await this.session.send(initialIntentPrompt, true);
      }
    } catch (err) {
      this.reportError(err, 'LiveVoiceController.start');
      await this.cleanupResources();
    }
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted) {
      this.callbacks.onAudioLevel(0);
    }
  }

  async switchLanguage(language: LanguageCode): Promise<void> {
    if (!this.session || this.session.isClosed || this.isStopped) {
      return;
    }
    try {
      this.stopAudioPlayback();
      this.activePromptBuffer = '';
      await this.session.send(SWITCH_LANG_MESSAGES[language], true);
    } catch (err) {
      this.reportError(err, 'LiveVoiceController.switchLanguage');
    }
  }

  async nudgeNextQuestion(): Promise<void> {
    if (!this.session || this.session.isClosed || this.isStopped) {
      return;
    }
    const progress = getChecklistProgress(this.callbacks.toolContext.getChecklist());
    const livePhotos = this.callbacks.toolContext.getLivePhotoCount();
    let prompt = 'All 10 checklist items are complete. Ask if the farmer needs anything else.';

    if (progress.nextRequiredField === 'crop_damage_media' || (progress.nextRequiredField === 'farmer_confirmation' && livePhotos < 1)) {
      this.callbacks.toolContext.onRequestEvidenceMode();
      prompt =
        'Step 9 (Evidence Mode) is required next. Rear camera 1 FPS Evidence Mode is now open on screen. Guide the farmer to show wide_field, damage_closeup, boundary_marker, sign_of_event, and crop_identity, and call capture_evidence when visible.';
    } else if (progress.nextRequiredField === 'farmer_confirmation') {
      prompt =
        'Steps 1–9 are complete including the live crop damage photo. Call validate_claim now, read back all recorded details clearly for Step 10 (farmer_confirmation), and ask for a clear yes.';
    } else if (progress.nextRequiredField) {
      prompt = `Please continue now and ask the farmer for the next missing checklist field: ${progress.nextRequiredField}.`;
    }

    try {
      this.stopAudioPlayback();
      this.activePromptBuffer = '';
      await this.session.send(prompt, true);
    } catch (err) {
      this.reportError(err, 'LiveVoiceController.nudgeNextQuestion');
    }
  }

  async notifyStep9EvidenceComplete(summary: string): Promise<void> {
    if (!this.session || this.session.isClosed || this.isStopped) {
      return;
    }
    try {
      this.stopAudioPlayback();
      this.activePromptBuffer = '';
      await this.session.send(
        `Step 9 (Evidence Mode — ${summary}) is complete and verified. Briefly acknowledge the captured crop evidence, call validate_claim, and IMMEDIATELY proceed to Step 10 (farmer_confirmation): read back all recorded details clearly and ask the farmer for a clear yes.`,
        true
      );
    } catch (err) {
      console.warn('[KhetSaathi Step 9 Notify Warning]', err);
    }
  }

  async sendEvidenceVideoFrame(base64Jpeg: string, frameIndex: number): Promise<void> {
    if (!this.session || this.session.isClosed || this.isStopped) {
      return;
    }
    const sendStart = performance.now();
    try {
      await this.session.sendVideoRealtime({
        mimeType: 'image/jpeg',
        data: base64Jpeg,
      });
      const sendEnd = performance.now();
      const sendDurationMs = Math.max(0.1, Math.round((sendEnd - sendStart) * 10) / 10);

      this.pendingFrameSentAt = sendEnd;
      this.pendingFrameIndex = frameIndex;

      this.callbacks.onLatencyEvent({
        id: `frame-send-${frameIndex}-${Date.now()}`,
        timestampIso: new Date().toISOString(),
        type: 'frame_send',
        durationMs: sendDurationMs,
        detail: `Frame #${frameIndex} (768px JPEG)`,
      });
    } catch (err) {
      console.warn('[KhetSaathi Evidence Frame Send Warning]', err);
    }
  }

  async notifyEvidenceModeChanged(
    open: boolean,
    remainingShots: string[]
  ): Promise<void> {
    if (!this.session || this.session.isClosed || this.isStopped) {
      return;
    }
    try {
      if (open) {
        const listStr =
          remainingShots.length > 0
            ? remainingShots.join(', ')
            : 'wide_field, damage_closeup, boundary_marker, sign_of_event, crop_identity';
        await this.session.send(
          `Evidence video guidance mode is now OPEN. Live rear-camera frames are streaming at 1 FPS. Please guide the farmer to show these remaining shots one at a time: ${listStr}. Tell them which shot is needed next right now, and call capture_evidence when clearly visible.`,
          true
        );
      } else {
        this.pendingFrameSentAt = null;
        await this.session.send(
          'Evidence video guidance mode is now CLOSED. Continue with any remaining checklist steps or final readback.',
          true
        );
      }
    } catch (err) {
      console.warn('[KhetSaathi Evidence Mode Toggle Warning]', err);
    }
  }

  async sendPhotoEvidence(
    base64Jpeg: string,
    label: string,
    isLiveCapture = false
  ): Promise<void> {
    if (!this.session || this.session.isClosed || this.isStopped) {
      return;
    }
    try {
      await this.session.sendVideoRealtime({
        mimeType: 'image/jpeg',
        data: base64Jpeg,
      });
      const note = isLiveCapture
        ? `The farmer just captured a MANDATORY LIVE PHOTO of the damaged crop (${label}) using Live Camera. Briefly acknowledge receiving the live crop damage photo and proceed with the next missing checklist step or validate_claim / readback.`
        : `The farmer uploaded a crop damage photo (${label}). Briefly acknowledge it and continue with the next missing checklist question.`;
      await this.session.send(note, true);
    } catch (err) {
      console.warn('[KhetSaathi Media Send Warning]', err);
    }
  }

  interruptAgent(): void {
    this.handleInterruption('manual_button');
  }

  private handleInterruption(source: 'manual_button' | 'user_spoke_over' | 'server'): void {
    const hadPlayback =
      this.scheduledSources.length > 0 ||
      this.playbackQueue.length > 0 ||
      this.isAssistantSpeaking;

    this.stopAudioPlayback();

    if (hadPlayback || source === 'manual_button') {
      this.isAssistantSpeaking = false;
      this.callbacks.onStatusChange('interrupted');
      if (source === 'manual_button' && this.session && !this.session.isClosed) {
        void this.session
          .sendTextRealtime('[User pressed Interrupt. Pause and listen calmly.]')
          .catch(() => {
            // Ignore non-fatal send errors during close
          });
      }
    }
  }

  private stopAudioPlayback(): void {
    this.playbackEpoch += 1;
    const sources = [...this.scheduledSources];
    sources.forEach((src) => {
      try {
        src.stop(0);
      } catch {
        // Ignore already-stopped AudioBufferSourceNode
      }
    });
    this.scheduledSources = [];
    this.playbackQueue = [];
    this.isAssistantSpeaking = false;
    this.playbackEndedAt = 0;
    if (this.audioContext) {
      this.nextStartTime = this.audioContext.currentTime;
    }
  }

  private enqueueAndPlay(audioData: ArrayBuffer): void {
    this.playbackQueue.push(audioData);
    void this.processPlaybackQueue();
  }

  private async processPlaybackQueue(): Promise<void> {
    if (this.isPlaybackLoopRunning || !this.audioContext) {
      return;
    }
    this.isPlaybackLoopRunning = true;
    const startEpoch = this.playbackEpoch;

    if (this.audioContext.state === 'suspended') {
      try {
        await this.audioContext.resume();
      } catch {
        // Ignore resume failure
      }
    }

    while (
      this.playbackQueue.length > 0 &&
      !this.isStopped &&
      startEpoch === this.playbackEpoch
    ) {
      const pcmRaw = this.playbackQueue.shift();
      if (!pcmRaw) continue;

      try {
        const pcm16 = new Int16Array(pcmRaw);
        const frameCount = pcm16.length;
        if (frameCount === 0) continue;

        const audioBuffer = this.audioContext.createBuffer(
          1,
          frameCount,
          SERVER_OUTPUT_SAMPLE_RATE
        );
        const channelData = audioBuffer.getChannelData(0);
        for (let i = 0; i < frameCount; i++) {
          channelData[i] = pcm16[i] / 32768;
        }

        const source = this.audioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(this.audioContext.destination);

        if (!this.isAssistantSpeaking) {
          this.speakingStartedAt = Date.now();
        }
        this.isAssistantSpeaking = true;
        this.callbacks.onStatusChange('speaking');
        this.scheduledSources.push(source);

        source.onended = () => {
          this.scheduledSources = this.scheduledSources.filter((s) => s !== source);
          if (
            this.scheduledSources.length === 0 &&
            this.playbackQueue.length === 0 &&
            !this.isStopped
          ) {
            this.isAssistantSpeaking = false;
            this.playbackEndedAt = Date.now();
            this.callbacks.onStatusChange('listening');
          }
        };

        this.nextStartTime = Math.max(this.audioContext.currentTime, this.nextStartTime);
        source.start(this.nextStartTime);
        this.nextStartTime += audioBuffer.duration;
      } catch (err) {
        console.error('[KhetSaathi Audio Playback Error]', err);
      }
    }

    this.isPlaybackLoopRunning = false;
  }

  private async runReceiveLoop(): Promise<void> {
    if (!this.session) return;

    try {
      for await (const msg of this.session.receive()) {
        if (this.isStopped) break;

        if (msg.type === 'serverContent') {
          if (msg.interrupted) {
            this.handleInterruption('server');
            continue;
          }

          if (msg.inputTranscription?.text) {
            this.userTranscriptBuffer += msg.inputTranscription.text;
            const fullUserText = this.userTranscriptBuffer.trim();
            this.callbacks.onUserTranscriptChange(fullUserText);
            const detected = detectSpokenLanguageFromTranscript(fullUserText);
            if (detected) {
              this.callbacks.onAutoLanguageDetected(detected);
            }
          }

          const parts = msg.modelTurn?.parts ?? [];
          let loggedFrameReplyThisMsg = false;
          const recordFrameReplyIfPending = () => {
            if (this.pendingFrameSentAt !== null && !loggedFrameReplyThisMsg) {
              loggedFrameReplyThisMsg = true;
              const delta = Math.max(
                1,
                Math.round((performance.now() - this.pendingFrameSentAt) * 10) / 10
              );
              const idx = this.pendingFrameIndex;
              this.pendingFrameSentAt = null;
              this.callbacks.onLatencyEvent({
                id: `frame-reply-${idx}-${Date.now()}`,
                timestampIso: new Date().toISOString(),
                type: 'frame_to_reply',
                durationMs: delta,
                detail: `Model reply after Frame #${idx}`,
              });
            }
          };

          if (msg.outputTranscription?.text) {
            if (this.shouldResetPromptOnNextTurn) {
              this.activePromptBuffer = '';
              this.shouldResetPromptOnNextTurn = false;
            }
            recordFrameReplyIfPending();
            this.activePromptBuffer += msg.outputTranscription.text;
            this.callbacks.onActivePromptChange(this.activePromptBuffer.trim());
          }

          for (const part of parts) {
            if (part.inlineData?.mimeType?.startsWith('audio/') && part.inlineData.data) {
              this.currentTurnHadAudio = true;
              if (this.initialGreetingTimer !== null) {
                window.clearTimeout(this.initialGreetingTimer);
                this.initialGreetingTimer = null;
              }
              this.awaitingInitialGreeting = false;
              if (this.shouldResetPromptOnNextTurn) {
                this.activePromptBuffer = '';
                this.shouldResetPromptOnNextTurn = false;
              }
              if (this.pendingUtteranceEndAt !== null) {
                const uttMs = Math.max(
                  1,
                  Math.round((performance.now() - this.pendingUtteranceEndAt) * 10) / 10
                );
                this.pendingUtteranceEndAt = null;
                this.callbacks.onLatencyEvent({
                  id: `utt-audio-${Date.now()}`,
                  timestampIso: new Date().toISOString(),
                  type: 'utterance_to_audio',
                  durationMs: uttMs,
                  detail: 'End of farmer speech → first audio chunk',
                });
              }
              recordFrameReplyIfPending();
              const buffer = base64ToArrayBuffer(part.inlineData.data);
              this.enqueueAndPlay(buffer);
            } else if (part.text) {
              if (this.shouldResetPromptOnNextTurn) {
                this.activePromptBuffer = '';
                this.shouldResetPromptOnNextTurn = false;
              }
              recordFrameReplyIfPending();
              this.activePromptBuffer += part.text;
              this.callbacks.onActivePromptChange(this.activePromptBuffer.trim());
            }
          }

          if (msg.turnComplete) {
            this.shouldResetPromptOnNextTurn = true;
            this.currentTurnHadAudio = false;
            this.awaitingInitialGreeting = false;
            this.userTranscriptBuffer = '';
            if (this.scheduledSources.length === 0 && this.playbackQueue.length === 0) {
              this.isAssistantSpeaking = false;
              this.playbackEndedAt = Date.now();
              this.callbacks.onStatusChange('listening');
            }
          }
        } else if (msg.type === 'toolCall') {
          const spokeBeforeTool = this.currentTurnHadAudio;
          this.currentTurnHadAudio = false;
          if (this.pendingFrameSentAt !== null) {
            const delta = Math.max(
              1,
              Math.round((performance.now() - this.pendingFrameSentAt) * 10) / 10
            );
            const idx = this.pendingFrameIndex;
            this.pendingFrameSentAt = null;
            this.callbacks.onLatencyEvent({
              id: `frame-tool-reply-${idx}-${Date.now()}`,
              timestampIso: new Date().toISOString(),
              type: 'frame_to_reply',
              durationMs: delta,
              detail: `Tool reply after Frame #${idx}`,
            });
          }
          const responses: FunctionResponse[] = [];
          for (const call of msg.functionCalls) {
            const result = executeClaimTool(
              call.name,
              (call.args ?? {}) as Record<string, unknown>,
              this.callbacks.toolContext
            );
            const enrichedResult = spokeBeforeTool
              ? {
                  ...result,
                  alreadySpokeInThisTurn: true,
                  antiRepeatNote:
                    'You already spoke audio right before calling this tool. Do NOT repeat the question or confirmation you just spoke.',
                }
              : result;
            responses.push({
              ...(call.id ? { id: call.id } : {}),
              name: call.name,
              response: enrichedResult,
            });
          }
          if (!this.isStopped && this.session && !this.session.isClosed) {
            await this.session.sendFunctionResponses(responses);
          }
        } else if (msg.type === 'goingAwayNotice') {
          console.warn(`[KhetSaathi Live] Server goingAwayNotice: ${msg.timeLeft}s left`);
        }
      }

      if (!this.isStopped) {
        const wsClose = getLastWsClose();
        if (wsClose && (!wsClose.wasClean || wsClose.code !== 1000)) {
          this.reportError(
            new Error(
              wsClose.reason || `Live session closed by server (code ${wsClose.code}).`
            ),
            'LiveVoiceController.receiveClosed'
          );
        } else {
          this.callbacks.onStatusChange('idle');
        }
      }
    } catch (err) {
      if (!this.isStopped) {
        this.reportError(err, 'LiveVoiceController.runReceiveLoop');
      }
    }
  }

  private reportError(err: unknown, source: string): void {
    const message = err instanceof Error ? err.message : String(err);
    const wsClose = getLastWsClose();

    console.error(`[KhetSaathi Live Error] (${source})`, {
      message,
      closeCode: wsClose?.code,
      closeReason: wsClose?.reason,
      error: err,
    });

    this.callbacks.onError({
      message,
      closeCode: wsClose?.code,
      closeReason: wsClose?.reason || undefined,
      source,
      timestamp: Date.now(),
    });
    this.callbacks.onStatusChange('error');
  }

  async stop(): Promise<void> {
    this.isStopped = true;
    await this.cleanupResources();
    this.callbacks.onStatusChange('idle');
    this.callbacks.onAudioLevel(0);
  }

  private async cleanupResources(): Promise<void> {
    if (this.initialGreetingTimer !== null) {
      window.clearTimeout(this.initialGreetingTimer);
      this.initialGreetingTimer = null;
    }
    this.awaitingInitialGreeting = false;
    this.stopAudioPlayback();
    this.isAssistantSpeaking = false;

    if (this.workletNode) {
      this.workletNode.port.onmessage = null;
      this.workletNode.disconnect();
      this.workletNode = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.workletUrl) {
      URL.revokeObjectURL(this.workletUrl);
      this.workletUrl = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      try {
        await this.audioContext.close();
      } catch {
        // Ignore close errors
      }
      this.audioContext = null;
    }
    if (this.session && !this.session.isClosed) {
      try {
        await this.session.close();
      } catch {
        // Ignore close errors
      }
    }
    this.session = null;
  }
}
