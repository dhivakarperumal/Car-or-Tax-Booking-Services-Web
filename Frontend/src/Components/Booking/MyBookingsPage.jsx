import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Briefcase, CalendarDays, CarFront, LoaderCircle, MapPin, Printer, Route, UsersRound } from "lucide-react";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";

const money = (amount) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(Number(amount) || 0);

function getSavedBookingAccess() {
  try {
    const savedAccess = JSON.parse(localStorage.getItem("bookingAccess") || "[]");
    if (!Array.isArray(savedAccess)) throw new Error("Saved booking access is not a list.");
    return { savedAccess, error: "" };
  } catch (storageError) {
    console.error("Could not read saved booking access:", storageError);
    return {
      savedAccess: [],
      error: "Saved booking access on this browser is invalid. You can still book another vehicle.",
    };
  }
}

function MyBookingsPage() {
  const { user } = useAuth();
  const currentUserId = user?.user_id == null ? "" : String(user.user_id);
  const [storedAccess] = useState(getSavedBookingAccess);
  const { savedAccess } = storedAccess;
  const [bookings, setBookings] = useState([]);
  const [accountBookings, setAccountBookings] = useState([]);
  const [loadedAccountUserId, setLoadedAccountUserId] = useState(null);
  const [loading, setLoading] = useState(savedAccess.length > 0);
  const [error, setError] = useState(storedAccess.error);
  const [accountError, setAccountError] = useState("");

  useEffect(() => {
    let active = true;
    if (user) {
      api.get("/bookings/mine")
        .then(({ data }) => {
          if (!active) return;
          setAccountBookings(Array.isArray(data) ? data : []);
          setAccountError("");
          setLoadedAccountUserId(currentUserId);
        })
        .catch((requestError) => {
          console.error("Could not load your account bookings:", requestError);
          if (active) {
            setAccountError(requestError.response?.data?.message || "We couldn't load your bookings. Please try again.");
            setLoadedAccountUserId(currentUserId);
          }
        });
      return () => { active = false; };
    }

    if (storedAccess.error || savedAccess.length === 0) {
      return () => { active = false; };
    }

    Promise.allSettled(savedAccess.map(({ bookingId, accessToken }) => (
      api.get(`/bookings/${encodeURIComponent(bookingId)}`, {
        headers: { "x-booking-access-token": accessToken },
      })
    )))
      .then((results) => {
        if (!active) return;
        const loaded = results
          .filter((result) => result.status === "fulfilled")
          .map((result) => result.value.data)
          .sort((first, second) => Date.parse(second.pickupAt) - Date.parse(first.pickupAt));
        setBookings(loaded);
        if (loaded.length === 0) setError("We couldn't retrieve your saved bookings. Please check your connection and try again.");
      })
      .catch((requestError) => {
        console.error("Could not load saved bookings:", requestError);
        if (active) setError("We couldn't load your bookings. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [currentUserId, savedAccess, storedAccess.error, user]);

  const accountIsCurrent = user && loadedAccountUserId === currentUserId;
  const visibleBookings = user
    ? accountIsCurrent ? accountBookings : []
    : bookings;
  const visibleError = user
    ? accountIsCurrent ? accountError : ""
    : error;
  const visibleLoading = user
    ? !accountIsCurrent
    : loading;

  return (
    <main className="min-h-screen bg-[#f7f8fb] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-[#101b36]"><ArrowLeft size={16} /> Back to vehicles</Link>
        <div className="mt-7">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-600">Your DriveNow trips</p>
          <h1 className="mt-2 text-3xl font-black text-[#101b36]">My bookings</h1>
          <p className="mt-2 text-sm text-slate-500">Bookings saved on this browser are listed here.</p>
        </div>

        {visibleLoading && <div role="status" className="mt-8 flex items-center justify-center gap-2 rounded-2xl bg-white p-12 text-sm font-semibold text-slate-500 shadow-sm"><LoaderCircle size={18} className="animate-spin text-amber-500" />Loading your bookings…</div>}
        {!visibleLoading && visibleError && <div role="alert" className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{visibleError}</div>}
        {!visibleLoading && !visibleError && visibleBookings.length === 0 && <div className="mt-8 rounded-2xl border border-slate-100 bg-white p-10 text-center shadow-sm"><CarFront size={36} className="mx-auto text-slate-300" /><h2 className="mt-4 font-bold text-[#101b36]">No bookings yet</h2><p className="mt-2 text-sm text-slate-500">Choose a car and reserve your next trip.</p><Link to="/" className="mt-5 inline-flex rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-[#101b36]">Browse vehicles</Link></div>}

        {!visibleLoading && visibleBookings.length > 0 && <div className="mt-8 space-y-4">{visibleBookings.map((booking) => (
          <article key={booking.bookingId} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div><p className="text-xs font-bold uppercase tracking-wider text-amber-600">{booking.bookingCode || booking.bookingId}</p><h2 className="mt-1 text-lg font-black text-[#101b36]">{booking.vehicle?.name || "Booked vehicle"}</h2><p className="mt-1 text-xs font-medium text-slate-500">Confirmed · Pay at pickup</p></div>
              <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end"><span className="text-lg font-black text-[#101b36]">{money(booking.pricing?.total)}</span><button type="button" onClick={() => window.print()} className="no-print inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"><Printer size={15} /> Print</button></div>
            </div>
            <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <p className="flex items-start gap-2 text-sm text-slate-600"><MapPin size={16} className="mt-0.5 shrink-0 text-amber-600" /><span>{booking.pickupLocation} → {booking.dropLocation}</span></p>
              <p className="flex items-start gap-2 text-sm text-slate-600"><CalendarDays size={16} className="mt-0.5 shrink-0 text-amber-600" /><span>{new Date(booking.pickupAt).toLocaleString()} – {new Date(booking.returnAt).toLocaleString()}</span></p>
              {(booking.travelDistance || booking.passengers !== undefined || booking.luggage !== undefined) && (
                <div className="flex flex-wrap gap-3 text-xs font-semibold text-slate-600 sm:col-span-2">
                  {booking.travelDistance && <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1"><Route size={13} className="text-amber-600" />{booking.travelDistance} km</span>}
                  {booking.passengers !== undefined && <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1"><UsersRound size={13} className="text-amber-600" />{booking.passengers} passenger{Number(booking.passengers) === 1 ? "" : "s"}</span>}
                  {booking.luggage !== undefined && <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1"><Briefcase size={13} className="text-amber-600" />{booking.luggage} luggage</span>}
                </div>
              )}
            </div>
          </article>
        ))}</div>}
      </div>
    </main>
  );
}

export default MyBookingsPage;
