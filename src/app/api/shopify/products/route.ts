import { NextRequest, NextResponse } from "next/server";
import { BakeryProduct, ProductOccasion, ShopifyProductsResponse } from "@/lib/types";
import { JOY_PRODUCTS } from "@/lib/products";

function cleanHtml(html?: string): string {
  if (!html) return "";
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function determineCategory(title: string, productType?: string, tags: string[] = []): BakeryProduct["category"] {
  const combined = `${title} ${productType || ""} ${tags.join(" ")}`.toLowerCase();
  if (/cake|truffle|forest|butterscotch|cheesecake|pastry/i.test(combined)) {
    return "Cakes";
  }
  if (/plant|bamboo|jade|bonsai|succulent|money plant|sansevieria/i.test(combined)) {
    return "Plants";
  }
  if (/orchid|rose|lily|bouquet|carnation|gerbera|sunflower|flower|stem|tulip/i.test(combined)) {
    return "Flowers";
  }
  if (/hamper|gift|combo|basket|box|celebration/i.test(combined)) {
    return "Gifts & Hampers";
  }
  return "Flowers";
}

function determineOccasions(title: string, tags: string[] = [], category: BakeryProduct["category"]): ProductOccasion[] {
  const combined = `${title} ${tags.join(" ")}`.toLowerCase();
  const occasions: ProductOccasion[] = [];

  if (/birthday|bday/i.test(combined)) occasions.push("Birthday");
  if (/anniversary|anniv|forever/i.test(combined)) occasions.push("Anniversary");
  if (/thank|gratitude/i.test(combined)) occasions.push("Thank You");
  if (/love|heart|romance|valentine|romantic|rose/i.test(combined)) occasions.push("Love It. Buy");

  if (occasions.length === 0) {
    if (category === "Cakes") occasions.push("Birthday", "Anniversary");
    else if (category === "Flowers") occasions.push("Birthday", "Love It. Buy");
    else occasions.push("Birthday", "Thank You");
  }

  return occasions;
}

const BADGES_BY_CATEGORY: Record<string, string[]> = {
  Flowers: ["FRESH BLOOMS", "HAND-TIED", "SAME DAY", "ROMANTIC", "EXOTIC"],
  Cakes: ["100% EGGLESS", "FRESH BAKE", "BESTSELLER", "DELUXE", "HEART SPECIAL"],
  "Gifts & Hampers": ["LUXURY HAMPER", "BALLOON SETUP", "HERO GIFT", "CELEBRATION", "POPULAR"],
  Plants: ["AIR PURIFYING", "GOOD LUCK", "INDOOR CHARM", "EASY CARE"],
};

const BADGE_COLORS: Record<string, string> = {
  "FRESH BLOOMS": "#22c55e",
  "HAND-TIED": "#ec4899",
  "SAME DAY": "#38bdf8",
  ROMANTIC: "#f43f5e",
  EXOTIC: "#a855f7",
  "100% EGGLESS": "#10b981",
  "FRESH BAKE": "#eab308",
  BESTSELLER: "#f97316",
  DELUXE: "#a855f7",
  "HEART SPECIAL": "#ec4899",
  "LUXURY HAMPER": "#a855f7",
  "BALLOON SETUP": "#ec4899",
  "HERO GIFT": "#f97316",
  CELEBRATION: "#22c55e",
  POPULAR: "#eab308",
  "AIR PURIFYING": "#10b981",
  "GOOD LUCK": "#22c55e",
  "INDOOR CHARM": "#38bdf8",
  "EASY CARE": "#eab308",
};

function getFeaturesForCategory(category: BakeryProduct["category"]): string[] {
  switch (category) {
    case "Cakes":
      return ["100% Freshly Baked", "Eggless Available", "Celebration Knife & Candles", "Handwritten Card"];
    case "Flowers":
      return ["Fresh Farm Stems", "Artisanal Paper Wrap", "Same-Day Delivery", "Free Message Card"];
    case "Plants":
      return ["Air-Purifying Greenery", "Decorative Planter", "Easy Care Routine", "Safe PAN India Delivery"];
    default:
      return ["Luxury Keepsake Packaging", "Curated Treats & Gifts", "Handcrafted Arrangement", "Free Personalized Note"];
  }
}

interface ShopifyGraphQLNode {
  id: string;
  title: string;
  handle: string;
  description: string;
  descriptionHtml?: string;
  productType?: string;
  tags?: string[];
  featuredImage?: {
    url: string;
    altText?: string;
  } | null;
  images?: {
    edges: Array<{
      node: {
        url: string;
        altText?: string;
      };
    }>;
  };
  variants?: {
    edges: Array<{
      node: {
        id: string;
        title: string;
        availableForSale?: boolean;
        price: {
          amount: string;
          currencyCode?: string;
        };
        compareAtPrice?: {
          amount: string;
          currencyCode?: string;
        } | null;
      };
    }>;
  };
}

function transformGraphQLProduct(node: ShopifyGraphQLNode): BakeryProduct {
  const numericId = node.id.replace(/\D/g, "") || String(Date.now());
  const category = determineCategory(node.title, node.productType, node.tags || []);
  const occasions = determineOccasions(node.title, node.tags || [], category);

  const imagesList = (node.images?.edges || []).map((e) => e.node.url).filter(Boolean);
  if (imagesList.length === 0 && node.featuredImage?.url) {
    imagesList.push(node.featuredImage.url);
  }
  const firstImage = imagesList[0] || "";

  const firstVariant = node.variants?.edges?.[0]?.node;
  const rawVariantId = firstVariant?.id || "";
  const shopifyVariantId = rawVariantId.replace(/\D/g, "") || rawVariantId;

  const price = firstVariant?.price?.amount ? parseFloat(firstVariant.price.amount) : 799;
  const originalPrice = firstVariant?.compareAtPrice?.amount
    ? parseFloat(firstVariant.compareAtPrice.amount)
    : Math.round(price * 1.25);

  const idNum = Math.abs(parseInt(numericId.slice(-6), 10) || 1234);
  const badgePool = BADGES_BY_CATEGORY[category] || ["POPULAR"];
  const badge = badgePool[idNum % badgePool.length];
  const badgeColor = BADGE_COLORS[badge] || "#f97316";

  const ratingSeed = idNum % 4;
  const rating = Number((4.7 + ratingSeed * 0.1).toFixed(1));
  const reviewsCount = 45 + (idNum % 240);

  const features = getFeaturesForCategory(category);

  let desc = cleanHtml(node.descriptionHtml || node.description);
  if (!desc || desc.length < 15) {
    if (category === "Flowers") {
      desc = `Delightfully handcrafted floral arrangement featuring ${node.title}. Picked fresh at peak bloom and wrapped with artisanal finesse for life's sweetest celebrations.`;
    } else if (category === "Cakes") {
      desc = `Irresistible fresh creation — ${node.title}. Crafted with decadent sponge layers, silky cream, and premium chocolate notes baked to perfection for every celebration.`;
    } else if (category === "Plants") {
      desc = `A breath of fresh energy for your home or workspace with this vibrant ${node.title}. Easy to maintain, air-purifying, and presented in an elegant planter.`;
    } else {
      desc = `A thoughtfully curated luxury presentation — ${node.title}. Designed with signature JoyNBloom elegance to leave an unforgettable impression.`;
    }
  }

  return {
    id: numericId,
    name: node.title,
    handle: node.handle,
    category,
    occasions,
    price,
    originalPrice,
    rating,
    reviewsCount,
    badge,
    badgeColor,
    description: desc,
    ingredients: features,
    features,
    image: firstImage,
    images: imagesList.length > 0 ? imagesList : [firstImage],
    shopifyVariantId,
    shopifyProductId: node.id.startsWith("gid://") ? node.id : `gid://shopify/Product/${numericId}`,
    isPushedToShopify: true,
  };
}

interface ShopifyRestProduct {
  id: number | string;
  title: string;
  handle: string;
  body_html?: string;
  product_type?: string;
  tags?: string[] | string;
  images?: Array<{ id?: number | string; src: string }>;
  variants?: Array<{
    id: number | string;
    price: string;
    compare_at_price?: string | null;
  }>;
}

function transformRestProduct(p: ShopifyRestProduct): BakeryProduct {
  const numericId = String(p.id);
  const tagsList = Array.isArray(p.tags)
    ? p.tags
    : typeof p.tags === "string"
    ? p.tags.split(",").map((t) => t.trim())
    : [];

  const category = determineCategory(p.title, p.product_type, tagsList);
  const occasions = determineOccasions(p.title, tagsList, category);

  const imagesList = (p.images || []).map((img) => img.src).filter(Boolean);
  const firstImage = imagesList[0] || "";

  const firstVariant = p.variants?.[0];
  const shopifyVariantId = firstVariant ? String(firstVariant.id) : "";
  const price = firstVariant?.price ? parseFloat(firstVariant.price) : 799;
  const originalPrice = firstVariant?.compare_at_price
    ? parseFloat(firstVariant.compare_at_price)
    : Math.round(price * 1.25);

  const idNum = Math.abs(parseInt(numericId.slice(-6), 10) || 1234);
  const badgePool = BADGES_BY_CATEGORY[category] || ["POPULAR"];
  const badge = badgePool[idNum % badgePool.length];
  const badgeColor = BADGE_COLORS[badge] || "#f97316";

  const ratingSeed = idNum % 4;
  const rating = Number((4.7 + ratingSeed * 0.1).toFixed(1));
  const reviewsCount = 45 + (idNum % 240);

  const features = getFeaturesForCategory(category);

  let desc = cleanHtml(p.body_html);
  if (!desc || desc.length < 15) {
    if (category === "Flowers") {
      desc = `Delightfully handcrafted floral arrangement featuring ${p.title}. Picked fresh at peak bloom and wrapped with artisanal finesse for life's sweetest celebrations.`;
    } else if (category === "Cakes") {
      desc = `Irresistible fresh creation — ${p.title}. Crafted with decadent sponge layers, silky cream, and premium chocolate notes baked to perfection for every celebration.`;
    } else if (category === "Plants") {
      desc = `A breath of fresh energy for your home or workspace with this vibrant ${p.title}. Easy to maintain, air-purifying, and presented in an elegant planter.`;
    } else {
      desc = `A thoughtfully curated luxury presentation — ${p.title}. Designed with signature JoyNBloom elegance to leave an unforgettable impression.`;
    }
  }

  return {
    id: numericId,
    name: p.title,
    handle: p.handle,
    category,
    occasions,
    price,
    originalPrice,
    rating,
    reviewsCount,
    badge,
    badgeColor,
    description: desc,
    ingredients: features,
    features,
    image: firstImage,
    images: imagesList.length > 0 ? imagesList : [firstImage],
    shopifyVariantId,
    shopifyProductId: `gid://shopify/Product/${numericId}`,
    isPushedToShopify: true,
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const domainParam = searchParams.get("domain");
  const tokenParam = searchParams.get("token");
  const forceRefresh = searchParams.get("refresh") === "true";

  const domain = (domainParam || process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN || "joynbloom.com")
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");

  const storefrontToken = tokenParam || process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN || "";
  const apiVersion = process.env.NEXT_PUBLIC_SHOPIFY_API_VERSION || "2024-01";

  const fetchOptions: RequestInit = forceRefresh
    ? { cache: "no-store" }
    : { next: { revalidate: 60 } };

  let storefrontError: string | undefined;

  // 1. Try Storefront GraphQL API if storefront token is configured
  if (storefrontToken && storefrontToken.length > 8) {
    try {
      const gqlQuery = `
        query getStorefrontProducts($first: Int = 100, $after: String) {
          products(first: $first, after: $after) {
            pageInfo {
              hasNextPage
              endCursor
            }
            edges {
              node {
                id
                title
                handle
                description
                descriptionHtml
                productType
                tags
                featuredImage {
                  url
                  altText
                }
                images(first: 6) {
                  edges {
                    node {
                      url
                      altText
                    }
                  }
                }
                variants(first: 5) {
                  edges {
                    node {
                      id
                      title
                      availableForSale
                      price {
                        amount
                        currencyCode
                      }
                      compareAtPrice {
                        amount
                        currencyCode
                      }
                    }
                  }
                }
              }
            }
          }
        }
      `;

      const allEdges: Array<{ node: ShopifyGraphQLNode }> = [];
      let hasNextPage = true;
      let cursor: string | null = null;
      let pageCount = 0;

      while (hasNextPage && pageCount < 5) {
        pageCount += 1;
        const response: Response = await fetch(`https://${domain}/api/${apiVersion}/graphql.json`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Shopify-Storefront-Access-Token": storefrontToken,
          },
          body: JSON.stringify({
            query: gqlQuery,
            variables: { first: 100, after: cursor },
          }),
          ...fetchOptions,
        });

        if (!response.ok) {
          const text = await response.text();
          storefrontError = `Storefront API HTTP ${response.status} (${domain}): ${text.slice(0, 200)}`;
          break;
        }

        const data: {
          errors?: Array<{ message?: string }>;
          data?: {
            products?: {
              pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
              edges?: Array<{ node: ShopifyGraphQLNode }>;
            };
          };
        } = await response.json();

        if (Array.isArray(data?.errors) && data.errors.length > 0) {
          storefrontError = `Storefront GraphQL error: ${data.errors.map((e) => e.message).join("; ")}`;
          break;
        }

        const productsConn = data?.data?.products;
        const edges = productsConn?.edges;
        if (Array.isArray(edges)) {
          allEdges.push(...edges);
        }

        hasNextPage = Boolean(productsConn?.pageInfo?.hasNextPage);
        cursor = productsConn?.pageInfo?.endCursor ?? null;
      }

      if (allEdges.length > 0) {
        const transformed = allEdges.map((e) => transformGraphQLProduct(e.node));
        const result: ShopifyProductsResponse = {
          success: true,
          count: transformed.length,
          source: "storefront_api",
          products: transformed,
        };
        return NextResponse.json(result);
      } else if (!storefrontError) {
        storefrontError = `Storefront API returned 0 products for ${domain}. Ensure products are published to the Headless / Storefront sales channel.`;
      }
    } catch (gqlErr) {
      const msg = gqlErr instanceof Error ? gqlErr.message : String(gqlErr);
      storefrontError = `Storefront API request failed for ${domain}: ${msg}`;
      console.warn("Storefront GraphQL query failed, attempting public JSON endpoint fallback:", gqlErr);
    }
  } else {
    storefrontError = "Storefront Access Token is not configured.";
  }

  // 2. Fallback to Shopify's public products.json endpoint (accessible without token)
  try {
    const publicUrl = `https://${domain}/products.json?limit=250`;
    const pubRes = await fetch(publicUrl, {
      headers: {
        Accept: "application/json",
      },
      ...fetchOptions,
    });

    if (pubRes.ok) {
      const pubData = await pubRes.json();
      if (Array.isArray(pubData?.products) && pubData.products.length > 0) {
        const transformed = pubData.products.map(transformRestProduct);
        const result: ShopifyProductsResponse = {
          success: true,
          count: transformed.length,
          source: "shopify_public",
          products: transformed,
          ...(storefrontError ? { error: storefrontError } : {}),
        };
        return NextResponse.json(result);
      }
    }
  } catch (pubErr) {
    console.warn("Shopify public products.json fetch failed, using local product catalog:", pubErr);
  }

  // 3. Fallback to existing static products catalog
  const fallbackResult: ShopifyProductsResponse = {
    success: true,
    count: JOY_PRODUCTS.length,
    source: "fallback",
    products: JOY_PRODUCTS,
    ...(storefrontError ? { error: storefrontError } : {}),
  };
  return NextResponse.json(fallbackResult);
}
