import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PurchaseRequestWithRelations } from "@/types/pr";
import { MobileEmptyState } from "@/components/ui/mobileEmptyState";
import { formatDate, cleanNumber } from "../utils";
import {
  FileText,
  Building,
  ChevronDown,
  ChevronRight,
  Edit,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileCardViewProps {
  purchaseRequests: PurchaseRequestWithRelations[];
  isLoading: boolean;
  expandedRows: Set<string>;
  role: string;
  isDeleting: boolean;
  hasActiveFilters: boolean;
  onToggleRowExpansion: (prId: string) => void;
  onViewPdf: (pr: PurchaseRequestWithRelations) => void;
  onEdit: (pr: PurchaseRequestWithRelations) => void;
  onDelete: (id: string) => void;
}

const statusMap: Record<
  string,
  { label: string; className: string; dotColor: string }
> = {
  DRAFT: {
    label: "Draft",
    className: "bg-slate-100 text-slate-700 border-slate-200",
    dotColor: "bg-slate-400",
  },
  REVISION_NEEDED: {
    label: "Revision",
    className: "bg-amber-50 text-amber-700 border-amber-200",
    dotColor: "bg-amber-500",
  },
  SUBMITTED: {
    label: "Submitted",
    className: "bg-blue-50 text-blue-700 border-blue-200",
    dotColor: "bg-blue-500",
  },
  APPROVED: {
    label: "Approved",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dotColor: "bg-emerald-500",
  },
  REJECTED: {
    label: "Rejected",
    className: "bg-rose-50 text-rose-700 border-rose-200",
    dotColor: "bg-rose-500",
  },
  COMPLETED: {
    label: "Completed",
    className: "bg-purple-50 text-purple-700 border-purple-200",
    dotColor: "bg-purple-500",
  },
};

const formatIDR = (amount: number) =>
  `Rp ${new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0)}`;

export function MobileCardView({
  purchaseRequests,
  isLoading,
  expandedRows,
  role,
  isDeleting,
  hasActiveFilters,
  onToggleRowExpansion,
  onViewPdf,
  onEdit,
  onDelete,
}: MobileCardViewProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 font-sans">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 bg-white dark:bg-slate-900 space-y-2"
          >
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ))}
      </div>
    );
  }

  if (purchaseRequests.length === 0) {
    return <MobileEmptyState hasFilters={hasActiveFilters} />;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 font-sans">
      {purchaseRequests.map((pr) => {
        const isExpanded = expandedRows.has(pr.id);
        const totalAmount =
          pr.details?.reduce(
            (sum, detail) => sum + cleanNumber(detail.estimasiTotalHarga),
            0
          ) || 0;
        const statusCfg = statusMap[pr.status] || statusMap.DRAFT;
        const canModify =
          (role === "admin" || role === "pic" || role === "super") &&
          (pr.status === "DRAFT" || pr.status === "REVISION_NEEDED");

        return (
          <div
            key={pr.id}
            className="border border-slate-200/80 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-3 flex flex-col gap-2 shadow-2xs"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-1.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => onToggleRowExpansion(pr.id)}
                  className="mt-0.5 text-slate-400 hover:text-slate-700 shrink-0"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
                <div className="min-w-0">
                  <p className="font-mono font-bold text-xs text-slate-900 dark:text-white truncate">
                    {pr.nomorPr}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatDate(pr.tanggalPr)}
                    {pr.spk?.spkNumber ? ` • ${pr.spk.spkNumber}` : " • PR Umum"}
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0",
                  statusCfg.className
                )}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${statusCfg.dotColor}`} />
                {statusCfg.label}
              </span>
            </div>

            {/* Project & Admin */}
            <div className="space-y-0.5 pb-2 border-b border-slate-100 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 line-clamp-1">
                <Building className="inline h-3 w-3 mr-1 text-emerald-600" />
                {pr.project?.name || pr.keterangan || "Purchase Request Umum"}
              </p>
              <p className="text-[11px] text-slate-500 line-clamp-1">
                Admin: {pr.karyawan?.namaLengkap || "-"}
                {pr.requestedBy?.namaLengkap
                  ? ` • Req: ${pr.requestedBy.namaLengkap}`
                  : ""}
              </p>
            </div>

            {/* Amount */}
            <div className="flex items-center justify-between text-xs">
              <span className="text-[11px] text-slate-500">
                {pr.details?.length || 0} item
              </span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {formatIDR(totalAmount)}
              </span>
            </div>

            {/* Expanded Items */}
            {isExpanded && (
              <div className="border-t border-slate-100 dark:border-slate-800 pt-2 space-y-1">
                {pr.details?.map((detail, idx) => (
                  <div
                    key={detail.id || idx}
                    className="flex justify-between items-center text-[11px] text-slate-600 dark:text-slate-300"
                  >
                    <span className="truncate flex-1 pr-2">
                      {detail.jumlah} {detail.satuan} ×{" "}
                      {detail.product?.name || detail.catatanItem || "Item"}
                    </span>
                    <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-200 shrink-0">
                      {formatIDR(cleanNumber(detail.estimasiTotalHarga))}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Actions */}
            <div className="mt-auto pt-2 flex items-center justify-end gap-1.5 border-t border-slate-100 dark:border-slate-800">
              <Button
                onClick={() => onViewPdf(pr)}
                variant="outline"
                size="sm"
                className="h-7 px-2 text-[11px] rounded-md text-rose-600 gap-1"
              >
                <FileText className="h-3 w-3" />
                PDF
              </Button>
              {canModify && (
                <>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => onEdit(pr)}
                    className="h-7 w-7 rounded-md text-emerald-700 border-emerald-200 bg-emerald-50/70"
                    title="Edit PR"
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => onDelete(pr.id)}
                    disabled={isDeleting}
                    className="h-7 w-7 rounded-md text-rose-600 border-rose-200 bg-rose-50/70 disabled:opacity-50"
                    title="Hapus PR"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
