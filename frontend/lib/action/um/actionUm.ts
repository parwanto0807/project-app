import {
  CreateUangMukaInput,
  UpdateUangMukaInput,
  UpdateStatusInput,
  UangMukaQueryInput,
  UangMukaListResponse,
  UangMukaResponse,
  CairkanUangMukaData,
} from "@/types/typesUm";
import { format as formatDate } from "date-fns";
import { ensureFreshToken } from "@/lib/http";
interface SubmitDataWithFile {
  data: CreateUangMukaInput;
  file?: File;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api";

// ========================
// API SERVICE FUNCTIONS
// ========================

/**
 * Helper function untuk handle API responses
 */
async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const errorData = await response
      .json()
      .catch(() => ({ message: "Network error" }));
    throw new Error(
      errorData.message || `HTTP error! status: ${response.status}`
    );
  }
  return response.json();
}

/**
 * Get all uang muka dengan pagination dan filtering
 */
export async function getAllUangMuka(
  filters: UangMukaQueryInput = {}
): Promise<UangMukaListResponse> {
  try {
    const queryParams = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        if (value instanceof Date) {
          queryParams.append(key, formatDate(value, 'yyyy-MM-dd'));
        } else {
          queryParams.append(key, value.toString());
        }
      }
    });

    const response = await fetch(
      `${API_BASE_URL}/api/um/getAllUangMuka?${queryParams}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      }
    );

    return await handleResponse<UangMukaListResponse>(response);
  } catch (error) {
    console.error("Error getting all uang muka:", error);
    throw error;
  }
}

/**
 * Get uang muka by ID
 */
export async function getUangMukaById(id: string): Promise<UangMukaResponse> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/um/getUangMukaById/${id}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      }
    );

    return await handleResponse<UangMukaResponse>(response);
  } catch (error) {
    console.error("Error getting uang muka by id:", error);
    throw error;
  }
}

// actions/actionUm.ts
export async function createUangMuka(
  submitData: SubmitDataWithFile
): Promise<UangMukaResponse> {
  try {
    const { data } = submitData;

    const formData = new FormData();

    formData.append("jumlah", data.jumlah.toString());
    formData.append("metodePencairan", data.metodePencairan);

    if (data.keterangan) formData.append("keterangan", data.keterangan);
    if (data.namaBankTujuan)
      formData.append("namaBankTujuan", data.namaBankTujuan);
    if (data.nomorRekeningTujuan)
      formData.append("nomorRekeningTujuan", data.nomorRekeningTujuan);
    if (data.namaEwalletTujuan)
      formData.append("namaEwalletTujuan", data.namaEwalletTujuan);
    if (data.purchaseRequestId)
      formData.append("purchaseRequestId", data.purchaseRequestId);
    if (data.karyawanId) formData.append("karyawanId", data.karyawanId);
    if (data.spkId) formData.append("spkId", data.spkId);
    if (data.accountPencairanId && data.accountPencairanId.trim() !== "") {
      formData.append("accountPencairanId", data.accountPencairanId.trim());
    }
    if (data.salesOrderId && data.salesOrderId.trim() !== "") {
      formData.append("salesOrderId", data.salesOrderId.trim());
    }

    formData.append("tanggalPengajuan", formatDate(data.tanggalPengajuan, 'yyyy-MM-dd'));
    if (data.tanggalPencairan) {
      formData.append("tanggalPencairan", formatDate(data.tanggalPencairan, 'yyyy-MM-dd'));
    }

    // ⬇️ UPDATED: sekarang array JSON
    if (data.buktiPencairanUrl && Array.isArray(data.buktiPencairanUrl)) {
      formData.append(
        "buktiPencairanUrl",
        JSON.stringify(data.buktiPencairanUrl)
      );
    }

    // ⛔ tidak ada lagi upload file single
    // if (file) formData.append("buktiPencairan", file);

    // Pastikan accessToken cookie segar sebelum submit
    await ensureFreshToken();

    const response = await fetch(`${API_BASE_URL}/api/um/createUangMuka`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      const cleanMessage =
        errorData?.message ||
        (typeof errorData?.error === "string" ? errorData.error : null) ||
        `Gagal membuat Uang Muka (HTTP ${response.status})`;

      const err = new Error(cleanMessage) as Error & {
        code?: string;
        validationErrors?: Array<{ field: string; message: string }>;
      };
      if (errorData?.code) {
        err.code = errorData.code;
      }
      if (Array.isArray(errorData?.errors)) {
        err.validationErrors = errorData.errors;
      }
      throw err;
    }

    return await response.json();
  } catch (error) {
    console.error("Error creating uang muka:", error);
    throw error;
  }
}

/**
 * Update uang muka
 */
export async function updateUangMuka(
  id: string,
  data: UpdateUangMukaInput
): Promise<UangMukaResponse> {
  try {
    let body: BodyInit;
    const headers: HeadersInit = {}; // ✔ FIX prefer-const

    // Jika ada file → gunakan FormData
    if (data.buktiTransaksi && data.buktiTransaksi instanceof File) {
      const formData = new FormData();

      Object.entries(data).forEach(([key, value]) => {
        if (key === "buktiTransaksi") {
          formData.append("buktiTransaksi", value as File);
        } else if (value !== undefined && value !== null) {
          formData.append(key, String(value));
        }
      });

      body = formData;
    }

    // Jika tidak ada file → gunakan JSON
    else {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(data);
    }

    const response = await fetch(`${API_BASE_URL}/api/updateUangMuka/${id}`, {
      method: "PUT",
      credentials: "include",
      headers,
      body,
    });

    return await handleResponse<UangMukaResponse>(response);
  } catch (error) {
    console.error("Error updating uang muka:", error);
    throw error;
  }
}

/**
 * Update status uang muka dengan file upload
 */
// actionUm.ts
// Di actionUm.ts - coba berbagai variasi field name
export async function updateUangMukaStatus(
  id: string,
  data: UpdateStatusInput
): Promise<UangMukaResponse> {
  ;((...args: any[]) => {})("🔵 3. updateUangMukaStatus started");
  try {
    const formData = new FormData();

    // Status wajib
    formData.append("status", data.status);

    // Date default
    formData.append(
      "tanggalPencairan",
      data.tanggalPencairan
        ? formatDate(data.tanggalPencairan, 'yyyy-MM-dd')
        : formatDate(new Date(), 'yyyy-MM-dd')
    );

    // ;((...args: any[]) => {})("🟡 3a. Processing files:", {
    //   buktiPencairanType: typeof data.buktiPencairan,
    //   isArray: Array.isArray(data.buktiPencairan),
    //   fileCount: Array.isArray(data.buktiPencairan)
    //     ? data.buktiPencairan.length
    //     : 1,
    // });

    // File processing
    if (data.buktiPencairan) {
      if (Array.isArray(data.buktiPencairan)) {
        data.buktiPencairan.forEach((file, index) => {
          if (file instanceof File) {
            formData.append("buktiPencairan", file);
            ;((...args: any[]) => {})(`📎 3b. Appended file ${index + 1}:`, file.name);
          }
        });
      } else if (data.buktiPencairan instanceof File) {
        formData.append("buktiPencairan", data.buktiPencairan);
        // ;((...args: any[]) => {})("📎 3c. Appended single file:", data.buktiPencairan.name);
      } else {
        throw new Error("Format bukti transaksi tidak valid");
      }
    } else {
      throw new Error("Minimal upload 1 bukti transaksi");
    }

    // Metode pencairan wajib
    if (!data.metodePencairan) {
      throw new Error("Metode pencairan wajib diisi");
    }
    formData.append("metodePencairan", data.metodePencairan);

    // Optional fields
    if (data.namaBankTujuan)
      formData.append("namaBankTujuan", data.namaBankTujuan);
    if (data.nomorRekeningTujuan)
      formData.append("nomorRekeningTujuan", data.nomorRekeningTujuan);
    if (data.namaEwalletTujuan)
      formData.append("namaEwalletTujuan", data.namaEwalletTujuan);
    if (data.accountPencairanId)
      formData.append("accountPencairanId", data.accountPencairanId);

    // ;((...args: any[]) => {})(
    //   "🟡 3d. Making fetch request to:",
    //   `${API_BASE_URL}/api/um/updateUangMukaStatus/${id}`
    // );

    const response = await fetch(
      `${API_BASE_URL}/api/um/updateUangMukaStatus/${id}`,
      {
        method: "POST",
        credentials: "include",
        body: formData,
      }
    );

    // ;((...args: any[]) => {})("🟡 3e. Response status:", response.status);

    if (!response.ok) {
      const errMsg = await response.text();
      // ;((...args: any[]) => {})("🔴 3f. Response not OK:", errMsg);
      throw new Error(errMsg);
    }

    const result = await handleResponse<UangMukaResponse>(response);
    ;((...args: any[]) => {})("🟢 3g. Request successful:", result);
    return result;
  } catch (error) {
    ;((...args: any[]) => {})("🔴 3h. Error in updateUangMukaStatus:", error);
    console.error("Error updating uang muka status:", error);
    throw error;
  }
}

/**
 * Delete uang muka
 */
export async function deleteUangMuka(id: string): Promise<UangMukaResponse> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/um/deleteUangMuka/${id}`,
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      }
    );

    return await handleResponse<UangMukaResponse>(response);
  } catch (error) {
    console.error("Error deleting uang muka:", error);
    throw error;
  }
}

