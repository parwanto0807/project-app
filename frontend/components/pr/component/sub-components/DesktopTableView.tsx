import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ExpandableRow } from "./ExpandableRow";
import { DesktopTableViewProps } from "../types";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { FileText, Building2, Layers, ShieldCheck, X } from "lucide-react";

const CompactEmptyState = ({
  message = "Belum ada data Purchase Request",
  tabType = "all",
}: {
  message?: string;
  tabType?: string;
}) => (
  <TableRow>
    <TableCell colSpan={8} className="h-44 text-center">
      <div className="flex flex-col items-center justify-center py-6 text-slate-400">
        <FileText className="h-9 w-9 text-slate-300 dark:text-slate-600 mb-2" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          {tabType === "project"
            ? "Tidak Ada PR Project"
            : tabType === "umum"
              ? "Tidak Ada PR Umum"
              : "Tidak Ada Purchase Request"}
        </p>
        <p className="text-xs text-slate-400 mt-0.5">{message}</p>
      </div>
    </TableCell>
  </TableRow>
);

const CompactSkeletonRows = ({ rows = 6 }: { rows?: number }) => (
  <>
    {Array.from({ length: Math.min(rows, 8) }).map((_, i) => (
      <TableRow
        key={`pr-skeleton-${i}`}
        className="border-b border-slate-100 dark:border-slate-800/70"
      >
        <TableCell className="py-2.5 px-2 text-center">
          <Skeleton className="h-3 w-4 mx-auto" />
        </TableCell>
        <TableCell className="py-2.5 px-2.5">
          <Skeleton className="h-3.5 w-32 mb-1.5" />
          <Skeleton className="h-3 w-24" />
        </TableCell>
        <TableCell className="py-2.5 px-2.5">
          <Skeleton className="h-3.5 w-44 mb-1.5" />
          <Skeleton className="h-3 w-36" />
        </TableCell>
        <TableCell className="py-2.5 px-2.5">
          <Skeleton className="h-3.5 w-24 ml-auto mb-1" />
          <Skeleton className="h-2.5 w-20 ml-auto" />
        </TableCell>
        <TableCell className="py-2.5 px-2.5">
          <Skeleton className="h-3.5 w-20 ml-auto" />
        </TableCell>
        <TableCell className="py-2.5 px-2.5">
          <Skeleton className="h-5 w-20 ml-auto rounded-md" />
        </TableCell>
        <TableCell className="py-2.5 px-2.5">
          <Skeleton className="h-5 w-20 rounded-full" />
        </TableCell>
        <TableCell className="py-2.5 px-2.5">
          <Skeleton className="h-7 w-28 ml-auto rounded-md" />
        </TableCell>
      </TableRow>
    ))}
  </>
);

