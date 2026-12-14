import { cn } from "@/lib/cn";

type Props = {
  children: React.ReactNode;
  className?: string;
};

/** Shared page container — consistent max-width (1360px), gutters (24px / 16px mobile), and vertical padding (32px). */
export default function PageContainer({ children, className }: Props) {
  return (
    <div className={cn("max-w-[1360px] mx-auto w-full px-4 md:px-6 py-8", className)}>
      {children}
    </div>
  );
}
