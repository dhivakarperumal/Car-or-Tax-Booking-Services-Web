const express = require("express");
const jwt = require("jsonwebtoken");
const createExpenseController = require("../controllers/expenseController");

function requireAdminAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as an administrator to access expenses." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return response.status(401).json({ message: "Your session is invalid or expired. Sign in again." });
  }

  if (!["admin", "superadmin"].includes(request.auth?.role)) {
    return response.status(403).json({ message: "Administrator access is required." });
  }
  return next();
}

function createExpenseRouter(pool) {
  const router = express.Router();
  const controller = createExpenseController(pool);

  router.use(requireAdminAuth);

  router.get("/dashboard", controller.getDashboard);
  router.get("/reports", controller.getReports);
  router.get("/next-code", controller.getNextExpenseCode);

  router.get("/categories", controller.listCategories);
  router.post("/categories", controller.createCategory);
  router.put("/categories/:id", controller.updateCategory);
  router.delete("/categories/:id", controller.deleteCategory);
  router.post("/subcategories", controller.createSubcategory);
  router.delete("/subcategories/:id", controller.deleteSubcategory);

  router.get("/fuel", controller.listFuel);
  router.post("/fuel", controller.createFuel);
  router.delete("/fuel/:id", controller.deleteFuel);

  router.get("/maintenance", controller.listMaintenance);
  router.post("/maintenance", controller.createMaintenance);
  router.delete("/maintenance/:id", controller.deleteMaintenance);

  router.get("/driver-payments", controller.listDriverPayments);
  router.post("/driver-payments", controller.createDriverPayment);
  router.delete("/driver-payments/:id", controller.deleteDriverPayment);

  router.get("/vendors", controller.listVendors);
  router.post("/vendors", controller.createVendor);
  router.delete("/vendors/:id", controller.deleteVendor);

  router.get("/recurring", controller.listRecurring);
  router.post("/recurring", controller.createRecurring);
  router.post("/recurring/:id/generate", controller.generateFromRecurring);
  router.delete("/recurring/:id", controller.deleteRecurring);

  router.get("/", controller.listExpenses);
  router.get("/:id", controller.getExpenseById);
  router.post("/", controller.createExpense);
  router.post("/:id/approve", controller.approveExpense);
  router.post("/:id/transactions", controller.recordTransaction);
  router.delete("/:id", controller.deleteExpense);

  return router;
}

module.exports = createExpenseRouter;
