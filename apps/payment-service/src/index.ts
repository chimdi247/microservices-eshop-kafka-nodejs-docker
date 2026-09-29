import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { clerkMiddleware } from "@hono/clerk-auth";
import sessionRoute from "./routes/session.route.js";
import { cors } from "hono/cors";
import { consumer, producer } from "./utils/kafka.js";
import { runKafkaSubscriptions } from "./utils/subscriptions.js";
import webhookRoute from "./routes/webhooks.route.js";

const app = new Hono();
const allowedOrigins = (
  process.env.ALLOWED_ORIGINS || "http://localhost:3002"
).split(",");

app.use("*", clerkMiddleware());
app.use("*", cors({ origin: allowedOrigins }));

app.get("/health", (c) => {
  return c.json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: Date.now(),
  });
});

app.route("/sessions", sessionRoute);
app.route("/webhooks", webhookRoute);

// app.post("/create-stripe-product", async (c) => {
//   const res = await stripe.products.create({
//     id: "123",
//     name: "Test Product",
//     default_price_data: {
//       currency: "usd",
//       unit_amount: 10 * 100,
//     },
//   });

//   return c.json(res);
// });

// app.get("/stripe-product-price", async (c) => {
//   const res = await stripe.prices.list({
//     product: "123",
//   });

//   return c.json(res);
// });

const start = async () => {
  try {
    Promise.all([await producer.connect(), await consumer.connect()]);
    await runKafkaSubscriptions();
    const port = Number(process.env.PORT) || 8002;
    serve(
      {
        fetch: app.fetch,
        port,
        hostname: "0.0.0.0",
      },
      () => {
        console.log(`Payment service is running on port ${port}`);
      }
    );
  } catch (error) {
    console.log(error);
    process.exit(1);
  }
};
start();
