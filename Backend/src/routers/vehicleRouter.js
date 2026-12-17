const express = require("express");
const jwt = require("jsonwebtoken");
const createVehicleController = require("../controllers/vehicleController");

function requireAuthentication(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in before managing vehicles." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return response.status(401).json({ message: "Your session is invalid or expired. Sign in again." });
  }
}

function requireAdmin(request, response, next) {
  if (!["admin", "superadmin"].includes(request.auth?.role)) {
    return response.status(403).json({ message: "Administrator access is required to manage vehicles." });
  }
  return next();
}

function createVehicleRouter(pool) {
  const router = express.Router();
  const controller = createVehicleController(pool);
  router.get("/public/:id", controller.publicGet);
  router.get("/public", controller.publicList);
  router.use(requireAuthentication, requireAdmin);

  router.get("/", controller.list);
  router.get("/:id", controller.get);
  router.post("/", controller.create);
  router.post("/bulk", controller.createMany);
  router.put("/:id", controller.update);
  router.delete("/:id", controller.remove);

  return router;
}

module.exports = createVehicleRouter;
