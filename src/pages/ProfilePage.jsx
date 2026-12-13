import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Camera, Heart, LogOut, MapPin, Package, Plus, Trash2 } from "lucide-react";
import API, { apiError, fileUrl } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const EMPTY_ADDR = { label: "Home", full_name: "", line1: "", city: "", state: "", pin: "", phone: "" };

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState({ name: "", phone: "", email: "" });
  const [addresses, setAddresses] = useState([]);
  const [newAddr, setNewAddr] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    API.get("/profile").then(({ data }) => {
      setAddresses(data.addresses);
      setProfile({ name: data.user.name || "", phone: data.user.phone || "", email: data.user.email });
    }).catch((e) => toast.error(apiError(e)));
  }, []);

  const save = async () => {
    setBusy(true);
    try {
      const { data } = await API.put("/profile", { name: profile.name, phone: profile.phone });
      setUser({ ...user, name: data.user.name, phone: data.user.phone, photo_url: data.user.photo_url });
      toast.success("Profile updated");
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const uploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await API.post("/profile/photo", fd);
      setUser({ ...user, photo_url: data.photo_url });
      toast.success("Profile photo updated");
    } catch (err) {
      toast.error(apiError(err, "Could not upload the photo (JPG/PNG/WEBP, max 10 MB)"));
    }
  };

  const addAddress = async () => {
    try {
      const { data } = await API.post("/addresses", newAddr);
      setAddresses([data.address, ...addresses]);
      setNewAddr(null);
      toast.success("Address saved");
    } catch (e) {
      toast.error(apiError(e, "Please fill every address field"));
    }
  };

  const removeAddress = async (id) => {
    try {
      await API.delete(`/addresses/${id}`);
      setAddresses(addresses.filter((a) => a.id !== id));
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center gap-5">
        <label className="group relative cursor-pointer" data-testid="profile-photo-label">
          {user.photo_url ? (
            <img src={user.photo_url} alt="Profile" className="h-20 w-20 rounded-full object-cover" data-testid="profile-photo" />
          ) : (
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-ink font-display text-3xl text-white" data-testid="profile-photo">
              {(user.name || "U")[0].toUpperCase()}
            </span>
          )}
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 transition group-hover:opacity-100">
            <Camera size={20} className="text-white" />
          </span>
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={uploadPhoto} data-testid="profile-photo-input" />
        </label>
        <div>
          <h1 className="font-display text-3xl font-bold" data-testid="profile-name">{user.name}</h1>
          <p className="text-sm text-muted-foreground" data-testid="profile-email">{user.email} · member since {fmtDate(user.created_at)}</p>
        </div>
        <Button variant="outline" className="ml-auto rounded-full text-destructive border-destructive" data-testid="profile-logout" onClick={logout}>
          <LogOut size={15} className="mr-2" /> Logout
        </Button>
      </div>

      <Tabs defaultValue="personal" className="mt-10">
        <TabsList data-testid="profile-tabs">
          <TabsTrigger value="personal" data-testid="tab-personal">Personal details</TabsTrigger>
          <TabsTrigger value="addresses" data-testid="tab-addresses">Addresses</TabsTrigger>
        </TabsList>

        <TabsContent value="personal" className="mt-6 max-w-md space-y-4">
          <div>
            <Label>Name</Label>
            <Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} data-testid="profile-name-input" className="mt-1.5" />
          </div>
          <div>
            <Label>Phone</Label>
            <Input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} placeholder="98xxxxxxxx" data-testid="profile-phone-input" className="mt-1.5" />
          </div>
          <div>
            <Label>Email</Label>
            <Input value={profile.email} disabled className="mt-1.5" data-testid="profile-email-input" />
          </div>
          <Button className="rounded-full bg-ink" onClick={save} disabled={busy} data-testid="profile-save">{busy ? "Saving…" : "Save changes"}</Button>
        </TabsContent>

        <TabsContent value="addresses" className="mt-6 space-y-4">
          {addresses.map((a) => (
            <div key={a.id} className="flex items-start justify-between rounded-md border bg-card p-4" data-testid={`address-card-${a.id}`}>
              <div className="text-sm">
                <p className="font-medium">{a.label} · {a.full_name}</p>
                <p className="mt-1 text-muted-foreground">{a.line1}, {a.city}, {a.state} — {a.pin}</p>
                <p className="mt-1 text-muted-foreground">{a.phone}</p>
              </div>
              <Button variant="ghost" size="icon" className="text-destructive" onClick={() => removeAddress(a.id)} data-testid={`address-delete-${a.id}`}>
                <Trash2 size={15} />
              </Button>
            </div>
          ))}
          <Dialog open={!!newAddr} onOpenChange={(v) => setNewAddr(v ? { ...EMPTY_ADDR, full_name: profile.name, phone: profile.phone } : null)}>
            <DialogTrigger asChild>
              <Button variant="outline" className="rounded-full border-2 border-ink" data-testid="address-add"><Plus size={15} className="mr-1" /> Add address</Button>
            </DialogTrigger>
            <DialogContent data-testid="address-dialog">
              <DialogHeader><DialogTitle className="flex items-center gap-2"><MapPin size={16} /> New address</DialogTitle></DialogHeader>
              {newAddr && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input placeholder="Label (Home / Office)" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} data-testid="address-label" />
                  <Input placeholder="Full name" value={newAddr.full_name} onChange={(e) => setNewAddr({ ...newAddr, full_name: e.target.value })} data-testid="address-fullname" />
                  <Input placeholder="Flat / street / locality" className="sm:col-span-2" value={newAddr.line1} onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })} data-testid="address-line1" />
                  <Input placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} data-testid="address-city" />
                  <Input placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} data-testid="address-state" />
                  <Input placeholder="PIN code" value={newAddr.pin} onChange={(e) => setNewAddr({ ...newAddr, pin: e.target.value })} data-testid="address-pin" />
                  <Input placeholder="Phone" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} data-testid="address-phone" />
                  <Button className="rounded-full bg-ink sm:col-span-2" onClick={addAddress} data-testid="address-save">Save address</Button>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </TabsContent>
      </Tabs>

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {[
          [Package, "Order history", "Track, view and cancel orders", "/orders", "profile-link-orders"],
          [Camera, "Try-on history", "Revisit your AI try-ons", "/try-on-history", "profile-link-tryons"],
          [Heart, "Wishlist", "Your saved styles", "/wishlist", "profile-link-wishlist"],
        ].map(([Icon, title, sub, to, testid]) => (
          <button key={title} onClick={() => navigate(to)} className="rounded-md border bg-card p-5 text-left transition hover:border-electric" data-testid={testid}>
            <Icon size={18} className="text-electric" />
            <p className="mt-3 font-medium">{title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{sub}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
