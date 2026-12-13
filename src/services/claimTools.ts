import { Schema, type FunctionDeclaration } from 'firebase/ai';
import { CHECKLIST_ORDER, EVIDENCE_SHOT_ORDER } from '../data/i18n';
import type {
  ChecklistItemKey,
  ChecklistItemState,
  EvidenceShotType,
  SubmittedClaimReceipt,
  ToolCallLog,
} from '../types/khetsaathi';
import { loadSavedClaims, saveSubmittedClaim } from './claimStorage';

export const KHETSAATHI_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'set_language',
    description:
      'Update the app UI language whenever the farmer speaks in Hindi (hi), Marathi (mr), or English (en). Call this immediately when the farmer switches spoken language.',
    parameters: Schema.object({
      properties: {
        language: Schema.string({
          description: 'Language code: "hi" for Hindi, "mr" for Marathi, or "en" for English.',
        }),
      },
      required: ['language'],
    }),
  },
  {
    name: 'fetch_khasra_record',
    description:
      'Look up existing saved claims/khasra records or register newly spoken farmer/land details into the fresh session checklist.',
    parameters: Schema.object({
      properties: {
        farmerName: Schema.string({
          description: 'Full name spoken by the farmer.',
        }),
        villageDistrict: Schema.string({
          description: 'Village, taluka, and district spoken by the farmer.',
        }),
        khasraNumber: Schema.string({
          description: 'Khasra or survey/gat number spoken by the farmer.',
        }),
        sownCrop: Schema.string({
          description: 'Crop name if already mentioned.',
        }),
      },
      optionalProperties: ['farmerName', 'villageDistrict', 'khasraNumber', 'sownCrop'],
    }),
  },
  {
    name: 'verify_policy',
    description:
      'Record and verify the PM Fasal Bima Yojana policy number and insured crop provided by the farmer.',
    parameters: Schema.object({
      properties: {
        policyNumber: Schema.string({
          description: 'PMFBY policy number spoken by the farmer.',
        }),
        khasraNumber: Schema.string({
          description: 'Khasra number linked to the policy.',
        }),
        insuredCrop: Schema.string({
          description: 'Insured crop name.',
        }),
      },
      optionalProperties: ['policyNumber', 'khasraNumber', 'insuredCrop'],
    }),
  },
  {
    name: 'capture_evidence',
    description:
      'Capture and verify one of the 5 guided crop-damage video evidence shots as soon as it is clearly visible in the live Evidence mode camera stream.',
    parameters: Schema.object({
      properties: {
        shotType: Schema.string({
          description:
            'Shot identifier: wide_field, damage_closeup, boundary_marker, sign_of_event, or crop_identity.',
        }),
        observation: Schema.string({
          description:
            'Short factual description of what is clearly visible in the live video frame.',
        }),
      },
      required: ['shotType', 'observation'],
    }),
  },
  {
    name: 'request_evidence',
    description:
      'Open Step 9 Evidence Mode (rear camera 1 FPS video guidance) right after affected_area_pct (Step 8) is collected.',
    parameters: Schema.object({
      properties: {
        reason: Schema.string({
          description: 'Optional short note, e.g. "Step 9 Evidence Mode required after affected area".',
        }),
      },
      optionalProperties: ['reason'],
    }),
  },
  {
    name: 'set_checklist_item',
    description:
      'Save one of the 10 claim verification checklist fields as the farmer answers. Always returns the nextRequiredField to ask next.',
    parameters: Schema.object({
      properties: {
        key: Schema.string({
          description:
            'Checklist item key: farmer_name, village_district, khasra_number, policy_number, insured_crop, loss_cause, loss_date, affected_area_pct, crop_damage_media, or farmer_confirmation.',
        }),
        value: Schema.string({
          description: 'Captured value for this checklist item.',
        }),
        verified: Schema.boolean({
          description: 'Whether the value was confirmed by the farmer.',
        }),
      },
      required: ['key', 'value', 'verified'],
    }),
  },
  {
    name: 'validate_claim',
    description:
      'Check whether all 8 intake checklist fields are complete before reading back and asking final confirmation.',
    parameters: Schema.object({
      properties: {
        khasraNumber: Schema.string({ description: 'Khasra number for the claim.' }),
        policyNumber: Schema.string({ description: 'PMFBY policy number.' }),
        lossCause: Schema.string({ description: 'Cause of crop loss.' }),
        lossDate: Schema.string({ description: 'Date of crop loss event.' }),
        affectedAreaPct: Schema.string({ description: 'Estimated percentage of affected crop area.' }),
      },
      optionalProperties: [
        'khasraNumber',
        'policyNumber',
        'lossCause',
        'lossDate',
        'affectedAreaPct',
      ],
    }),
  },
  {
    name: 'submit_claim',
    description:
      'Submit and save the completed crop loss intimation ONLY after reading back all details and receiving a clear yes from the farmer.',
    parameters: Schema.object({
      properties: {
        farmerConfirmedYes: Schema.boolean({
          description: 'Must be true only after the farmer explicitly confirms yes after readback.',
        }),
        policyNumber: Schema.string({ description: 'Confirmed PMFBY policy number.' }),
        khasraNumber: Schema.string({ description: 'Confirmed Khasra number.' }),
        lossCause: Schema.string({ description: 'Confirmed cause of crop loss.' }),
        lossDate: Schema.string({ description: 'Confirmed date of loss.' }),
        affectedAreaPct: Schema.string({ description: 'Confirmed affected area percentage.' }),
      },
      required: ['farmerConfirmedYes'],
      optionalProperties: [
        'policyNumber',
        'khasraNumber',
        'lossCause',
        'lossDate',
        'affectedAreaPct',
      ],
    }),
  },
];

