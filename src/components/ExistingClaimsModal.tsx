import { useState } from 'react';
import { FileCheck2, FileDown, Trash2, X } from 'lucide-react';
import { UI_COPY } from '../data/i18n';
import { downloadClaimReceiptPdf } from '../services/claimPdfGenerator';
import { clearSavedClaims, loadSavedClaims } from '../services/claimStorage';
import { createInitialChecklist } from '../services/claimTools';
import type { ExistingClaimRecord, LanguageCode } from '../types/khetsaathi';

interface ExistingClaimsModalProps {
  language: LanguageCode;
  onClose: () => void;
  onAskVoiceAboutClaim: () => void;
  onClaimsCleared?: () => void;
}

export function ExistingClaimsModal({
  language,
  onClose,
  onAskVoiceAboutClaim,
  onClaimsCleared,
}: ExistingClaimsModalProps) {
  const copy = UI_COPY[language];
  const [claims, setClaims] = useState<ExistingClaimRecord[]>(() => loadSavedClaims());

  const handleClear = () => {
    clearSavedClaims();
    setClaims([]);
    onClaimsCleared?.();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.existingClaimsHeading}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 sm:items-center"
    >
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border-2 border-[#14532D] bg-[#FFFBF5] p-5 shadow-2xl sm:max-w-lg sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-[#14532D] sm:text-2xl">
            {copy.existingClaimsHeading}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeModal}
            className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {claims.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-slate-300 bg-white p-6 text-center">
            <p className="text-base font-bold text-slate-700">
              {copy.noExistingClaims}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {claims.map((claim) => (
              <div
                key={claim.claimId}
                className="rounded-xl border-2 border-[#14532D]/30 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="h-6 w-6 shrink-0 text-[#EA580C]" />
                    <div>
                      <p className="text-base font-extrabold text-[#111827]">
                        {claim.claimId}
                      </p>
                      <p className="text-sm font-semibold text-slate-700">
                        {claim.farmerName} • {claim.policyNumber}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#14532D] px-3 py-1 text-xs font-extrabold text-white">
                    {claim.status}
                  </span>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 text-sm">
                  <div>
                    <dt className="font-semibold text-slate-600">Khasra / Crop</dt>
                    <dd className="font-bold text-[#14532D]">
                      {claim.khasraNumber} • {claim.crop}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-slate-600">Loss Date</dt>
                    <dd className="font-bold text-[#111827]">{claim.lossDate}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="font-semibold text-slate-600">Location & Loss</dt>
                    <dd className="font-bold text-[#111827]">
                      {claim.villageDistrict} — {claim.lossCause} ({claim.affectedAreaPct}) •{' '}
                      {claim.evidenceCount} media file(s)
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex justify-end border-t border-slate-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      downloadClaimReceiptPdf(
                        {
                          referenceId: claim.claimId,
                          submittedAt: claim.submittedAt || claim.filedOn,
                          farmerName: claim.farmerName,
                          villageDistrict: claim.villageDistrict,
                          khasraNumber: claim.khasraNumber,
                          policyNumber: claim.policyNumber,
                          insuredCrop: claim.crop,
                          lossCause: claim.lossCause,
                          lossDate: claim.lossDate,
                          affectedAreaPct: claim.affectedAreaPct,
                          evidenceCount: claim.evidenceCount,
                          status: 'SUBMITTED',
                        },
                        claim.checklistSnapshot || createInitialChecklist(),
                        language
                      )
                    }
                    className="flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-[#14532D] bg-green-50 px-3 py-1.5 text-xs font-black text-[#14532D] hover:bg-[#14532D] hover:text-white"
                  >
                    <FileDown className="h-4 w-4" />
                    <span>Download PDF</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onAskVoiceAboutClaim}
            className="min-h-[48px] flex-1 rounded-xl bg-[#14532D] px-4 py-3 text-base font-extrabold text-white hover:bg-[#166534]"
          >
            {copy.talkToKhetSaathi}
          </button>
          {claims.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="flex min-h-[48px] items-center gap-1.5 rounded-xl border-2 border-red-300 bg-red-50 px-4 py-3 text-sm font-extrabold text-red-800 hover:bg-red-100"
            >
              <Trash2 className="h-4 w-4" />
              <span>{copy.clearClaims}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl border-2 border-slate-400 bg-white px-4 py-3 text-base font-bold text-slate-800"
          >
            {copy.closeModal}
          </button>
        </div>
      </div>
    </div>
  );
}
