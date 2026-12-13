import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Camera, GitCompare, RotateCcw, Trash2 } from "lucide-react";
import API, { fileUrl, apiError } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

export default function TryOnHistoryPage() {
  const [sessions, setSessions] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [comparing, setComparing] = useState([]);
  const navigate = useNavigate();

  const load = () => API.get("/tryon/sessions").then(({ data }) => setSessions(data.sessions)).catch((e) => toast.error(apiError(e)));

  useEffect(() => { load(); }, []);

  const remove = async (id) => {
    try {
      await API.delete(`/tryon/sessions/${id}`);
      toast.success("Session and its photos deleted");
      load();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  const toggleCompare = (s) => {
    setComparing((prev) => {
      if (prev.find((p) => p.id === s.id)) return prev.filter((p) => p.id !== s.id);
      if (prev.length === 2) return [prev[1], s];
      return [...prev, s];
    });
  };

  if (sessions === null)
    return (
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-12 sm:grid-cols-2 sm:px-6">
        {[...Array(2)].map((_, i) => <Skeleton key={i} className="aspect-[4/3] rounded-md" />)}
      </div>
    );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Private to your account</p>
          <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl" data-testid="history-heading">Try-On History</h1>
        </div>
        <Button className="rounded-full bg-electric" data-testid="history-new-tryon" onClick={() => navigate("/virtual-try-on")}>
          <Camera size={15} className="mr-2" /> New try-on
        </Button>
      </div>

      {comparing.length === 2 && (
        <div className="mt-8 rounded-md border-2 border-electric p-4" data-testid="compare-panel">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-electric">Compare — {comparing.map((s) => s.product_name).join(" vs ")}</p>
            <Button variant="ghost" size="sm" onClick={() => setComparing([])}>Close</Button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {comparing.map((s) => <BeforeAfterSlider key={s.id} before={fileUrl(s.photo_url)} after={fileUrl(s.result_url)} height={300} />)}
          </div>
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="mt-10 rounded-md border border-dashed py-24 text-center" data-testid="history-empty">
          <Camera size={32} className="mx-auto text-muted-foreground" />
          <p className="mt-4 font-display text-xl">No try-ons yet</p>
          <p className="mt-2 text-sm text-muted-foreground">Your saved AI try-ons will appear here — compare styles, revisit colours, try again.</p>
          <Button className="mt-6 rounded-full bg-electric" onClick={() => navigate("/virtual-try-on")}>Start your first try-on</Button>
        </div>
      ) : (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" data-testid="history-grid">
          {sessions.map((s) => (
            <div key={s.id} className="fade-up overflow-hidden rounded-md border bg-card" data-testid={`history-card-${s.id}`}>
              <button className="block w-full" onClick={() => setViewing(s)} data-testid={`history-view-${s.id}`}>
                <img src={fileUrl(s.result_url)} alt={`${s.product_name} try-on`} className="aspect-[4/3] w-full object-cover transition hover:opacity-90" />
              </button>
              <div className="p-4">
                <p className="eyebrow">{fmtDateTime(s.created_at)}</p>
                <p className="mt-1 font-medium">{s.product_brand} · {s.product_name}</p>
                <p className="text-sm text-muted-foreground">{s.color}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" className="h-8 rounded-full text-xs" data-testid={`history-tryagain-${s.id}`} onClick={() => navigate(`/virtual-try-on?product=${s.product_id}&photo=${s.photo_file_id}`)}>
                    <RotateCcw size={12} className="mr-1" /> Try again
                  </Button>
                  <Button size="sm" variant="outline" className={`h-8 rounded-full text-xs ${comparing.find((p) => p.id === s.id) ? "border-electric text-electric" : ""}`} data-testid={`history-compare-${s.id}`} onClick={() => toggleCompare(s)}>
                    <GitCompare size={12} className="mr-1" /> Compare
                  </Button>
                  <Button size="sm" variant="ghost" className="h-8 rounded-full text-xs text-destructive" data-testid={`history-delete-${s.id}`} onClick={() => remove(s.id)}>
                    <Trash2 size={12} className="mr-1" /> Delete
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!viewing} onOpenChange={(v) => !v && setViewing(null)}>
        <DialogContent className="max-w-2xl" data-testid="history-view-dialog">
          <DialogHeader>
            <DialogTitle>{viewing?.product_brand} · {viewing?.product_name}</DialogTitle>
          </DialogHeader>
          {viewing && <BeforeAfterSlider before={fileUrl(viewing.photo_url)} after={fileUrl(viewing.result_url)} height={420} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
