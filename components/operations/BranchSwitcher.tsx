"use client";

import { useEffect, useState } from "react";

type Branch = { id: string; name: string };

function readBranchCookie(): string {
  if (typeof document === "undefined") return "branch-bhayandar";
  const match = document.cookie.match(/(?:^|;\s*)ace_branch=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "branch-bhayandar";
}

export default function BranchSwitcher() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selected, setSelected] = useState<string>("branch-bhayandar");

  useEffect(() => {
    // Initialise from cookie so the selector reflects the active scope on first render
    setSelected(readBranchCookie());
    fetch("/api/branches").then(r => r.ok ? r.json() : []).then(setBranches);
  }, []);

  async function change(branchId: string) {
    setSelected(branchId);
    await fetch("/api/branches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ branchId }),
    });
    window.location.reload();
  }

  return (
    <label className="flex items-center gap-2 text-sm text-text-secondary">
      <span className="hidden sm:inline text-xs">Branch</span>
      <select
        value={selected}
        onChange={e => change(e.target.value)}
        className="felt-input px-3 py-2 min-h-[40px] text-sm"
        aria-label="Select branch"
      >
        <option value="all">All branches</option>
        {branches.map(branch => (
          <option key={branch.id} value={branch.id}>
            {/* Shorten display name: "The Ace Lounge, Bhayandar" → "Bhayandar" */}
            {branch.name.includes(",") ? branch.name.split(",").pop()?.trim() : branch.name}
          </option>
        ))}
      </select>
    </label>
  );
}
