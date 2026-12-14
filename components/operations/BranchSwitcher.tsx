"use client";

import { useEffect, useState } from "react";

type Branch = { id: string; name: string };

export default function BranchSwitcher() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selected, setSelected] = useState("all");

  useEffect(() => {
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
      <span className="hidden sm:inline">Branch</span>
      <select
        value={selected}
        onChange={e => change(e.target.value)}
        className="felt-input px-3 py-2 min-h-[40px]"
        aria-label="Select branch"
      >
        <option value="all">All branches</option>
        {branches.map(branch => (
          <option key={branch.id} value={branch.id}>{branch.name}</option>
        ))}
      </select>
    </label>
  );
}
