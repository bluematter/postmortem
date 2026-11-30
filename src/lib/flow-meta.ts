import type { FlowKey } from "@/db/schema";

export type FlowMeta = {
  title: string;
  icon: string;
  trigger: string;
  source: string;
  summary: string;
  exit: string[];
  tags: string[];
  wired: boolean;
};

export const FLOW_ORDER: FlowKey[] = ["welcome", "abandoned_cart", "browse_abandon", "post_purchase", "winback"];

export const FLOW_META: Record<FlowKey, FlowMeta> = {
  welcome: {
    title: "Welcome",
    icon: "sparkle",
    trigger: "Subscriber confirms opt-in",
    source: "Fires when someone replies Y to the confirmation text",
    summary: "First text after double opt-in",
    exit: ["Subscriber is still subscribed"],
    tags: ["first_name"],
    wired: true,
  },
  abandoned_cart: {
    title: "Abandoned cart",
    icon: "cart",
    trigger: "Checkout started",
    source: "Shopify webhook checkouts/create",
    summary: "Checkout started, no order",
    exit: ["Checkout still not completed", "Exit the moment the order comes in"],
    tags: ["first_name", "cart_url"],
    wired: true,
  },
  browse_abandon: {
    title: "Browse abandon",
    icon: "eye",
    trigger: "Product viewed, nothing added",
    source: "Needs storefront view events. Not wired in v0.1",
    summary: "Viewed a product, left without a cart",
    exit: ["No cart or order since the view"],
    tags: ["first_name"],
    wired: false,
  },
  post_purchase: {
    title: "Post-purchase",
    icon: "box",
    trigger: "Order placed",
    source: "Shopify webhook orders/create",
    summary: "Thank you and reorder nudge",
    exit: ["Subscriber is still subscribed"],
    tags: ["first_name"],
    wired: true,
  },
  winback: {
    title: "Winback",
    icon: "rewind",
    trigger: "No order for a while",
    source: "Checked on every scheduler run against last order date",
    summary: "Lapsed customers, one nudge per lapse",
    exit: ["No order since the trigger", "Not sent a winback since their last order"],
    tags: ["first_name"],
    wired: true,
  },
};

export function fmtDelay(min: number) {
  if (min === 0) return "Immediately";
  if (min % 1440 === 0) return `${min / 1440} day${min === 1440 ? "" : "s"}`;
  if (min % 60 === 0) return `${min / 60} hour${min === 60 ? "" : "s"}`;
  return `${min} minutes`;
}
