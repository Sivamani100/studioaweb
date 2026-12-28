export type AttendanceModes = {
  manual: boolean;
  qr_scan: boolean;
  gps_face: boolean;
  kiosk: boolean;
  office_qr: boolean;
  strict_dynamic_qr: boolean;
};

export const DEFAULT_ATTENDANCE_MODES: AttendanceModes = {
  manual: true,
  qr_scan: true,
  gps_face: true,
  kiosk: true,
  office_qr: true,
  strict_dynamic_qr: false,
};

export function parseAttendanceModes(raw: unknown): AttendanceModes {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_ATTENDANCE_MODES };
  const obj = raw as Record<string, unknown>;
  return {
    manual: obj.manual !== false,
    qr_scan: obj.qr_scan !== false,
    gps_face: obj.gps_face !== false,
    kiosk: obj.kiosk !== false,
    office_qr: obj.office_qr !== false,
    strict_dynamic_qr: obj.strict_dynamic_qr === true,
  };
}
