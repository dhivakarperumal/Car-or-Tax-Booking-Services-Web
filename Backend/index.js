const isPassenger = Boolean(process.env.PASSENGER_APP_ENV || process.env.PASSENGER_APP_ROOT);
const path = require("node:path");

if (typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile(path.resolve(__dirname, ".env"));
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
} else if (!isPassenger) {
  require("dotenv").config({ path: path.resolve(__dirname, ".env") });
}

const cors = require("cors");
const express = require("express");
const { createPool, initializeDatabase } = require("./src/modules/db");
const { runWithRequestContext } = require("./src/modules/auditContext");
const { createAuthService } = require("./src/modules/authService");
const { createAuthController } = require("./src/controllers/authController");
const createAuthRouter = require("./src/routers/authRouter");
const createUserRouter = require("./src/routers/userRouter");
const { createUploadRouter, uploadsDirectory } = require("./src/routers/uploadRouter");
const createVehicleRouter = require("./src/routers/vehicleRouter");
const createCategoryRouter = require("./src/routers/categoryRouter");
const createBannerRouter = require("./src/routers/bannerRouter");
const createVideoRouter = require("./src/routers/videoRouter");
const createBookingRouter = require("./src/routers/bookingRouter");
const createReviewRouter = require("./src/routers/reviewRouter");
const createContactRouter = require("./src/routers/contactRouter");
const createDriverRouter = require("./src/routers/driverRouter");
const createExpenseRouter = require("./src/routers/expenseRouter");
const createFundRouter = require("./src/routers/fundRouter");
const createDashboardRouter = require("./src/routers/dashboardRouter");
const createReportsRouter = require("./src/routers/reportsRouter");
const createProductRouter = require("./src/routers/productRouter");
const createCodeSettingsRouter = require("./src/routers/codeSettingsRouter");
const createReceiptSettingsRouter = require("./src/routers/receiptSettingsRouter");
const createGstSettingsRouter = require("./src/routers/gstSettingsRouter");
const createCouponRouter = require("./src/routers/couponRouter");
const createTagOfferRouter = require("./src/routers/tagOfferRouter");
const createOffersRouter = require("./src/routers/offersRouter");
const createSubscriptionPlanRouter = require("./src/routers/subscriptionPlanRouter");
const createGoldShopRouter = require("./src/routers/goldShopRouter");
const createSuperAdminPaymentRouter = require("./src/routers/superAdminPaymentRouter");
const createSuperAdminRevenueRouter = require("./src/routers/superAdminRevenueRouter");
const createSuperAdminDashboardRouter = require("./src/routers/superAdminDashboardRouter");
const createAdminSubscriptionRouter = require("./src/routers/adminSubscriptionRouter");

const port = Number(process.env.PORT || 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`Invalid PORT value: ${process.env.PORT}`);
}

const pool = createPool();
const app = express();
const authService = createAuthService(pool);
const authController = createAuthController(authService);

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use((request, response, next) => runWithRequestContext(request, next));
app.use("/uploads/bookings", (request, response) => response.sendStatus(404));
app.use("/uploads", express.static(uploadsDirectory, { dotfiles: "deny", index: false }));
app.get("/", (request, response) => {
  response.type("html").send("<!doctype html><html><body><p>Backend is running.</p></body></html>");
});
app.get("/api/health", async (request, response) => {
  try {
    await pool.query("SELECT 1");
    response.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Database health check failed:", error);
    response.status(503).json({ status: "error", database: "unavailable" });
  }
});
app.use("/api/auth", createAuthRouter(authController));
app.use("/api/users", createUserRouter(authService));
app.use("/api/auth/users", createUserRouter(authService));
app.use("/api/vehicles", createVehicleRouter(pool));
app.use("/api/bookings", createBookingRouter(pool));
app.use("/api/orders", createBookingRouter.createOrdersRouter(pool));
app.use("/api/reviews", createReviewRouter(pool));
app.use("/api/categories", createCategoryRouter(pool));
app.use("/api", createUploadRouter(authService));
app.use("/api/banners", createBannerRouter(pool));
app.use("/api/videos", createVideoRouter(pool));
app.use("/api/contact", createContactRouter(pool));
app.use("/api/drivers", createDriverRouter(pool));
app.use("/api/expenses", createExpenseRouter(pool));
app.use("/api/funds", createFundRouter(pool));
app.use("/api/dashboard", createDashboardRouter(pool));
app.use("/api/reports", createReportsRouter(pool));
app.use("/api/products", createProductRouter(pool));
app.use("/api/code-settings", createCodeSettingsRouter(pool));
app.use("/api/receipt-settings", createReceiptSettingsRouter(pool));
app.use("/api/gst-settings", createGstSettingsRouter(pool));
app.use("/api/coupons", createCouponRouter(pool));
app.use("/api/tag-offers", createTagOfferRouter(pool));
app.use("/api/offers", createOffersRouter(pool));
app.use("/api/super-admin/subscription-plans", createSubscriptionPlanRouter(pool));
app.use("/api/super-admin/gold-shops", createGoldShopRouter(pool));
app.use("/api/super-admin/payments", createSuperAdminPaymentRouter(pool));
app.use("/api/super-admin/revenue-reports", createSuperAdminRevenueRouter(pool));
app.use("/api/super-admin/dashboard", createSuperAdminDashboardRouter(pool));
app.use("/api/admin/subscription", createAdminSubscriptionRouter(pool));

app.use((error, request, response, next) => {
  console.error("Backend request failed:", error);
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500
    ? error.status
    : 500;
  response.status(status).json({ message: status === 500 ? "Internal server error." : error.message });
});

async function start() {
  try {
    await initializeDatabase(pool);

    app.listen(port, () => {
      console.log(`Backend listening on http://localhost:${port} (database connected)`);
    });
  } catch (error) {
    console.error("Could not initialize the configured MySQL database:", error);
    await pool.end();
    process.exitCode = 1;
  }
}

if (require.main === module || isPassenger) {
  start();
}

module.exports = { app, start };
