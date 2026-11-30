"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { fetchAllAbsensi } from "@/lib/action/hr/absensi";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { UserCheck, Clock, Users, ShieldCheck, MapPin } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface ActiveEmployee {
  id: string;
  namaLengkap: string;
  team: string;
  jamMasuk: string;
  avatar?: string;
  status: string;
  latMasuk?: number;
  longMasuk?: number;
  attendanceLocation?: {
    name: string;
    latitude: number;
    longitude: number;
    radius: number;
  };
}

export function ActiveEmployeesCard() {
  const [loading, setLoading] = useState(true);
  const [activeEmployees, setActiveEmployees] = useState<Record<string, ActiveEmployee[]>>({});
  const [totalActive, setTotalActive] = useState(0);

  useEffect(() => {
    let mounted = true;

    const loadActiveEmployees = async () => {
      try {
        setLoading(true);
        const today = new Date();
        const todayStr = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
          .toISOString()
          .split("T")[0];

        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = new Date(yesterday.getTime() - yesterday.getTimezoneOffset() * 60000)
          .toISOString()
          .split("T")[0];

        const { absensi } = await fetchAllAbsensi({ startDate: yesterdayStr, endDate: todayStr });

        if (!mounted) return;

        const active = absensi.filter(
          (record: any) =>
            !record.isMissing &&
            record.jamMasuk &&
            !record.jamKeluar &&
            !record.jamKeluarDisetujui &&
            (record.status === "HADIR" || record.status === "TERLAMBAT")
        );

        const grouped: Record<string, ActiveEmployee[]> = {};

        active.forEach((record: any) => {
          const tkList = record.karyawan?.teamKaryawan || [];
          const teamName =
            tkList.length > 0 && tkList[0].team?.namaTeam
              ? tkList[0].team.namaTeam
              : "Tanpa Team";

          if (!grouped[teamName]) {
            grouped[teamName] = [];
          }

          grouped[teamName].push({
            id: record.karyawanId,
            namaLengkap: record.karyawan?.namaLengkap || "Unknown",
            team: teamName,
            jamMasuk: record.jamMasuk,
            avatar: record.karyawan?.photoUrl,
            status: record.status,
            latMasuk: record.latMasuk,
            longMasuk: record.longMasuk,
            attendanceLocation: record.karyawan?.attendanceLocation,
          });
        });

        setActiveEmployees(grouped);
        setTotalActive(active.length);
      } catch (error) {
        console.error("Failed to load active employees:", error);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadActiveEmployees();

    const interval = setInterval(loadActiveEmployees, 60000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const formatJam = (iso: string) => {
    return format(new Date(iso), "HH:mm", { locale: id });
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();
  };

  if (loading) {
    return (
      <Card className="border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-xs bg-white dark:bg-slate-900">
        <CardHeader className="p-3.5 pb-2">
          <Skeleton className="h-4 w-36 mb-1.5" />
          <Skeleton className="h-3 w-48" />
        </CardHeader>
        <CardContent className="p-3.5 pt-2 space-y-2">
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-9 w-full rounded-lg" />
        </CardContent>
      </Card>
    );
  }

  if (totalActive === 0) {
    return (
      <Card className="border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-xs bg-white dark:bg-slate-900">
        <CardHeader className="p-3.5 pb-2 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-emerald-600" />
            <CardTitle className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white">
              Kehadiran Aktif Hari Ini
            </CardTitle>
          </div>
          <Badge variant="outline" className="text-[10px] bg-slate-50 text-slate-600">
            0 ON SITE
          </Badge>
        </CardHeader>
        <CardContent className="p-5 flex flex-col items-center justify-center text-center space-y-1.5">
          <div className="h-9 w-9 rounded-full bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Semua Karyawan Telah Absen Pulang
          </p>
          <p className="text-[11px] text-slate-400">
            Belum ada sesi kehadiran aktif saat ini.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-xs bg-white dark:bg-slate-900 overflow-hidden">
      <CardHeader className="p-3.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2 text-slate-800 dark:text-white">
            <UserCheck className="h-4 w-4 text-cyan-600" />
            Kehadiran Aktif
          </CardTitle>
          <Badge className="bg-cyan-50 text-cyan-700 border border-cyan-200 text-[10px] font-bold px-2 py-0">
            {totalActive} ON SITE
          </Badge>
        </div>
        <CardDescription className="text-[11px]">
          Karyawan sedang bertugas (belum clock-out)
        </CardDescription>
      </CardHeader>
      <CardContent className="p-3 space-y-3 max-h-[260px] overflow-y-auto">
        {Object.entries(activeEmployees).map(([team, employees]) => (
          <div key={team} className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <Users className="h-3 w-3 text-slate-400" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {team} ({employees.length})
              </span>
            </div>

            <div className="space-y-1.5">
              {employees.map((emp) => (
                <div
                  key={emp.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar className="h-6 w-6">
                      <AvatarImage src={emp.avatar} alt={emp.namaLengkap} />
                      <AvatarFallback className="bg-cyan-100 text-cyan-700 text-[9px] font-bold">
                        {getInitials(emp.namaLengkap)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate text-[11px]">
                      {emp.namaLengkap}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-700 bg-cyan-50 px-1.5 py-0.5 rounded border border-cyan-100 tabular-nums">
                      <Clock className="h-2.5 w-2.5" />
                      {formatJam(emp.jamMasuk)}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200/70 dark:border-slate-700 truncate max-w-[90px]">
                      <MapPin className="h-2.5 w-2.5 shrink-0 text-indigo-500" />
                      {emp.attendanceLocation ? emp.attendanceLocation.name : "Lapangan"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
