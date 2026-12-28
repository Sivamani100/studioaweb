"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/client";
import { AttendanceModes, DEFAULT_ATTENDANCE_MODES } from "@/lib/attendance-modes";
import { formatIstTime } from "@/lib/time";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  QrCode,
  RefreshCw,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  SectionCard,
  SegmentedTabs,
  Select,
  useToast,
} from "@/components/ui";

type ScanResult = {
  ok: boolean;
  already_marked?: boolean;
  event_type: "check_in" | "check_out";
  recorded_at: string;
  message?: string;
  staff: {
    id: string;
    full_name: string;
    employee_code?: string | null;
    branch_name?: string | null;
    department_name?: string | null;
  };
  day?: {
    status?: string;
    worked_minutes?: number;
  };
};

export function QrScannerClient({
  locations,
  initialQrEvents,
  attendanceModes = DEFAULT_ATTENDANCE_MODES,
}: {
  locations: any[];
  initialQrEvents: any[];
  attendanceModes?: AttendanceModes;
}) {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();
  const [, startTransition] = useTransition();

  const [view, setView] = useState<"scan_staff" | "office_display">(() =>
    attendanceModes.qr_scan ? "scan_staff" : "office_display"
  );
  const [mode, setMode] = useState<"auto" | "check_in" | "check_out">("auto");
  const [locationId, setLocationId] = useState<string>(locations[0]?.id ?? "");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualToken, setManualToken] = useState("");
  const [processing, setProcessing] = useState(false);
  const [lastResult, setLastResult] = useState<ScanResult | null>(null);
  const [recentScans, setRecentScans] = useState<any[]>(initialQrEvents);

  // Rotating Office Entrance QR state
  const [officeQrUrl, setOfficeQrUrl] = useState<string>("");
  const [officeQrSecondsLeft, setOfficeQrSecondsLeft] = useState<number>(60);
  const [officeQrBusy, setOfficeQrBusy] = useState(false);
  const [officeQrError, setOfficeQrError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastDecodedRef = useRef<{ value: string; at: number } | null>(null);
  const processingRef = useRef(false);

  const fetchOfficeQr = useCallback(async () => {
    if (!locationId) {
      setOfficeQrUrl("");
      return;
    }
    setOfficeQrBusy(true);
    setOfficeQrError(null);
    try {
      const { data, error } = await supabase.functions.invoke("qr-issue", {
        body: { mode: "office", location_id: locationId },
      });
      if (error || !data?.payload) {
        throw new Error(error?.message || data?.error || "Could not generate rotating Office QR");
      }
      const dataUrl = await QRCode.toDataURL(data.payload, {
        width: 320,
        margin: 2,
        color: { dark: "#0F172A", light: "#FFFFFF" },
      });
      setOfficeQrUrl(dataUrl);
      setOfficeQrSecondsLeft(Number(data.ttl_seconds) || 60);
    } catch (e: any) {
      setOfficeQrError(e?.message || "Failed to load Office Entrance QR");
    } finally {
      setOfficeQrBusy(false);
    }
  }, [locationId, supabase]);

  useEffect(() => {
    setRecentScans(initialQrEvents);
  }, [initialQrEvents]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  useEffect(() => {
    if (view !== "office_display") return;
    stopCamera();
    fetchOfficeQr();
    const refreshId = window.setInterval(fetchOfficeQr, 45000);
    const tickId = window.setInterval(() => {
      setOfficeQrSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => {
      window.clearInterval(refreshId);
      window.clearInterval(tickId);
    };
  }, [view, fetchOfficeQr, stopCamera]);

  const submitQrPayload = useCallback(
    async (rawPayload: string) => {
      const payload = rawPayload.trim();
      if (!payload || processingRef.current) return;

      processingRef.current = true;
      setProcessing(true);
      setCameraError(null);

      try {
        const { data, error } = await supabase.functions.invoke("qr-verify", {
          body: {
            qr_payload: payload,
            event_type: mode,
            location_id: locationId || null,
          },
        });

        if (error) {
          let errMsg = error.message;
          try {
            const ctx = (error as any)?.context;
            if (ctx && typeof ctx.json === "function") {
              const body = await ctx.json();
              if (body?.error) errMsg = body.error;
            }
          } catch {}
          throw new Error(errMsg);
        }

        if (data?.error) {
          throw new Error(data.error);
        }

        const res = data as ScanResult;
        setLastResult(res);
        setManualToken("");

        if (res.already_marked) {
          toast({
            message: res.message || `${res.staff.full_name} was already marked moments ago.`,
            tone: "info",
          });
        } else {
          const actionLabel = res.event_type === "check_in" ? "Checked In" : "Checked Out";
          toast({
            message: `${actionLabel}: ${res.staff.full_name} (${formatIstTime(res.recorded_at)})`,
            tone: "success",
          });
          setRecentScans((prev) => [
            {
              id: `local-${Date.now()}`,
              user_id: res.staff.id,
              event_type: res.event_type,
              recorded_at: res.recorded_at,
              profiles: {
                full_name: res.staff.full_name,
                employee_code: res.staff.employee_code,
              },
            },
            ...prev.slice(0, 19),
          ]);
          startTransition(() => router.refresh());
        }
      } catch (e: any) {
        const msg = e?.message || "Could not verify QR badge.";
        setCameraError(msg);
        toast({ message: msg, tone: "error" });
      } finally {
        processingRef.current = false;
        setProcessing(false);
      }
    },
    [locationId, mode, router, supabase, toast]
  );

  async function startCamera() {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not available in this browser. Use a handheld USB scanner or paste the QR token below.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError("Camera permission denied or no webcam found. Allow camera access or use manual entry below.");
    }
  }

  useEffect(() => {
    if (!cameraActive) return;

    const timer = window.setInterval(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || processingRef.current) return;

      const w = video.videoWidth;
      const h = video.videoHeight;
      if (!w || !h) return;

      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const decoded = jsQR(imageData.data, w, h, { inversionAttempts: "dontInvert" });

      if (decoded?.data) {
        const now = Date.now();
        const prev = lastDecodedRef.current;
        if (prev && prev.value === decoded.data && now - prev.at < 3000) {
          return;
        }
        lastDecodedRef.current = { value: decoded.data, at: now };
        submitQrPayload(decoded.data);
      }
    }, 150);

    return () => window.clearInterval(timer);
  }, [cameraActive, submitQrPayload]);

  return (
    <div className="space-y-6">
      {/* Mode Switcher when both QR modes are enabled */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={view}
          onChange={setView}
          tabs={[
            ...(attendanceModes.qr_scan ? [{ id: "scan_staff" as const, label: "Scan Staff QR Badge" }] : []),
            ...(attendanceModes.office_qr ? [{ id: "office_display" as const, label: "Office Entrance QR Display" }] : []),
          ]}
        />

        {attendanceModes.strict_dynamic_qr && (
          <Badge variant="primary" showIcon>
            Anti-Screenshot Lock ON
          </Badge>
        )}
      </div>

      {view === "office_display" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <SectionCard
            title="Live Rotating Office Entrance QR"
            subtitle="Display this screen at reception or gate. Employees scan it inside the app with live non-mocked GPS."
            className="lg:col-span-7"
            action={
              <Button size="sm" variant="secondary" loading={officeQrBusy} onClick={fetchOfficeQr}>
                <RefreshCw className="h-3.5 w-3.5" /> Refresh Now
              </Button>
            }
            contentClassName="space-y-4"
          >
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[14rem]">
                <Field label="Office Pin">
                  <Select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
                    {locations.map((loc: any) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Badge variant={officeQrSecondsLeft > 15 ? "primary" : "warning"} showIcon>
                Refreshes in {officeQrSecondsLeft}s
              </Badge>
            </div>

            {officeQrError ? (
              <ErrorState message={officeQrError} />
            ) : (
              <div className="flex flex-col items-center justify-center rounded-[0.75rem] border border-[var(--border)] bg-white p-6 space-y-3">
                {officeQrUrl ? (
                  <img src={officeQrUrl} alt="Live Rotating Office QR" className="h-64 w-64 rounded-[0.5rem]" />
                ) : (
                  <div className="h-64 w-64 rounded-[0.5rem] bg-[var(--surface-muted)]" />
                )}
                <div className="flex items-center gap-1.5 text-[0.875rem] font-medium text-[#0F172A]">
                  <ShieldCheck className="h-4 w-4 text-[#1474BC]" />
                  <span>Signed 60-second QR · Valid only within office GPS radius</span>
                </div>
              </div>
            )}
          </SectionCard>

          <SectionCard title={`Recent QR Check-Ins Today (${recentScans.length})`} className="lg:col-span-5">
            {recentScans.length === 0 ? (
              <EmptyState icon={QrCode} message="No QR check-ins recorded yet today." />
            ) : (
              <div className="divide-y divide-[var(--border)] max-h-[26rem] overflow-y-auto">
                {recentScans.map((ev: any) => (
                  <div key={ev.id} className="py-2.5 flex items-center justify-between gap-3 tabular-nums">
                    <Link href={`/people/${ev.user_id}`} className="flex items-center gap-2.5 min-w-0 group">
                      <Avatar name={ev.profiles?.full_name || "Worker"} />
                      <div className="min-w-0">
                        <div className="text-[0.875rem] font-medium text-[var(--text)] group-hover:text-[var(--link)] truncate">
                          {ev.profiles?.full_name || "Employee"}
                        </div>
                        <div className="font-mono text-[0.75rem] text-[var(--text-muted)]">
                          {ev.source === "office_qr" ? "Office QR" : "Staff Badge"} · {ev.profiles?.employee_code || "—"}
                        </div>
                      </div>
                    </Link>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={ev.event_type === "check_in" ? "primary" : "muted"} showIcon>
                        {ev.event_type === "check_in" ? "In" : "Out"}
                      </Badge>
                      <span className="text-[0.75rem] text-[var(--secondary)]">{formatIstTime(ev.recorded_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      ) : (
        <>
          {/* Scan Staff QR Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedTabs
              value={mode}
              onChange={setMode}
              tabs={[
                { id: "auto", label: "Auto (In / Out)" },
                { id: "check_in", label: "Check In Only" },
                { id: "check_out", label: "Check Out Only" },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              <div className="w-52">
                <Select
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  aria-label="Scanning Office Location"
                >
                  <option value="">Auto-detect Employee Office</option>
                  {locations.map((loc: any) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </Select>
              </div>
              {cameraActive ? (
                <Button variant="danger" onClick={stopCamera}>
                  <CameraOff className="h-4 w-4" /> Stop Camera
                </Button>
              ) : (
                <Button variant="primary" onClick={startCamera}>
                  <Camera className="h-4 w-4" /> Start Camera
                </Button>
              )}
            </div>
          </div>

          {cameraError && <ErrorState message={cameraError} />}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Live QR Scanner + USB/Manual fallback */}
            <SectionCard
              title="Scan Employee QR Badge"
              subtitle="Point the camera at the worker's unique or live refreshing QR code"
              className="lg:col-span-7"
              contentClassName="space-y-4"
            >
          <div className="relative aspect-video w-full rounded-[0.75rem] border border-[var(--border)] bg-slate-950 overflow-hidden flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraActive ? "block" : "hidden"}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraActive ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-48 w-48 rounded-[0.75rem] border-2 border-[var(--link)] shadow-[0_0_0_9999px_rgba(11,18,32,0.45)] flex items-center justify-center">
                  <ScanLine className="h-8 w-8 text-white/80" />
                </div>
              </div>
            ) : (
              <div className="text-center p-6 space-y-3">
                <div className="mx-auto h-12 w-12 rounded-[0.75rem] bg-[var(--primary-soft)] text-[var(--link)] flex items-center justify-center">
                  <QrCode className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <div className="text-[0.9375rem] font-semibold text-white">Camera Ready</div>
                  <p className="text-[0.875rem] text-slate-300 max-w-sm">
                    Click Start Camera to scan an employee&apos;s QR code, or use a USB barcode scanner below.
                  </p>
                </div>
                <Button variant="primary" onClick={startCamera}>
                  <Camera className="h-4 w-4" /> Turn On Camera
                </Button>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQrPayload(manualToken);
            }}
            className="flex flex-wrap items-end gap-2 pt-1"
          >
            <div className="flex-1 min-w-[14rem]">
              <Field label="Manual Token or USB Scanner Input">
                <Input
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  placeholder="Scan or paste GWATT:v1:... token"
                  className="font-mono text-[0.875rem]"
                />
              </Field>
            </div>
            <Button type="submit" variant="secondary" loading={processing}>
              Mark Attendance
            </Button>
          </form>
        </SectionCard>

        {/* Right: Latest Scan Result + Today's QR History */}
        <div className="lg:col-span-5 space-y-5">
          {lastResult && (
            <SectionCard
              title="Latest Scan Confirmation"
              className="border-[var(--soft-border)] bg-[var(--primary-soft)]"
              contentClassName="space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={lastResult.staff.full_name} />
                  <div className="min-w-0">
                    <Link
                      href={`/people/${lastResult.staff.id}`}
                      className="font-semibold text-[0.9375rem] text-[var(--text)] hover:text-[var(--link)] hover:underline truncate block"
                    >
                      {lastResult.staff.full_name}
                    </Link>
                    <div className="font-mono text-[0.75rem] text-[var(--secondary)]">
                      {lastResult.staff.employee_code || "—"}
                    </div>
                  </div>
                </div>
                <Badge variant="primary" showIcon>
                  {lastResult.event_type === "check_in" ? "Checked In" : "Checked Out"}
                </Badge>
              </div>
              <div className="flex items-center justify-between text-[0.875rem] text-[var(--secondary)] pt-1 border-t border-[var(--soft-border)] tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[var(--link)] font-medium">
                  <CheckCircle2 className="h-4 w-4" />
                  {lastResult.already_marked ? "Already marked moments ago" : "Saved on server"}
                </span>
                <span>{formatIstTime(lastResult.recorded_at)}</span>
              </div>
            </SectionCard>
          )}

          <SectionCard title={`QR Scans Today (${recentScans.length})`}>
            {recentScans.length === 0 ? (
              <EmptyState icon={QrCode} message="No QR badge scans recorded yet today." />
            ) : (
              <div className="divide-y divide-[var(--border)] max-h-[26rem] overflow-y-auto">
                {recentScans.map((ev: any) => (
                  <div key={ev.id} className="py-2.5 flex items-center justify-between gap-3 tabular-nums">
                    <Link href={`/people/${ev.user_id}`} className="flex items-center gap-2.5 min-w-0 group">
                      <Avatar name={ev.profiles?.full_name || "Worker"} />
                      <div className="min-w-0">
                        <div className="text-[0.875rem] font-medium text-[var(--text)] group-hover:text-[var(--link)] truncate">
                          {ev.profiles?.full_name || "Employee"}
                        </div>
                        <div className="font-mono text-[0.75rem] text-[var(--text-muted)]">
                          {ev.profiles?.employee_code || "—"}
                        </div>
                      </div>
                    </Link>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={ev.event_type === "check_in" ? "primary" : "muted"} showIcon>
                        {ev.event_type === "check_in" ? "In" : "Out"}
                      </Badge>
                      <span className="text-[0.75rem] text-[var(--secondary)]">{formatIstTime(ev.recorded_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>
      </>
      )}
    </div>
  );
}