/**
 * Get uang muka by karyawan ID
 */
export async function getUangMukaByKaryawan(
  karyawanId: string,
  filters: Omit<UangMukaQueryInput, "karyawanId"> = {}
): Promise<UangMukaListResponse> {
  try {
    const queryParams = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        if (value instanceof Date) {
          queryParams.append(key, formatDate(value, 'yyyy-MM-dd'));
        } else {
          queryParams.append(key, value.toString());
        }
      }
    });

    const response = await fetch(
      `${API_BASE_URL}/api/um/getUangMukaByKaryawan/${karyawanId}?${queryParams}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      }
    );

    return await handleResponse<UangMukaListResponse>(response);
  } catch (error) {
    console.error("Error getting uang muka by karyawan:", error);
    throw error;
  }
}

/**
 * Get uang muka statistics
 */
export async function getUangMukaStatistics(): Promise<{
  success: boolean;
  data?: {
    total: number;
    pending: number;
    disbursed: number;
    settled: number;
    rejected: number;
    totalAmount: number;
  };
  error?: string;
}> {
  try {
    // Jika backend punya endpoint statistics
    const response = await fetch(`${API_BASE_URL}/api/uang-muka/statistics`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
    });

    if (response.ok) {
      return await handleResponse(response);
    } else {
      // Fallback: hitung manual dari data yang ada
      const allData = await getAllUangMuka({ limit: 1000 });

      if (allData.success && allData.data) {
        const statistics = {
          total: allData.pagination.total,
          pending: allData.data.filter((item) => item.status === "PENDING")
            .length,
          disbursed: allData.data.filter((item) => item.status === "DISBURSED")
            .length,
          settled: allData.data.filter((item) => item.status === "SETTLED")
            .length,
          rejected: allData.data.filter((item) => item.status === "REJECTED")
            .length,
          totalAmount: allData.data.reduce(
            (sum, item) => sum + Number(item.jumlah),
            0
          ),
        };

        return {
          success: true,
          data: statistics,
        };
      }

      throw new Error("Failed to get statistics");
    }
  } catch (error) {
    console.error("Error getting uang muka statistics:", error);
    return {
      success: false,
      error: "Gagal mengambil statistik uang muka",
    };
  }
}

/**
 * Download bukti pencairan
 */
export async function downloadBuktiPencairan(fileUrl: string): Promise<Blob> {
  try {
    const response = await fetch(fileUrl, { credentials: "include" });
    if (!response.ok) {
      throw new Error("Failed to download file");
    }
    return await response.blob();
  } catch (error) {
    console.error("Error downloading bukti pencairan:", error);
    throw error;
  }
}

/**
 * Export uang muka to Excel/PDF
 */
/**
 * Export uang muka to Excel/PDF (Alternatif lebih type-safe)
 */
export async function exportUangMuka(
  filters: UangMukaQueryInput = {},
  exportFormat: "excel" | "pdf" = "excel"
): Promise<Blob> {
  try {
    // Build query parameters manually
    const params: Record<string, string> = { format: exportFormat };

    // Convert filters to string values
    if (filters.page) params.page = filters.page.toString();
    if (filters.limit) params.limit = filters.limit.toString();
    if (filters.search) params.search = filters.search;
    if (filters.status) params.status = filters.status;
    if (filters.karyawanId) params.karyawanId = filters.karyawanId;
    if (filters.spkId) params.spkId = filters.spkId;
    if (filters.startDate) params.startDate = formatDate(filters.startDate, 'yyyy-MM-dd');
    if (filters.endDate) params.endDate = formatDate(filters.endDate, 'yyyy-MM-dd');

    const queryParams = new URLSearchParams(params);

    const response = await fetch(
      `${API_BASE_URL}/uang-muka/export?${queryParams}`,
      {
        method: "GET",
        credentials: "include",
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Export failed: ${response.status} - ${errorText}`);
    }

    return await response.blob();
  } catch (error) {
    console.error("Error exporting uang muka:", error);
    throw error;
  }
}

// actions/umActions.ts
export async function cairkanUangMuka(
  data: CairkanUangMukaData
): Promise<{ success: boolean; message: string }> {
  try {
    const formData = new FormData();

    formData.append("id", data.id);
    formData.append("tanggalPencairan", data.tanggalPencairan.toISOString());

    // Upload 1 file
    if (data.buktiTransaksi instanceof File) {
      formData.append("buktiTransaksi", data.buktiTransaksi);
    }

    const response = await fetch(`${API_BASE_URL}/api/um/cairkan`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Gagal mencairkan uang muka");
    }

    return result;
  } catch (error) {
    console.error("Error cairkan uang muka:", error);
    throw error;
  }
}
