import { useEffect, useState } from "react";
import { LoaderCircle, Play, Video } from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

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

function HomeVideoSection() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    api.get("/videos/public")
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error("The video API returned an invalid response.");
        if (active) setVideos(data);
      })
      .catch((error) => {
        console.error("Could not load home page videos:", error);
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  return (
    <section aria-labelledby="home-videos-heading" className="bg-[#101b36] py-16 text-white sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="mb-8 flex flex-col gap-3 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-400">From the road</p>
            <h2 id="home-videos-heading" className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Watch the DriveNow experience</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65 sm:text-base">A closer look at the cars, journeys, and service waiting for you.</p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/75"><Play size={13} className="fill-amber-400 text-amber-400" /> Drive stories</span>
        </div>

        {loading ? (
          <div role="status" className="flex min-h-48 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 text-sm font-medium text-white/65">
            <LoaderCircle size={18} className="animate-spin text-amber-400" /> Loading videos…
          </div>
        ) : loadError ? (
          <p role="status" className="rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-white/70">Videos are temporarily unavailable. Please check back soon.</p>
        ) : videos.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-5 text-center">
            <Video size={28} className="text-amber-400" />
            <p className="mt-3 font-semibold text-white">New drive stories are coming soon.</p>
            <p className="mt-1 text-sm text-white/55">Check back for a look at the fleet and life on the road.</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((video) => {
              const youtubeId = video.type === "youtube" ? getYoutubeId(video.videoId) : "";
              const thumbnail = video.thumbnail
                ? resolveMediaUrl(video.thumbnail)
                : youtubeId
                  ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
                  : "";

              return (
                <article key={video.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.06] shadow-lg shadow-black/10">
                  <div className="aspect-video overflow-hidden bg-black">
                    {youtubeId ? (
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}`}
                        title={video.title}
                        loading="lazy"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        className="h-full w-full border-0"
                      />
                    ) : video.type === "custom" ? (
                      <video
                        controls
                        preload="metadata"
                        poster={thumbnail || undefined}
                        className="h-full w-full object-contain"
                        aria-label={video.title}
                      >
                        <source src={resolveMediaUrl(video.videoId)} />
                        Your browser does not support embedded videos.
                      </video>
                    ) : (
                      <div className="flex h-full items-center justify-center text-white/40"><Video size={36} /></div>
                    )}
                  </div>
                  <div className="px-4 py-4 sm:px-5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">DriveNow video</p>
                    <h3 className="mt-1 truncate text-base font-bold text-white">{video.title}</h3>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default HomeVideoSection;
