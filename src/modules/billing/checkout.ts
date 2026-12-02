/**
 * Razorpay Checkout in the browser (docs/specs/going-public.md §3). The script is added only when
 * someone presses Upgrade on Settings › Plan and billing, never on other pages.
 */

export const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

/** What Checkout's handler receives after a successful payment. */
export type CheckoutResponse = {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
};

export type CheckoutOptions = {
  key: string;
  subscription_id: string;
  name: string;
  description: string;
  prefill: { name: string; email: string };
  handler: (response: CheckoutResponse) => void;
  /** Not in the spec's verified list; Razorpay documents it for when the person closes Checkout. */
  modal?: { ondismiss?: () => void };
};

export type RazorpayConstructor = new (options: CheckoutOptions) => { open: () => void };

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

let loading: Promise<RazorpayConstructor> | null = null;

export function loadCheckout(): Promise<RazorpayConstructor> {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (loading) return loading;
  loading = new Promise<RazorpayConstructor>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) resolve(window.Razorpay);
      else reject(new Error("Checkout did not load."));
    };
    script.onerror = () => {
      script.remove();
      loading = null;
      reject(new Error("Checkout did not load."));
    };
    document.head.appendChild(script);
  });
  return loading;
}
