const express = require("express");
const jwt = require("jsonwebtoken");
const { generateRecordCode } = require("../modules/recordCodes");

function requireAuthentication(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in before managing videos." });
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
    return response.status(403).json({ message: "Administrator access is required to manage videos." });
  }
  return next();
}

function formatVideoId(id) {
  return `VID${String(id).padStart(3, "0")}`;
}

function isYouTubeVideo(value) {
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) return true;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const validHost = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"].includes(host);
    if (!validHost) return false;
    const videoId = host === "youtu.be"
      ? url.pathname.split("/").filter(Boolean)[0]
      : (url.searchParams.get("v") || url.pathname.split("/").filter(Boolean).slice(-1)[0]);
    return /^[A-Za-z0-9_-]{11}$/.test(videoId || "");
  } catch {
    return false;
  }
}

function normalizeVideo(value, userId) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: "Video details must be an object." };
  }

  const title = typeof value.title === "string" ? value.title.trim() : "";
  const videoId = typeof value.videoId === "string"
    ? value.videoId.trim()
    : (typeof value.video_id === "string" ? value.video_id.trim() : "");
  const type = value.type === undefined ? "youtube" : value.type;
  const thumbnail = typeof value.thumbnail === "string" ? value.thumbnail.trim() : "";
  const active = value.active === undefined ? true : value.active;

  if (!title || title.length > 191) return { error: "Video title is required and must be 191 characters or fewer." };
  if (type !== "youtube" && type !== "custom") return { error: "Video type must be youtube or custom." };
  if (!videoId || videoId.length > 2048) return { error: "Provide a valid video source." };
  if (type === "youtube" && !isYouTubeVideo(videoId)) {
    return { error: "Enter a valid YouTube video ID or URL." };
  }
  if (type === "custom" && (!videoId.startsWith("/uploads/videos/") || videoId.startsWith("//"))) {
    return { error: "Upload a video file before saving." };
  }
  if (thumbnail && (!thumbnail.startsWith("/uploads/") || thumbnail.startsWith("//") || thumbnail.length > 2048)) {
    return { error: "Upload a valid video thumbnail." };
  }
  if (typeof active !== "boolean") return { error: "Video status must be active or inactive." };

  return {
    video: {
      title,
      videoId,
      thumbnail: thumbnail || null,
      type,
      active,
      user_id: userId || null,
    },
  };
}

function mapVideo(row) {
  return {
    id: row.id,
    VideoId: row.VideoId || formatVideoId(row.id),
    title: row.title,
    videoId: row.video_id,
    thumbnail: row.thumbnail || "",
    type: row.type,
    active: Boolean(row.active),
    user_id: row.user_id || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function getAuthenticatedUserId(request) {
  const userId = request.auth?.user_id;
  return typeof userId === "string" && userId.trim() ? userId.trim() : null;
}

function createVideoRouter(pool) {
  const router = express.Router();

  router.get("/public", async (request, response, next) => {
    try {
      const [rows] = await pool.query(
        `SELECT id, VideoId, title, video_id, thumbnail, type, active, user_id, created_at, updated_at
         FROM videos WHERE active = 1 ORDER BY created_at DESC, id DESC LIMIT 6`,
      );
      return response.json(rows.map(mapVideo));
    } catch (error) {
      return next(error);
    }
  });

  router.use(requireAuthentication, requireAdmin);

  router.get("/", async (request, response, next) => {
    const ownerScoped = request.auth?.role === "admin";
    const userId = ownerScoped ? getAuthenticatedUserId(request) : null;
    if (ownerScoped && !userId) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    try {
      const [rows] = await pool.query(
        `SELECT id, VideoId, title, video_id, thumbnail, type, active, user_id, created_at, updated_at
         FROM videos
        ${ownerScoped ? "WHERE user_id = ?" : ""}
         ORDER BY created_at DESC, id DESC`,
        ownerScoped ? [userId] : [],
      );
      return response.json(rows.map(mapVideo));
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", async (request, response, next) => {
    const userId = getAuthenticatedUserId(request);
    if (!userId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    const { video, error } = normalizeVideo(request.body, userId);
    if (error) return response.status(400).json({ message: error });

    try {
      const VideoId = await generateRecordCode(pool, "video");
      const [result] = await pool.execute(
        "INSERT INTO videos (VideoId, title, video_id, thumbnail, type, active, user_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [VideoId, video.title, video.videoId, video.thumbnail, video.type, video.active, video.user_id],
      );
      return response.status(201).json({ id: result.insertId, VideoId, ...video });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/:id", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Enter a valid video ID." });
    const userId = getAuthenticatedUserId(request);
    if (!userId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    const { video, error } = normalizeVideo(request.body, userId);
    if (error) return response.status(400).json({ message: error });
    const ownerScoped = request.auth?.role === "admin";
    const ownerClause = ownerScoped ? " AND user_id = ?" : "";

    try {
      await pool.execute(
        `UPDATE videos
         SET title = ?, video_id = ?, thumbnail = ?, type = ?, active = ?, user_id = ?
         WHERE id = ?${ownerClause}`,
        [video.title, video.videoId, video.thumbnail, video.type, video.active, video.user_id, id, ...(ownerScoped ? [userId] : [])],
      );
      const [[existing]] = await pool.execute(
        `SELECT VideoId FROM videos WHERE id = ?${ownerClause}`,
        [id, ...(ownerScoped ? [userId] : [])],
      );
      if (!existing) return response.status(404).json({ message: "Video not found." });
      return response.json({ id, VideoId: existing.VideoId, ...video });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:id", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Enter a valid video ID." });
    const ownerScoped = request.auth?.role === "admin";
    const userId = ownerScoped ? getAuthenticatedUserId(request) : null;
    if (ownerScoped && !userId) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    try {
      const [result] = await pool.execute(
        `DELETE FROM videos WHERE id = ?${ownerScoped ? " AND user_id = ?" : ""}`,
        [id, ...(ownerScoped ? [userId] : [])],
      );
      if (result.affectedRows === 0) return response.status(404).json({ message: "Video not found." });
      return response.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createVideoRouter;
