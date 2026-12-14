import { Role } from "@prisma/client";
import { NextRequest } from "next/server";
import prisma from "./db";
import type { AuthContext } from "./auth";

export const BHAYANDAR_BRANCH_ID = "branch-bhayandar";
export const MIRA_ROAD_BRANCH_ID = "branch-mira-road";
export const ALL_BRANCHES = "all";
export const BRANCH_COOKIE = "ace_branch";

export function canAccessBranch(role: Role, assignedBranchId: string | null, resourceBranchId: string | null, selectedBranchId?: string): boolean {
  if (role === Role.SUPER_ADMIN) return !selectedBranchId || selectedBranchId === ALL_BRANCHES || selectedBranchId === resourceBranchId;
  return Boolean(assignedBranchId && assignedBranchId === resourceBranchId);
}

export async function getSelectedBranchId(request: NextRequest, auth: AuthContext): Promise<string | null | undefined> {
  if (auth.user.role === Role.SUPER_ADMIN) {
    const selected = request.cookies.get(BRANCH_COOKIE)?.value;
    if (!selected || selected === ALL_BRANCHES) return selected === ALL_BRANCHES ? null : undefined;
    return selected;
  }
  return auth.user.branchId ?? BHAYANDAR_BRANCH_ID;
}

export function scopedBranchWhere(request: NextRequest, auth: AuthContext): { branchId?: string } | null {
  const selected = request.cookies.get(BRANCH_COOKIE)?.value;
  if (auth.user.role === Role.SUPER_ADMIN) {
    return selected && selected !== ALL_BRANCHES ? { branchId: selected } : {};
  }
  if (!auth.user.branchId) return null;
  return { branchId: auth.user.branchId };
}

export async function assertBranchAccess(request: NextRequest, auth: AuthContext, branchId?: string | null) {
  if (!branchId) return auth.user.role === Role.SUPER_ADMIN;
  if (auth.user.role === Role.SUPER_ADMIN) {
    const selected = request.cookies.get(BRANCH_COOKIE)?.value;
    return !selected || selected === ALL_BRANCHES || selected === branchId;
  }
  return Boolean(auth.user.branchId && auth.user.branchId === branchId);
}

export async function listBranches() {
  return prisma.branch.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });
}

export function canReadStaffRecord(actor: { role: Role; id: string; branchId: string | null }, target: { id: string; branchId: string | null }): boolean {
  if (actor.role === Role.SUPER_ADMIN) return true;
  if (actor.role === Role.STAFF || actor.role === Role.KITCHEN) {
    return actor.id === target.id && Boolean(actor.branchId && actor.branchId === target.branchId);
  }
  return false;
}
