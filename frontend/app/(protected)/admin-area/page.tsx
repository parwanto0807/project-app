// app/admin-area/page.tsx
"use client";

import { AdminLayout } from "@/components/admin-panel/admin-layout";
import { useRouter } from "next/navigation";
import {
  useSession,
  isRestrictedFromAdminDashboard,
} from "@/components/clientSessionProvider";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import { useAutoLogout } from "@/hooks/use-auto-logout";
import DashboardAwalSalesOrder from "@/components/dashboard/admin/dashboard";
import { LoadingScreen } from "@/components/ui/loading-gears";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ShieldAlert,
  Warehouse,
  ShoppingBag,
  FilePlus,
  ClipboardList,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  const { user, isLoading: sessionLoading } = useSession();
  const { isAuthenticated, loading: authLoading, role } = useAuth();
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);

  useAutoLogout(86400);

  const isLoading = sessionLoading || authLoading;

  useEffect(() => {
    if (isLoading) return;

    const timer = setTimeout(() => {
      if (!user && !isAuthenticated) {
        router.push("/auth/login");
        return;
      }

      if (user && user.role !== "admin" && role !== "admin") {
        router.push("/unauthorized");
        return;
      }

      setIsChecking(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [user, isAuthenticated, role, isLoading, router]);

  if (isLoading || isChecking) {
    return <LoadingScreen />;
  }

  if (!user || !isAuthenticated || (user.role !== "admin" && role !== "admin")) {
    return null;
  }

  const displayRole = user?.role || role || "user";
  const isRestricted = isRestrictedFromAdminDashboard(user);
  const displayName =
    user?.karyawan?.namaLengkap ||
    user?.name ||
    user?.username ||
    user?.email?.split("@")[0] ||
    "User";

  return (
    <AdminLayout title="Dashboard Admin" role={displayRole}>
      {isRestricted ? (
        <div className="max-w-3xl mx-auto py-8 px-4">
          <Card className="border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs bg-white dark:bg-slate-900">
            <CardContent className="p-6 sm:p-8 space-y-6">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 border border-amber-200/70 dark:border-amber-800 shrink-0">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Halo, {displayName}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                    Halaman <strong>Executive Analytics Dashboard</strong> dibatasi hanya untuk Manajemen & Keuangan. Silakan gunakan pintasan menu operasional di bawah ini atau menu di panel samping untuk melanjutkan pekerjaan Anda.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <Button
                  asChild
                  variant="outline"
                  className="justify-between h-12 px-4 rounded-xl border-slate-200 dark:border-slate-800 hover:border-purple-300 hover:bg-purple-50/40"
                >
                  <Link href="/admin-area/inventory/dashboard">
                    <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                      <Warehouse className="h-4 w-4 text-purple-600" />
                      Stock Monitor (Inventory)
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  className="justify-between h-12 px-4 rounded-xl border-slate-200 dark:border-slate-800 hover:border-blue-300 hover:bg-blue-50/40"
                >
                  <Link href="/admin-area/logistic/pr">
                    <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                      <ShoppingBag className="h-4 w-4 text-blue-600" />
                      Purchase Request (PR)
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  className="justify-between h-12 px-4 rounded-xl border-slate-200 dark:border-slate-800 hover:border-emerald-300 hover:bg-emerald-50/40"
                >
                  <Link href="/admin-area/logistic/purchasing">
                    <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                      <FilePlus className="h-4 w-4 text-emerald-600" />
                      Purchase Order (PO)
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  className="justify-between h-12 px-4 rounded-xl border-slate-200 dark:border-slate-800 hover:border-amber-300 hover:bg-amber-50/40"
                >
                  <Link href="/admin-area/logistic/spk">
                    <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                      <ClipboardList className="h-4 w-4 text-amber-600" />
                      Surat Perintah Kerja (SPK)
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <DashboardAwalSalesOrder />
      )}
    </AdminLayout>
  );
}
