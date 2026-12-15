import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { BarChart3, ChevronLeft, ChevronRight, DollarSign, ImagePlus, Package2, Users, Wand2 } from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import API, { apiError, fileUrl } from "@/lib/api";
import { inr, fmtDateTime, fmtDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";

const EMPTY_PRODUCT = {
  name: "", brand: "", gender: "men", category: "sneakers", price: 0, compare_at: null,
  sizes: [], colors: [{ name: "Black", hex: "#1A1A1A" }], images: [], description: "", features: [],
  stock: 0, is_new: true, is_trending: false, is_best_seller: false, rating: 4.2, num_reviews: 0,
};

function Stat({ icon: Icon, label, value, testid }) {
  return (
    <div className="rounded-md border bg-card p-5" data-testid={testid}>
      <Icon size={17} className="text-electric" />
      <p className="mt-3 font-display text-2xl font-bold">{value}</p>
      <p className="eyebrow mt-1">{label}</p>
    </div>
  );
}

export default function AdminPage() {
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [orderPage, setOrderPage] = useState(0);
  const [customers, setCustomers] = useState([]);
  const [editing, setEditing] = useState(null);
  const [uploading, setUploading] = useState(false);

  const loadAll = useCallback(() => {
    API.get("/admin/stats").then(({ data }) => setStats(data)).catch((e) => toast.error(apiError(e)));
    API.get("/admin/products").then(({ data }) => setProducts(data.items)).catch(() => {});
    API.get("/admin/orders", { params: { skip: orderPage * 50, limit: 50 } }).then(({ data }) => {
      setOrders(data.orders);
      setOrdersTotal(data.total);
    }).catch(() => {});
    API.get("/admin/customers").then(({ data }) => setCustomers(data.customers)).catch(() => {});
  }, [orderPage]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const saveProduct = async () => {
    const payload = { ...editing, colors: editing.colors.filter((c) => c.name), price: Number(editing.price), stock: Number(editing.stock), compare_at: editing.compare_at ? Number(editing.compare_at) : null };
    try {
      if (editing.id) await API.put(`/admin/products/${editing.id}`, payload);
      else await API.post("/admin/products", payload);
      toast.success(editing.id ? "Product updated" : "Product created");
      setEditing(null);
      loadAll();
    } catch (e) {
      toast.error(apiError(e, "Could not save — check the fields"));
    }
  };

  const deleteProduct = async (id, name) => {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      await API.delete(`/admin/products/${id}`);
      toast.success("Product deleted");
      loadAll();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  const uploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await API.post("/admin/uploads", fd);
      setEditing({ ...editing, images: [...editing.images, data.url] });
      toast.success("Image uploaded");
    } catch (err) {
      toast.error(apiError(err, "Upload failed (JPG/PNG/WEBP, max 10 MB)"));
    } finally {
      setUploading(false);
    }
  };

  const setStatus = async (orderId, status) => {
    try {
      await API.put(`/admin/orders/${orderId}`, { status });
      setOrders((os) => os.map((o) => (o.id === orderId ? { ...o, status } : o)));
      toast.success("Order status updated");
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <p className="eyebrow">Admin · authorised access only</p>
      <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl" data-testid="admin-heading">Studio Dashboard</h1>

      <Tabs defaultValue="overview" className="mt-8">
        <TabsList data-testid="admin-tabs">
          <TabsTrigger value="overview" data-testid="admin-tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="products" data-testid="admin-tab-products">Products</TabsTrigger>
          <TabsTrigger value="orders" data-testid="admin-tab-orders">Orders</TabsTrigger>
          <TabsTrigger value="customers" data-testid="admin-tab-customers">Customers</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6 space-y-6">
          {stats ? (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                <Stat icon={DollarSign} label="Revenue (paid)" value={inr(stats.revenue)} testid="stat-revenue" />
                <Stat icon={Package2} label="Orders" value={stats.orders_count} testid="stat-orders" />
                <Stat icon={Users} label="Customers" value={stats.customers_count} testid="stat-customers" />
                <Stat icon={BarChart3} label="Products live" value={stats.products_count} testid="stat-products" />
                <Stat icon={Wand2} label="AI try-ons" value={stats.tryons_count} testid="stat-tryons" />
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-md border bg-card p-5" data-testid="chart-revenue">
                  <p className="eyebrow">Revenue · last 14 days</p>
                  <div className="mt-4 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={stats.sales_by_day}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip formatter={(v) => inr(v)} />
                        <Area type="monotone" dataKey="revenue" stroke="#0057FF" fill="#0057FF" fillOpacity={0.15} strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="rounded-md border bg-card p-5" data-testid="chart-orders">
                  <p className="eyebrow">Orders by status</p>
                  <div className="mt-4 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.orders_by_status}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                        <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#0B0B0C" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-md border bg-card p-5" data-testid="top-products">
                  <p className="eyebrow">Top sellers</p>
                  {stats.top_products.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No paid orders yet.</p> : stats.top_products.map((t, i) => (
                    <div key={i} className="mt-3 flex justify-between border-b pb-2 text-sm last:border-0">
                      <span>{t.name}</span>
                      <span className="font-mono text-xs text-muted-foreground">{t.units} sold · {inr(t.revenue)}</span>
                    </div>
                  ))}
                </div>
                <div className="rounded-md border bg-card p-5" data-testid="recent-orders">
                  <p className="eyebrow">Recent orders</p>
                  {stats.recent_orders.slice(0, 5).map((o) => (
                    <div key={o.id} className="mt-3 flex justify-between border-b pb-2 text-sm last:border-0">
                      <span className="font-mono text-xs">#{o.id.slice(0, 8).toUpperCase()}</span>
                      <Badge className={o.payment_status === "paid" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}>{o.payment_status}</Badge>
                      <span className="font-medium">{inr(o.total)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : <div className="h-40 animate-pulse rounded-md bg-secondary" />}
        </TabsContent>

        <TabsContent value="products" className="mt-6">
          <div className="mb-4 flex justify-end">
            <Button className="rounded-full bg-electric" data-testid="admin-product-add" onClick={() => setEditing({ ...EMPTY_PRODUCT })}>+ Add product</Button>
          </div>
          <div className="overflow-x-auto rounded-md border bg-card" data-testid="admin-products-table">
            <table className="w-full text-sm">
              <thead><tr className="border-b font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                <th className="p-3 text-left">Product</th><th className="p-3 text-left">Brand</th><th className="p-3 text-left">Category</th>
                <th className="p-3 text-left">Price</th><th className="p-3 text-left">Stock</th><th className="p-3 text-left">Flags</th><th className="p-3 text-right">Actions</th>
              </tr></thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-b last:border-0">
                    <td className="p-3"><div className="flex items-center gap-2">
                      <img src={fileUrl(p.images[0])} alt="" className="h-9 w-8 rounded-sm object-cover" />
                      <span className="font-medium">{p.name}</span>
                    </div></td>
                    <td className="p-3">{p.brand}</td>
                    <td className="p-3 capitalize">{p.category}</td>
                    <td className="p-3">{inr(p.price)}</td>
                    <td className="p-3"><Badge className={p.stock > 0 ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700"} data-testid={`admin-stock-${p.id}`}>{p.stock}</Badge></td>
                    <td className="p-3 text-xs">{[p.is_new && "New", p.is_trending && "Trend", p.is_best_seller && "Best"].filter(Boolean).join(", ") || "—"}</td>
                    <td className="p-3 text-right">
                      <Button size="sm" variant="ghost" data-testid={`admin-edit-${p.id}`} onClick={() => setEditing({ ...p })}>Edit</Button>
                      <Button size="sm" variant="ghost" className="text-destructive" data-testid={`admin-delete-${p.id}`} onClick={() => deleteProduct(p.id, p.name)}>Delete</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="orders" className="mt-6">
          <div className="overflow-x-auto rounded-md border bg-card" data-testid="admin-orders-table">
            <table className="w-full text-sm">
              <thead><tr className="border-b font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                <th className="p-3 text-left">Order / customer</th><th className="p-3 text-left">Date</th><th className="p-3 text-left">Items</th>
                <th className="p-3 text-left">Total</th><th className="p-3 text-left">Payment</th><th className="p-3 text-left">Fulfilment</th>
              </tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-b last:border-0">
                    <td className="p-3"><p className="font-mono text-[10px]">#{o.id.slice(0, 8).toUpperCase()}</p><p className="mt-1 font-medium">{o.address?.full_name || "Customer"}</p><p className="text-xs text-muted-foreground">{o.address?.email}</p></td>
                    <td className="p-3 text-xs">{fmtDateTime(o.created_at)}</td>
                    <td className="p-3 text-xs">{o.items.map((i) => i.name).join(", ").slice(0, 40)}…</td>
                    <td className="p-3 font-medium">{inr(o.total)}</td>
                    <td className="p-3"><Badge className={o.payment_status === "paid" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}>{o.payment_status}</Badge></td>
                    <td className="p-3">
                      <Select value={o.status} onValueChange={(v) => setStatus(o.id, v)}>
                        <SelectTrigger className="h-8 w-32" data-testid={`admin-order-status-${o.id}`}><SelectValue /></SelectTrigger>
                        <SelectContent>{["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"].map((s) => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}</SelectContent>
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground" data-testid="admin-orders-pagination">
            <span>{ordersTotal === 0 ? "No orders" : `Showing ${orderPage * 50 + 1}–${Math.min((orderPage + 1) * 50, ordersTotal)} of ${ordersTotal}`}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={orderPage === 0} onClick={() => setOrderPage((page) => Math.max(page - 1, 0))}><ChevronLeft size={14} /> Previous</Button>
              <Button size="sm" variant="outline" disabled={(orderPage + 1) * 50 >= ordersTotal} onClick={() => setOrderPage((page) => page + 1)}>Next <ChevronRight size={14} /></Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="customers" className="mt-6">
          <div className="overflow-x-auto rounded-md border bg-card" data-testid="admin-customers-table">
            <table className="w-full text-sm">
              <thead><tr className="border-b font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                <th className="p-3 text-left">Name</th><th className="p-3 text-left">Email</th><th className="p-3 text-left">Orders</th><th className="p-3 text-left">Spent</th><th className="p-3 text-left">Joined</th>
              </tr></thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className="border-b last:border-0" data-testid={`customer-row-${c.id}`}>
                    <td className="p-3 font-medium">{c.name}</td>
                    <td className="p-3 text-muted-foreground">{c.email}</td>
                    <td className="p-3">{c.orders_count}</td>
                    <td className="p-3">{inr(c.total_spent)}</td>
                    <td className="p-3 text-xs">{fmtDate(c.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* PRODUCT EDITOR */}
      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto" data-testid="admin-product-dialog">
          <DialogHeader><DialogTitle>{editing?.id ? `Edit — ${editing?.name}` : "Add product"}</DialogTitle></DialogHeader>
          {editing && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label>Name</Label><Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} data-testid="admin-product-name" className="mt-1" /></div>
              <div><Label>Brand</Label><Input value={editing.brand} onChange={(e) => setEditing({ ...editing, brand: e.target.value })} data-testid="admin-product-brand" className="mt-1" /></div>
              <div>
                <Label>Gender</Label>
                <Select value={editing.gender} onValueChange={(v) => setEditing({ ...editing, gender: v })}>
                  <SelectTrigger data-testid="admin-product-gender" className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="men">men</SelectItem><SelectItem value="women">women</SelectItem></SelectContent>
                </Select>
              </div>
              <div>
                <Label>Category</Label>
                <Select value={editing.category} onValueChange={(v) => setEditing({ ...editing, category: v })}>
                  <SelectTrigger data-testid="admin-product-category" className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>{["sneakers", "sports", "casual", "formal", "heels", "boots", "sandals"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Price (₹)</Label><Input type="number" value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} data-testid="admin-product-price" className="mt-1" /></div>
              <div><Label>Compare-at price (₹, optional)</Label><Input type="number" value={editing.compare_at || ""} onChange={(e) => setEditing({ ...editing, compare_at: e.target.value || null })} data-testid="admin-product-compare" className="mt-1" /></div>
              <div><Label>Stock</Label><Input type="number" value={editing.stock} onChange={(e) => setEditing({ ...editing, stock: e.target.value })} data-testid="admin-product-stock" className="mt-1" /></div>
              <div>
                <Label>Sizes (comma separated)</Label>
                <Input value={(editing.sizes || []).join(", ")} onChange={(e) => setEditing({ ...editing, sizes: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} placeholder="7, 8, 9" data-testid="admin-product-sizes" className="mt-1" />
              </div>
              <div className="sm:col-span-2"><Label>Description</Label><Textarea rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} data-testid="admin-product-description" className="mt-1" /></div>
              <div className="sm:col-span-2">
                <Label>Colours (name)</Label>
                <Input value={editing.colors.map((c) => c.name).join(", ")} onChange={(e) => setEditing({ ...editing, colors: e.target.value.split(",").map((n) => ({ name: n.trim(), hex: "#1A1A1A" })).filter((c) => c.name) })} placeholder="Black, White" data-testid="admin-product-colors" className="mt-1" />
              </div>
              <div className="sm:col-span-2">
                <Label>Images</Label>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {editing.images.map((img, i) => (
                    <div key={i} className="relative">
                      <img src={fileUrl(img)} alt="" className="h-14 w-12 rounded-sm object-cover" />
                      <button className="absolute -right-1 -top-1 rounded-full bg-ink p-0.5 text-white" data-testid={`admin-image-remove-${i}`} onClick={() => setEditing({ ...editing, images: editing.images.filter((_, j) => j !== i) })}>×</button>
                    </div>
                  ))}
                  <label className="flex h-14 w-12 cursor-pointer items-center justify-center rounded-sm border border-dashed text-muted-foreground hover:border-electric" data-testid="admin-image-upload">
                    <ImagePlus size={16} />
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={uploadImage} disabled={uploading} />
                  </label>
                </div>
                <Input value={editing.images[0] || ""} onChange={(e) => setEditing({ ...editing, images: [e.target.value, ...editing.images.slice(1)] })} placeholder="…or paste an image URL" data-testid="admin-image-url" className="mt-2" />
              </div>
              <div className="flex gap-4 sm:col-span-2">
                {[["is_new", "New"], ["is_trending", "Trending"], ["is_best_seller", "Best seller"]].map(([k, l]) => (
                  <label key={k} className="flex items-center gap-2 text-sm" data-testid={`admin-flag-${k}`}>
                    <Checkbox checked={Boolean(editing[k])} onCheckedChange={(v) => setEditing({ ...editing, [k]: Boolean(v) })} /> {l}
                  </label>
                ))}
              </div>
              <Button className="rounded-full bg-ink sm:col-span-2" onClick={saveProduct} data-testid="admin-product-save">Save product</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
