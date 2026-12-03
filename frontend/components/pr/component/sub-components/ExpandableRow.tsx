import { Fragment, forwardRef } from "react";
import Link from "next/link";
import { TableRow, TableCell } from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PurchaseRequestWithRelations } from "@/types/pr";
import { formatDate, formatDateTime, cleanNumber } from "../utils";
import { ActionButtons } from "./actionButtons";
import { ExpandedDetails } from "./expandedDetails";
import { User, Calendar, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface ExpandableRowProps {
  pr: PurchaseRequestWithRelations;
  index: number;
  delay?: number;
  isExpanded: boolean;
  role: string;
  isDeleting: boolean;
  onToggle: () => void;
  onViewDetail: () => void;
  onViewPdf: () => void;
  onCreateLpp: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onPrClick?: (pr: PurchaseRequestWithRelations) => void;
  onSettleBudget?: (prId: string) => void;
  highlightId: string;
  hideLpp?: boolean;
}

const prStatusStyle: Record<
  string,
  { label: string; className: string; dotColor: string }
> = {
  DRAFT: {
    label: "Draft",
    className:
      "bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    dotColor: "bg-slate-400",
  },
  REVISION_NEEDED: {
    label: "Revision",
    className:
      "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    dotColor: "bg-amber-500",
  },
  SUBMITTED: {
    label: "Submitted",
    className:
      "bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
    dotColor: "bg-blue-500",
  },
  APPROVED: {
    label: "Approved",
    className:
      "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    dotColor: "bg-emerald-500",
  },
  REJECTED: {
    label: "Rejected",
    className:
      "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
    dotColor: "bg-rose-500",
  },
  COMPLETED: {
    label: "Completed",
    className:
      "bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800",
    dotColor: "bg-purple-500",
  },
};

const fncStatusStyle: Record<
  string,
  { label: string; className: string; dotColor: string }
> = {
  PENDING: {
    label: "Menunggu Cair",
    className:
      "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    dotColor: "bg-amber-500",
  },
  DISBURSED: {
    label: "Sudah Cair",
    className:
      "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
    dotColor: "bg-sky-500",
  },
  SETTLED: {
    label: "On LPP",
    className:
      "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    dotColor: "bg-emerald-500",
  },
  REJECTED: {
    label: "Ditolak",
    className:
      "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
    dotColor: "bg-rose-500",
  },
  DEFAULT: {
    label: "On Progress",
    className:
      "bg-slate-100 text-slate-600 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    dotColor: "bg-slate-400",
  },
};

const formatIDR = (amount: number) =>
  `Rp ${new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0)}`;

const shortSourceLabel = (source: string) => {
  switch (source) {
    case "PENGAMBILAN_STOK":
      return "Stok";
    case "PEMBELIAN_BARANG":
      return "Beli";
    case "OPERATIONAL":
      return "Ops";
    case "JASA_PEMBELIAN":
      return "Jasa";
    case "JASA_INTERNAL":
      return "Internal";
    default:
      return source.replace(/_/g, " ");
  }
};

export const ExpandableRow = forwardRef<HTMLTableRowElement, ExpandableRowProps>(
  (
    {
      pr,
      index,
      isExpanded,
      role,
      isDeleting,
      onToggle,
      onViewDetail,
      onViewPdf,
      onCreateLpp,
      onEdit,
      onDelete,
      onPrClick,
      onSettleBudget,
      highlightId,
      hideLpp = false,
    },
    ref
  ) => {
    const areaPrefix =
      role === "pic"
        ? "/pic-area"
        : role === "super"
          ? "/super-admin-area"
          : "/admin-area";

    const totalAmount =
      pr.details?.reduce(
        (sum, detail) => sum + cleanNumber(detail.estimasiTotalHarga),
        0
      ) ?? 0;

    const totalDisbursed =
      pr.uangMuka?.reduce((sum, um) => sum + cleanNumber(um.jumlah), 0) ?? 0;

    const umPercent = totalAmount > 0 ? (totalDisbursed / totalAmount) * 100 : 0;
    const umBadgeClass =
      totalAmount <= 0
        ? "bg-slate-100 text-slate-600 border-slate-200"
        : umPercent >= 100
          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
          : umPercent >= 75
            ? "bg-green-50 text-green-700 border-green-200"
            : umPercent >= 50
              ? "bg-amber-50 text-amber-700 border-amber-200"
              : umPercent > 0
                ? "bg-blue-50 text-blue-700 border-blue-200"
                : "bg-rose-50 text-rose-700 border-rose-200";

    const rawFncStatus = pr.uangMuka?.[0]?.status || "DEFAULT";
    const prStatusCfg = prStatusStyle[pr.status] || prStatusStyle.DRAFT;
    const fncStatusCfg = fncStatusStyle[rawFncStatus] || fncStatusStyle.DEFAULT;

    const calculatePoAmount = (po: any) => {
      if (po.status === "CANCELLED" || po.status === "REJECTED") return 0;
      if (po.lines && po.lines.length > 0) {
        return po.lines.reduce((lSum: number, line: any) => {
          const upActual = cleanNumber(line.unitPriceActual);
          const qActual = cleanNumber(line.qtyActual);
          const upEstimate = cleanNumber(line.unitPrice);
          const qEstimate = cleanNumber(line.quantity);
          return upActual !== 0
            ? lSum + upActual * qActual
            : lSum + upEstimate * qEstimate;
        }, 0);
      }
      return cleanNumber(po.totalAmount);
    };

    const ownPoTotal =
      pr.purchaseOrders?.reduce((sum, po) => sum + calculatePoAmount(po), 0) ?? 0;
    const childPoTotal =
      pr.childPrs?.reduce((sum, child) => {
        const poSum =
          child.purchaseOrders?.reduce((s, po) => s + calculatePoAmount(po), 0) ?? 0;
        return sum + poSum;
      }, 0) ?? 0;
    const totalPO = ownPoTotal + childPoTotal;

    const totalPrSpk =
      pr.childPrs?.reduce((sum, child) => {
        const childTotal =
          child.details?.reduce(
            (s, d) => s + cleanNumber(d.estimasiTotalHarga),
            0
          ) ?? 0;
        return sum + childTotal;
      }, 0) ?? 0;

    const childSourceSummaries = pr.childPrs?.reduce((acc, child) => {
      child.details?.forEach((detail) => {
        if (detail.sourceProduct) {
          acc[detail.sourceProduct] =
            (acc[detail.sourceProduct] || 0) +
            cleanNumber(detail.estimasiTotalHarga);
        }
      });
      return acc;
    }, {} as Record<string, number>);

    const ownSourceSummaries = pr.details?.reduce((acc, detail) => {
      if (detail.sourceProduct) {
        acc[detail.sourceProduct] =
          (acc[detail.sourceProduct] || 0) +
          cleanNumber(detail.estimasiTotalHarga);
      }
      return acc;
    }, {} as Record<string, number>);

    const prLabel = !pr.spkId ? "PR-UM" : "PR-SPK";
    const pj = pr.uangMuka?.[0]?.pertanggungjawaban?.[0];
    const lppCount = pj?.details?.length ?? 0;
    const sisaBudgetNum = Number(pr.sisaBudget ?? 0);

    return (
      <Fragment>
        <TableRow
          ref={ref}
          data-highlight={highlightId === pr.id || highlightId === pr.spk?.id}
          onClick={onToggle}
          className={cn(
            "cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors border-b border-slate-100 dark:border-slate-800/70",
            isExpanded && "bg-blue-50/30 dark:bg-slate-800/50",
            (highlightId === pr.id || highlightId === pr.spk?.id) &&
              "bg-yellow-100/80 dark:bg-yellow-900/30"
          )}
        >
          {/* 1. # */}
          <TableCell className="py-2 px-2 text-center align-top text-[11px] font-medium text-slate-400 tabular-nums">
            {index}
          </TableCell>

          {/* 2. PR & Dokumen */}
          <TableCell className="py-2 px-2.5 align-top">
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onPrClick) onPrClick(pr);
                }}
                className="flex items-center gap-1.5 text-left group cursor-pointer"
                title="Klik untuk filter nomor PR ini"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />
                <span className="font-mono font-bold text-xs text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors tracking-tight">
                  {pr.nomorPr}
                </span>
              </button>

              <div className="flex flex-wrap gap-1 pl-3">
                {!pr.spkId ? (
                  <Fragment>
                    {pr.purchaseOrders && pr.purchaseOrders.length > 0 ? (
                      pr.purchaseOrders.map((po) => (
                        <Link
                          key={po.id}
                          href={`${areaPrefix}/logistic/purchasing/${po.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className={cn(
                            "inline-flex items-center rounded border px-1.5 py-0 text-[10px] font-medium hover:underline",
                            po.status === "CANCELLED"
                              ? "border-slate-200 bg-slate-100 text-slate-400 line-through"
                              : "border-orange-200/80 bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800"
                          )}
                        >
                          PO: {po.poNumber}
                        </Link>
                      ))
                    ) : (
                      <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0 text-[10px] text-slate-400 dark:bg-slate-800 dark:border-slate-700">
                        No PO
                      </span>
                    )}

                    {pr.childPrs?.map((child) => (
                      <Link
                        key={child.id}
                        href={`${areaPrefix}/logistic/pr?search=${encodeURIComponent(child.nomorPr)}&tab=project&page=1`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center rounded border border-indigo-200/80 bg-indigo-50 px-1.5 py-0 text-[10px] font-medium text-indigo-700 hover:underline dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800"
                      >
                        SPK-PR: {child.nomorPr}
                      </Link>
                    ))}
                  </Fragment>
                ) : (
                  <Fragment>
                    <Link
                      href={`${areaPrefix}/logistic/spk?search=${encodeURIComponent(pr.spk?.spkNumber || pr.spkId || "")}&filter=all&page=1`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center rounded border border-emerald-200/80 bg-emerald-50 px-1.5 py-0 text-[10px] font-medium text-emerald-700 hover:underline dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                    >
                      SPK: {pr.spk?.spkNumber || pr.spkId || "-"}
                    </Link>

                    {pr.spk?.salesOrder?.soNumber && (
                      <Link
                        href={`${areaPrefix}/sales/salesOrder?search=${encodeURIComponent(pr.spk.salesOrder.soNumber)}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center rounded border border-purple-200/80 bg-purple-50 px-1.5 py-0 text-[10px] font-medium text-purple-700 hover:underline dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800"
                      >
                        SO: {pr.spk.salesOrder.soNumber}
                      </Link>
                    )}

                    {pr.parentPr && (
                      <Link
                        href={`${areaPrefix}/logistic/pr?search=${encodeURIComponent(pr.parentPr.nomorPr)}&tab=umum&page=1`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center rounded border border-cyan-200/80 bg-cyan-50 px-1.5 py-0 text-[10px] font-medium text-cyan-700 hover:underline dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800"
                      >
                        UM: {pr.parentPr.nomorPr}
                      </Link>
                    )}
                  </Fragment>
                )}
              </div>
            </div>
          </TableCell>

          {/* 3. Proyek & Pemohon */}
          <TableCell className="py-2 px-2.5 align-top whitespace-normal max-w-[270px]">
            <div className="space-y-1">
              <div className="flex items-start gap-1.5">
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center rounded px-1.5 py-0 text-[9px] font-bold uppercase tracking-wide mt-0.5 border",
                    pr.projectId && pr.project?.name
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300"
                  )}
                >
                  {pr.projectId && pr.project?.name ? "PROYEK" : "UMUM"}
                </span>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">
                        {pr.projectId && pr.project?.name
                          ? pr.project.name
                          : pr.keterangan || "Purchase Request Umum"}
                      </p>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs text-xs space-y-1">
                      <p className="font-semibold">
                        {pr.project?.name || "Purchase Request Umum"}
                      </p>
                      {pr.keterangan && (
                        <p className="text-slate-400">{pr.keterangan}</p>
                      )}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>

              {pr.projectId && pr.project?.name && pr.keterangan && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  {pr.keterangan}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <User className="h-3 w-3 text-slate-400" />
                  {pr.karyawan?.namaLengkap || "-"}
                </span>
                {pr.requestedBy?.namaLengkap && (
                  <span className="font-semibold text-amber-700 dark:text-amber-400 uppercase">
                    Req: {pr.requestedBy.namaLengkap}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-slate-400" />
                  {formatDate(pr.tanggalPr)}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Clock className="h-2.5 w-2.5" />
                  {formatDateTime(pr.createdAt)}
                </span>
              </div>
            </div>
          </TableCell>

          {/* 4. Nilai PR & Breakdown */}
          <TableCell className="py-2 px-2.5 align-top text-right">
            <div className="space-y-0.5">
              <div className="flex items-center justify-between gap-2 text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                <span className="text-[10px] font-semibold text-slate-400">{prLabel}</span>
                <span>{formatIDR(totalAmount)}</span>
              </div>

              {pr.spkId &&
                ownSourceSummaries &&
                Object.entries(ownSourceSummaries).map(
                  ([source, amount]) =>
                    amount > 0 && (
                      <div
                        key={source}
                        className="flex items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums"
                      >
                        <span className="uppercase text-[9px]">
                          {shortSourceLabel(source)}
                        </span>
                        <span>{formatIDR(amount)}</span>
                      </div>
                    )
                )}

              {totalPO > 0 && (
                <Link
                  href={`${areaPrefix}/logistic/purchasing?search=${encodeURIComponent(pr.nomorPr)}&page=1`}
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center justify-between gap-1 text-[10px] font-semibold text-orange-600 hover:underline tabular-nums pt-0.5 border-t border-slate-100 dark:border-slate-800"
                >
                  <span>PO</span>
                  <span>{formatIDR(totalPO)}</span>
                </Link>
              )}

              {totalPrSpk > 0 && (
                <div className="pt-0.5 border-t border-slate-100 dark:border-slate-800 space-y-0.5">
                  <Link
                    href={`${areaPrefix}/logistic/pr?search=${encodeURIComponent(pr.nomorPr)}&tab=project&page=1`}
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center justify-between gap-1 text-[10px] font-semibold text-indigo-600 hover:underline tabular-nums"
                  >
                    <span>PR-SPK</span>
                    <span>{formatIDR(totalPrSpk)}</span>
                  </Link>
                  {!pr.spkId &&
                    childSourceSummaries &&
                    Object.entries(childSourceSummaries).map(
                      ([source, amount]) =>
                        amount > 0 && (
                          <div
                            key={source}
                            className="flex items-center justify-between gap-1 text-[9px] text-indigo-500/80 tabular-nums pl-1.5"
                          >
                            <span className="uppercase">
                              - {shortSourceLabel(source)}
                            </span>
                            <span>{formatIDR(amount)}</span>
                          </div>
                        )
                    )}
                </div>
              )}
            </div>
          </TableCell>

          {/* 5. Acc Finance (%) */}
          <TableCell className="py-2 px-2.5 align-top text-right">
            <div className="space-y-1">
              <p className="text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100">
                {totalDisbursed > 0 ? (
                  formatIDR(totalDisbursed)
                ) : (
                  <span className="text-slate-300 dark:text-slate-600">—</span>
                )}
              </p>
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-1.5 py-0 text-[10px] font-semibold tabular-nums",
                  umBadgeClass
                )}
              >
                {umPercent.toFixed(0)}%
              </span>
            </div>
          </TableCell>

          {/* 6. Sisa Budget */}
          <TableCell className="py-2 px-2.5 align-top text-right">
            {!pr.spkId ? (
              <div className="flex flex-col items-end gap-1">
                <span
                  className={cn(
                    "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold tabular-nums whitespace-nowrap",
                    sisaBudgetNum !== 0
                      ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
                  )}
                >
                  {formatIDR(sisaBudgetNum)}
                </span>
                {pr.status === "COMPLETED" && !pj && (
                  <button
                    type="button"
                    className="h-6 px-2 text-[10px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onSettleBudget) onSettleBudget(pr.id);
                    }}
                  >
                    Settle Budget
                  </button>
                )}
              </div>
            ) : (
              <span className="text-[11px] text-slate-300 dark:text-slate-600">—</span>
            )}
          </TableCell>

          {/* 7. Status & LPP */}
          <TableCell className="py-2 px-2.5 align-top">
            <div className="flex flex-col gap-1 items-start">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap",
                  prStatusCfg.className
                )}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${prStatusCfg.dotColor}`} />
                {prStatusCfg.label}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap",
                  fncStatusCfg.className
                )}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${fncStatusCfg.dotColor}`} />
                {fncStatusCfg.label}
              </span>
              {!hideLpp && pj && (
                <div className="text-[10px] text-slate-500 dark:text-slate-400 space-y-0.5 pt-0.5">
                  {lppCount > 0 && (
                    <span className="block font-medium text-slate-600 dark:text-slate-300">
                      {lppCount} rincian LPP
                    </span>
                  )}
                  <span
                    className={cn(
                      "block font-semibold tabular-nums",
                      Number(pj.sisaUangDikembalikan) < 0
                        ? "text-rose-600"
                        : "text-amber-600"
                    )}
                  >
                    Selisih: {formatIDR(Number(pj.sisaUangDikembalikan) || 0)}
                  </span>
                </div>
              )}
            </div>
          </TableCell>

          {/* 8. Compact Actions */}
          <TableCell
            className="py-2 px-2.5 align-top text-right"
            onClick={(e) => e.stopPropagation()}
          >
            <ActionButtons
              pr={pr}
              role={role}
              isDeleting={isDeleting}
              onViewDetail={onViewDetail}
              onViewPdf={onViewPdf}
              onCreateLpp={onCreateLpp}
              onEdit={onEdit}
              onDelete={onDelete}
              hideLpp={hideLpp}
            />
          </TableCell>
        </TableRow>

        {isExpanded && (
          <TableRow>
            <TableCell
              colSpan={8}
              className="bg-slate-50/90 dark:bg-slate-900/70 p-3.5 border-b-2 border-blue-500/20"
            >
              <ExpandedDetails details={pr.details} />
            </TableCell>
          </TableRow>
        )}
      </Fragment>
    );
  }
);

ExpandableRow.displayName = "ExpandableRow";
