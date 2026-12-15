const express = require("express");
const multer = require("multer");
const jwt = require("jsonwebtoken");
const createBookingController = require("../controllers/bookingController");

function attachOptionalCustomer(request, response, next) {
  const authorization = request.get("authorization") || "";
  if (!authorization) return next();

  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Your session is invalid. Sign in again." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return response.status(401).json({ message: "Your session is invalid or expired. Sign in again." });
  }
}

function createBookingRouter(pool) {
  const router = express.Router();
  const controller = createBookingController(pool);
  const parseBookingUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 3 },
    fileFilter(request, file, callback) {
      if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
        return callback(null, true);
      }
      return callback(new Error("Licence and profile uploads must be JPG, PNG, or WEBP images."));
    },
  }).fields([
    { name: "licenseFront", maxCount: 1 },
    { name: "licenseBack", maxCount: 1 },
    { name: "profilePhoto", maxCount: 1 },
  ]);
  const uploadBookingDocuments = (request, response, next) => {
    parseBookingUpload(request, response, (error) => {
      if (!error) return next();
      error.status = error instanceof multer.MulterError
        ? (error.code === "LIMIT_FILE_SIZE" || error.code === "LIMIT_FILE_COUNT" ? 413 : 400)
        : 400;
      return next(error);
    });
  };
  router.get("/mine", attachOptionalCustomer, controller.listMine);
  router.get("/:bookingId", controller.get);
  router.get("/availability/:vehicleId", controller.availability);
  router.post("/", attachOptionalCustomer, uploadBookingDocuments, controller.create);
  return router;
}

module.exports = createBookingRouter;
