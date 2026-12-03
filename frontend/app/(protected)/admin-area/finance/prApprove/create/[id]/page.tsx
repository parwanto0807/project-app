'use client';

import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Badge } from "@/components/ui/badge";
import { AdminLayout } from "@/components/admin-panel/admin-layout";
import { LayoutProps } from "@/types/layout";
import { useApprovedPurchaseRequests } from "@/hooks/use-pr";
import { useEffect } from "react";
import { AdminLoading } from "@/components/admin-loading";
import { useCreateUangMuka } from "@/hooks/use-um";
import { CreateUangMukaInput } from "@/types/typesUm";
import { PrCreateFormFrVerify } from "@/components/prApprove/createFormDataFrVerify";
import { useSession } from "@/components/clientSessionProvider";

interface SubmitDataWithFile {
    data: CreateUangMukaInput;
    file?: File
}

export default function PRCreatePageAdminApprove() {
    const router = useRouter();
    const params = useParams(); // <-- ambil param dari URL
    const idFromUrl = params?.id as string; // <-- id dari /[id]/page.tsx

    const { user,isLoading: userLoading } = useSession();
    const { approvedPurchaseRequests, loading: prLoading } = useApprovedPurchaseRequests();

    const {
        mutateAsync: createUangMuka,
        isPending: submitting,
    } = useCreateUangMuka();

    // Redirect jika bukan admin atau super
    useEffect(() => {
        if (!userLoading && user?.role !== "admin" && user?.role !== "super") {
            router.push("/unauthorized");
        }
    }, [user, userLoading, router]);

    // Tunggu response API selesai sebelum redirect; jika gagal tetap di halaman form
    const handleCreateUangMuka = async (submitData: SubmitDataWithFile): Promise<void> => {
        const result = await createUangMuka(submitData);
        if (result?.success !== false) {
            router.push("/admin-area/logistic/prVerify");
        }
    };

    if (userLoading || prLoading) {
        return <AdminLoading message="Loading data..." />;
    }

    const layoutProps: LayoutProps = {
        title: "Finance",
        role: "admin",
        children: (
            <>
                <div className="flex justify-between items-center mb-6">
                    <Breadcrumb>
                        <BreadcrumbList>
                            <BreadcrumbItem>
                                <BreadcrumbLink asChild>
                                    <Badge variant="outline">
                                        <Link href="/admin-area">Dashboard</Link>
                                    </Badge>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <BreadcrumbLink asChild>
                                    <Badge variant="outline">
                                        Finance
                                    </Badge>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <BreadcrumbLink asChild>
                                    <Badge variant="outline">
                                        <Link href="/admin-area/finance/prApprove">Request Aprrove List</Link>
                                    </Badge>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <Badge variant="outline">
                                    <BreadcrumbPage>Create New</BreadcrumbPage>
                                </Badge>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
                <div className="max-w-4xl mx-auto">
                    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm">
                        {/* Form Container */}
                        <div className="p-6">
                            <PrCreateFormFrVerify
                                onSubmit={handleCreateUangMuka}
                                approvedPurchaseRequests={approvedPurchaseRequests}
                                isSubmitting={submitting}
                                idFromUrl={idFromUrl} // <-- Kirim ID ke form
                            />
                        </div>
                    </div>
                </div>
            </>
        ),
    };

    return <AdminLayout {...layoutProps} />;
}
