import React from "react";
import { cn } from "@/lib/utils";

export function GoldSquareMarker({ className }: { className?: string }) {
  return (
    <span
      className={cn("inline-block w-[6px] h-[6px] bg-gold shrink-0 mt-[6px]", className)}
      aria-hidden="true"
    />
  );
}

export interface ChecklistProps {
  items: React.ReactNode[];
  className?: string;
  itemClassName?: string;
  markerClassName?: string;
}

export function Checklist({
  items,
  className,
  itemClassName,
  markerClassName,
}: ChecklistProps) {
  return (
    <ul className={cn("space-y-2", className)}>
      {items.map((item, idx) => (
        <li key={idx} className={cn("flex items-start gap-2.5", itemClassName)}>
          <GoldSquareMarker className={markerClassName} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

