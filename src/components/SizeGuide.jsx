import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";

const ROWS = [
  ["US 6", "UK 5", "EU 38.5", "24.0 cm"],
  ["US 7", "UK 6", "EU 39.5", "24.8 cm"],
  ["US 8", "UK 7", "EU 41", "25.7 cm"],
  ["US 9", "UK 8", "EU 42.5", "26.5 cm"],
  ["US 10", "UK 9", "EU 44", "27.3 cm"],
  ["US 11", "UK 10", "EU 45", "28.1 cm"],
  ["US 12", "UK 11", "EU 46", "29.0 cm"],
];

export default function SizeGuide() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="link" className="h-auto p-0 font-mono text-xs uppercase tracking-wider text-electric" data-testid="size-guide-open">
          <Ruler size={14} className="mr-1" /> Size guide
        </Button>
      </DialogTrigger>
      <DialogContent data-testid="size-guide-dialog">
        <DialogHeader>
          <DialogTitle>Find your size</DialogTitle>
          <DialogDescription>Measure your foot from heel to longest toe in the evening, when feet are slightly larger.</DialogDescription>
        </DialogHeader>
        <table className="w-full text-sm" data-testid="size-guide-table">
          <thead>
            <tr className="border-b font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              <th className="py-2 text-left">US</th>
              <th className="py-2 text-left">UK</th>
              <th className="py-2 text-left">EU</th>
              <th className="py-2 text-left">Foot length</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r[0]} className="border-b last:border-0">
                {r.map((c) => (
                  <td key={c} className="py-2">{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground">Between sizes? We recommend sizing up for sneakers and sports, true to size for formal and heels.</p>
      </DialogContent>
    </Dialog>
  );
}
