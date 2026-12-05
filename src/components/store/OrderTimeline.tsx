"use client";
import { Check, Package, PackageCheck, Truck, Home, ClipboardCheck, XCircle } from "lucide-react";
import { STATUS_FLOW, STATUS_LABEL } from "@/lib/data";
import type { Order } from "@/lib/types";
import { cn, fmtDateTime } from "@/lib/utils";

const ICONS = [ClipboardCheck, Check, Package, Truck, PackageCheck, Home];

export function OrderTimeline({ order }: { order: Order }) {
  if (order.status === "cancelled" || order.status === "returned") {
    return <p className="flex items-center gap-2 rounded-2xl bg-sale/10 p-4 text-sm text-sale"><XCircle size={18} /> This order was {order.status}.</p>;
  }
  const idx = STATUS_FLOW.indexOf(order.status);
  return (
    <ol className="relative grid gap-6 md:grid-cols-6 md:gap-2">
      {STATUS_FLOW.map((st, i) => {
        const I = ICONS[i];
        const h = order.history.find((x) => x.status === st);
        const done = i <= idx;
        return (
          <li key={st} className="relative flex items-center gap-4 md:flex-col md:text-center">
            {i < STATUS_FLOW.length - 1 && <span className={cn("absolute top-10 left-5 h-[calc(100%-1rem)] w-0.5 md:top-5 md:left-[calc(50%+1.5rem)] md:h-0.5 md:w-[calc(100%-3rem)]", i < idx ? "bg-ink" : "bg-line")} />}
            <span className={cn("relative z-10 grid size-10 shrink-0 place-items-center rounded-full border-2 transition", done ? "border-ink bg-ink text-white" : "border-line bg-white text-muted", i === idx && "ring-4 ring-ink/10")}><I size={17} /></span>
            <div>
              <p className={cn("text-sm font-medium", !done && "text-muted")}>{STATUS_LABEL[st]}</p>
              {h && <p className="text-[11px] text-muted">{fmtDateTime(h.at)}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
