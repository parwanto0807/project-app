// app/(protected)/admin-area/logistic/pr/page.tsx
import { redirect } from "next/navigation";
import Link from "next/link";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { AdminLayout } from "@/components/admin-panel/admin-layout";
import { PaginationInfo, PurchaseRequestFilters, PRStatus } from "@/types/pr";
import { PurchaseRequestClientWrapper } from "@/components/pr/component/purchase-request-wrapper";
import { getAllPurchaseRequests } from "@/lib/action/pr/pr";

interface SearchParams {
    page?: string;
    limit?: string;
    search?: string;
    status?: string;
    projectId?: string;
    dateFrom?: string;
    dateTo?: string;
    tab?: string; // "all", "umum", "project"
}

interface PurchaseRequestPageAdminProps {
    searchParams: Promise<SearchParams>;
}

function isValidPRStatus(status: string): status is PRStatus {
    return ["DRAFT", "REVISION_NEEDED", "SUBMITTED", "APPROVED", "REJECTED", "COMPLETED"].includes(status);
}

function parseNumber(value: string | undefined, defaultValue: number): number {
    if (!value) return defaultValue;
    const parsed = parseInt(value);
    return isNaN(parsed) ? defaultValue : parsed;
}

const CompactBreadcrumb = () => (
    <div className="flex-shrink-0 px-2 md:px-3 pt-1">
        <Breadcrumb>
            <BreadcrumbList className="text-[11px]">
                <BreadcrumbItem>
                    <BreadcrumbLink asChild>
                        <Link
                            href="/admin-area"
                            className="text-slate-500 hover:text-blue-600 transition-colors font-medium"
                        >
                            Dashboard
                        </Link>
                    </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="[&>svg]:size-3" />
                <BreadcrumbItem>
                    <span className="text-slate-500 font-medium">Logistik</span>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="[&>svg]:size-3" />
                <BreadcrumbItem>
                    <BreadcrumbPage className="font-semibold text-slate-800 dark:text-slate-200">
                        Purchase Request
                    </BreadcrumbPage>
                </BreadcrumbItem>
            </BreadcrumbList>
        </Breadcrumb>
    </div>
);

export default async function PurchaseRequestPageAdmin({ searchParams }: PurchaseRequestPageAdminProps) {
    const resolvedSearchParams = await searchParams;

    const userRole = "admin";
    if (userRole !== "admin") {
        redirect("/unauthorized");
    }

    const page = parseNumber(resolvedSearchParams.page, 1);
    const limit = parseNumber(resolvedSearchParams.limit, 10);
    const search = resolvedSearchParams.search || "";

    const status =
        resolvedSearchParams.status && isValidPRStatus(resolvedSearchParams.status)
            ? resolvedSearchParams.status
            : undefined;

    const projectId = resolvedSearchParams.projectId || undefined;
    const tab = (resolvedSearchParams.tab as "all" | "umum" | "project") || "umum";

    let dateFrom: Date | undefined;
    let dateTo: Date | undefined;

    try {
        dateFrom = resolvedSearchParams.dateFrom ? new Date(resolvedSearchParams.dateFrom) : undefined;
        dateTo = resolvedSearchParams.dateTo ? new Date(resolvedSearchParams.dateTo) : undefined;

        if (dateFrom && isNaN(dateFrom.getTime())) dateFrom = undefined;
        if (dateTo && isNaN(dateTo.getTime())) dateTo = undefined;
    } catch (error) {
        console.error("Error parsing dates:", error);
    }

    const filters: PurchaseRequestFilters = {
        status,
        projectId,
        dateFrom,
        dateTo,
        page,
        limit,
        search,
        type: tab === "all" ? undefined : (tab as "umum" | "project"),
    };

    try {
        const result = await getAllPurchaseRequests(filters);

        if (!result) {
            throw new Error("Failed to fetch purchase requests");
        }

        const { data: purchaseRequests, pagination } = result;

        const tablePagination: PaginationInfo = {
            page: pagination?.page || page,
            limit: pagination?.limit || limit,
            totalCount: pagination?.totalCount || 0,
            totalPages: pagination?.totalPages || 1,
            counts: pagination?.counts,
        };

        const initialData = {
            purchaseRequests: purchaseRequests || [],
            pagination: tablePagination,
            currentSearch: search,
            currentStatus: status,
            currentProjectId: projectId,
            currentDateFrom: dateFrom,
            currentDateTo: dateTo,
            currentTab: tab || "umum",
        };

        return (
            <AdminLayout title="Purchase Request Management" role="admin">
                <div className="h-full flex flex-col min-h-0 font-sans">
                    <CompactBreadcrumb />
                    <div className="flex-1 min-h-0 overflow-auto">
                        <div className="space-y-3 p-2 pt-1.5 md:p-3">
                            <PurchaseRequestClientWrapper initialData={initialData} />
                        </div>
                    </div>
                </div>
            </AdminLayout>
        );
    } catch (error) {
        console.error("Error loading purchase requests:", error);

        return (
            <AdminLayout title="Purchase Request Management" role="admin">
                <div className="h-full flex flex-col min-h-0 font-sans">
                    <CompactBreadcrumb />
                    <div className="p-3">
                        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-semibold text-rose-800 dark:text-rose-300">
                                    Gagal memuat data Purchase Request
                                </h3>
                                <p className="text-xs text-rose-700 dark:text-rose-400 mt-0.5">
                                    Terjadi kesalahan saat mengambil daftar Purchase Request. Silakan coba lagi.
                                </p>
                            </div>
                            <Link
                                href="/admin-area/logistic/pr"
                                className="inline-flex items-center justify-center px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors self-start sm:self-auto"
                            >
                                Coba Lagi
                            </Link>
                        </div>
                    </div>
                </div>
            </AdminLayout>
        );
    }
}
