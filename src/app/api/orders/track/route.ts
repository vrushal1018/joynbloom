import { NextRequest, NextResponse } from "next/server";

interface ShopifyFulfillment {
  status?: string;
  shipment_status?: string | null;
  tracking_company?: string | null;
  tracking_number?: string | null;
  tracking_url?: string | null;
  tracking_urls?: string[];
  updated_at?: string;
}

interface ShopifyOrderLineItem {
  title: string;
  quantity: number;
  price: string;
}

interface ShopifyOrder {
  id: number;
  name: string;
  email?: string | null;
  contact_email?: string | null;
  created_at: string;
  cancelled_at?: string | null;
  financial_status?: string | null;
  fulfillment_status?: string | null;
  currency?: string;
  total_price?: string;
  order_status_url?: string | null;
  shipping_address?: {
    city?: string | null;
    province?: string | null;
  } | null;
  line_items?: ShopifyOrderLineItem[];
  fulfillments?: ShopifyFulfillment[];
}

function computeTrackingStage(order: ShopifyOrder): number {
  // 0: Order Placed, 1: Confirmed, 2: Preparing, 3: Shipped / Out for Delivery, 4: Delivered
  if (order.cancelled_at) return -1;

  const latestFulfillment = order.fulfillments?.[order.fulfillments.length - 1];
  const shipmentStatus = (latestFulfillment?.shipment_status || "").toLowerCase();

  if (shipmentStatus === "delivered") {
    return 4;
  }
  if (
    shipmentStatus === "out_for_delivery" ||
    shipmentStatus === "in_transit" ||
    order.fulfillment_status === "fulfilled" ||
    order.fulfillment_status === "partial"
  ) {
    return 3;
  }

  const financial = (order.financial_status || "").toLowerCase();
  if (financial === "paid" || financial === "partially_paid" || financial === "authorized") {
    return 2;
  }
  if (financial === "pending") {
    return 1;
  }
  return 0;
}

let cachedAdminToken: { token: string; expiresAt: number } | null = null;

