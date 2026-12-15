const express = require("express");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanString(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function createContactRouter(pool) {
  const router = express.Router();

  router.post("/", async (request, response, next) => {
    const body = request.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response.status(400).json({ message: "Contact details must be an object." });
    }

    const name = cleanString(body.name, 120);
    const email = cleanString(body.email, 191);
    const phone = cleanString(body.phone, 32);
    const topic = cleanString(body.topic, 64) || "General Inquiry";
    const bookingId = cleanString(body.bookingId, 64);
    const subject = cleanString(body.subject, 191);
    const message = cleanString(body.message, 3000);

    if (!name || name.length < 2) {
      return response.status(400).json({ message: "Please enter your full name." });
    }
    if (!email || !emailPattern.test(email)) {
      return response.status(400).json({ message: "Please enter a valid email address." });
    }
    if (!subject || subject.length < 3) {
      return response.status(400).json({ message: "Please enter a subject for your message." });
    }
    if (!message || message.length < 10) {
      return response.status(400).json({ message: "Please enter at least 10 characters in your message." });
    }

    try {
      const [result] = await pool.execute(
        `INSERT INTO contact_messages (name, email, phone, topic, booking_id, subject, message)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [name, email, phone || null, topic, bookingId || null, subject, message],
      );

      return response.status(201).json({
        id: result.insertId,
        message: "Thank you for reaching out. Our support team will respond shortly.",
      });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createContactRouter;
