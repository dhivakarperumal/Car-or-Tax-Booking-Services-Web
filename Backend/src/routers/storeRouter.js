const express = require("express");

function parseVehicle(row) {
  const data = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
  return { ...data, id: row.id, product_id: row.id };
}

function createStoreRouter(pool) {
  const router = express.Router();

  router.get("/products", async (request, response, next) => {
    try {
      const [rows] = await pool.query(
        "SELECT id, data, created_at, updated_at FROM vehicles ORDER BY created_at DESC",
      );
      const vehicles = rows.map((row) => {
        const vehicle = parseVehicle(row);
        const stock = Number(vehicle.available_quantity ?? vehicle.stock ?? 10);
        return {
          ...vehicle,
          product_id: row.id,
          total_stock: Number.isFinite(stock) ? stock : 10,
          stock: Number.isFinite(stock) ? stock : 10,
        };
      });
      response.json(vehicles);
    } catch (error) {
      next(error);
    }
  });

  router.get("/products/:id", async (request, response, next) => {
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

  const vehicleForItem = async (productId) => {
    const [rows] = await pool.execute(
      "SELECT id, data FROM vehicles WHERE id = ?",
      [productId],
    );
    return rows[0] ? parseVehicle(rows[0]) : null;
  };

  router.get("/cart/:userId", async (request, response, next) => {
    try {
      const [rows] = await pool.execute(
        "SELECT * FROM cart_items WHERE user_id = ? ORDER BY created_at DESC",
        [request.params.userId],
      );
      const items = await Promise.all(rows.map(async (row) => {
        const vehicle = await vehicleForItem(row.product_id);
        const images = Array.isArray(vehicle?.images) ? vehicle.images : [];
        const image = row.image || (typeof images[0] === "string" ? images[0] : images[0]?.url) || null;
        return {
          ...row,
          name: vehicle?.name || vehicle?.brand || "Vehicle",
          image,
          colorName: row.variant_color,
          size: row.variant_size,
          variants: vehicle?.variants || [],
        };
      }));
      response.json(items);
    } catch (error) {
      next(error);
    }
  });

  router.post("/cart", async (request, response, next) => {
    try {
      const body = request.body || {};
      if (!body.user_id || !body.product_id) {
        return response.status(400).json({ message: "User and vehicle are required." });
      }
      await pool.execute(
        `INSERT INTO cart_items
          (user_id, product_id, variant_color, variant_size, image, email, price, total_price, quantity)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE variant_size = VALUES(variant_size), image = VALUES(image),
          email = VALUES(email), price = VALUES(price), quantity = quantity + VALUES(quantity),
          total_price = VALUES(price) * quantity`,
        [
          body.user_id,
          body.product_id,
          body.variant_color || null,
          body.variant_size || null,
          body.image || null,
          body.email || null,
          Number(body.price) || 0,
          Number(body.total_price) || 0,
          Number(body.quantity) || 1,
        ],
      );
      response.status(201).json({ message: "Vehicle added to cart." });
    } catch (error) {
      next(error);
    }
  });

  router.put("/cart/:id", async (request, response, next) => {
    try {
      const quantity = Number(request.body?.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return response.status(400).json({ message: "Quantity must be at least 1." });
      }
      const price = Number(request.body?.price) || 0;
      await pool.execute(
        "UPDATE cart_items SET quantity = ?, price = ?, total_price = ? WHERE id = ?",
        [quantity, price, price * quantity, request.params.id],
      );
      response.json({ message: "Cart updated." });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/cart/clear/:userId", async (request, response, next) => {
    try {
      await pool.execute("DELETE FROM cart_items WHERE user_id = ?", [request.params.userId]);
      response.json({ message: "Cart cleared." });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/cart/:id", async (request, response, next) => {
    try {
      await pool.execute("DELETE FROM cart_items WHERE id = ?", [request.params.id]);
      response.json({ message: "Cart item removed." });
    } catch (error) {
      next(error);
    }
  });

  router.get("/wishlist/:userId", async (request, response, next) => {
    try {
      const [rows] = await pool.execute(
        "SELECT * FROM wishlist_items WHERE user_id = ? ORDER BY created_at DESC",
        [request.params.userId],
      );
      const items = await Promise.all(rows.map(async (row) => {
        const vehicle = await vehicleForItem(row.product_id);
        const images = Array.isArray(vehicle?.images) ? vehicle.images : [];
        const image = row.image || (typeof images[0] === "string" ? images[0] : images[0]?.url) || null;
        return {
          ...row,
          name: vehicle?.name || vehicle?.brand || "Vehicle",
          image,
          colorName: row.variant_color,
          size: row.variant_size,
          variants: vehicle?.variants || [],
        };
      }));
      response.json(items);
    } catch (error) {
      next(error);
    }
  });

  router.post("/wishlist", async (request, response, next) => {
    try {
      const body = request.body || {};
      if (!body.user_id || !body.product_id) {
        return response.status(400).json({ message: "User and vehicle are required." });
      }
      await pool.execute(
        `INSERT INTO wishlist_items
          (user_id, product_id, variant_color, variant_size, image, email, price, total_price)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE image = VALUES(image), price = VALUES(price), total_price = VALUES(total_price)`,
        [
          body.user_id,
          body.product_id,
          body.variant_color || null,
          body.variant_size || null,
          body.image || null,
          body.email || null,
          Number(body.price) || 0,
          Number(body.total_price) || 0,
        ],
      );
      response.status(201).json({ message: "Vehicle saved." });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/wishlist/:userId/:productId", async (request, response, next) => {
    try {
      await pool.execute(
        "DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?",
        [request.params.userId, request.params.productId],
      );
      response.json({ message: "Saved vehicle removed." });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = createStoreRouter;
