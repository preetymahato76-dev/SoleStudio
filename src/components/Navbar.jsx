import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Heart, Menu, LogOut, Package, Settings2, ShoppingBag, Sparkles, User, Camera } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const LINKS = [
  { to: "/shop", label: "Shop" },
  { to: "/men", label: "Men" },
  { to: "/women", label: "Women" },
  { to: "/virtual-try-on", label: "Virtual Try-On", accent: true },
  { to: "/about", label: "About" },
  { to: "/faq", label: "FAQ" },
  { to: "/contact", label: "Contact" },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const { cart, wishlist } = useStore();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const cartCount = (cart.items || []).reduce((s, i) => s + i.qty, 0);
  const wishCount = wishlist.product_ids?.length || 0;

  const item = (l) => (
    <NavLink
      key={l.to}
      to={l.to}
      data-testid={`nav-${l.label.toLowerCase().replace(/\s+/g, "-")}`}
      className={({ isActive }) =>
        `px-3 py-2 font-mono text-[12px] uppercase tracking-[0.14em] transition hover:text-electric ${
          isActive ? "text-electric" : l.accent ? "text-ink" : "text-muted-foreground"
        }`
      }
    >
      {l.accent ? <span className="inline-flex items-center gap-1.5"><Sparkles size={13} className="text-electric" />{l.label}</span> : l.label}
    </NavLink>
  );

  return (
    <header className="sticky top-0 z-50 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" data-testid="nav-logo" className="flex items-baseline gap-1">
          <span className="font-display text-xl font-bold tracking-tight">SoleStudio</span>
          <span className="h-2 w-2 rounded-full bg-electric" />
        </Link>

        <nav className="hidden items-center lg:flex">{LINKS.map(item)}</nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <Link to="/wishlist" data-testid="nav-wishlist" className="relative rounded-full p-2 transition hover:bg-secondary" aria-label="Wishlist">
            <Heart size={18} />
            {wishCount > 0 && (
              <span data-testid="wishlist-count" className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-electric px-1 font-mono text-[9px] text-white">
                {wishCount}
              </span>
            )}
          </Link>
          <Link to="/cart" data-testid="nav-cart" className="relative rounded-full p-2 transition hover:bg-secondary" aria-label="Cart">
            <ShoppingBag size={18} />
            {cartCount > 0 && (
              <span data-testid="cart-count" className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 font-mono text-[9px] text-white">
                {cartCount}
              </span>
            )}
          </Link>

          {user === null ? null : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button data-testid="nav-user-menu" className="ml-1 flex h-9 items-center gap-2 rounded-full border px-2 transition hover:border-ink">
                  {user.photo_url ? (
                    <img src={user.photo_url} alt="Profile" className="h-6 w-6 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink font-mono text-[10px] text-white">
                      {(user.name || "U")[0].toUpperCase()}
                    </span>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem data-testid="menu-profile" onClick={() => navigate("/profile")}>
                  <User size={14} className="mr-2" /> Profile
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="menu-orders" onClick={() => navigate("/orders")}>
                  <Package size={14} className="mr-2" /> Orders
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="menu-tryon-history" onClick={() => navigate("/try-on-history")}>
                  <Camera size={14} className="mr-2" /> Try-On History
                </DropdownMenuItem>
                {user.role === "admin" && (
                  <DropdownMenuItem data-testid="menu-admin" onClick={() => navigate("/admin")}>
                    <Settings2 size={14} className="mr-2" /> Admin
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem data-testid="menu-logout" onClick={logout}>
                  <LogOut size={14} className="mr-2" /> Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button size="sm" data-testid="nav-login" onClick={() => navigate("/login")} className="rounded-full">
              Login
            </Button>
          )}

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button className="rounded-full p-2 transition hover:bg-secondary lg:hidden" data-testid="nav-mobile-menu" aria-label="Menu">
                <Menu size={20} />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetTitle className="font-display text-lg">SoleStudio</SheetTitle>
              <nav className="mt-6 flex flex-col gap-1">{LINKS.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `rounded-md px-3 py-2.5 font-mono text-sm uppercase tracking-[0.14em] ${isActive ? "bg-secondary text-electric" : "text-muted-foreground"}`
                  }
                >
                  {l.label}
                </NavLink>
              ))}
                {user && <NavLink to="/orders" onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 font-mono text-sm uppercase tracking-[0.14em] text-muted-foreground">My Orders</NavLink>}
                {user && <NavLink to="/profile" onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 font-mono text-sm uppercase tracking-[0.14em] text-muted-foreground">My Account</NavLink>}
                {user?.role === "admin" && <NavLink to="/admin" onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 font-mono text-sm uppercase tracking-[0.14em] text-muted-foreground">Admin</NavLink>}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
