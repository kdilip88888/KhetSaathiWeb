import { CheckCircle2, FileDown, Home, RotateCcw } from 'lucide-react';
import { downloadClaimReceiptPdf } from '../../services/claimPdfGenerator';
import type {
  ChecklistItemKey,
  ChecklistItemState,
  LanguageCode,
  SubmittedClaimReceipt,
} from '../../types/khetsaathi';

interface ReceiptBannerProps {
  receipt: SubmittedClaimReceipt;
  checklist: Record<ChecklistItemKey, ChecklistItemState>;
  language: LanguageCode;
  onStartNewClaim?: () => void;
  onBackHome?: () => void;
}

export function ReceiptBanner({
  receipt,
  checklist,
  language,
  onStartNewClaim,
  onBackHome,
}: ReceiptBannerProps) {
  return (
    <section
      aria-label="Submitted claim receipt and PDF download"
      className="mx-auto w-full max-w-2xl rounded-3xl border-4 border-[#14532D] bg-white p-6 shadow-xl sm:p-8"
    >
      <div className="flex flex-col items-center text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-[#14532D]">
          <CheckCircle2 className="h-10 w-10" />
        </span>

        <span className="mt-3 rounded-full bg-[#14532D] px-3.5 py-1 text-xs font-black uppercase tracking-wider text-white">
          All 10 Steps Completed
        </span>

        <h2 className="mt-3 text-2xl font-black text-[#14532D] sm:text-3xl">
          Claim Intimation Submitted
        </h2>

        <div className="mt-4 w-full rounded-2xl border-2 border-[#EA580C] bg-[#FFFBF5] p-4">
          <p className="text-xs font-black uppercase tracking-wider text-[#C2410C]">
            Claim Reference Number
          </p>
          <p className="mt-1 text-3xl font-black tracking-tight text-[#14532D] sm:text-4xl">
            {receipt.referenceId}
          </p>
        </div>

        <button
          type="button"
          onClick={() => downloadClaimReceiptPdf(receipt, checklist, language)}
          className="mt-5 flex min-h-[58px] w-full items-center justify-center gap-3 rounded-2xl bg-[#EA580C] px-6 py-4 text-lg font-black text-white shadow-md transition-colors hover:bg-[#C2410C] focus:outline-none focus:ring-4 focus:ring-orange-300"
        >
          <FileDown className="h-6 w-6" />
          <span>Download Claim PDF</span>
        </button>
      </div>

      <dl className="mt-6 grid grid-cols-1 gap-3 rounded-2xl border-2 border-slate-200 bg-[#FFFDF9] p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-semibold text-slate-600">Farmer Name</dt>
          <dd className="font-extrabold text-[#111827]">{receipt.farmerName}</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-600">Village & District</dt>
          <dd className="font-extrabold text-[#111827]">{receipt.villageDistrict}</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-600">Khasra / Crop</dt>
          <dd className="font-extrabold text-[#14532D]">
            {receipt.khasraNumber} • {receipt.insuredCrop}
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-600">PMFBY Policy No.</dt>
          <dd className="font-extrabold text-[#111827]">{receipt.policyNumber}</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-600">Loss Cause & Date</dt>
          <dd className="font-extrabold text-[#111827]">
            {receipt.lossCause} ({receipt.lossDate})
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-600">Affected Area & Media</dt>
          <dd className="font-extrabold text-[#111827]">
            {receipt.affectedAreaPct} • {receipt.evidenceCount} media file(s)
          </dd>
        </div>
      </dl>

      {(onStartNewClaim || onBackHome) && (
        <div className="mt-5 flex flex-wrap gap-3">
          {onStartNewClaim && (
            <button
              type="button"
              onClick={onStartNewClaim}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#14532D] bg-white px-4 py-2.5 text-base font-extrabold text-[#14532D] hover:bg-green-50"
            >
              <RotateCcw className="h-5 w-5" />
              <span>File Another Claim</span>
            </button>
          )}
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border-2 border-slate-400 bg-white px-4 py-2.5 text-base font-extrabold text-slate-800 hover:bg-slate-100"
            >
              <Home className="h-5 w-5" />
              <span>Back to Home</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
