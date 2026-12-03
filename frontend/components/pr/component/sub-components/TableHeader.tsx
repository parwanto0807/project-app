import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X, Loader2, Filter } from "lucide-react";
import { PRStatus } from "../types";
import SearchInput from "@/components/shared/SearchInput";

interface TableHeaderProps {
  searchInput: string;
  showFilters: boolean;
  localDateFrom: string;
  localDateTo: string;
  currentStatus?: PRStatus;
  currentProjectId?: string;
  projects?: Array<{
    id: string | null;
    name: string | null;
  }>;
  onSearchSubmit: (e: React.FormEvent) => void;
  onSearchChange: (value: string) => void;
  onShowFiltersChange: (show: boolean) => void;
  onLocalDateFromChange: (date: string) => void;
  onLocalDateToChange: (date: string) => void;
  onStatusFilterChange: (status: PRStatus | undefined) => void;
  onProjectFilterChange: (projectId: string) => void;
  onDateFilterApply: () => void;
  onClearDateFilters: () => void;
  onClearFilters: () => void;
  userLoading?: boolean;
  isDataFetching?: boolean;
}

export function TableHeader({
  searchInput,
  showFilters,
  localDateFrom,
  localDateTo,
  currentStatus,
  currentProjectId,
  projects,
  onSearchChange,
  onShowFiltersChange,
  onLocalDateFromChange,
  onLocalDateToChange,
  onStatusFilterChange,
  onProjectFilterChange,
  onDateFilterApply,
  onClearDateFilters,
  onClearFilters,
  userLoading = false,
  isDataFetching = false,
}: TableHeaderProps) {
  const handleStatusChange = (value: string) => {
    const status = value === "ALL" || value === "" ? undefined : (value as PRStatus);
    onStatusFilterChange(status);
  };

  const handleProjectChange = (value: string) => {
    onProjectFilterChange(value === "ALL" ? "" : value);
  };

  const isLoading = userLoading || isDataFetching;
  const hasFilters = Boolean(
    searchInput || currentStatus || currentProjectId || localDateFrom || localDateTo
  );

  return (
    <div className="w-full space-y-2 font-sans">
      <div className="flex flex-col sm:flex-row sm:flex-wrap xl:flex-nowrap items-stretch sm:items-center gap-1.5">
        <div className="w-full sm:w-52 xl:w-56">
          <SearchInput
            onSearch={onSearchChange}
            placeholder="Cari No. PR, Proyek, Ket..."
            className="w-full"
            initialValue={searchInput}
            showLoading={false}
          />
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-1.5">
          <Select
            value={currentStatus || "ALL"}
            onValueChange={handleStatusChange}
            disabled={isLoading}
          >
            <SelectTrigger className="h-8 w-full sm:w-[130px] text-xs rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL" className="text-xs">Semua Status</SelectItem>
              <SelectItem value="DRAFT" className="text-xs">Draft</SelectItem>
              <SelectItem value="REVISION_NEEDED" className="text-xs">Revision</SelectItem>
              <SelectItem value="SUBMITTED" className="text-xs">Submitted</SelectItem>
              <SelectItem value="APPROVED" className="text-xs">Approved</SelectItem>
              <SelectItem value="REJECTED" className="text-xs">Rejected</SelectItem>
              <SelectItem value="COMPLETED" className="text-xs">Completed</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={currentProjectId || "ALL"}
            onValueChange={handleProjectChange}
            disabled={isLoading}
          >
            <SelectTrigger className="h-8 w-full sm:w-[150px] text-xs rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <SelectValue placeholder="Proyek" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL" className="text-xs">Semua Proyek</SelectItem>
              {projects?.map((project) =>
                project.id ? (
                  <SelectItem key={project.id} value={project.id} className="text-xs">
                    {project.name}
                  </SelectItem>
                ) : null
              )}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant={showFilters || localDateFrom || localDateTo ? "secondary" : "outline"}
            size="sm"
            onClick={() => onShowFiltersChange(!showFilters)}
            disabled={isLoading}
            className="h-8 px-2.5 text-xs rounded-lg border-slate-200 dark:border-slate-700 gap-1"
            title="Filter Tanggal"
          >
            <Filter className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Tanggal</span>
            {(localDateFrom || localDateTo) && (
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
            )}
          </Button>

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClearFilters}
              disabled={isLoading}
              className="h-8 px-2 text-xs rounded-lg text-slate-500 hover:text-rose-600"
              title="Reset Filter"
            >
              {isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <>
                  <X className="h-3.5 w-3.5 mr-1" />
                  Reset
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {showFilters && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-col gap-1 flex-1 sm:max-w-[175px]">
            <label className="text-[11px] font-medium text-slate-500">Dari Tanggal</label>
            <Input
              type="date"
              value={localDateFrom}
              onChange={(e) => onLocalDateFromChange(e.target.value)}
              className="h-8 text-xs rounded-lg"
              disabled={isLoading}
            />
          </div>
          <div className="flex flex-col gap-1 flex-1 sm:max-w-[175px]">
            <label className="text-[11px] font-medium text-slate-500">Sampai Tanggal</label>
            <Input
              type="date"
              value={localDateTo}
              onChange={(e) => onLocalDateToChange(e.target.value)}
              className="h-8 text-xs rounded-lg"
              disabled={isLoading}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              onClick={onDateFilterApply}
              disabled={isLoading}
              className="h-8 text-xs px-3 rounded-lg bg-blue-600 hover:bg-blue-700"
            >
              Terapkan
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClearDateFilters}
              disabled={isLoading}
              className="h-8 text-xs px-3 rounded-lg"
            >
              Hapus
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
