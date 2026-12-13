import { CheckCircle2, FileDown } from 'lucide-react';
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
}

export function ReceiptBanner({
  receipt,
  checklist,
  language,
}: ReceiptBannerProps) {
  return (
    <section
      aria-label="Submitted claim receipt"
      className="rounded-2xl border-2 border-[#14532D] bg-green-50 p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-[#14532D]">
          <CheckCircle2 className="h-6 w-6 shrink-0" />
          <div>
            <h2 className="text-lg font-black">Claim Intimation Submitted</h2>
            <p className="text-sm font-extrabold text-[#111827]">
              Claim No.: <span className="text-[#14532D]">{receipt.referenceId}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => downloadClaimReceiptPdf(receipt, checklist, language)}
          className="flex min-h-[46px] items-center gap-2 rounded-xl bg-[#14532D] px-4 py-2.5 text-sm font-black text-white shadow-sm transition-colors hover:bg-[#166534] focus:outline-none focus:ring-4 focus:ring-orange-300"
        >
          <FileDown className="h-5 w-5" />
          <span>Download Claim PDF</span>
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-1.5 border-t border-green-200 pt-3 text-sm sm:grid-cols-2">
        <p className="font-bold text-slate-700">
          Policy: {receipt.policyNumber}
        </p>
        <p className="font-semibold text-slate-700">
          Farmer: {receipt.farmerName} ({receipt.villageDistrict})
        </p>
        <p className="font-semibold text-slate-700">
          Khasra: {receipt.khasraNumber} • {receipt.insuredCrop}
        </p>
        <p className="font-semibold text-slate-700">
          Loss: {receipt.lossCause} on {receipt.lossDate} ({receipt.affectedAreaPct})
        </p>
        <p className="font-semibold text-slate-700">
          Photos/Videos Attached: {receipt.evidenceCount}
        </p>
      </div>
    </section>
  );
}
