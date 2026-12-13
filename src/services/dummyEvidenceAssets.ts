import type { EvidenceShotType } from '../types/khetsaathi';

export interface DummyEvidencePhotoSpec {
  shotType: EvidenceShotType;
  title: string;
  url: string;
  observation: string;
}

export const DUMMY_EVIDENCE_PHOTOS: DummyEvidencePhotoSpec[] = [
  {
    shotType: 'wide_field',
    title: 'Wide Field (Lodged Soybean)',
    url: '/dummy-evidence/wide_field.jpg',
    observation:
      'Prototype dummy photo: Wide view showing lodged and flattened soybean patches in waterlogged soil.',
  },
  {
    shotType: 'damage_closeup',
    title: 'Damage Close-Up (Torn Leaves & Pods)',
    url: '/dummy-evidence/damage_closeup.jpg',
    observation:
      'Prototype dummy photo: Close-up showing torn leaves, bruised stems, and damaged soybean pods.',
  },
  {
    shotType: 'boundary_marker',
    title: 'Boundary Marker (Farm Bund)',
    url: '/dummy-evidence/boundary_marker.jpg',
    observation:
      'Prototype dummy photo: Painted boundary stone marker on earthen farm bund separating plots.',
  },
  {
    shotType: 'sign_of_event',
    title: 'Sign of Event (Waterlogging & Hail)',
    url: '/dummy-evidence/sign_of_event.jpg',
    observation:
      'Prototype dummy photo: Muddy standing water between rows, shredded leaves, and hail damage marks.',
  },
  {
    shotType: 'crop_identity',
    title: 'Crop Identity (Soybean Plant)',
    url: '/dummy-evidence/crop_identity.jpg',
    observation:
      'Prototype dummy photo: Trifoliate leaves and fuzzy green seed pods confirming soybean crop.',
  },
];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load dummy image: ${url}`));
    img.src = url;
  });
}

export async function imageUrlTo768Jpeg(url: string): Promise<{
  base64Jpeg: string;
  dataUrl: string;
  sizeBytes: number;
}> {
  const img = await loadImage(url);
  const scale = 768 / Math.max(img.naturalWidth || 768, img.naturalHeight || 768);
  const w = Math.max(1, Math.round((img.naturalWidth || 768) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 576) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
  const commaIdx = dataUrl.indexOf(',');
  const base64Jpeg = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const sizeBytes = Math.round((base64Jpeg.length * 3) / 4);
  return { base64Jpeg, dataUrl, sizeBytes };
}

export async function createDummyCropLossVideo(): Promise<{
  videoUrl: string;
  mimeType: string;
  sizeBytes: number;
}> {
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof HTMLCanvasElement === 'undefined'
  ) {
    throw new Error('Video recording API is not supported in this browser.');
  }

  const images = await Promise.all(
    DUMMY_EVIDENCE_PHOTOS.map((spec) => loadImage(spec.url))
  );

  const width = 640;
  const height = 360;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const stream = canvas.captureStream(15);
  const preferredTypes = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const mimeType =
    preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || 'video/webm';

  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stoppedPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
  });

  recorder.start(200);

  // Render a 5-second walkthrough (~1s per crop-loss shot with smooth pan + overlay)
  const totalMs = 5000;
  const msPerShot = totalMs / images.length;
  const startTime = performance.now();

  await new Promise<void>((resolve) => {
    const drawFrame = () => {
      const elapsed = performance.now() - startTime;
      if (elapsed >= totalMs) {
        resolve();
        return;
      }

      const shotIdx = Math.min(
        images.length - 1,
        Math.floor(elapsed / msPerShot)
      );
      const localProgress = (elapsed % msPerShot) / msPerShot;
      const img = images[shotIdx];
      const spec = DUMMY_EVIDENCE_PHOTOS[shotIdx];

      // Gentle zoom/pan effect
      const zoom = 1 + localProgress * 0.08;
      const drawW = width * zoom;
      const drawH = height * zoom;
      const offsetX = -(drawW - width) * localProgress;
      const offsetY = -(drawH - height) * 0.5;

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

      // Prototype overlay watermark
      ctx.fillStyle = 'rgba(0, 0, 0, 0.68)';
      ctx.fillRect(12, 12, width - 24, 38);
      ctx.fillStyle = '#FED7AA';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(
        `PROTOTYPE DUMMY VIDEO • ${spec.title}`,
        22,
        36
      );

      ctx.fillStyle = 'rgba(0, 0, 0, 0.68)';
      ctx.fillRect(12, height - 40, width - 24, 28);
      ctx.fillStyle = '#86EFAC';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(
        `GPS: 18.15120, 74.57640 • ${new Date().toLocaleTimeString()}`,
        22,
        height - 22
      );

      requestAnimationFrame(drawFrame);
    };
    drawFrame();
  });

  recorder.stop();
  stream.getTracks().forEach((t) => t.stop());
  const blob = await stoppedPromise;

  return {
    videoUrl: URL.createObjectURL(blob),
    mimeType: blob.type || mimeType,
    sizeBytes: blob.size,
  };
}
