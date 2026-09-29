import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string, {
  apiVersion: (process.env.STRIPE_API_VERSION || "2025-08-27.basil") as any,
});

export default stripe;