async function getShopifyAdminAccessToken(domain: string): Promise<string | null> {
  // 1. Direct static Admin token (if provided)
  const staticToken =
    process.env.SHOPIFY_ADMIN_TOKEN || process.env.NEXT_PUBLIC_SHOPIFY_ADMIN_TOKEN || "";
  if (staticToken && staticToken.startsWith("shpat_")) {
    return staticToken;
  }

  // 2. Shopify Dev Dashboard Client Credentials Grant
  const clientId = (process.env.SHOPIFY_CLIENT_ID || "").trim();
  const clientSecret = (process.env.SHOPIFY_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) {
    return null;
  }

  // Return cached token if still valid (with 5-minute safety margin)
  if (cachedAdminToken && cachedAdminToken.expiresAt > Date.now() + 5 * 60 * 1000) {
    return cachedAdminToken.token;
  }

  const tokenRes = await fetch(`https://${domain}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    }).toString(),
    cache: "no-store",
  });

  if (!tokenRes.ok) {
    return null;
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
  if (!tokenData.access_token) {
    return null;
  }

  const ttlMs = (tokenData.expires_in || 3600) * 1000;
  cachedAdminToken = {
    token: tokenData.access_token,
    expiresAt: Date.now() + ttlMs,
  };
  return cachedAdminToken.token;
}

export async function POST(req: NextRequest) {
  let body: { orderNumber?: string; email?: string };
  try {
    body = (await req.json()) as { orderNumber?: string; email?: string };
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid request payload." },
      { status: 400 }
    );
  }

  const rawOrderNumber = (body.orderNumber || "").trim();
  const email = (body.email || "").trim().toLowerCase();
  const cleanOrderNumber = rawOrderNumber.replace(/^#/, "").trim();

  if (!cleanOrderNumber || !email) {
    return NextResponse.json(
      { success: false, message: "Please enter both your order number and email address." },
      { status: 400 }
    );
  }

  // Built-in demo order for previewing the tracking UI
  if (cleanOrderNumber.toUpperCase() === "DEMO1001" && email === "demo@joynbloom.com") {
    return NextResponse.json({
      success: true,
      configured: true,
      order: {
        orderNumber: "#DEMO1001",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
        financialStatus: "paid",
        fulfillmentStatus: "fulfilled",
        cancelled: false,
        stage: 3,
        totalPrice: "1648",
        currency: "INR",
        destination: "Thane West, Maharashtra",
        items: [
          { title: "Royal Blue Orchids Bouquet (Demo)", quantity: 1, price: "1349" },
          { title: "Jade Plant In Gold Tone Metal Pot (Demo)", quantity: 1, price: "299" },
        ],
        tracking: {
          company: "JoyNbloom Express Studio",
          number: "JNB-EXP-400615",
          url: null,
          shipmentStatus: "out_for_delivery",
          updatedAt: new Date().toISOString(),
        },
      },
    });
  }

  const domain = (process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN || "z4ztgf-1x.myshopify.com")
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");
  const apiVersion = process.env.NEXT_PUBLIC_SHOPIFY_API_VERSION || "2024-01";

  const hasStatic = Boolean(
    (process.env.SHOPIFY_ADMIN_TOKEN || process.env.NEXT_PUBLIC_SHOPIFY_ADMIN_TOKEN || "").startsWith(
      "shpat_"
    )
  );
  const hasClientCreds = Boolean(
    (process.env.SHOPIFY_CLIENT_ID || "").trim() &&
      (process.env.SHOPIFY_CLIENT_SECRET || "").trim()
  );

  if (!hasStatic && !hasClientCreds) {
    return NextResponse.json(
      {
        success: false,
        configured: false,
        message:
          "Live order lookup is being connected. Please use the tracking link in your Shopify order confirmation email.",
      },
      { status: 503 }
    );
  }

  const adminToken = await getShopifyAdminAccessToken(domain);
  if (!adminToken) {
    return NextResponse.json(
      {
        success: false,
        configured: true,
        message: "Unable to authenticate with Shopify right now. Please try again shortly.",
      },
      { status: 502 }
    );
  }

  try {
    const encodedName = encodeURIComponent(`#${cleanOrderNumber}`);
    const url = `https://${domain}/admin/api/${apiVersion}/orders.json?name=${encodedName}&status=any&limit=5`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": adminToken,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error(`Shopify order lookup failed (${response.status}):`, errorText.slice(0, 300));
      return NextResponse.json(
        {
          success: false,
          message:
            response.status === 403
              ? "Order tracking permission is pending approval in Shopify Admin. Please try again shortly."
              : "Unable to check order status right now. Please try again shortly.",
        },
        { status: 502 }
      );
    }

    const data = (await response.json()) as { orders?: ShopifyOrder[] };
    const orders = data.orders || [];

    const matched = orders.find((o) => {
      const orderEmail = (o.email || o.contact_email || "").trim().toLowerCase();
      return orderEmail !== "" && orderEmail === email;
    });

    if (!matched) {
      return NextResponse.json(
        {
          success: false,
          message: "We couldn't find an order matching that order number and email.",
        },
        { status: 404 }
      );
    }

    const latestFulfillment = matched.fulfillments?.[matched.fulfillments.length - 1];
    const trackingUrl =
      latestFulfillment?.tracking_url ||
      latestFulfillment?.tracking_urls?.[0] ||
      matched.order_status_url ||
      null;

    const destinationParts = [
      matched.shipping_address?.city,
      matched.shipping_address?.province,
    ].filter(Boolean);

    return NextResponse.json({
      success: true,
      configured: true,
      order: {
        orderNumber: matched.name,
        createdAt: matched.created_at,
        financialStatus: matched.financial_status || "pending",
        fulfillmentStatus: matched.fulfillment_status || "unfulfilled",
        cancelled: Boolean(matched.cancelled_at),
        stage: computeTrackingStage(matched),
        totalPrice: matched.total_price || "0",
        currency: matched.currency || "INR",
        destination: destinationParts.join(", ") || null,
        items: (matched.line_items || []).map((item) => ({
          title: item.title,
          quantity: item.quantity,
          price: item.price,
        })),
        tracking: {
          company: latestFulfillment?.tracking_company || null,
          number: latestFulfillment?.tracking_number || null,
          url: trackingUrl,
          shipmentStatus: latestFulfillment?.shipment_status || null,
          updatedAt: latestFulfillment?.updated_at || null,
        },
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Something went wrong while looking up your order." },
      { status: 500 }
    );
  }
}