export interface ToolExecutionContext {
  getChecklist: () => Record<ChecklistItemKey, ChecklistItemState>;
  getMediaCount: () => number;
  getLivePhotoCount: () => number;
  updateChecklistItem: (key: ChecklistItemKey, value: string, verified: boolean) => void;
  onLanguageDetected: (language: 'en' | 'hi' | 'mr') => void;
  onRequestEvidenceMode: () => void;
  onCaptureEvidenceShot: (
    shotType: EvidenceShotType,
    observation: string
  ) => { capturedCount: number; remainingShots: EvidenceShotType[] };
  recordToolLog: (log: ToolCallLog) => void;
  onClaimSubmitted: (receipt: SubmittedClaimReceipt) => void;
}

export function createInitialChecklist(): Record<ChecklistItemKey, ChecklistItemState> {
  return {
    farmer_name: { key: 'farmer_name', value: '', verified: false },
    village_district: { key: 'village_district', value: '', verified: false },
    khasra_number: { key: 'khasra_number', value: '', verified: false },
    policy_number: { key: 'policy_number', value: '', verified: false },
    insured_crop: { key: 'insured_crop', value: '', verified: false },
    loss_cause: { key: 'loss_cause', value: '', verified: false },
    loss_date: { key: 'loss_date', value: '', verified: false },
    affected_area_pct: { key: 'affected_area_pct', value: '', verified: false },
    crop_damage_media: { key: 'crop_damage_media', value: '', verified: false },
    farmer_confirmation: { key: 'farmer_confirmation', value: '', verified: false },
  };
}

export function getChecklistProgress(checklist: Record<ChecklistItemKey, ChecklistItemState>) {
  const missingFields = CHECKLIST_ORDER.filter(
    (k) => !checklist[k]?.value?.trim()
  );
  const nextRequiredField = missingFields[0] ?? null;
  const completedCount = CHECKLIST_ORDER.length - missingFields.length;
  return {
    completedCount,
    totalCount: CHECKLIST_ORDER.length,
    missingFields,
    nextRequiredField,
  };
}

