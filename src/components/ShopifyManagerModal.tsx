"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  UploadCloud,
  DownloadCloud,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Store,
  RefreshCw,
  KeyRound,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import { BakeryProduct, ShopifyConfig } from "@/lib/types";
import {
  getShopifyConfig,
  saveShopifyConfig,
  resetShopifyConfig,
  pushProductToShopify,
  fetchLiveShopifyProducts,
} from "@/lib/shopify";

interface ShopifyManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: BakeryProduct[];
  onProductPushed?: (productId: string) => void;
  onProductsUpdated?: (newProducts: BakeryProduct[]) => void;
}

export default function ShopifyManagerModal({
  isOpen,
  onClose,
  products,
  onProductPushed,
  onProductsUpdated,
}: ShopifyManagerModalProps) {
  const [config, setConfig] = useState<ShopifyConfig>(() => getShopifyConfig());
  const [activeTab, setActiveTab] = useState<"fetch" | "push" | "gateway" | "settings">("fetch");
  const [pushStatus, setPushStatus] = useState<
    Record<string, { loading: boolean; message?: string; success?: boolean; link?: string }>
  >({});
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [bulkPushing, setBulkPushing] = useState(false);

  // Sync / Fetch state
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{
    success?: boolean;
    message?: string;
    source?: string;
    count?: number;
    timestamp?: string;
  } | null>(null);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveShopifyConfig(config);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const handleFetchLiveProducts = async () => {
    setIsSyncing(true);
    setSyncStatus(null);
    try {
      const res = await fetchLiveShopifyProducts({ forceRefresh: true, config });
      if (res.products && res.products.length > 0) {
        if (onProductsUpdated) {
          onProductsUpdated(res.products);
        }
        const sourceLabel =
          res.source === "storefront_api"
            ? "Shopify Storefront GraphQL API"
            : res.source === "shopify_public"
            ? "Shopify Public Catalog (/products.json)"
            : "Local Static Fallback";

        setSyncStatus({
          success: res.source === "storefront_api" || (res.source === "shopify_public" && !res.error),
          count: res.products.length,
          source: sourceLabel,
          message:
            res.source === "storefront_api"
              ? `Successfully loaded ${res.products.length} live products via Storefront API from ${config.shopDomain}!`
              : res.error
              ? `Loaded ${res.products.length} products from ${sourceLabel}. Storefront API note: ${res.error}`
              : `Loaded ${res.products.length} products from ${sourceLabel} (${config.shopDomain}).`,
          timestamp: new Date().toLocaleTimeString(),
        });
      } else {
        setSyncStatus({
          success: false,
          message: res.error || "No products found in Shopify catalog for this domain.",
          timestamp: new Date().toLocaleTimeString(),
        });
      }
    } catch (err: unknown) {
      const error = err as Error;
      setSyncStatus({
        success: false,
        message: error.message || "Failed to fetch live products from Shopify.",
        timestamp: new Date().toLocaleTimeString(),
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePushSingle = async (product: BakeryProduct) => {
    setPushStatus((prev) => ({
      ...prev,
      [product.id]: { loading: true },
    }));

    const result = await pushProductToShopify(product);

    setPushStatus((prev) => ({
      ...prev,
      [product.id]: {
        loading: false,
        message: result.message,
        success: result.success,
        link: result.shopifyProductUrl,
      },
    }));

    if (result.success && onProductPushed) {
      onProductPushed(product.id);
    }
  };

  const handleBulkPush = async () => {
    setBulkPushing(true);
    for (const prod of products) {
      await handlePushSingle(prod);
    }
    setBulkPushing(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[92vw] max-w-2xl bg-white text-gray-900 z-50 rounded-2xl shadow-2xl border border-gray-200 overflow-hidden max-h-[90vh] flex flex-col"
          >
            {/* Header */}
            <div className="bg-[#7C0E5F] text-white p-5 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-white font-bold text-sm">
                  <Store className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold tracking-tight flex items-center gap-2">
                    Shopify Live Storefront Center
                    <span className="text-[10px] bg-[#E7C4D9] text-[#5F0B48] px-2 py-0.5 rounded font-bold uppercase">
                      Storefront API
                    </span>
                  </h3>
                  <p className="text-xs text-white/80">
                    Pull live products directly from Shopify & route checkouts through Shopify PCI Gateway
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-gray-200 bg-gray-50 text-xs font-bold">
              <button
                onClick={() => setActiveTab("fetch")}
                className={`flex-1 py-3 px-3 border-r border-gray-200 flex items-center justify-center gap-1.5 transition ${
                  activeTab === "fetch"
                    ? "bg-white text-[#7C0E5F] border-b-2 border-b-[#7C0E5F]"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <DownloadCloud className="w-4 h-4" />
                <span>Fetch from Shopify</span>
              </button>
              <button
                onClick={() => setActiveTab("push")}
                className={`flex-1 py-3 px-3 border-r border-gray-200 flex items-center justify-center gap-1.5 transition ${
                  activeTab === "push"
                    ? "bg-white text-[#7C0E5F] border-b-2 border-b-[#7C0E5F]"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <UploadCloud className="w-4 h-4" />
                <span>Push Items</span>
              </button>
              <button
                onClick={() => setActiveTab("gateway")}
                className={`flex-1 py-3 px-3 border-r border-gray-200 flex items-center justify-center gap-1.5 transition ${
                  activeTab === "gateway"
                    ? "bg-white text-[#7C0E5F] border-b-2 border-b-[#7C0E5F]"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Payment Gateway</span>
              </button>
              <button
                onClick={() => setActiveTab("settings")}
                className={`flex-1 py-3 px-3 flex items-center justify-center gap-1.5 transition ${
                  activeTab === "settings"
                    ? "bg-white text-[#7C0E5F] border-b-2 border-b-[#7C0E5F]"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <KeyRound className="w-4 h-4" />
                <span>API Settings</span>
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* TAB 1: FETCH / LIVE SYNC FROM SHOPIFY */}
              {activeTab === "fetch" && (
                <div className="space-y-5">
                  <div className="bg-[#FAF3F7] p-5 rounded-2xl border-2 border-[#7C0E5F] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-[#7C0E5F]" />
                        <h4 className="font-black text-sm uppercase text-[#5F0B48]">
                          Live Shopify Product Sync
                        </h4>
                      </div>
                      <p className="text-xs text-gray-700">
                        Connected Store: <strong>{config.shopDomain}</strong>
                      </p>
                      <p className="text-[11px] text-gray-500">
                        Mode:{" "}
                        <span className="font-semibold text-[#7C0E5F]">
                          {config.storefrontAccessToken ? "Storefront GraphQL API" : "Public Storefront Catalog"}
                        </span>{" "}
                        • {products.length} active products loaded
                      </p>
                    </div>

                    <button
                      onClick={handleFetchLiveProducts}
                      disabled={isSyncing}
                      className="w-full sm:w-auto bg-[#7C0E5F] text-white px-5 py-2.5 rounded-xl font-black text-xs uppercase hover:bg-[#5F0B48] transition flex items-center justify-center gap-2 shadow-[2px_2px_0px_#5F0B48] disabled:opacity-50 shrink-0 cursor-pointer"
                    >
                      <RefreshCw className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`} />
                      <span>{isSyncing ? "Fetching..." : "Fetch Live from Shopify"}</span>
                    </button>
                  </div>

                  {syncStatus && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`p-4 rounded-xl border text-xs font-medium flex items-start gap-3 ${
                        syncStatus.success
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-amber-50 border-amber-200 text-amber-800"
                      }`}
                    >
                      {syncStatus.success ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-bold">{syncStatus.message}</p>
                        {syncStatus.source && (
                          <p className="text-[11px] text-emerald-600 mt-0.5">
                            Source: {syncStatus.source} • Synced at {syncStatus.timestamp}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  )}

                  <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 text-xs space-y-2">
                    <h5 className="font-bold text-[#5F0B48] uppercase tracking-wide">How live sync works:</h5>
                    <ul className="list-disc list-inside space-y-1 text-stone-600">
                      <li>
                        Any changes to products, prices, descriptions, and imagery made in your Shopify Admin are
                        dynamically fetched and displayed on this site.
                      </li>
                      <li>
                        Next.js ISR (Incremental Static Regeneration) automatically revalidates products in the background
                        every <strong>60 seconds</strong>.
                      </li>
                      <li>
                        Clicking <strong>&ldquo;Fetch Live from Shopify&rdquo;</strong> bypasses the cache and updates your site
                        catalog immediately.
                      </li>
                    </ul>
                  </div>

                  {/* Current Products Preview */}
                  <div>
                    <h5 className="text-xs font-black uppercase text-[#5F0B48] mb-3">
                      Current Displayed Catalog ({products.length} items)
                    </h5>
                    <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                      {products.slice(0, 15).map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-stone-200 text-xs"
                        >
                          <div className="flex items-center gap-3">
                            <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-stone-100">
                              {p.image ? (
                                <Image src={p.image} alt={p.name} fill className="object-cover" />
                              ) : null}
                            </div>
                            <div>
                              <p className="font-bold text-stone-900">{p.name}</p>
                              <p className="text-[10px] text-stone-500">
                                {p.category} • ₹{p.price.toLocaleString("en-IN")} • ID: {p.id}
                              </p>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-[#7C0E5F] bg-[#FAF3F7] px-2 py-0.5 rounded border border-[#E7C4D9]">
                            {p.badge || "Live"}
                          </span>
                        </div>
                      ))}
                      {products.length > 15 && (
                        <p className="text-[11px] text-center text-stone-500 py-1">
                          + {products.length - 15} more products loaded
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PUSH ITEMS TO SHOPIFY */}
              {activeTab === "push" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between bg-[#FAF3F7] p-4 rounded-2xl border-2 border-[#7C0E5F]">
                    <div>
                      <h4 className="font-black text-sm uppercase text-[#5F0B48]">Shopify Catalog Synchronizer</h4>
                      <p className="text-xs font-medium text-gray-700">
                        Target Store: <strong>{config.shopDomain}</strong>
                      </p>
                    </div>
                    <button
                      onClick={handleBulkPush}
                      disabled={bulkPushing}
                      className="bg-[#7C0E5F] text-white px-4 py-2 rounded-xl font-black text-xs uppercase hover:bg-[#5F0B48] transition flex items-center gap-1.5 shadow-[2px_2px_0px_#A64D8C] disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${bulkPushing ? "animate-spin" : ""}`} />
                      <span>{bulkPushing ? "Pushing All..." : "Push All to Shopify"}</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {products.slice(0, 20).map((product) => {
                      const status = pushStatus[product.id];
                      return (
                        <div
                          key={product.id}
                          className="flex items-center justify-between p-3 bg-white rounded-2xl border-2 border-[#7C0E5F]/20 shadow-[2px_2px_0px_#E7C4D9]"
                        >
                          <div className="flex items-center gap-3">
                            <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-stone-200">
                              {product.image && (
                                <Image
                                  src={product.image}
                                  alt={product.name}
                                  fill
                                  className="object-cover"
                                />
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-black text-xs">{product.name}</span>
                                <span className="text-[10px] bg-[#FAF3F7] text-[#7C0E5F] font-bold px-1.5 py-0.5 rounded border border-[#E7C4D9]">
                                  {product.category}
                                </span>
                              </div>
                              <div className="text-xs text-stone-500 font-medium">
                                ₹{product.price.toLocaleString("en-IN")} • Variant:{" "}
                                <code className="text-[10px] bg-stone-100 px-1 rounded">
                                  {product.shopifyVariantId}
                                </code>
                              </div>
                              {status?.message && (
                                <p
                                  className={`text-[11px] font-bold mt-1 ${
                                    status.success ? "text-[#7C0E5F]" : "text-amber-600"
                                  }`}
                                >
                                  {status.message}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {status?.link && (
                              <a
                                href={status.link}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs text-[#7C0E5F] font-bold underline flex items-center gap-1 hover:text-[#5F0B48]"
                              >
                                View <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            <button
                              onClick={() => handlePushSingle(product)}
                              disabled={status?.loading}
                              className="bg-[#7C0E5F] hover:bg-[#5F0B48] text-white text-xs font-black uppercase px-3.5 py-2 rounded-xl border border-[#7C0E5F] shadow-[2px_2px_0px_#E7C4D9] flex items-center gap-1 transition disabled:opacity-50 cursor-pointer"
                            >
                              <UploadCloud className={`w-3.5 h-3.5 ${status?.loading ? "animate-pulse" : ""}`} />
                              <span>{status?.loading ? "Pushing..." : "Push"}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: GATEWAY */}
              {activeTab === "gateway" && (
                <div className="space-y-4 text-xs">
                  <div className="bg-[#FAF3F7] p-5 rounded-2xl border-2 border-[#7C0E5F] space-y-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-[#7C0E5F]" />
                      <h4 className="font-black text-sm uppercase text-[#5F0B48]">
                        Shopify Hosted Checkout Routing
                      </h4>
                    </div>
                    <p className="text-stone-700 leading-relaxed">
                      All cart checkouts automatically route to Shopify&apos;s Level-1 PCI DSS compliant hosted payment
                      flow. Customers complete their purchases securely on <strong>{config.shopDomain}</strong>.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-4 bg-white rounded-2xl border-2 border-[#7C0E5F]/30 space-y-2">
                      <h5 className="font-black uppercase text-[#5F0B48]">1. Storefront API Cart</h5>
                      <p className="text-stone-600 leading-snug">
                        Uses GraphQL <code className="bg-stone-100 px-1 py-0.5 rounded">cartCreate</code> mutation with item variant IDs and quantities. Returns a secure Shopify checkoutUrl.
                      </p>
                    </div>

                    <div className="p-4 bg-white rounded-2xl border-2 border-[#7C0E5F]/30 space-y-2">
                      <h5 className="font-black uppercase text-[#5F0B48]">2. Direct Permalinks</h5>
                      <p className="text-stone-600 leading-snug">
                        Standard Shopify checkout permalinks (<code className="bg-stone-100 px-1 py-0.5 rounded">https://store.myshopify.com/cart/id:qty</code>) provide 100% reliable checkout redirection.
                      </p>
                    </div>
                  </div>

                  <div className="bg-[#FAF3F7] p-4 rounded-2xl border border-[#E7C4D9] text-xs space-y-2">
                    <h5 className="font-bold text-[#5F0B48]">Checkout Test Verification:</h5>
                    <p className="text-stone-600">
                      When customers click <strong>&ldquo;Order Now&rdquo;</strong> or <strong>&ldquo;Pay via Shopify Checkout&rdquo;</strong> in their cart, the cart items are serialized and sent directly to Shopify Checkout on <strong>{config.shopDomain}</strong>.
                    </p>
                  </div>
                </div>
              )}

              {/* TAB 4: SETTINGS */}
              {activeTab === "settings" && (
                <form onSubmit={handleSaveConfig} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-black uppercase text-[#5F0B48]">
                      Shopify Store Domain
                    </label>
                    <input
                      type="text"
                      value={config.shopDomain}
                      onChange={(e) => setConfig({ ...config, shopDomain: e.target.value })}
                      placeholder="e.g. your-store.myshopify.com or joynbloom.com"
                      className="w-full p-3 rounded-xl border-2 border-[#7C0E5F]/40 text-xs font-medium bg-white focus:outline-hidden focus:ring-2 focus:ring-[#7C0E5F]"
                      required
                    />
                    <p className="text-[11px] text-stone-500">
                      Your store&apos;s myshopify domain or connected custom primary domain.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-black uppercase text-[#5F0B48]">
                      Storefront Access Token (For Storefront GraphQL API)
                    </label>
                    <input
                      type="text"
                      value={config.storefrontAccessToken}
                      onChange={(e) => setConfig({ ...config, storefrontAccessToken: e.target.value })}
                      placeholder="e.g. 78a87b3240..."
                      className="w-full p-3 rounded-xl border-2 border-[#7C0E5F]/40 text-xs font-medium bg-white focus:outline-hidden focus:ring-2 focus:ring-[#7C0E5F]"
                    />
                    <p className="text-[11px] text-stone-500">
                      Found in Shopify Admin &gt; Settings &gt; Apps and sales channels &gt; Develop apps &gt; Storefront API.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-black uppercase text-[#5F0B48]">
                      Admin API Access Token (Optional, for product push)
                    </label>
                    <input
                      type="password"
                      value={config.adminAccessToken || ""}
                      onChange={(e) => setConfig({ ...config, adminAccessToken: e.target.value })}
                      placeholder="shpat_..."
                      className="w-full p-3 rounded-xl border-2 border-[#7C0E5F]/40 text-xs font-medium bg-white focus:outline-hidden focus:ring-2 focus:ring-[#7C0E5F]"
                    />
                    <p className="text-[11px] text-stone-500">
                      Required only if you wish to push newly created items from this site to your Shopify Admin.
                    </p>
                  </div>

                  {saveSuccess && (
                    <div className="p-3 bg-[#FAF3F7] text-[#7C0E5F] border border-[#E7C4D9] rounded-xl text-xs font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#7C0E5F]" />
                      Shopify configuration updated successfully!
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="submit"
                      className="flex-1 bg-[#7C0E5F] text-white py-3.5 px-6 rounded-2xl font-black uppercase text-xs hover:bg-[#5F0B48] transition shadow-[3px_3px_0px_#5F0B48] border-2 border-[#7C0E5F] cursor-pointer"
                    >
                      Save Shopify Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const fresh = resetShopifyConfig();
                        setConfig(fresh);
                        setSaveSuccess(true);
                        setTimeout(() => setSaveSuccess(false), 2500);
                      }}
                      className="bg-stone-100 text-stone-700 py-3.5 px-5 rounded-2xl font-bold uppercase text-xs hover:bg-stone-200 transition border-2 border-stone-200 cursor-pointer"
                    >
                      Reset to .env.local
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
