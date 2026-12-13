import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Circle,
  Compass,
  Film,
  ImagePlus,
  Play,
  Square,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { EVIDENCE_SHOT_LABELS, EVIDENCE_SHOT_ORDER } from '../../data/i18n';
import {
  DUMMY_EVIDENCE_PHOTOS,
  createDummyCropLossVideo,
  imageUrlTo768Jpeg,
} from '../../services/dummyEvidenceAssets';
import type {
  EvidenceShotState,
  EvidenceShotType,
  LanguageCode,
  MediaEvidenceItem,
} from '../../types/khetsaathi';

interface GpsState {
  status: 'locating' | 'ready' | 'unavailable';
  lat?: number;
  lon?: number;
  accuracyM?: number;
  error?: string;
}

export type EvidenceInputSource = 'real' | 'dummy';

interface EvidenceModePanelProps {
  language: LanguageCode;
  isOpen: boolean;
  isSessionActive: boolean;
  shots: Record<EvidenceShotType, EvidenceShotState>;
  mediaItems: MediaEvidenceItem[];
  livePhotoCount: number;
  onToggle: (open: boolean) => void;
  onFrameCaptured: (base64Jpeg: string, dataUrl: string, frameIndex: number) => void;
  onManualCaptureShot: (
    shotType: EvidenceShotType,
    base64Jpeg: string,
    dataUrl: string
  ) => void;
  onAddUploadedItems: (items: MediaEvidenceItem[]) => void;
  onRemoveMediaItem: (id: string) => void;
  onLoadDummyEvidenceAll: (
    dummyPhotos: Array<{
      shotType: EvidenceShotType;
      base64Jpeg: string;
      dataUrl: string;
      sizeBytes: number;
      observation: string;
    }>,
    dummyVideo: { videoUrl: string; mimeType: string; sizeBytes: number } | null
  ) => void;
  onCaptureDummyStep: (
    shotType: EvidenceShotType,
    base64Jpeg: string,
    dataUrl: string,
    sizeBytes: number,
    observation: string
  ) => void;
  onAttachDummyVideo: (dummyVideo: {
    videoUrl: string;
    mimeType: string;
    sizeBytes: number;
  }) => void;
  onProceedToStep10: () => void;
}

