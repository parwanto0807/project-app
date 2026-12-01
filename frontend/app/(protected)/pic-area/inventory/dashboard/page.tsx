import { getUserFromToken } from "@/lib/auth";
import { getInventoryMonitoring } from "@/lib/action/inventory/inventoryAction";
import DashboardClient from "./DashboardClient";
import { format } from "date-fns";
import Link from "next/link";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { PicLayout } from "@/components/admin-panel/pic-layout";

// Force dynamic rendering (uses cookies for auth)
export const dynamic = 'force-dynamic';

type InventoryStats = {
    total: number;
    critical: number;
    warning: number;
    safe: number;
    inactive: number;
};

export default async function InventoryPage() {
    const user = await getUserFromToken();

    // 1. Logika Periode Default
    const now = new Date();
    const defaultPeriod = format(now, "yyyy-MM");

    // 2. Fetch Data Awal
    const res = await getInventoryMonitoring({
        period: defaultPeriod,
        page: 1,
        limit: 10
    });

    const initialData = res.success && res.data ? res.data.data : [];
    const initialPagination = res.success && res.data ? res.data.pagination : {
        totalCount: 0, totalPages: 0, currentPage: 1, pageSize: 10, hasNext: false, hasPrev: false
    };

    const { getAllWarehouses } = await import("@/lib/action/inventory/inventoryAction");
    const allWarehouses = await getAllWarehouses();

    return (
        <PicLayout title="Inventory Dashboard" role="pic">
            <div className="flex-1 w-full min-w-0 space-y-2 px-1 pb-2 pt-1 md:px-2 lg:px-2">
                {/* Compact Breadcrumb */}
                <Breadcrumb>
                    <BreadcrumbList className="text-[11px]">
                        <BreadcrumbItem>
                            <BreadcrumbLink asChild>
                                <Link
                                    href="/pic-area"
                                    className="text-slate-500 hover:text-blue-600 transition-colors font-medium"
                                >
                                    Dashboard
                                </Link>
                            </BreadcrumbLink>
                        </BreadcrumbItem>
                        <BreadcrumbSeparator className="[&>svg]:size-3" />
                        <BreadcrumbItem>
                            <span className="text-slate-500 font-medium">Inventory</span>
                        </BreadcrumbItem>
                        <BreadcrumbSeparator className="[&>svg]:size-3" />
                        <BreadcrumbItem>
                            <BreadcrumbPage className="font-semibold text-slate-800 dark:text-slate-200">
                                Stock Monitoring
                            </BreadcrumbPage>
                        </BreadcrumbItem>
                    </BreadcrumbList>
                </Breadcrumb>

                {/* --- CLIENT DASHBOARD --- */}
                <DashboardClient
                    initialItems={initialData}
                    initialPagination={initialPagination}
                    initialTotalValue={res.success && res.data && res.data.summary ? Number(res.data.summary.totalInventoryValue || 0) : 0}
                    initialStats={res.success && res.data && res.data.summary && res.data.summary.stats ? (res.data.summary.stats as InventoryStats) : {
                        total: 0, critical: 0, warning: 0, safe: 0, inactive: 0
                    }}
                    defaultPeriod={defaultPeriod}
                    allWarehouses={allWarehouses}
                    role={user?.role || "guest"}
                />
            </div>
        </PicLayout>
    );
}
