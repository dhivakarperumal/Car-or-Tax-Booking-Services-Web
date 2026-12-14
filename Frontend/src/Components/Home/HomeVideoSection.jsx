import { useCallback, useEffect, useRef, useState } from "react";
import { Film, Play, RefreshCw, Video } from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import PageContainer from "../CommenComponents/PageContainer";

function getYoutubeId(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.hostname === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] || "";
    if (url.searchParams.get("v")) return url.searchParams.get("v");
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] === "shorts" || parts[0] === "embed") return parts[1] || "";
    return "";
  } catch {
    return value.trim();
  }
}

function getGridClass(count) {
  if (count === 1) return "grid-cols-1 max-w-2xl";
  if (count === 2) return "grid-cols-1 md:grid-cols-2 max-w-5xl";
  return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
}

function HomeVideoSection() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [failedThumbnails, setFailedThumbnails] = useState({});
  const [playingId, setPlayingId] = useState(null);
  const mountedRef = useRef(true);

  const loadVideos = useCallback(async () => {
    try {
      const { data } = await api.get("/videos/public");
      if (!Array.isArray(data)) throw new Error("The video API returned an invalid response.");
      if (mountedRef.current) {
        setVideos(data);
        setFailedThumbnails({});
        setLoadError(false);
      }
    } catch (error) {
      console.error("Could not load home page videos:", error);
      if (mountedRef.current) setLoadError(true);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void loadVideos();
    return () => {
      mountedRef.current = false;
    };
  }, [loadVideos]);

  const handleRetry = () => {
    setLoading(true);
    setLoadError(false);
    void loadVideos();
  };

  const markThumbnailFailed = (id) => {
    setFailedThumbnails((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  return (
    <section
      aria-labelledby="home-videos-heading"
      className="border-t border-slate-200/70 bg-gradient-to-b from-slate-50 to-white py-16 sm:py-20"
    >
      <PageContainer>
        <div className="mb-10 flex flex-col gap-4 sm:mb-12 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-white px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-primary-dark shadow-xs">
              <Play size={12} className="fill-primary text-primary" aria-hidden="true" />
              From the road
            </p>
            <h2
              id="home-videos-heading"
              className="mt-4 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl"
            >
              Watch the DriveNow Experience
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              A closer look at the cars, road journeys, and service waiting for you.
            </p>
          </div>

          {!loading && videos.length > 0 && (
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-xs">
              <Film size={14} className="text-primary" aria-hidden="true" />
              {videos.length} {videos.length === 1 ? "video" : "videos"}
            </span>
          )}
        </div>

        {loading ? (
          <div
            role="status"
            aria-label="Loading drive stories"
            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs"
              >
                <div className="aspect-video animate-pulse bg-slate-200" />
                <div className="space-y-2.5 p-5">
                  <div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
                  <div className="h-5 w-3/4 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div
            role="status"
            className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center"
          >
            <p className="text-sm text-slate-600">
              Videos are temporarily unavailable. Please check back soon.
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition hover:border-primary/40 hover:bg-green-light hover:text-primary-dark"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : videos.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white px-5 text-center shadow-xs">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green-light text-primary">
              <Video size={24} aria-hidden="true" />
            </span>
            <p className="mt-4 font-bold text-heading">New drive stories are coming soon.</p>
            <p className="mt-1 text-sm text-slate-500">
              Check back for a look at the fleet and life on the road.
            </p>
          </div>
        ) : (
          <div className={`grid gap-6 ${getGridClass(videos.length)}`}>
            {videos.map((video) => {
              const youtubeId = video.type === "youtube" ? getYoutubeId(video.videoId) : "";
              const thumbnail = video.thumbnail
                ? resolveMediaUrl(video.thumbnail)
                : youtubeId
                  ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
                  : "";
              const showThumbnail = Boolean(thumbnail) && !failedThumbnails[video.id];
              const isPlaying = playingId === video.id;

              return (
                <article
                  key={video.id}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_6px_24px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)] motion-reduce:transform-none motion-reduce:transition-none"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
                    {isPlaying ? (
                      youtubeId ? (
                        <iframe
                          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&rel=0`}
                          title={video.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                          className="h-full w-full border-0 bg-black"
                        />
                      ) : video.type === "custom" ? (
                        <video
                          controls
                          autoPlay
                          playsInline
                          poster={thumbnail || undefined}
                          className="h-full w-full bg-black object-contain"
                          aria-label={video.title}
                        >
                          <source src={resolveMediaUrl(video.videoId)} />
                          Your browser does not support embedded videos.
                        </video>
                      ) : (
                        <div className="flex h-full items-center justify-center text-slate-400">
                          <Video size={36} aria-hidden="true" />
                        </div>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPlayingId(video.id)}
                        aria-label={`Play video: ${video.title}`}
                        className="relative block h-full w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        {showThumbnail ? (
                          <img
                            src={thumbnail}
                            alt={video.title}
                            loading="lazy"
                            onError={() => markThumbnailFailed(video.id)}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                          />
                        ) : video.type === "custom" && video.videoId ? (
                          <video
                            src={resolveMediaUrl(video.videoId)}
                            preload="metadata"
                            muted
                            playsInline
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200/80 text-slate-400">
                            <Video size={40} strokeWidth={1.3} aria-hidden="true" />
                          </div>
                        )}

                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-slate-950/40 via-slate-950/5 to-transparent"
                        />

                        <span className="absolute inset-0 flex items-center justify-center">
                          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-primary-dark shadow-lg backdrop-blur-md transition-all duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-white motion-reduce:transition-none">
                            <Play size={20} className="ml-0.5 fill-current" aria-hidden="true" />
                          </span>
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 p-5">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                        {video.type === "youtube" ? "YouTube story" : "Featured video"}
                      </p>
                      <h3 className="mt-1 truncate text-base font-extrabold tracking-tight text-heading sm:text-lg">
                        {video.title}
                      </h3>
                    </div>
                    {isPlaying ? (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-green-light px-3 py-1 text-[11px] font-bold text-primary-dark">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" aria-hidden="true" />
                        Playing
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPlayingId(video.id)}
                        className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-primary/40 hover:bg-green-light hover:text-primary-dark"
                      >
                        Play
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </PageContainer>
    </section>
  );
}

export default HomeVideoSection;