function formatOverlayTimestamp(d: Date): string {
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function EvidenceModePanel({
  language,
  isOpen,
  isSessionActive,
  shots,
  mediaItems,
  livePhotoCount,
  onToggle,
  onFrameCaptured,
  onManualCaptureShot,
  onAddUploadedItems,
  onRemoveMediaItem,
  onLoadDummyEvidenceAll,
  onCaptureDummyStep,
  onAttachDummyVideo,
  onProceedToStep10,
}: EvidenceModePanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<BlobPart[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const clockIntervalRef = useRef<number | null>(null);
  const geoWatchRef = useRef<number | null>(null);
  const frameCountRef = useRef<number>(0);

  const onFrameCapturedRef = useRef(onFrameCaptured);
  onFrameCapturedRef.current = onFrameCaptured;

  const [inputMode, setInputMode] = useState<EvidenceInputSource>('real');
  const [framesSent, setFramesSent] = useState<number>(0);
  const [timestampText, setTimestampText] = useState<string>(() =>
    formatOverlayTimestamp(new Date())
  );
  const [gps, setGps] = useState<GpsState>({ status: 'locating' });
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isRecordingRealVideo, setIsRecordingRealVideo] = useState<boolean>(false);

  const [dummyVideoPreview, setDummyVideoPreview] = useState<{
    videoUrl: string;
    mimeType: string;
    sizeBytes: number;
  } | null>(null);
  const dummyVideoPreviewRef = useRef(dummyVideoPreview);
  dummyVideoPreviewRef.current = dummyVideoPreview;
  const [isGeneratingDummy, setIsGeneratingDummy] = useState<boolean>(false);
  const [dummyStatusMsg, setDummyStatusMsg] = useState<string>('');
  const [activeDummyShot, setActiveDummyShot] = useState<EvidenceShotType | null>(null);

  const onCaptureDummyStepRef = useRef(onCaptureDummyStep);
  onCaptureDummyStepRef.current = onCaptureDummyStep;
  const onAttachDummyVideoRef = useRef(onAttachDummyVideo);
  onAttachDummyVideoRef.current = onAttachDummyVideo;
  const onProceedToStep10Ref = useRef(onProceedToStep10);
  onProceedToStep10Ref.current = onProceedToStep10;

  // Real camera 1 FPS loop ONLY when Evidence Mode is open AND inputMode === 'real'
  useEffect(() => {
    const cleanup = () => {
      if (frameIntervalRef.current !== null) {
        window.clearInterval(frameIntervalRef.current);
        frameIntervalRef.current = null;
      }
      if (clockIntervalRef.current !== null) {
        window.clearInterval(clockIntervalRef.current);
        clockIntervalRef.current = null;
      }
      if (geoWatchRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(geoWatchRef.current);
        geoWatchRef.current = null;
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
      recorderRef.current = null;
      setIsRecordingRealVideo(false);

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    if (!isOpen || inputMode !== 'real') {
      cleanup();
      return;
    }

    let cancelled = false;
    setCameraError(null);
    frameCountRef.current = 0;
    setFramesSent(0);

    setTimestampText(formatOverlayTimestamp(new Date()));
    clockIntervalRef.current = window.setInterval(() => {
      setTimestampText(formatOverlayTimestamp(new Date()));
    }, 1000);

    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      setGps({ status: 'locating' });
      geoWatchRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          if (cancelled) return;
          setGps({
            status: 'ready',
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracyM: Math.round(pos.coords.accuracy),
          });
        },
        (err) => {
          if (cancelled) return;
          setGps({ status: 'unavailable', error: err.message });
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
      );
    } else {
      setGps({ status: 'unavailable', error: 'Geolocation unavailable' });
    }

    const startCameraAndStream = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera API is not supported in this browser.');
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        frameIntervalRef.current = window.setInterval(() => {
          const video = videoRef.current;
          if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
            return;
          }

          if (!canvasRef.current) {
            canvasRef.current = document.createElement('canvas');
          }
          const canvas = canvasRef.current;
          const vw = video.videoWidth;
          const vh = video.videoHeight;
          const scale = 768 / Math.max(vw, vh);
          const targetW = Math.max(1, Math.round(vw * scale));
          const targetH = Math.max(1, Math.round(vh * scale));

          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          ctx.drawImage(video, 0, 0, targetW, targetH);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          const commaIdx = dataUrl.indexOf(',');
          const base64Jpeg = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

          frameCountRef.current += 1;
          const idx = frameCountRef.current;
          setFramesSent(idx);
          onFrameCapturedRef.current(base64Jpeg, dataUrl, idx);
        }, 1000);
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          setCameraError(`Rear camera error: ${msg}`);
        }
      }
    };

    void startCameraAndStream();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [isOpen, inputMode]);

  // Automatically step through all 5 dummy crop-loss scenarios one by one, then advance to Step 10
  useEffect(() => {
    if (!isOpen || inputMode !== 'dummy') {
      setActiveDummyShot(null);
      return;
    }

    let cancelled = false;
    const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

    const runAutoSequence = async () => {
      setIsGeneratingDummy(true);
      setDummyStatusMsg('Starting automatic 5-shot crop-loss prototype sequence...');

      // Prepare walkthrough video in background while stepping through photos
      const existingVid = dummyVideoPreviewRef.current;
      const videoPromise = existingVid
        ? Promise.resolve(existingVid)
        : createDummyCropLossVideo()
            .then((vid) => {
              if (!cancelled) {
                dummyVideoPreviewRef.current = vid;
                setDummyVideoPreview(vid);
              }
              return vid;
            })
            .catch(() => null);

      for (let i = 0; i < DUMMY_EVIDENCE_PHOTOS.length; i++) {
        if (cancelled) return;
        const spec = DUMMY_EVIDENCE_PHOTOS[i];
        setActiveDummyShot(spec.shotType);
        setDummyStatusMsg(
          `Capturing (${i + 1}/${DUMMY_EVIDENCE_PHOTOS.length}): ${spec.title}...`
        );

        try {
          const encoded = await imageUrlTo768Jpeg(spec.url);
          if (cancelled) return;

          frameCountRef.current += 1;
          const idx = frameCountRef.current;
          setFramesSent(idx);
          onFrameCapturedRef.current(encoded.base64Jpeg, encoded.dataUrl, idx);
          onCaptureDummyStepRef.current(
            spec.shotType,
            encoded.base64Jpeg,
            encoded.dataUrl,
            encoded.sizeBytes,
            spec.observation
          );
        } catch (err) {
          console.warn('[Dummy Sequence Error]', err);
        }

        await sleep(1100);
      }

      if (cancelled) return;
      setActiveDummyShot(null);
      const vid = await videoPromise;
      if (cancelled) return;

      if (vid) {
        onAttachDummyVideoRef.current(vid);
      }

      setDummyStatusMsg(
        'All 5 scenarios + dummy video captured! Moving to Step 10 (Final Readback Consent)...'
      );
      setIsGeneratingDummy(false);

      await sleep(900);
      if (!cancelled) {
        onProceedToStep10Ref.current();
      }
    };

    void runAutoSequence();

    return () => {
      cancelled = true;
      setActiveDummyShot(null);
      setIsGeneratingDummy(false);
    };
  }, [isOpen, inputMode]);

  const capturedCount = EVIDENCE_SHOT_ORDER.filter((t) => shots[t]?.captured).length;
  const nextShotType = EVIDENCE_SHOT_ORDER.find((t) => !shots[t]?.captured) ?? null;

  const handleManualSnap = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }
    const canvas = canvasRef.current;
    const scale = 768 / Math.max(video.videoWidth, video.videoHeight);
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
    const commaIdx = dataUrl.indexOf(',');
    const base64Jpeg = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    const targetShot = nextShotType ?? 'wide_field';
    onManualCaptureShot(targetShot, base64Jpeg, dataUrl);
  };

  const handleToggleRealVideoRecording = () => {
    if (isRecordingRealVideo) {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      return;
    }

    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      setCameraError('Video recording is not supported in this browser.');
      return;
    }

    recChunksRef.current = [];
    const mimeType =
      ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) =>
        MediaRecorder.isTypeSupported(t)
      ) || 'video/webm';

    const recorder = new MediaRecorder(stream, { mimeType });
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) recChunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(recChunksRef.current, { type: recorder.mimeType || mimeType });
      recChunksRef.current = [];
      if (blob.size > 0) {
        onAddUploadedItems([
          {
            id: `real-video-${Date.now()}`,
            kind: 'video',
            source: 'live_camera',
            name: `field-video-${Date.now()}.webm`,
            mimeType: blob.type || mimeType,
            sizeBytes: blob.size,
            previewUrl: URL.createObjectURL(blob),
            capturedAt: new Date().toISOString(),
          },
        ]);
      }
      setIsRecordingRealVideo(false);
    };
    recorderRef.current = recorder;
    recorder.start(250);
    setIsRecordingRealVideo(true);
  };

  const handleFilesUploaded = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const added: MediaEvidenceItem[] = Array.from(files).map((file) => {
      const isVideo = file.type.startsWith('video/');
      return {
        id: `upload-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: isVideo ? 'video' : 'photo',
        source: 'upload',
        name: file.name,
        mimeType: file.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
        sizeBytes: file.size,
        previewUrl: URL.createObjectURL(file),
        capturedAt: new Date().toISOString(),
      };
    });
    onAddUploadedItems(added);
    e.target.value = '';
  };

  const handleShowcaseDummyEvidence = async () => {
    setIsGeneratingDummy(true);
    setDummyStatusMsg('Encoding & streaming dummy crop-loss photos + video...');
    try {
      const encodedPhotos = await Promise.all(
        DUMMY_EVIDENCE_PHOTOS.map(async (spec) => {
          const encoded = await imageUrlTo768Jpeg(spec.url);
          return {
            shotType: spec.shotType,
            observation: spec.observation,
            ...encoded,
          };
        })
      );

      let videoAsset = dummyVideoPreview;
      if (!videoAsset) {
        try {
          videoAsset = await createDummyCropLossVideo();
          setDummyVideoPreview(videoAsset);
        } catch {
          videoAsset = null;
        }
      }

      // Stream each dummy 768px frame into the live session counter & latency log
      encodedPhotos.forEach((p, idx) => {
        frameCountRef.current += 1;
        setFramesSent(frameCountRef.current);
        onFrameCaptured(p.base64Jpeg, p.dataUrl, idx + 1);
      });

      onLoadDummyEvidenceAll(encodedPhotos, videoAsset);
      setDummyStatusMsg(
        'Uploaded all 5 dummy crop-loss photos + dummy video! Review preview below and tap Done Evidence → Step 10.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setDummyStatusMsg(`Failed to load dummy evidence: ${msg}`);
    } finally {
      setIsGeneratingDummy(false);
    }
  };

  const gpsOverlayText =
    gps.status === 'ready' && gps.lat !== undefined && gps.lon !== undefined
      ? `GPS: ${gps.lat.toFixed(5)}, ${gps.lon.toFixed(5)} (±${gps.accuracyM ?? 0}m)`
      : gps.status === 'locating'
        ? 'GPS: Locating...'
        : `GPS: ${gps.error || 'Unavailable'}`;

  return (
    <section
      aria-label="Step 9 Evidence Mode"
      className="rounded-2xl border-2 border-[#14532D]/35 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14532D] text-white">
            <Video className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-black text-[#14532D] sm:text-lg">
              Step 9: Evidence Mode (Crop Loss Photos & Video)
            </h2>
            <p className="text-xs font-semibold text-slate-600">
              {capturedCount}/{EVIDENCE_SHOT_ORDER.length} guided shots •{' '}
              {mediaItems.length} uploaded file(s)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggle(!isOpen)}
          className={`flex min-h-[44px] items-center gap-2 rounded-xl border-2 px-4 py-2 text-sm font-black transition-colors ${
            isOpen
              ? 'border-red-700 bg-red-600 text-white hover:bg-red-700'
              : 'border-[#14532D] bg-[#14532D] text-white hover:bg-[#166534]'
          }`}
        >
          {isOpen ? (
            <>
              <X className="h-4 w-4" />
              <span>Close Evidence</span>
            </>
          ) : (
            <>
              <Camera className="h-4 w-4" />
              <span>Open Evidence</span>
            </>
          )}
        </button>
      </div>

      {/* Prototype Option Toggle: Real Camera Input vs Dummy Crop-Loss Sample */}
      <div className="mt-4 rounded-xl border-2 border-slate-200 bg-[#FFFBF5] p-3">
        <p className="mb-2 text-xs font-black uppercase tracking-wide text-[#14532D]">
          Evidence Input Mode (Prototype Option)
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setInputMode('real')}
            className={`min-h-[42px] rounded-xl border-2 px-3 py-1.5 text-xs font-black transition-colors sm:text-sm ${
              inputMode === 'real'
                ? 'border-[#14532D] bg-[#14532D] text-white'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-green-50'
            }`}
          >
            Real Camera Input
          </button>
          <button
            type="button"
            onClick={() => setInputMode('dummy')}
            className={`min-h-[42px] rounded-xl border-2 px-3 py-1.5 text-xs font-black transition-colors sm:text-sm ${
              inputMode === 'dummy'
                ? 'border-[#C2410C] bg-[#EA580C] text-white'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-orange-50'
            }`}
          >
            Dummy Crop Loss (Prototype)
          </button>
        </div>

        <div
          className={`mt-2.5 flex items-start gap-2 rounded-lg border p-2.5 text-xs font-bold ${
            inputMode === 'dummy'
              ? 'border-[#EA580C] bg-orange-50 text-[#9A3412]'
              : 'border-[#14532D]/30 bg-green-50 text-[#14532D]'
          }`}
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {inputMode === 'dummy'
              ? 'PROTOTYPE DUMMY SHOWCASE: Using pre-loaded dummy crop-loss field photos and a dummy walkthrough video for demonstration instead of live camera hardware.'
              : 'LIVE CAMERA MODE: Using your device rear camera (1 FPS, 768px JPEG) with live timestamp and GPS.'}
          </span>
        </div>
      </div>

      {/* Real Camera Viewfinder */}
      {isOpen && inputMode === 'real' && (
        <div className="mt-4 space-y-3">
          {!isSessionActive && (
            <p className="rounded-xl border border-amber-500 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950">
              Start the voice session (mic) to stream these 1 FPS frames to KhetSaathi.
            </p>
          )}

          <div className="relative overflow-hidden rounded-2xl border-2 border-[#14532D] bg-black">
            {cameraError ? (
              <div className="p-5 text-sm font-bold text-red-200">{cameraError}</div>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="max-h-80 w-full bg-black object-cover"
              />
            )}

            <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/75 px-3 py-1 text-xs font-black text-white">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#EA580C]" />
              <span>Frames sent: {framesSent}</span>
            </div>

            <div className="absolute bottom-3 left-3 rounded-lg bg-black/75 px-2.5 py-1 font-mono text-[11px] font-bold text-white">
              {timestampText}
            </div>

            <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-lg bg-black/75 px-2.5 py-1 font-mono text-[11px] font-bold text-green-300">
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span>{gpsOverlayText}</span>
            </div>
          </div>

          {nextShotType && (
            <div className="rounded-xl border-2 border-[#EA580C] bg-orange-50 px-3.5 py-2.5 text-sm font-extrabold text-[#9A3412]">
              Next shot needed: {EVIDENCE_SHOT_LABELS[nextShotType][language].title} —{' '}
              <span className="font-semibold">
                {EVIDENCE_SHOT_LABELS[nextShotType][language].hint}
              </span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleManualSnap}
              disabled={Boolean(cameraError)}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#EA580C] bg-orange-50 px-3 py-2 text-xs font-black text-[#C2410C] hover:bg-[#EA580C] hover:text-white disabled:opacity-50 sm:text-sm"
            >
              <Camera className="h-4 w-4" />
              <span>
                Snap {nextShotType ? EVIDENCE_SHOT_LABELS[nextShotType][language].title : 'Photo'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleRealVideoRecording}
              disabled={Boolean(cameraError)}
              className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-black sm:text-sm ${
                isRecordingRealVideo
                  ? 'border-red-700 bg-red-600 text-white'
                  : 'border-[#14532D] bg-white text-[#14532D] hover:bg-green-50'
              }`}
            >
              {isRecordingRealVideo ? (
                <>
                  <Square className="h-4 w-4 fill-current" />
                  <span>Stop Video</span>
                </>
              ) : (
                <>
                  <Film className="h-4 w-4" />
                  <span>Record Video</span>
                </>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={handleFilesUploaded}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border-2 border-slate-400 bg-white px-3 py-2 text-xs font-black text-slate-800 hover:bg-slate-100 sm:text-sm"
            >
              <ImagePlus className="h-4 w-4" />
              <span>Upload</span>
            </button>
          </div>
        </div>
      )}

      {/* Dummy Crop-Loss Sample Showcase Mode */}
      {isOpen && inputMode === 'dummy' && (
        <div className="mt-4 space-y-3 rounded-2xl border-2 border-[#EA580C] bg-orange-50/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[#9A3412] sm:text-base">
                Dummy Crop-Loss Showcase (5 Field Photos + Walkthrough Video)
              </h3>
              <p className="text-xs font-semibold text-slate-700">
                {dummyStatusMsg || 'Preview dummy photos & video below, then load into this claim.'}
              </p>
            </div>
            <span className="rounded-full bg-[#EA580C] px-2.5 py-0.5 text-xs font-black text-white">
              Frames sent: {framesSent}
            </span>
          </div>

          {/* Dummy Photos Preview Strip */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {DUMMY_EVIDENCE_PHOTOS.map((spec) => {
              const isCurrent = activeDummyShot === spec.shotType;
              const isCaptured = Boolean(shots[spec.shotType]?.captured);
              return (
                <div
                  key={spec.shotType}
                  className={`overflow-hidden rounded-xl border-2 bg-white transition-all ${
                    isCurrent
                      ? 'scale-[1.03] border-[#EA580C] ring-4 ring-orange-300'
                      : isCaptured
                        ? 'border-[#14532D]'
                        : 'border-orange-200 opacity-75'
                  }`}
                >
                  <img
                    src={spec.url}
                    alt={spec.title}
                    className="h-24 w-full object-cover"
                  />
                  <p className="truncate px-2 py-1 text-[11px] font-extrabold text-[#14532D]">
                    {isCurrent
                      ? '● '
                      : isCaptured
                        ? '✓ '
                        : ''}
                    {EVIDENCE_SHOT_LABELS[spec.shotType][language].title}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Dummy Video Preview Player */}
          {dummyVideoPreview && (
            <div className="overflow-hidden rounded-xl border-2 border-[#14532D] bg-black">
              <video
                src={dummyVideoPreview.videoUrl}
                controls
                playsInline
                className="max-h-56 w-full object-contain"
              />
              <div className="flex items-center justify-between bg-[#14532D] px-3 py-1.5 text-xs font-bold text-white">
                <span>Dummy Crop-Loss Walkthrough Video (Prototype)</span>
                <span>{formatBytes(dummyVideoPreview.sizeBytes)}</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleShowcaseDummyEvidence()}
            disabled={isGeneratingDummy}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 py-2.5 text-sm font-black text-white shadow-sm hover:bg-[#C2410C] disabled:opacity-60"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>
              {isGeneratingDummy
                ? 'Loading Dummy Evidence...'
                : 'Use & Upload Dummy Crop-Loss Photos + Video'}
            </span>
          </button>
        </div>
      )}

      {/* Proceed to Step 10 Button */}
      {isOpen && (
        <div className="mt-3">
          <button
            type="button"
            onClick={onProceedToStep10}
            disabled={livePhotoCount < 1}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#14532D] px-4 py-2.5 text-sm font-black text-white shadow-sm hover:bg-[#166534] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>Done Evidence → Step 10 (Final Readback Consent)</span>
          </button>
        </div>
      )}

      {/* 5 Guided Shots Checklist */}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {EVIDENCE_SHOT_ORDER.map((shotType) => {
          const state = shots[shotType];
          const label = EVIDENCE_SHOT_LABELS[shotType][language];
          const isNext = nextShotType === shotType;

          return (
            <div
              key={shotType}
              className={`flex items-start gap-2.5 rounded-xl border-2 p-2.5 ${
                state?.captured
                  ? 'border-[#14532D] bg-green-50'
                  : isNext && isOpen
                    ? 'border-[#EA580C] bg-orange-50'
                    : 'border-slate-200 bg-[#FFFDF9]'
              }`}
            >
              {state?.captured ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#14532D]" />
              ) : (
                <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black text-[#111827]">{label.title}</p>
                {state?.captured && state.observation ? (
                  <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold text-[#14532D]">
                    {state.observation}
                  </p>
                ) : (
                  <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                    {label.hint}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Preview of Uploaded / Captured Photos & Videos */}
      {mediaItems.length > 0 && (
        <div className="mt-4 border-t border-slate-200 pt-4">
          <h3 className="mb-2.5 text-sm font-black text-[#14532D]">
            Uploaded Photos & Videos Preview ({mediaItems.length})
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mediaItems.map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded-xl border-2 border-slate-200 bg-[#FFFDF9]"
              >
                {item.kind === 'photo' ? (
                  <img
                    src={item.previewUrl}
                    alt={item.name}
                    className="h-32 w-full object-cover"
                  />
                ) : (
                  <video
                    src={item.previewUrl}
                    controls
                    playsInline
                    className="h-32 w-full bg-black object-cover"
                  />
                )}
                <div className="flex items-center justify-between gap-2 p-2">
                  <div className="min-w-0">
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-black uppercase ${
                        item.source === 'dummy_sample'
                          ? 'bg-orange-100 text-[#C2410C]'
                          : item.source === 'live_camera'
                            ? 'bg-green-100 text-[#14532D]'
                            : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      {item.source === 'dummy_sample'
                        ? 'Dummy Prototype'
                        : item.source === 'live_camera'
                          ? 'Live Camera'
                          : 'Uploaded'}
                    </span>
                    <p className="mt-0.5 truncate text-xs font-extrabold text-[#111827]">
                      {item.name}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-600">
                      {item.kind.toUpperCase()} • {formatBytes(item.sizeBytes)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveMediaItem(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
