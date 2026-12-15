const express = require("express");

function parseVehicle(row) {
  const data = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
  return { ...data, id: row.id, product_id: row.id };
}

function createProductRouter(pool) {
  const router = express.Router();

  router.get("/", async (request, response, next) => {
    try {
      const [rows] = await pool.query(
        "SELECT id, data, created_at, updated_at FROM vehicles ORDER BY created_at DESC",
      );
      response.json(rows.map((row) => {
        const vehicle = parseVehicle(row);
        const stock = Number(vehicle.available_quantity ?? vehicle.stock ?? 10);
        return {
          ...vehicle,
          product_id: row.id,
          total_stock: Number.isFinite(stock) ? stock : 10,
          stock: Number.isFinite(stock) ? stock : 10,
        };
      }));
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", async (request, response, next) => {
    try {
      const [rows] = await pool.execute(
        "SELECT id, data, created_at, updated_at FROM vehicles WHERE id = ?",
        [request.params.id],
      );
      if (!rows[0]) return response.status(404).json({ message: "Vehicle not found." });
      const vehicle = parseVehicle(rows[0]);
      const stock = Number(vehicle.available_quantity ?? vehicle.stock ?? 10);
      response.json({
        ...vehicle,
        product_id: rows[0].id,
        total_stock: Number.isFinite(stock) ? stock : 10,
        stock: Number.isFinite(stock) ? stock : 10,
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = createProductRouter;
