import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PaginationInfo } from "@/types/pr";
import { PAGE_SIZES } from "../constants";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  pagination: PaginationInfo;
  totalPages: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

export function Pagination({
  pagination,
  totalPages,
  onPageChange,
  onLimitChange,
}: PaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);

  const generatePageNumbers = () => {
    const currentPage = pagination.page;
    const pages: Array<number | string> = [1];

    let startPage = Math.max(2, currentPage - 1);
    let endPage = Math.min(safeTotalPages - 1, currentPage + 1);

    if (currentPage <= 3) {
      endPage = Math.min(4, safeTotalPages - 1);
    }
    if (currentPage >= safeTotalPages - 2) {
      startPage = Math.max(2, safeTotalPages - 3);
    }

    if (startPage > 2) pages.push("...");
    for (let i = startPage; i <= endPage; i++) {
      if (i > 1 && i < safeTotalPages) pages.push(i);
    }
    if (endPage < safeTotalPages - 1) pages.push("...");
    if (safeTotalPages > 1) pages.push(safeTotalPages);

    return pages;
  };

  const pageNumbers = generatePageNumbers();
  const startItem = (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.page * pagination.limit, pagination.totalCount);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 px-3.5 py-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs font-sans">
      <div className="flex items-center gap-3">
        <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium">
          Menampilkan{" "}
          <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
            {startItem}–{endItem}
          </span>{" "}
          dari{" "}
          <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
            {pagination.totalCount}
          </span>{" "}
          PR
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-slate-400 hidden sm:inline">Baris:</span>
          <Select
            value={pagination.limit.toString()}
            onValueChange={(value) => onLimitChange(Number(value))}
          >
            <SelectTrigger className="w-[64px] h-7 text-xs rounded-md border-slate-200 dark:border-slate-700">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={size.toString()} className="text-xs">
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {safeTotalPages > 1 && (
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(pagination.page - 1)}
            disabled={pagination.page <= 1}
            className="h-7 px-2 text-xs rounded-md gap-0.5"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Prev</span>
          </Button>

          {pageNumbers.map((page, idx) =>
            page === "..." ? (
              <span key={`ellipsis-${idx}`} className="px-1.5 text-xs text-slate-400">
                ...
              </span>
            ) : (
              <Button
                key={page}
                variant={pagination.page === page ? "default" : "outline"}
                size="sm"
                onClick={() => onPageChange(page as number)}
                className="w-7 h-7 p-0 text-xs rounded-md tabular-nums"
              >
                {page}
              </Button>
            )
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(pagination.page + 1)}
            disabled={pagination.page >= safeTotalPages}
            className="h-7 px-2 text-xs rounded-md gap-0.5"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
