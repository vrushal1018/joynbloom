"use client";

import { useState, useEffect, FormEvent } from "react";
import Link from "next/link";
import {
  Lock,
  LogOut,
  Store,
  ShieldCheck,
  RefreshCw,
  ArrowLeft,
  AlertCircle,
  KeyRound,
} from "lucide-react";
import { BakeryProduct } from "@/lib/types";
import { fetchLiveShopifyProducts } from "@/lib/shopify";
import ShopifyManagerModal from "@/components/ShopifyManagerModal";

interface SessionState {
  loading: boolean;
  configured: boolean;
  authenticated: boolean;
  email?: string;
}

export default function AdminPage() {
  const [session, setSession] = useState<SessionState>({
    loading: true,
    configured: true,
    authenticated: false,
  });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [products, setProducts] = useState<BakeryProduct[]>([]);
  const [syncSource, setSyncSource] = useState<string>("—");
  const [isShopifyModalOpen, setIsShopifyModalOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadProducts = async (forceRefresh = false) => {
    setIsRefreshing(true);
    try {
      const res = await fetchLiveShopifyProducts({ forceRefresh });
      setProducts(res.products || []);
      setSyncSource(res.source);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admin/session", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { configured?: boolean; authenticated?: boolean; email?: string }) => {
        if (!active) return;
        setSession({
          loading: false,
          configured: Boolean(data.configured),
          authenticated: Boolean(data.authenticated),
          email: data.email,
        });
        if (data.authenticated) {
          loadProducts(false);
        }
      })
      .catch(() => {
        if (!active) return;
        setSession({ loading: false, configured: false, authenticated: false });
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { success?: boolean; email?: string; message?: string };

      if (!res.ok || !data.success) {
        setLoginError(data.message || "Invalid credentials.");
        return;
      }

      setSession({
        loading: false,
        configured: true,
        authenticated: true,
        email: data.email,
      });
      setPassword("");
      await loadProducts(true);
      setIsShopifyModalOpen(true);
    } catch {
      setLoginError("Unable to reach the login server. Please try again.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    setSession((prev) => ({ ...prev, authenticated: false, email: undefined }));
    setIsShopifyModalOpen(false);
    setProducts([]);
  };

  if (session.loading) {
    return (
      <div className="min-h-screen bg-[#FAF3F7] flex items-center justify-center p-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#7C0E5F]">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>Checking admin session...</span>
        </div>
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#FAF3F7] via-white to-[#F3E1EC] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-[#E7C4D9] overflow-hidden">
          <div className="bg-[#7C0E5F] px-6 py-7 text-white text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6 text-[#E7C4D9]" />
            </div>
            <h1 className="text-xl font-black tracking-tight">JoyNbloom Admin Portal</h1>
            <p className="text-xs text-white/80">
              Sign in to manage Shopify storefront settings &amp; live catalog sync
            </p>
          </div>

          <div className="p-6 space-y-5">
            {!session.configured && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Admin credentials not configured</span>
                </div>
                <p>
                  Add <code className="bg-amber-100 px-1 rounded">ADMIN_EMAIL</code> and{" "}
                  <code className="bg-amber-100 px-1 rounded">ADMIN_PASSWORD</code> (and optionally{" "}
                  <code className="bg-amber-100 px-1 rounded">ADMIN_SESSION_SECRET</code>) to{" "}
                  <code className="bg-amber-100 px-1 rounded">.env.local</code> and Vercel Environment Variables, then redeploy.
                </p>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1">
                <label htmlFor="admin-email" className="text-xs font-bold uppercase text-[#5F0B48]">
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@joynbloom.com"
                  autoComplete="username"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#7C0E5F]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="admin-password" className="text-xs font-bold uppercase text-[#5F0B48]">
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  autoComplete="current-password"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#7C0E5F]"
                />
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn || !session.configured}
                className="w-full bg-[#7C0E5F] hover:bg-[#5F0B48] text-white py-3 rounded-xl font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>{isLoggingIn ? "Signing in..." : "Sign in to Admin"}</span>
              </button>
            </form>

            <div className="pt-2 border-t border-gray-100 text-center">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#7C0E5F] transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to JoyNbloom Store</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF3F7]">
      <header className="bg-[#7C0E5F] text-white px-4 md:px-8 py-4 shadow-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-[#E7C4D9]" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-tight">JoyNbloom Admin</h1>
              <p className="text-[11px] text-white/80">Signed in as {session.email || "Admin"}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-xs font-bold bg-white/15 hover:bg-white/25 px-3.5 py-2 rounded-lg transition inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>View Storefront</span>
            </Link>
            <button
              onClick={handleLogout}
              className="text-xs font-bold bg-[#5F0B48] hover:bg-black/30 px-3.5 py-2 rounded-lg transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-10 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white rounded-2xl p-5 border border-[#E7C4D9] shadow-xs">
            <p className="text-xs font-bold uppercase text-gray-500">Live Products</p>
            <p className="text-3xl font-black text-[#7C0E5F] mt-1">{products.length}</p>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-[#E7C4D9] shadow-xs">
            <p className="text-xs font-bold uppercase text-gray-500">Data Source</p>
            <p className="text-sm font-black text-gray-900 mt-2">{syncSource}</p>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-[#E7C4D9] shadow-xs flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase text-gray-500">Catalog Sync</p>
              <p className="text-xs text-gray-600 mt-1">Refresh live Shopify data</p>
            </div>
            <button
              onClick={() => loadProducts(true)}
              disabled={isRefreshing}
              className="bg-[#7C0E5F] hover:bg-[#5F0B48] text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>{isRefreshing ? "Syncing..." : "Refresh"}</span>
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-[#E7C4D9] shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
              <Store className="w-5 h-5 text-[#7C0E5F]" />
              <span>Shopify Storefront Settings</span>
            </h2>
            <p className="text-xs text-gray-600">
              Manage Storefront API settings, fetch live products, push items, and verify checkout routing. Only visible to signed-in admins.
            </p>
          </div>
          <button
            onClick={() => setIsShopifyModalOpen(true)}
            className="bg-[#7C0E5F] hover:bg-[#5F0B48] text-white px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wide shadow-md transition shrink-0 cursor-pointer"
          >
            Open Storefront Center
          </button>
        </div>
      </main>

      <ShopifyManagerModal
        isOpen={isShopifyModalOpen}
        onClose={() => setIsShopifyModalOpen(false)}
        products={products}
        onProductsUpdated={(updated) => {
          setProducts(updated);
          setSyncSource("storefront_api");
        }}
      />
    </div>
  );
}