export function executeClaimTool(
  name: string,
  rawArgs: Record<string, unknown>,
  ctx: ToolExecutionContext
): Record<string, unknown> {
  const start = performance.now();
  let result: Record<string, unknown>;
  let status: 'ok' | 'error' = 'ok';
  let summary = '';

  try {
    switch (name) {
      case 'set_language': {
        const rawLang = String(rawArgs.language ?? '').trim().toLowerCase();
        const normalizedLang: 'en' | 'hi' | 'mr' | null =
          rawLang === 'hi' || rawLang.includes('hindi')
            ? 'hi'
            : rawLang === 'mr' || rawLang.includes('marathi')
              ? 'mr'
              : rawLang === 'en' || rawLang.includes('english')
                ? 'en'
                : null;

        if (!normalizedLang) {
          status = 'error';
          summary = `Unsupported language "${rawLang}"`;
          result = {
            switched: false,
            error: 'Language must be "hi", "mr", or "en".',
          };
        } else {
          ctx.onLanguageDetected(normalizedLang);
          const progress = getChecklistProgress(ctx.getChecklist());
          summary = `Switched to ${normalizedLang.toUpperCase()}`;
          result = {
            switched: true,
            language: normalizedLang,
            ...progress,
            instructionForAssistant: progress.nextRequiredField
              ? `Continue speaking ONLY in ${normalizedLang} now and immediately ask for "${progress.nextRequiredField}".`
              : `Continue speaking ONLY in ${normalizedLang}.`,
          };
        }
        break;
      }

      case 'fetch_khasra_record': {
        const farmerName = String(rawArgs.farmerName ?? '').trim();
        const villageDistrict = String(rawArgs.villageDistrict ?? '').trim();
        const khasraNumber = String(rawArgs.khasraNumber ?? '').trim();
        const sownCrop = String(rawArgs.sownCrop ?? '').trim();

        if (farmerName) ctx.updateChecklistItem('farmer_name', farmerName, true);
        if (villageDistrict) ctx.updateChecklistItem('village_district', villageDistrict, true);
        if (khasraNumber) ctx.updateChecklistItem('khasra_number', khasraNumber, true);
        if (sownCrop) ctx.updateChecklistItem('insured_crop', sownCrop, true);

        const saved = loadSavedClaims();
        const matchingSaved = khasraNumber
          ? saved.filter(
              (c) => c.khasraNumber.trim().toLowerCase() === khasraNumber.toLowerCase()
            )
          : [];

        const progress = getChecklistProgress(ctx.getChecklist());
        summary = khasraNumber ? `Recorded Khasra ${khasraNumber}` : 'Fresh intake checked';
        result = {
          freshIntakeDatabase: true,
          previousClaimsForKhasra: matchingSaved,
          recordedNow: {
            farmerName: farmerName || ctx.getChecklist().farmer_name.value,
            villageDistrict: villageDistrict || ctx.getChecklist().village_district.value,
            khasraNumber: khasraNumber || ctx.getChecklist().khasra_number.value,
            sownCrop: sownCrop || ctx.getChecklist().insured_crop.value,
          },
          ...progress,
          instructionForAssistant: progress.nextRequiredField
            ? `Speak now: confirm briefly and immediately ask the farmer for "${progress.nextRequiredField}".`
            : 'All items filled.',
        };
        break;
      }

      case 'verify_policy': {
        const policyNumber = String(rawArgs.policyNumber ?? '').trim();
        const khasraNumber = String(rawArgs.khasraNumber ?? '').trim();
        const insuredCrop = String(rawArgs.insuredCrop ?? '').trim();

        if (policyNumber) ctx.updateChecklistItem('policy_number', policyNumber, true);
        if (khasraNumber) ctx.updateChecklistItem('khasra_number', khasraNumber, true);
        if (insuredCrop) ctx.updateChecklistItem('insured_crop', insuredCrop, true);

        const progress = getChecklistProgress(ctx.getChecklist());
        summary = policyNumber ? `Policy ${policyNumber}` : 'Policy noted';
        result = {
          recorded: Boolean(policyNumber),
          policyNumber: policyNumber || ctx.getChecklist().policy_number.value,
          ...progress,
          instructionForAssistant: progress.nextRequiredField
            ? `Speak now: confirm the policy briefly and immediately ask the farmer for "${progress.nextRequiredField}".`
            : 'All items filled.',
        };
        break;
      }

      case 'capture_evidence': {
        const rawShot = String(rawArgs.shotType ?? '').trim() as EvidenceShotType;
        const observation = String(rawArgs.observation ?? '').trim();

        if (!EVIDENCE_SHOT_ORDER.includes(rawShot)) {
          status = 'error';
          summary = `Invalid shot "${rawShot}"`;
          result = {
            captured: false,
            error: `shotType must be one of: ${EVIDENCE_SHOT_ORDER.join(', ')}`,
          };
        } else {
          const { capturedCount, remainingShots } = ctx.onCaptureEvidenceShot(
            rawShot,
            observation
          );
          const nextShot = remainingShots[0] ?? null;
          summary = `Captured ${rawShot} (${capturedCount}/${EVIDENCE_SHOT_ORDER.length})`;
          result = {
            captured: true,
            shotType: rawShot,
            observation,
            capturedCount,
            totalShots: EVIDENCE_SHOT_ORDER.length,
            remainingShots,
            nextShotNeeded: nextShot,
            instructionForAssistant: nextShot
              ? `Confirm "${rawShot}" was captured and calmly ask the farmer to show "${nextShot}" next.`
              : 'All 5 guided evidence shots are captured! Thank the farmer and proceed with the next missing checklist step or Step 10 final readback.',
          };
        }
        break;
      }

      case 'request_evidence': {
        ctx.onRequestEvidenceMode();
        const livePhotoCount = ctx.getLivePhotoCount();
        const progress = getChecklistProgress(ctx.getChecklist());
        summary = livePhotoCount > 0 ? 'Evidence Mode ready' : 'Opened Evidence Mode';
        result = {
          evidenceModeOpen: true,
          liveCropPhotoCaptured: livePhotoCount > 0,
          liveCropPhotoCount: livePhotoCount,
          ...progress,
          instructionForAssistant:
            'Evidence Mode is now open with 1 FPS rear camera frames streaming. Guide the farmer through wide_field, damage_closeup, boundary_marker, sign_of_event, and crop_identity one by one, calling capture_evidence as each shot is clearly visible.',
        };
        break;
      }

      case 'set_checklist_item': {
        const key = String(rawArgs.key || '') as ChecklistItemKey;
        const value = String(rawArgs.value ?? '').trim();
        const verified = Boolean(rawArgs.verified);

        if (!CHECKLIST_ORDER.includes(key)) {
          status = 'error';
          summary = `Unknown key "${key}"`;
          result = {
            updated: false,
            error: `Invalid checklist key "${key}". Must be one of: ${CHECKLIST_ORDER.join(', ')}`,
          };
        } else {
          ctx.updateChecklistItem(key, value, verified);
          const progress = getChecklistProgress(ctx.getChecklist());
          if (progress.nextRequiredField === 'crop_damage_media') {
            ctx.onRequestEvidenceMode();
          }
          summary = `${key}: ${value || '—'}`;
          result = {
            updated: true,
            key,
            value,
            verified,
            ...progress,
            instructionForAssistant:
              progress.nextRequiredField === 'crop_damage_media'
                ? 'Step 8 is saved and Step 9 Evidence Mode (1 FPS rear camera) is now OPEN! Guide the farmer to show wide_field first and call capture_evidence for each clearly visible shot.'
                : progress.nextRequiredField && progress.nextRequiredField !== 'farmer_confirmation'
                  ? `Confirm "${key}" briefly and immediately ask for "${progress.nextRequiredField}" in a short sentence.`
                  : progress.nextRequiredField === 'farmer_confirmation'
                    ? 'Steps 1–9 are complete! Call validate_claim, then read back every value clearly for Step 10 and ask for a clear yes.'
                    : 'All 10 items are complete.',
          };
        }
        break;
      }

      case 'validate_claim': {
        const checklist = ctx.getChecklist();
        const missingIntakeFields = CHECKLIST_ORDER.filter(
          (k) => k !== 'farmer_confirmation' && !checklist[k]?.value?.trim()
        );
        const livePhotoCount = ctx.getLivePhotoCount();
        const hasLivePhoto = livePhotoCount > 0;
        const fieldsComplete = missingIntakeFields.length === 0;
        const readyForReadback = fieldsComplete && hasLivePhoto;
        const nextRequiredField = !hasLivePhoto
          ? 'crop_damage_media'
          : (missingIntakeFields[0] ?? 'farmer_confirmation');

        if (!hasLivePhoto) {
          ctx.onRequestEvidenceMode();
        }

        summary = readyForReadback
          ? 'Ready for Step 10 readback'
          : !hasLivePhoto
            ? 'Step 9 Evidence Mode required'
            : `Missing ${missingIntakeFields.length} item(s)`;

        let instructionForAssistant = '';
        if (!hasLivePhoto && missingIntakeFields.every((k) => k === 'crop_damage_media')) {
          instructionForAssistant =
            'Step 9 (Evidence Mode) is required next! Evidence Mode is open on screen. Guide the farmer through the crop shots and call capture_evidence when visible.';
        } else if (!fieldsComplete) {
          instructionForAssistant = `Do not ask for Step 10 confirmation yet. Immediately ask the farmer for "${missingIntakeFields[0]}".`;
        } else {
          instructionForAssistant =
            'All 9 steps (including live crop evidence) are complete! Now proceed to Step 10: read back ALL recorded values clearly and ask the farmer for a clear yes before calling submit_claim.';
        }

        result = {
          validForConfirmation: readyForReadback,
          missingFields: missingIntakeFields,
          nextRequiredField,
          attachedMediaCount: ctx.getMediaCount(),
          liveCropPhotoCaptured: hasLivePhoto,
          liveCropPhotoCount: livePhotoCount,
          checklistSnapshot: Object.fromEntries(
            CHECKLIST_ORDER.map((k) => [k, checklist[k]])
          ),
          instructionForAssistant,
        };
        break;
      }

      case 'submit_claim': {
        const confirmed = Boolean(rawArgs.farmerConfirmedYes);
        const checklist = ctx.getChecklist();

        if (!confirmed) {
          status = 'error';
          summary = 'Blocked: awaiting clear yes';
          result = {
            submitted: false,
            error: 'Cannot submit without explicit farmer confirmation (farmerConfirmedYes=true).',
          };
          break;
        }

        const missingIntakeFields = CHECKLIST_ORDER.filter(
          (k) => k !== 'farmer_confirmation' && !checklist[k]?.value?.trim()
        );
        if (missingIntakeFields.length > 0) {
          status = 'error';
          summary = `Missing ${missingIntakeFields[0]}`;
          result = {
            submitted: false,
            missingFields: missingIntakeFields,
            nextRequiredField: missingIntakeFields[0],
            error: `Cannot submit yet because these fields are still missing: ${missingIntakeFields.join(', ')}. Ask for "${missingIntakeFields[0]}" first.`,
          };
          break;
        }

        const livePhotoCount = ctx.getLivePhotoCount();
        if (livePhotoCount < 1) {
          status = 'error';
          summary = 'Blocked: live photo required';
          result = {
            submitted: false,
            missingLiveCropPhoto: true,
            liveCropPhotoCaptured: false,
            liveCropPhotoCount: 0,
            error:
              'Cannot submit claim without a mandatory live photo of the damaged crop. Ask the farmer to tap "Live Camera" and capture a live photo first.',
          };
          break;
        }

        ctx.updateChecklistItem('farmer_confirmation', 'Confirmed (Yes)', true);

        const referenceId = `PMFBY-${Math.floor(100000 + Math.random() * 900000)}`;
        const submittedAt = new Date().toISOString();
        const evidenceCount = ctx.getMediaCount();

        const receipt: SubmittedClaimReceipt = {
          referenceId,
          submittedAt,
          farmerName: checklist.farmer_name.value,
          villageDistrict: checklist.village_district.value,
          khasraNumber: String(rawArgs.khasraNumber || checklist.khasra_number.value),
          policyNumber: String(rawArgs.policyNumber || checklist.policy_number.value),
          insuredCrop: checklist.insured_crop.value,
          lossCause: String(rawArgs.lossCause || checklist.loss_cause.value),
          lossDate: String(rawArgs.lossDate || checklist.loss_date.value),
          affectedAreaPct: String(
            rawArgs.affectedAreaPct || checklist.affected_area_pct.value
          ),
          evidenceCount,
          status: 'SUBMITTED',
        };

        saveSubmittedClaim({
          claimId: receipt.referenceId,
          farmerName: receipt.farmerName,
          villageDistrict: receipt.villageDistrict,
          policyNumber: receipt.policyNumber,
          khasraNumber: receipt.khasraNumber,
          crop: receipt.insuredCrop,
          lossCause: receipt.lossCause,
          lossDate: receipt.lossDate,
          affectedAreaPct: receipt.affectedAreaPct,
          evidenceCount: receipt.evidenceCount,
          status: 'Submitted',
          filedOn: submittedAt.slice(0, 10),
          submittedAt,
          checklistSnapshot: { ...checklist },
        });

        ctx.onClaimSubmitted(receipt);
        summary = `Submitted ${receipt.referenceId}`;
        result = {
          submitted: true,
          receipt,
        };
        break;
      }

      default:
        status = 'error';
        summary = `Unknown tool ${name}`;
        result = { error: `Unknown tool: ${name}` };
    }
  } catch (err) {
    status = 'error';
    const message = err instanceof Error ? err.message : String(err);
    summary = message;
    result = { error: message };
  }

  const durationMs = Math.max(1, Math.round((performance.now() - start) * 10) / 10);
  ctx.recordToolLog({
    id: `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    durationMs,
    status,
    summary,
    timestamp: Date.now(),
  });

  return result;
}
