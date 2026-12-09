import type { PaymentSession } from "@/shared/wallet-purchase";

type CheckoutReply = {
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type CheckoutOptions = {
  key: string;
  name: string;
  image: string;
  description: string;
  amount?: number;
  currency?: "INR";
  order_id?: string;
  subscription_id?: string;
  theme: { color: string };
  modal: { ondismiss: () => void };
  handler: (response: CheckoutReply) => void;
};
type RazorpayConstructor = new (options: CheckoutOptions) => { open(): void };
declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}
let scriptReady: Promise<RazorpayConstructor> | undefined;

export function loadCheckout() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!scriptReady)
    scriptReady = new Promise<RazorpayConstructor>((resolve, reject) => {
      const script = document.createElement("script");
      const failed = () => {
        window.clearTimeout(timeout);
        script.remove();
        scriptReady = undefined;
        reject(
          new Error(
            "Payment checkout could not load. Check your connection and try again.",
          ),
        );
      };
      const timeout = window.setTimeout(failed, 15000);
      script.async = true;
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onerror = failed;
      script.onload = () => {
        if (!window.Razorpay) return failed();
        window.clearTimeout(timeout);
        resolve(window.Razorpay);
      };
      document.head.append(script);
    });
  return scriptReady;
}

export function openPaymentSheet(
  Checkout: RazorpayConstructor,
  session: PaymentSession,
) {
  return new Promise<CheckoutReply | null>((resolve) => {
    const sheet = new Checkout({
      key: session.keyId,
      name: "TopRank AI",
      image: new URL("/brand/toprank-mark.png", window.location.origin).href,
      description: session.description,
      ...(session.kind === "plan"
        ? { subscription_id: session.providerId }
        : {
            order_id: session.providerId,
            amount: session.amountPaise,
            currency: "INR" as const,
          }),
      theme: { color: "#850d3b" },
      handler: resolve,
      modal: { ondismiss: () => resolve(null) },
    });
    sheet.open();
  });
}
