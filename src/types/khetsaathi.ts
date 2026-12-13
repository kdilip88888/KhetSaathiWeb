export type LanguageCode = 'en' | 'hi' | 'mr';

export type AssistantStatus =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'speaking'
  | 'interrupted'
  | 'error';

export type ChecklistItemKey =
  | 'farmer_name'
  | 'village_district'
  | 'khasra_number'
  | 'policy_number'
  | 'insured_crop'
  | 'loss_cause'
  | 'loss_date'
  | 'affected_area_pct'
  | 'crop_damage_media'
  | 'farmer_confirmation';

export interface ChecklistItemState {
  key: ChecklistItemKey;
  value: string;
  verified: boolean;
  updatedAt?: number;
}

export interface ToolCallLog {
  id: string;
  name: string;
  durationMs: number;
  status: 'ok' | 'error';
  summary: string;
  timestamp: number;
}

export interface LiveErrorState {
  message: string;
  closeCode?: number;
  closeReason?: string;
  source?: string;
  timestamp: number;
}

export interface MediaEvidenceItem {
  id: string;
  kind: 'photo' | 'video';
  source: 'live_camera' | 'upload' | 'dummy_sample';
  name: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl: string;
  capturedAt: string;
  shotType?: EvidenceShotType;
}

export type EvidenceShotType =
  | 'wide_field'
  | 'damage_closeup'
  | 'boundary_marker'
  | 'sign_of_event'
  | 'crop_identity';

export interface EvidenceShotState {
  type: EvidenceShotType;
  captured: boolean;
  observation?: string;
  previewUrl?: string;
  capturedAt?: string;
}

export type LatencyEventType =
  | 'frame_send'
  | 'utterance_to_audio'
  | 'frame_to_reply';

export interface LatencyEvent {
  id: string;
  timestampIso: string;
  type: LatencyEventType;
  durationMs: number;
  detail: string;
}

export interface ExistingClaimRecord {
  claimId: string;
  farmerName: string;
  villageDistrict: string;
  policyNumber: string;
  khasraNumber: string;
  crop: string;
  lossCause: string;
  lossDate: string;
  affectedAreaPct: string;
  evidenceCount: number;
  status: string;
  filedOn: string;
  submittedAt?: string;
  checklistSnapshot?: Record<ChecklistItemKey, ChecklistItemState>;
}

export interface SubmittedClaimReceipt {
  referenceId: string;
  submittedAt: string;
  farmerName: string;
  villageDistrict: string;
  khasraNumber: string;
  policyNumber: string;
  insuredCrop: string;
  lossCause: string;
  lossDate: string;
  affectedAreaPct: string;
  evidenceCount: number;
  status: 'SUBMITTED';
}
