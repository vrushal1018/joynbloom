"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Package,
  Search,
  CheckCircle2,
  Clock,
  Truck,
  Sparkles,
  ExternalLink,
  AlertCircle,
  MapPin,
  XCircle,
} from "lucide-react";

interface TrackedOrder {
  orderNumber: string;
  createdAt: string;
  financialStatus: string;
  fulfillmentStatus: string;
  cancelled: boolean;
  stage: number;
  totalPrice: string;
  currency: string;
  destination: string | null;
  items: Array<{ title: string; quantity: number; price: string }>;
  tracking: {
    company: string | null;
    number: string | null;
    url: string | null;
    shipmentStatus: string | null;
    updatedAt: string | null;
  };
}

const STEPS = [
  { label: "Order Placed", icon: Clock },
  { label: "Confirmed", icon: CheckCircle2 },
  { label: "Preparing", icon: Sparkles },
  { label: "Out for Delivery", icon: Truck },
  { label: "Delivered", icon: Package },
];

function formatLabel(value: string): string {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setOrder(null);
    setLoading(true);

    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, email }),
      });

      const data = (await res.json()) as {
        success?: boolean;
        message?: string;
        order?: TrackedOrder;
      };

      if (!res.ok || !data.success || !data.order) {
        setError(data.message || "Could not find your order.");
        return;
      }

      setOrder(data.order);
    } catch {
      setError("Network error while tracking your order. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF3F7] text-gray-900">
      {/* Header */}
      <header className="bg-[#7C0E5F] text-white px-4 md:px-8 py-4 shadow-md">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Truck className="w-5 h-5 text-[#E7C4D9]" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-tight">Track Your Order</h1>
              <p className="text-[11px] text-white/80">JoyNbloom Live Delivery Status</p>
            </div>
          </div>

          <Link
            href="/"
            className="text-xs font-bold bg-white/15 hover:bg-white/25 px-3.5 py-2 rounded-lg transition inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Store</span>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 md:px-8 py-10 space-y-6">
        {/* Lookup Form */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E7C4D9] shadow-sm space-y-5">
          <div className="space-y-1">
            <h2 className="text-xl font-black text-gray-900">Where is my order?</h2>
            <p className="text-xs sm:text-sm text-gray-600">
              Enter the order number from your confirmation email (for example, <code className="bg-[#FAF3F7] text-[#7C0E5F] px-1.5 py-0.5 rounded font-bold">#1001</code>) and the email used at checkout.
            </p>
          </div>

          <form onSubmit={handleTrack} className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <div className="sm:col-span-4 space-y-1">
              <label htmlFor="order-number" className="text-xs font-bold uppercase text-[#5F0B48]">
                Order Number
              </label>
              <input
                id="order-number"
                type="text"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="#1001"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#7C0E5F]"
              />
            </div>

            <div className="sm:col-span-5 space-y-1">
              <label htmlFor="order-email" className="text-xs font-bold uppercase text-[#5F0B48]">
                Email Address
              </label>
              <input
                id="order-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#7C0E5F]"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#7C0E5F] hover:bg-[#5F0B48] text-white py-2.5 px-4 rounded-xl font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>{loading ? "Checking..." : "Track Order"}</span>
              </button>
            </div>
          </form>

          {error && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900 font-medium flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Result Card */}
        {order && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E7C4D9] shadow-sm space-y-6">
            {/* Summary Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-gray-100">
              <div>
                <p className="text-xs font-bold uppercase text-gray-500">Order</p>
                <h3 className="text-2xl font-black text-[#7C0E5F]">{order.orderNumber}</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Placed on{" "}
                  {new Date(order.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {order.cancelled ? (
                  <span className="inline-flex items-center gap-1.5 bg-red-50 text-red-700 border border-red-200 text-xs font-bold px-3 py-1.5 rounded-full">
                    <XCircle className="w-3.5 h-3.5" />
                    Cancelled
                  </span>
                ) : (
                  <>
                    <span className="bg-[#FAF3F7] text-[#7C0E5F] border border-[#E7C4D9] text-xs font-bold px-3 py-1.5 rounded-full">
                      Payment: {formatLabel(order.financialStatus)}
                    </span>
                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold px-3 py-1.5 rounded-full">
                      {formatLabel(order.tracking.shipmentStatus || order.fulfillmentStatus)}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Progress Timeline */}
            {!order.cancelled && (
              <div className="grid grid-cols-5 gap-2">
                {STEPS.map((step, idx) => {
                  const Icon = step.icon;
                  const completed = idx <= order.stage;
                  const active = idx === order.stage;
                  return (
                    <div key={step.label} className="flex flex-col items-center text-center gap-2">
                      <div
                        className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition border-2 ${
                          completed
                            ? "bg-[#7C0E5F] border-[#7C0E5F] text-white"
                            : "bg-gray-50 border-gray-200 text-gray-400"
                        } ${active ? "ring-4 ring-[#E7C4D9]" : ""}`}
                      >
                        <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                      </div>
                      <span
                        className={`text-[10px] sm:text-xs font-bold leading-tight ${
                          completed ? "text-[#5F0B48]" : "text-gray-400"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tracking Details & Destination */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAF3F7] rounded-2xl p-4 border border-[#E7C4D9] text-xs">
              <div className="space-y-1">
                <p className="font-bold uppercase text-[#5F0B48]">Courier &amp; Tracking</p>
                {order.tracking.number ? (
                  <p className="text-gray-800 font-semibold">
                    {order.tracking.company ? `${order.tracking.company} • ` : ""}
                    <code className="bg-white px-1.5 py-0.5 rounded border border-[#E7C4D9]">
                      {order.tracking.number}
                    </code>
                  </p>
                ) : (
                  <p className="text-gray-600">
                    Tracking details will appear once your order is dispatched.
                  </p>
                )}
                {order.tracking.url && (
                  <a
                    href={order.tracking.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#7C0E5F] font-bold underline mt-1"
                  >
                    <span>Open live courier / order status</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="space-y-1">
                <p className="font-bold uppercase text-[#5F0B48]">Delivery Destination</p>
                <p className="text-gray-800 font-semibold flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#7C0E5F]" />
                  <span>{order.destination || "Provided at checkout"}</span>
                </p>
              </div>
            </div>

            {/* Order Items */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase text-gray-500">Items in this Order</h4>
              <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
                {order.items.map((item, i) => (
                  <div key={`${item.title}-${i}`} className="flex items-center justify-between px-4 py-3 text-sm bg-white">
                    <div>
                      <p className="font-bold text-gray-900">{item.title}</p>
                      <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                    </div>
                    <span className="font-bold text-gray-900">
                      ₹{Number(item.price).toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between px-4 py-3 text-sm bg-gray-50 font-black">
                  <span>Total</span>
                  <span className="text-[#7C0E5F]">
                    ₹{Number(order.totalPrice).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Help note */}
        <p className="text-center text-xs text-gray-500">
          Need help with your order?{" "}
          <a
            href="https://wa.me/918169208275"
            target="_blank"
            rel="noreferrer"
            className="text-[#7C0E5F] font-bold underline"
          >
            Chat with us on WhatsApp
          </a>
        </p>
      </main>
    </div>
  );
}