export function DesktopTableView({
  purchaseRequests,
  isLoading,
  expandedRows,
  role,
  isDeleting,
  onToggleRowExpansion,
  onViewDetail,
  onViewPdf,
  onCreateLpp,
  onEdit,
  onDelete,
  getSerialNumber,
  showSkeleton = false,
  skeletonRows = 8,
  enableTabFilter = false,
  activeTab: controlledActiveTab,
  onTabChange,
  onPrNumberSearch,
  counts: serverCounts,
  onSettleBudget,
}: DesktopTableViewProps) {
  const searchParams = useSearchParams();
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});
  const highlightId = searchParams.get("highlightId") || "";
  const [internalActiveTab, setInternalActiveTab] = useState<"all" | "umum" | "project">("umum");

  const activeTab = controlledActiveTab || internalActiveTab;
  const setActiveTab = (tab: "all" | "umum" | "project") => {
    if (onTabChange) {
      onTabChange(tab);
    } else {
      setInternalActiveTab(tab);
    }
  };
  const [localSearch, setLocalSearch] = useState("");

  const filteredPRs = purchaseRequests.filter((pr) => {
    const matchesSearch =
      !localSearch || pr.nomorPr.toLowerCase().includes(localSearch.toLowerCase());
    if (!matchesSearch) return false;

    if (!controlledActiveTab) {
      if (activeTab === "all") return true;
      if (activeTab === "umum") return !pr.spkId;
      if (activeTab === "project") return !!pr.spkId;
    }

    return true;
  });

  const handlePrNumberClick = (pr: any) => {
    const hasSpk = pr.spkId || (pr.spk && Object.keys(pr.spk).length > 0);
    const targetTab = hasSpk ? "project" : "umum";

    if (onPrNumberSearch) {
      onPrNumberSearch(targetTab, pr.nomorPr);
    } else {
      setActiveTab(targetTab);
      setLocalSearch(pr.nomorPr);
    }
  };

  const counts = {
    all: serverCounts?.all ?? purchaseRequests.length,
    project: serverCounts?.project ?? purchaseRequests.filter((pr) => pr.spkId).length,
    umum: serverCounts?.umum ?? purchaseRequests.filter((pr) => !pr.spkId).length,
  };

  const renderTableBody = () => {
    if (showSkeleton || isLoading) {
      return <CompactSkeletonRows rows={skeletonRows} />;
    }

    if (filteredPRs.length === 0) {
      let emptyMessage = "Data akan muncul di sini setelah Anda membuat PR";
      if (activeTab === "umum") emptyMessage = "Buat PR Umum untuk mengelola pengeluaran non-project";
      if (activeTab === "project") emptyMessage = "Buat PR Project untuk kebutuhan pengadaan proyek";
      return <CompactEmptyState message={emptyMessage} tabType={activeTab} />;
    }

    return filteredPRs.map((pr, index) => (
      <ExpandableRow
        key={pr.id}
        ref={(el) => {
          rowRefs.current[pr.id] = el;
        }}
        pr={pr}
        index={getSerialNumber(index)}
        isExpanded={expandedRows.has(pr.id)}
        role={role}
        isDeleting={isDeleting}
        onToggle={() => onToggleRowExpansion(pr.id)}
        onViewDetail={() => onViewDetail(pr)}
        onViewPdf={() => onViewPdf(pr)}
        onCreateLpp={() => onCreateLpp(pr.id)}
        onEdit={() => onEdit(pr)}
        onDelete={() => onDelete(pr.id)}
        onPrClick={handlePrNumberClick}
        onSettleBudget={onSettleBudget}
        highlightId={highlightId}
        hideLpp={false}
      />
    ));
  };

  const tableContent = (
    <Table>
      <TableHeader className="bg-slate-50/90 dark:bg-slate-800/60">
        <TableRow className="border-b border-slate-200/80 dark:border-slate-800 hover:bg-transparent">
          <TableHead className="h-9 py-2 px-2 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-9">
            #
          </TableHead>
          <TableHead className="h-9 py-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[175px]">
            PR &amp; Dokumen
          </TableHead>
          <TableHead className="h-9 py-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 min-w-[200px]">
            Proyek &amp; Pemohon
          </TableHead>
          <TableHead className="h-9 py-2 px-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[165px]">
            Nilai PR
          </TableHead>
          <TableHead className="h-9 py-2 px-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[110px]">
            Acc Finance
          </TableHead>
          <TableHead className="h-9 py-2 px-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[115px]">
            Sisa Budget
          </TableHead>
          <TableHead className="h-9 py-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[130px]">
            Status &amp; LPP
          </TableHead>
          <TableHead className="h-9 py-2 px-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[142px]">
            Aksi
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{renderTableBody()}</TableBody>
    </Table>
  );

  if (!enableTabFilter) {
    return (
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden font-sans">
        {tableContent}
      </div>
    );
  }

  const tabs = [
    {
      id: "umum" as const,
      label: "PR Umum",
      count: counts.umum,
      icon: ShieldCheck,
      activeClass: "bg-emerald-600 text-white shadow-xs",
      dotClass: "bg-emerald-500",
    },
    {
      id: "project" as const,
      label: "PR Project",
      count: counts.project,
      icon: Building2,
      activeClass: "bg-blue-600 text-white shadow-xs",
      dotClass: "bg-blue-500",
    },
    {
      id: "all" as const,
      label: "Semua PR",
      count: counts.all,
      icon: Layers,
      activeClass: "bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xs",
      dotClass: "bg-slate-500",
    },
  ];

  return (
    <div className="space-y-2.5 font-sans">
      {/* Compact Segmented Tab Bar (Matches Sales Order Density) */}
      <div className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 px-2.5 py-2 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
        <div className="flex items-center gap-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setLocalSearch("");
                }}
                className={cn(
                  "inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                  isActive
                    ? tab.activeClass
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-200"
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "text-[10px] font-bold px-1.5 py-0 rounded-full tabular-nums",
                    isActive
                      ? "bg-white/20 text-current"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  )}
                >
                  {tab.count.toLocaleString("id-ID")}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {localSearch && (
            <button
              type="button"
              onClick={() => setLocalSearch("")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-semibold hover:bg-amber-100"
            >
              <X className="h-3 w-3" />
              Filter: {localSearch}
            </button>
          )}
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 pr-1">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                activeTab === "project"
                  ? "bg-blue-500"
                  : activeTab === "umum"
                    ? "bg-emerald-500"
                    : "bg-slate-500"
              )}
            />
            <span>
              Total{" "}
              <strong className="text-slate-800 dark:text-slate-200 tabular-nums">
                {counts[activeTab as keyof typeof counts].toLocaleString("id-ID")}
              </strong>{" "}
              data
            </span>
          </div>
        </div>
      </div>

      {/* Main Compact Table Container */}
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
        {tableContent}
      </div>
    </div>
  );
}
