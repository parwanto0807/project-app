import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PurchaseRequestWithRelations } from "@/types/pr";
import { Edit, Trash2, Eye, FileText, ReceiptText } from "lucide-react";

interface ActionButtonsProps {
  pr: PurchaseRequestWithRelations;
  role: string;
  isDeleting: boolean;
  onViewDetail: () => void;
  onViewPdf: () => void;
  onCreateLpp: () => void;
  onEdit: () => void;
  onDelete: () => void;
  hideLpp?: boolean;
}

export function ActionButtons({
  pr,
  role,
  isDeleting,
  onViewDetail,
  onViewPdf,
  onCreateLpp,
  onEdit,
  onDelete,
  hideLpp = false,
}: ActionButtonsProps) {
  const canEdit =
    (role === "admin" || role === "pic" || role === "super") &&
    (pr.status === "DRAFT" || pr.status === "REVISION_NEEDED");
  const canDelete =
    (role === "admin" || role === "pic" || role === "super") &&
    (pr.status === "DRAFT" || pr.status === "REVISION_NEEDED");

  const hasLppDetails =
    (pr.uangMuka?.flatMap(
      (um) => um.pertanggungjawaban?.flatMap((pj) => pj.details ?? []) ?? []
    )?.length ?? 0) > 0;

  return (
    <div className="flex items-center justify-end gap-1">
      {!hideLpp && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button
                  size="sm"
                  variant={pr.status === "COMPLETED" ? "default" : "outline"}
                  onClick={onCreateLpp}
                  disabled={pr.status !== "COMPLETED"}
                  className={
                    pr.status === "COMPLETED"
                      ? "h-7 px-2 text-[11px] font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white shadow-none cursor-pointer gap-1"
                      : "h-7 px-2 text-[11px] font-medium rounded-md border-slate-200 text-slate-400 cursor-not-allowed gap-1"
                  }
                >
                  <ReceiptText className="h-3 w-3" />
                  {hasLppDetails ? "Edit LPP" : "LPP"}
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent className="text-xs">
              {pr.status === "COMPLETED"
                ? hasLppDetails
                  ? "Lihat / Edit Pertanggungjawaban (LPP)"
                  : "Buat Pertanggungjawaban (LPP)"
                : "LPP hanya dapat dibuat setelah PR Completed"}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}

      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              onClick={onViewDetail}
              className="h-7 w-7 rounded-md border-slate-200 dark:border-slate-700 text-slate-600 hover:text-blue-600 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent className="text-xs">Detail PR</TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              onClick={onViewPdf}
              className="h-7 w-7 rounded-md border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent className="text-xs">Preview PDF</TooltipContent>
        </Tooltip>
      </TooltipProvider>

      {canEdit && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                onClick={onEdit}
                className="h-7 w-7 rounded-md border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              >
                <Edit className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent className="text-xs">Edit PR</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}

      {canDelete && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                onClick={onDelete}
                disabled={isDeleting}
                className="h-7 w-7 rounded-md border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent className="text-xs">Hapus PR</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </div>
  );
}
