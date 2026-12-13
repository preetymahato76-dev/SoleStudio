import { useState } from "react";
import { toast } from "sonner";
import { Clock, Mail, MapPin, MessageSquare } from "lucide-react";
import API, { apiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await API.post("/contact", form);
      toast.success(data.message);
      setForm({ name: "", email: "", subject: "", message: "" });
    } catch (err) {
      toast.error(apiError(err, "Could not send the message. Please check the fields."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <p className="eyebrow">We read everything</p>
      <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl" data-testid="contact-heading">Talk to the studio</h1>
      <p className="mt-4 max-w-xl text-muted-foreground">Questions about sizing, try-ons, orders or partnerships — drop a line and a human replies within one working day.</p>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-6">
          {[
            [Mail, "Email", "hello@solestudio.example", "contact-email"],
            [MessageSquare, "Social", "@solestudio on Instagram, X and YouTube", "contact-social"],
            [MapPin, "Studio", "4th Floor, Style Works, Bengaluru 560001", "contact-address"],
            [Clock, "Hours", "Mon–Sat, 10am–7pm IST", "contact-hours"],
          ].map(([Icon, t, d, testid]) => (
            <div key={t} className="flex gap-4">
              <span className="rounded-full border p-3 text-electric"><Icon size={17} /></span>
              <div>
                <p className="eyebrow">{t}</p>
                <p className="mt-1 text-sm" data-testid={testid}>{d}</p>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={submit} className="rounded-md border bg-card p-6 sm:p-8" data-testid="contact-form">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Name</Label>
              <Input required minLength={2} value={form.name} onChange={set("name")} data-testid="contact-name" className="mt-1.5" />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" required value={form.email} onChange={set("email")} data-testid="contact-email-input" className="mt-1.5" />
            </div>
            <div className="sm:col-span-2">
              <Label>Subject</Label>
              <Input required minLength={3} value={form.subject} onChange={set("subject")} placeholder="What's this about?" data-testid="contact-subject" className="mt-1.5" />
            </div>
            <div className="sm:col-span-2">
              <Label>Message</Label>
              <Textarea required minLength={10} rows={6} value={form.message} onChange={set("message")} placeholder="Tell us more…" data-testid="contact-message" className="mt-1.5" />
            </div>
          </div>
          <Button type="submit" disabled={busy} className="mt-6 w-full rounded-full bg-ink py-5" data-testid="contact-submit">
            {busy ? "Sending…" : "Send message"}
          </Button>
        </form>
      </div>
    </div>
  );
}
