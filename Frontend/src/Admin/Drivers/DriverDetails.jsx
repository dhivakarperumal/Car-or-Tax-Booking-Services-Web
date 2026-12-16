import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  CalendarDays,
  CarFront,
  ExternalLink,
  FileCheck2,
  Landmark,
  LoaderCircle,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  Star,
  User,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

const AVAILABILITY_STYLES = {
  Available: "bg-emerald-50 text-[#004D40] border-emerald-200",
  "On Trip": "bg-amber-50 text-amber-800 border-amber-200",
  Busy: "bg-amber-50 text-amber-800 border-amber-200",
  "Off Duty": "bg-slate-100 text-slate-600 border-slate-200",
  "On Leave": "bg-slate-100 text-slate-600 border-slate-200",
};

const VERIFICATION_STYLES = {
  Verified: "bg-[#F5C45E] text-[#002F28]",
  Pending: "bg-amber-400/20 text-amber-200",
  Rejected: "bg-rose-500/20 text-rose-100",
};

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function DetailRow({ label, value, mono = false }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-[#F8FAF9] px-3.5 py-2.5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p
        className={`mt-1 break-words text-sm font-bold text-slate-800 ${
          mono ? "font-mono tracking-tight" : ""
        }`}
      >
        {value === undefined || value === null || value === "" ? "—" : value}
      </p>
    </div>
  );
}

function DriverDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [driver, setDriver] = useState(null);
  const [driverTrips, setDriverTrips] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    Promise.all([
      api.get(`/drivers/${encodeURIComponent(id)}`),
      api.get("/orders", { params: { status: "All" } }).catch(() => ({ data: [] })),
    ])
      .then(([driverRes, ordersRes]) => {
        if (!active) return;
        const data = driverRes.data;
        setDriver(data);

        const orders = Array.isArray(ordersRes.data) ? ordersRes.data : [];
        const needleName = (data?.name || "").trim().toLowerCase();
        setDriverTrips(
          orders.filter(
            (item) =>
              (data?.id && Number(item.driver_id) === Number(data.id)) ||
              (needleName && item.driver_name?.trim().toLowerCase() === needleName),
          ),
        );
      })
      .catch((error) => {
        console.error("Failed to fetch driver details:", error);
        if (active) {
          toast.error(error.response?.data?.message || "Could not load driver details.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const profile = driver?.profileData || {};
  const personal = profile.personal || {};
  const contact = profile.contact || {};
  const license = profile.license || {};
  const address = profile.address || {};
  const employment = profile.employment || {};
  const docs = profile.documents || {};
  const bank = profile.bank || {};
  const availabilitySection = profile.availabilitySection || {};

  const uploadedDocuments = useMemo(() => {
    const lic = driver?.profileData?.license || {};
    const d = driver?.profileData?.documents || {};
    return [
      { label: "Driving Licence (Front)", url: lic.licenseFrontUrl },
      { label: "Driving Licence (Back)", url: lic.licenseBackUrl },
      { label: "Aadhaar Card (Front)", url: d.aadhaarFrontUrl },
      { label: "Aadhaar Card (Back)", url: d.aadhaarBackUrl },
      { label: "PAN Card", url: d.panCardUrl },
      { label: "Police Verification", url: d.policeVerificationUrl },
      { label: "Address Proof", url: d.addressProofUrl },
      { label: "Medical Fitness Certificate", url: d.medicalFitnessUrl },
    ].filter((item) => Boolean(item.url));
  }, [driver]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-36">
        <LoaderCircle size={32} className="animate-spin text-[#004D40]" />
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Loading chauffeur profile…
        </p>
      </div>
    );
  }

  if (!driver) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#E2E8E5] bg-white p-14 text-center shadow-xs">
        <User size={40} className="mx-auto text-slate-300" />
        <p className="mt-4 text-lg font-extrabold text-slate-800">Driver not found</p>
        <p className="mt-1 text-xs text-slate-500">
          The requested chauffeur record does not exist or may have been removed.
        </p>
        <Link
          to="/admin/drivers"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-4 py-2.5 text-xs font-bold text-white"
        >
          <ArrowLeft size={14} />
          Back to Drivers &amp; Employees
        </Link>
      </div>
    );
  }

  const portraitUrl = driver.portrait || personal.profilePhoto;
  const verifyLabel =
    driver.verificationStatus ||
    availabilitySection.verificationStatus ||
    (driver.licenseVerified ? "Verified" : "Pending");
  const languagesList = Array.isArray(driver.languages)
    ? driver.languages
    : typeof availabilitySection.languages === "string"
      ? availabilitySection.languages
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      : [];
  const expertiseList = Array.isArray(driver.vehicleExpertise) ? driver.vehicleExpertise : [];

  return (
    <div className="mx-auto max-w-[1480px] space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Dark-Emerald Chauffeur Header Banner */}
      <header className="flex flex-col justify-between gap-5 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm lg:flex-row lg:items-center">
        <div className="flex items-start gap-4">
          <Link
            to="/admin/drivers"
            className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/20"
            aria-label="Back to drivers"
            title="Back to Drivers"
          >
            <ArrowLeft size={18} />
          </Link>

          {portraitUrl ? (
            <img
              src={resolveMediaUrl(portraitUrl)}
              alt={driver.name}
              className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white/30 object-cover object-top shadow-md"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-xl font-black text-[#F5C45E]">
              {driver.name?.charAt(0) || "D"}
            </div>
          )}

          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
              Chauffeur Profile · {driver.driverCode || `DRV-${driver.id}`}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-black tracking-tight text-white">{driver.name}</h1>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-extrabold shadow-xs ${
                  AVAILABILITY_STYLES[driver.availability] || AVAILABILITY_STYLES.Available
                }`}
              >
                {driver.availability || "Available"}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ${
                  VERIFICATION_STYLES[verifyLabel] || VERIFICATION_STYLES.Pending
                }`}
              >
                <BadgeCheck size={12} />
                KYC {verifyLabel}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-emerald-100/85">
              <span className="font-semibold text-white/95">
                {driver.designation || "Professional Chauffeur"}
              </span>
              <span className="inline-flex items-center gap-1 text-[#F5C45E] font-bold">
                <Star size={12} className="fill-[#F5C45E]" />
                {Number(driver.rating || 4.8).toFixed(1)} · {driver.experienceYears || 1} Yrs Exp
              </span>
              {driver.city && (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={13} className="text-[#F5C45E]" />
                  {driver.city}
                </span>
              )}
              {(driver.phone || contact.mobileNumber) && (
                <span className="inline-flex items-center gap-1">
                  <Phone size={12} className="text-[#F5C45E]" />
                  {driver.phone || contact.mobileNumber}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/admin/drivers"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <ArrowLeft size={14} />
            All Drivers
          </Link>
          <button
            type="button"
            onClick={() => navigate(`/admin/drivers/add/${driver.id}`)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Pencil size={14} />
            Edit Driver
          </button>
        </div>
      </header>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 8 Columns: Personal, Contact, Address & Licence/KYC */}
        <div className="space-y-6 lg:col-span-8">
          {/* Personal & Contact */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <User size={14} className="text-[#004D40]" />
              Personal &amp; Contact Information
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <DetailRow label="Full Name" value={personal.fullName || driver.name} />
              <DetailRow label="Date of Birth" value={formatDate(personal.dateOfBirth)} />
              <DetailRow label="Gender" value={personal.gender} />
              <DetailRow label="Blood Group" value={personal.bloodGroup} />
              <DetailRow label="Marital Status" value={personal.maritalStatus} />
              <DetailRow label="Nationality" value={personal.nationality} />
              <DetailRow label="Mobile Number" value={contact.mobileNumber || driver.phone} mono />
              <DetailRow label="Alternate Mobile" value={contact.alternateMobileNumber} mono />
              <DetailRow label="Email Address" value={contact.email} />
              <DetailRow label="Emergency Contact" value={contact.emergencyContactName} />
              <DetailRow label="Emergency Phone" value={contact.emergencyContactNumber} mono />
              <DetailRow label="Relationship" value={contact.relationship} />
            </div>
          </section>

          {/* Address Details */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <MapPin size={14} className="text-[#004D40]" />
              Residential Address
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <DetailRow label="Address Line 1" value={address.addressLine1} />
              <DetailRow label="Address Line 2" value={address.addressLine2} />
              <DetailRow label="City" value={address.city || driver.city} />
              <DetailRow label="District" value={address.district} />
              <DetailRow label="State" value={address.state} />
              <DetailRow label="PIN Code" value={address.pincode} mono />
            </div>
          </section>

          {/* Driving Licence & KYC */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <ShieldCheck size={14} className="text-[#004D40]" />
              Driving Licence &amp; KYC Documents
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <DetailRow
                label="Licence Number"
                value={license.licenseNumber || driver.licenseNumber}
                mono
              />
              <DetailRow label="Licence Type" value={license.licenseType} />
              <DetailRow label="Issuing Authority" value={license.issuingAuthority} />
              <DetailRow label="Licence Issue Date" value={formatDate(license.issueDate)} />
              <DetailRow label="Licence Expiry Date" value={formatDate(license.expiryDate)} />
              <DetailRow
                label="Driving Experience"
                value={`${license.drivingExperience || driver.experienceYears || 1} Years`}
              />
              <DetailRow label="Aadhaar Number" value={docs.aadhaarNumber} mono />
              <DetailRow label="PAN Number" value={docs.panNumber} mono />
              <DetailRow label="Verification Status" value={verifyLabel} />
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Uploaded KYC Files ({uploadedDocuments.length})
              </p>
              {uploadedDocuments.length > 0 ? (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {uploadedDocuments.map((doc) => (
                    <a
                      key={doc.label}
                      href={resolveMediaUrl(doc.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAF9] px-4 py-3 text-xs font-bold text-slate-800 transition hover:border-[#004D40]"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FileCheck2 size={15} className="shrink-0 text-[#0F766E]" />
                        <span className="truncate">{doc.label}</span>
                      </span>
                      <ExternalLink size={14} className="shrink-0 text-[#004D40]" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-400">No KYC document files uploaded yet.</p>
              )}
            </div>
          </section>
        </div>

        {/* Right 4 Columns: Employment, Bank, Languages & Trip History */}
        <div className="space-y-6 lg:col-span-4">
          {/* Employment & Assignment */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <Briefcase size={14} className="text-[#004D40]" />
              Employment &amp; Assignment
            </h2>
            <div className="mt-4 space-y-2.5">
              <DetailRow
                label="Employee ID"
                value={employment.employeeId || `EMP-${driver.driverCode || driver.id}`}
                mono
              />
              <DetailRow label="Joining Date" value={formatDate(employment.joiningDate)} />
              <DetailRow label="Employment Type" value={employment.employmentType} />
              <DetailRow
                label="Driver Category"
                value={employment.driverCategory || driver.driverCategory}
              />
              <DetailRow label="Assigned Branch" value={employment.assignedBranch} />
              {employment.assignedVehicleId ? (
                <Link
                  to={`/admin/products/view/${employment.assignedVehicleId}`}
                  className="block rounded-xl border border-[#004D40]/20 bg-[#F8FAF9] px-3.5 py-2.5 transition hover:border-[#004D40]"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Assigned Vehicle
                  </p>
                  <p className="mt-1 flex items-center justify-between text-sm font-bold text-[#004D40]">
                    <span className="inline-flex items-center gap-1.5">
                      <CarFront size={14} />
                      {employment.assignedVehicleName || driver.assignedVehicleName || "View Vehicle"}
                    </span>
                    <ExternalLink size={13} />
                  </p>
                </Link>
              ) : (
                <DetailRow
                  label="Assigned Vehicle"
                  value={employment.assignedVehicleName || driver.assignedVehicleName}
                />
              )}
              <DetailRow label="Shift & Working Hours" value={`${employment.shiftType || "—"} · ${employment.workingHours || "—"}`} />
              <DetailRow
                label="Compensation"
                value={
                  employment.salaryAmount
                    ? `${money(employment.salaryAmount)} (${employment.salaryType || "Monthly"})`
                    : "—"
                }
              />
            </div>
          </section>

          {/* Bank Details */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <Landmark size={14} className="text-[#004D40]" />
              Bank &amp; Payout Details
            </h2>
            <div className="mt-4 space-y-2.5">
              <DetailRow label="Account Holder" value={bank.accountHolderName} />
              <DetailRow label="Bank Name" value={bank.bankName} />
              <DetailRow label="Account Number" value={bank.accountNumber} mono />
              <DetailRow label="IFSC Code" value={bank.ifscCode} mono />
              <DetailRow label="Branch Name" value={bank.branchName} />
              <DetailRow label="UPI ID" value={bank.upiId} mono />
            </div>
          </section>

          {/* Languages, Expertise & Bio */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Languages &amp; Vehicle Expertise
            </h2>
            <div className="mt-3 space-y-4">
              <div>
                <p className="text-[11px] font-bold text-slate-400">Languages</p>
                {languagesList.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {languagesList.map((lang) => (
                      <span
                        key={lang}
                        className="rounded-full bg-[#F8FAF9] px-2.5 py-1 text-xs font-bold text-[#004D40] ring-1 ring-[#E2E8E5]"
                      >
                        {lang}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">—</p>
                )}
              </div>

              <div>
                <p className="text-[11px] font-bold text-slate-400">Vehicle Expertise</p>
                {expertiseList.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {expertiseList.map((item) => (
                      <span
                        key={item}
                        className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">—</p>
                )}
              </div>

              {(driver.bio || availabilitySection.additionalNotes) && (
                <div className="rounded-xl border border-slate-100 bg-[#F8FAF9] p-3 text-xs text-slate-700">
                  <p className="font-bold text-slate-500">Additional Notes</p>
                  <p className="mt-1 whitespace-pre-line">
                    {driver.bio || availabilitySection.additionalNotes}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Assigned Trips */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <CalendarDays size={14} className="text-[#004D40]" />
              Trip Dispatch History ({driverTrips.length})
            </h2>
            {driverTrips.length > 0 ? (
              <div className="mt-4 space-y-2.5">
                {driverTrips.slice(0, 5).map((item) => (
                  <Link
                    key={item.id}
                    to={`/admin/orders/${item.id}`}
                    className="block rounded-xl border border-slate-100 bg-[#F8FAF9] p-3 text-xs transition hover:border-[#004D40]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-[#004D40]">
                        {item.booking_code || item.booking_id || `#${item.id}`}
                      </span>
                      <span className="font-bold text-slate-700">{money(item.total_amount)}</span>
                    </div>
                    <p className="mt-1 truncate font-semibold text-slate-700">
                      {item.vehicle?.name || "Booked Vehicle"} · {item.status}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatDate(item.pickup_at)} → {formatDate(item.return_at)}
                    </p>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-400">No assigned trips recorded yet.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default DriverDetails;
