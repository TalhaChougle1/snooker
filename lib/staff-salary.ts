export type AttendanceForSalary = {
  status: "PRESENT" | "ABSENT" | "HALF_DAY" | "LEAVE";
  workedMinutes: number;
};

export function getAttendanceUnit(status: AttendanceForSalary["status"]): number {
  if (status === "PRESENT") return 1;
  if (status === "HALF_DAY") return 0.5;
  return 0;
}

export function calculateAttendancePayPaise(baseSalaryPaise: number, entries: AttendanceForSalary[], scheduledDays = 26): number {
  const units = entries.reduce((sum, entry) => sum + getAttendanceUnit(entry.status), 0);
  return Math.round(baseSalaryPaise * units / Math.max(1, scheduledDays));
}

export function calculateSalarySlip(input: {
  baseSalaryPaise: number;
  entries: AttendanceForSalary[];
  advancesPaise?: number;
  deductionsPaise?: number;
  incentivesPaise?: number;
  scheduledDays?: number;
}) {
  const attendancePayPaise = calculateAttendancePayPaise(input.baseSalaryPaise, input.entries, input.scheduledDays);
  const advancesPaise = input.advancesPaise ?? 0;
  const deductionsPaise = input.deductionsPaise ?? 0;
  const incentivesPaise = input.incentivesPaise ?? 0;
  const workedMinutes = input.entries.reduce((sum, entry) => sum + entry.workedMinutes, 0);
  const netPayPaise = Math.max(0, attendancePayPaise - advancesPaise - deductionsPaise + incentivesPaise);
  return { attendancePayPaise, workedMinutes, advancesPaise, deductionsPaise, incentivesPaise, netPayPaise };
}

export function getAttendanceFlags(checkIn: Date, checkOut?: Date | null) {
  const istOffsetMinutes = 330;
  const minutes = (date: Date) => {
    const utc = date.getTime() + istOffsetMinutes * 60_000;
    const d = new Date(utc);
    return d.getUTCHours() * 60 + d.getUTCMinutes();
  };
  return {
    isLate: minutes(checkIn) > 10 * 60,
    isEarlyLeave: checkOut ? minutes(checkOut) < 18 * 60 : false,
  };
}

