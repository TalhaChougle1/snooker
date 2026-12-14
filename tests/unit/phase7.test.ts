import { describe, expect, it } from "vitest";
import { calculateSalarySlip, getAttendanceFlags } from "@/lib/staff-salary";

describe("Phase 7 salary", () => {
  it("calculates attendance pay, advances, deductions and incentives", () => {
    const result = calculateSalarySlip({
      baseSalaryPaise: 2600000,
      entries: [
        { status: "PRESENT", workedMinutes: 480 },
        { status: "PRESENT", workedMinutes: 480 },
        { status: "HALF_DAY", workedMinutes: 240 },
        { status: "LEAVE", workedMinutes: 0 },
      ],
      advancesPaise: 50000,
      deductionsPaise: 10000,
      incentivesPaise: 30000,
    });
    expect(result.attendancePayPaise).toBe(250000);
    expect(result.netPayPaise).toBe(220000);
  });

  it("clamps salary at zero", () => {
    const result = calculateSalarySlip({ baseSalaryPaise: 10000, entries: [{ status: "ABSENT", workedMinutes: 0 }], deductionsPaise: 20000 });
    expect(result.netPayPaise).toBe(0);
  });
});

describe("Phase 7 attendance flags", () => {
  it("flags late check-in and early check-out", () => {
    const flags = getAttendanceFlags(
      new Date("2026-12-14T05:15:00.000Z"),
      new Date("2026-12-14T11:30:00.000Z")
    );
    expect(flags.isLate).toBe(true);
    expect(flags.isEarlyLeave).toBe(true);
  });

  it("does not flag on-time check-in and normal check-out", () => {
    const flags = getAttendanceFlags(
      new Date("2026-12-14T04:30:00.000Z"),
      new Date("2026-12-14T12:30:00.000Z")
    );
    expect(flags.isLate).toBe(false);
    expect(flags.isEarlyLeave).toBe(false);
  });
});
