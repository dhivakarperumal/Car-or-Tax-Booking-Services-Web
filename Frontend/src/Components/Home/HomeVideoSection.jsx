import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Film,
  Play,
  RefreshCw,
  Sparkles,
  Video,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import PageContainer from "../CommenComponents/PageContainer";

function getYoutubeId(value) {
  if (!value || typeof value !== "string") return "";
  const trimmed = value.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed);
    if (url.hostname === "youtu.be") {
      return url.pathname.split("/").filter(Boolean)[0] || "";
    }
    const vParam = url.searchParams.get("v");
    if (vParam) return vParam;
    const parts = url.pathname.split("/").filter(Boolean);
    if (["shorts", "embed", "live"].includes(parts[0])) {
      return parts[1] || "";
    }
    return "";
  } catch {
    return trimmed;
  }
}

function getVideoThumbnail(video) {
  if (video.thumbnail) return resolveMediaUrl(video.thumbnail);
  const ytId = video.type === "youtube" ? getYoutubeId(video.videoId) : "";
  return ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : "";
}

function HomeVideoSection() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [failedThumbnails, setFailedThumbnails] = useState({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const mountedRef = useRef(true);

  const loadVideos = useCallback(async () => {
    try {
      const { data } = await api.get("/videos/public");
      if (!Array.isArray(data)) {
        throw new Error("The video API returned an invalid response.");
      }
      if (mountedRef.current) {
        setVideos(data);
        setActiveIndex(0);
        setIsPlaying(false);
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
    api.get("/videos/public")
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The video API returned an invalid response.");
        }
        if (mountedRef.current) {
          setVideos(data);
          setActiveIndex(0);
          setIsPlaying(false);
          setFailedThumbnails({});
          setLoadError(false);
        }
      })
      .catch((error) => {
        console.error("Could not load home page videos:", error);
        if (mountedRef.current) setLoadError(true);
      })
      .finally(() => {
        if (mountedRef.current) setLoading(false);
      });

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleRetry = () => {
    setLoading(true);
    setLoadError(false);
    void loadVideos();
  };

  const markThumbnailFailed = (id) => {
    setFailedThumbnails((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const safeIndex = videos.length > 0 ? Math.min(activeIndex, videos.length - 1) : 0;
  const featuredVideo = videos[safeIndex] || null;
  const featuredYoutubeId =
    featuredVideo?.type === "youtube" ? getYoutubeId(featuredVideo.videoId) : "";
  const featuredThumbnail = featuredVideo ? getVideoThumbnail(featuredVideo) : "";
  const showFeaturedThumbnail =
    Boolean(featuredThumbnail) && featuredVideo && !failedThumbnails[featuredVideo.id];

  const selectVideo = (index, autoplay = true) => {
    setActiveIndex(index);
    setIsPlaying(autoplay);
  };

  const stepVideo = (delta) => {
    if (videos.length < 2) return;
    const nextIndex = (safeIndex + delta + videos.length) % videos.length;
    selectVideo(nextIndex, isPlaying);
  };

  return (
    <section
      aria-labelledby="home-videos-heading"
      className="relative overflow-hidden border-t border-[#E2E8E5] bg-gradient-to-b from-[#F8FAF9] via-white to-[#F8FAF9] py-16 sm:py-20"
    >
      {/* Subtle Ambient Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-12 h-72 w-72 rounded-full bg-[#0F766E]/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-12 h-72 w-72 rounded-full bg-[#D4A017]/[0.08] blur-3xl"
      />

      <PageContainer className="relative">
        {/* Section Header */}
        <div className="mb-10 flex flex-col gap-4 sm:mb-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#004D40]/15 bg-white px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#004D40] shadow-xs">
              <Clapperboard size={13} className="text-[#D4A017]" aria-hidden="true" />
              From the Road
            </p>
            <h2
              id="home-videos-heading"
              className="mt-3 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl"
            >
              Watch the{" "}
              <span className="text-[#004D40]">DriveNow Experience</span>
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#64748B] sm:text-base">
              Step inside our curated fleet, scenic road journeys, and chauffeur service standards
              before you hit the road.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!loading && videos.length > 0 && (
              <span className="inline-flex items-center gap-2 rounded-full border border-[#E2E8E5] bg-white px-4 py-2 text-xs font-bold text-[#002F28] shadow-xs">
                <Film size={14} className="text-[#004D40]" aria-hidden="true" />
                {videos.length} {videos.length === 1 ? "Featured Story" : "Featured Stories"}
              </span>
            )}
            <Link
              to="/vehicles"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8E5] bg-white px-4 py-2.5 text-xs font-bold text-[#002F28] shadow-xs transition hover:border-[#004D40]/35 hover:bg-[#F8FAF9]"
            >
              Explore Fleet
              <ArrowRight size={14} className="text-[#004D40]" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Loading Skeleton */}
        {loading ? (
          <div
            role="status"
            aria-label="Loading drive stories"
            className="grid gap-6 lg:grid-cols-12"
          >
            <div className="overflow-hidden rounded-[28px] bg-[#002F28]/90 lg:col-span-8">
              <div className="aspect-video animate-pulse bg-white/10" />
              <div className="flex items-center justify-between p-6">
                <div className="h-5 w-1/2 animate-pulse rounded bg-white/15" />
                <div className="h-9 w-28 animate-pulse rounded-xl bg-white/15" />
              </div>
            </div>
            <div className="space-y-3 rounded-[28px] border border-[#E2E8E5] bg-white p-5 lg:col-span-4">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="flex gap-3 rounded-2xl bg-slate-50 p-2.5">
                  <div className="h-16 w-28 shrink-0 animate-pulse rounded-xl bg-slate-200" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="h-3 w-16 animate-pulse rounded bg-slate-200" />
                    <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : loadError ? (
          <div
            role="status"
            className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-[#E2E8E5] bg-white p-6 shadow-xs sm:flex-row sm:items-center"
          >
            <div>
              <p className="font-bold text-heading">Videos are temporarily unavailable</p>
              <p className="mt-1 text-sm text-[#64748B]">
                Please check your connection and try loading our road stories again.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#002F28]"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : videos.length === 0 ? (
          <div className="relative overflow-hidden rounded-[28px] border border-[#004D40]/20 bg-gradient-to-br from-[#002F28] via-[#004D40] to-[#0F766E] p-8 text-white shadow-[0_24px_60px_rgba(0,47,40,0.18)] sm:p-12">
            <img
              src="/images/pagehead.png"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-20"
            />
            <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#F5C45E]/40 bg-[#D4A017]/20 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  <Sparkles size={12} aria-hidden="true" />
                  DriveNow Cinema
                </span>
                <h3 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  New Fleet Tours &amp; Road Stories Coming Soon
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-emerald-100/85">
                  We are curating walkaround reels, interior highlights, and coastal trip diaries
                  for our top-rated cars. Explore our live fleet while new reels roll out.
                </p>
              </div>
              <Link
                to="/vehicles"
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#D4A017] px-6 py-3.5 text-sm font-extrabold text-[#002F28] shadow-lg transition hover:-translate-y-0.5 hover:bg-[#F5C45E]"
              >
                Browse Available Cars
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          /* Active Cinema Showcase */
          <div
            className={`grid items-stretch gap-6 ${
              videos.length > 1 ? "lg:grid-cols-12" : "mx-auto max-w-5xl grid-cols-1"
            }`}
          >
            {/* Main Cinema Stage */}
            <article
              className={`flex flex-col overflow-hidden rounded-[28px] border border-[#004D40]/20 bg-[#071915] text-white shadow-[0_28px_65px_rgba(0,47,40,0.2)] ${
                videos.length > 1 ? "lg:col-span-8" : ""
              }`}
            >
              <div className="relative aspect-video w-full overflow-hidden bg-black">
                {isPlaying && featuredVideo ? (
                  featuredYoutubeId ? (
                    <iframe
                      key={featuredVideo.id}
                      src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                        featuredYoutubeId,
                      )}?autoplay=1&rel=0`}
                      title={featuredVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="h-full w-full border-0 bg-black"
                    />
                  ) : featuredVideo.type === "custom" ? (
                    <video
                      key={featuredVideo.id}
                      controls
                      autoPlay
                      playsInline
                      poster={featuredThumbnail || undefined}
                      className="h-full w-full bg-black object-contain"
                      aria-label={featuredVideo.title}
                    >
                      <source src={resolveMediaUrl(featuredVideo.videoId)} />
                      Your browser does not support embedded videos.
                    </video>
                  ) : (
                    <div className="flex h-full items-center justify-center text-slate-400">
                      <Video size={40} aria-hidden="true" />
                    </div>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsPlaying(true)}
                    aria-label={`Play video: ${featuredVideo?.title || "Featured video"}`}
                    className="group relative block h-full w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C45E]"
                  >
                    {showFeaturedThumbnail ? (
                      <img
                        src={featuredThumbnail}
                        alt={featuredVideo.title}
                        onError={() => markThumbnailFailed(featuredVideo.id)}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    ) : featuredVideo?.type === "custom" && featuredVideo.videoId ? (
                      <video
                        src={resolveMediaUrl(featuredVideo.videoId)}
                        preload="metadata"
                        muted
                        playsInline
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#002F28] to-[#004D40] text-emerald-200/60">
                        <Video size={52} strokeWidth={1.3} aria-hidden="true" />
                      </div>
                    )}

                    {/* Cinematic Vignette */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#071915] via-[#071915]/30 to-black/25"
                    />

                    {/* Top Tag Pill */}
                    <div className="absolute left-5 right-5 top-5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5C45E]/40 bg-[#002F28]/80 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E] backdrop-blur-md">
                        <Sparkles size={12} aria-hidden="true" />
                        {featuredVideo?.type === "youtube" ? "YouTube Showcase" : "Fleet Feature"}
                      </span>
                      {videos.length > 1 && (
                        <span className="rounded-full bg-black/50 px-3 py-1 text-xs font-bold text-white/90 backdrop-blur-md">
                          {safeIndex + 1} / {videos.length}
                        </span>
                      )}
                    </div>

                    {/* Center Play Trigger */}
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="relative flex h-18 w-18 items-center justify-center rounded-full border border-[#F5C45E]/50 bg-[#D4A017] text-[#002F28] shadow-[0_12px_35px_rgba(212,160,23,0.45)] transition-all duration-300 group-hover:scale-110 group-hover:bg-[#F5C45E]">
                        <Play size={26} className="ml-1 fill-current" aria-hidden="true" />
                      </span>
                    </span>

                    {/* Bottom Stage Caption */}
                    <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                          Click to Play Story
                        </p>
                        <h3 className="mt-1 truncate text-lg font-extrabold text-white sm:text-2xl">
                          {featuredVideo?.title}
                        </h3>
                      </div>
                    </div>
                  </button>
                )}
              </div>

              {/* Theater Control Footer */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 bg-[#002F28]/90 px-5 py-4 sm:px-6">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    {isPlaying ? "Now Playing" : "Ready to Watch"} ·{" "}
                    {featuredVideo?.type === "youtube" ? "YouTube Reel" : "DriveNow Video"}
                  </p>
                  <h3 className="mt-0.5 truncate text-base font-extrabold text-white sm:text-lg">
                    {featuredVideo?.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  {!isPlaying && (
                    <button
                      type="button"
                      onClick={() => setIsPlaying(true)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2 text-xs font-extrabold text-[#002F28] transition hover:bg-[#F5C45E]"
                    >
                      <Play size={13} className="fill-current" aria-hidden="true" />
                      Play Now
                    </button>
                  )}

                  {videos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => stepVideo(-1)}
                        aria-label="Previous video"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
                      >
                        <ChevronLeft size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepVideo(1)}
                        aria-label="Next video"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
                      >
                        <ChevronRight size={16} aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>

            {/* Right Story Queue Rail (shown when 2+ videos) */}
            {videos.length > 1 && (
              <aside
                aria-label="Video playlist"
                className="flex flex-col justify-between overflow-hidden rounded-[28px] border border-[#E2E8E5] bg-white p-4 shadow-sm sm:p-5 lg:col-span-4"
              >
                <div>
                  <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                        Story Queue
                      </p>
                      <h3 className="text-base font-extrabold text-heading">
                        Up Next in Showcase
                      </h3>
                    </div>
                    <span className="rounded-full bg-[#F8FAF9] px-2.5 py-1 text-xs font-bold text-[#004D40]">
                      {videos.length} Clips
                    </span>
                  </div>

                  <div className="max-h-[375px] space-y-2.5 overflow-y-auto pr-1">
                    {videos.map((video, index) => {
                      const thumb = getVideoThumbnail(video);
                      const showThumb = Boolean(thumb) && !failedThumbnails[video.id];
                      const isSelected = index === safeIndex;

                      return (
                        <button
                          key={video.id}
                          type="button"
                          onClick={() => selectVideo(index, true)}
                          className={`group flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-all ${
                            isSelected
                              ? "border-[#004D40] bg-emerald-50/60 shadow-xs"
                              : "border-[#E2E8E5] bg-white hover:border-[#008577]/45 hover:bg-[#F8FAF9]"
                          }`}
                        >
                          <div className="relative h-16 w-26 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                            {showThumb ? (
                              <img
                                src={thumb}
                                alt={video.title}
                                loading="lazy"
                                onError={() => markThumbnailFailed(video.id)}
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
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
                              <div className="flex h-full w-full items-center justify-center text-slate-400">
                                <Video size={18} aria-hidden="true" />
                              </div>
                            )}

                            <span
                              className={`absolute inset-0 flex items-center justify-center transition ${
                                isSelected ? "bg-[#002F28]/45" : "bg-black/25 group-hover:bg-black/40"
                              }`}
                            >
                              <span
                                className={`flex h-7 w-7 items-center justify-center rounded-full shadow-sm ${
                                  isSelected
                                    ? "bg-[#D4A017] text-[#002F28]"
                                    : "bg-white/90 text-[#004D40]"
                                }`}
                              >
                                <Play size={11} className="ml-0.5 fill-current" aria-hidden="true" />
                              </span>
                            </span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-black tracking-wider text-[#0F766E]">
                                {String(index + 1).padStart(2, "0")}
                              </span>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                {video.type === "youtube" ? "YouTube" : "Reel"}
                              </span>
                            </div>
                            <p
                              className={`mt-1 line-clamp-2 text-xs font-extrabold leading-snug sm:text-sm ${
                                isSelected ? "text-[#004D40]" : "text-heading"
                              }`}
                            >
                              {video.title}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Link
                  to="/booking"
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#004D40] px-4 py-3 text-xs font-extrabold text-white transition hover:bg-[#002F28]"
                >
                  Reserve Your Ride Now
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </aside>
            )}
          </div>
        )}
      </PageContainer>
    </section>
  );
}

export default HomeVideoSection;
