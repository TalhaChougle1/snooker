import { cn } from "@/lib/cn";

const STATUS_LABELS: Record<string, string> = {
  FREE:        "Free",
  RUNNING:     "Running",
  WARNING:     "Warning",
  TIME_OVER:   "Time Over",
  PAUSED:      "Paused",
  RESERVED:    "Reserved",
  MAINTENANCE: "Maintenance",
};

function humanizeStatus(status: string): string {
  return status
    .toLowerCase()
    .split("_")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

type Props = {
  status: string;
  className?: string;
  size?: "xs" | "sm" | "md";
};

export default function StatusBadge({ status, className, size = "sm" }: Props) {
  const sizeClass = size === "xs" ? "text-[10px] px-2 py-0.5" : size === "md" ? "text-sm px-4 py-1.5" : "text-xs px-3 py-1";
  return (
    <span
      className={cn(
        `badge-${status}`,
        "inline-flex items-center rounded-full font-semibold uppercase tracking-wide",
        sizeClass,
        className
      )}
    >
      {STATUS_LABELS[status] ?? humanizeStatus(status)}
    </span>
  );
}
