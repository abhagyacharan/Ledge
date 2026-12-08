import { z } from "zod";

/** Razorpay ids are short ASCII tokens such as `pay_29QQoUBi66xm2f` and `sub_00000000000001`. */
const razorpayId = (prefix: string) =>
  z
    .string()
    .trim()
    .regex(new RegExp(`^${prefix}_[A-Za-z0-9]{1,40}$`), "That doesn't look like a Razorpay id.");

export const billingPeriodSchema = z.enum(["monthly", "yearly"]);
export type BillingPeriod = z.infer<typeof billingPeriodSchema>;

export const startUpgradeSchema = z.object({ period: billingPeriodSchema.default("monthly") });

/** What Checkout's handler hands back after a successful payment. */
export const confirmUpgradeSchema = z.object({
  razorpay_payment_id: razorpayId("pay"),
  razorpay_subscription_id: razorpayId("sub"),
  razorpay_signature: z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{64}$/, "Bad signature."),
});

export const cancelPremiumSchema = z.object({});

export type ConfirmUpgradeInput = z.infer<typeof confirmUpgradeSchema>;
