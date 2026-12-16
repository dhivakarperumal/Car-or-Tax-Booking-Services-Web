import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  FileText,
  Landmark,
  MapPin,
  Phone,
  RotateCcw,
  Save,
  ShieldCheck,
  Star,
  User,
  UserCheck,
  XCircle,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import DriverDocumentUploadField from "./DriverDocumentUploadField";
import DriverFormSectionCard from "./DriverFormSectionCard";

const createInitialState = () => ({
  driverCode: "DRV001",
  personal: {
    profilePhoto: "",
    fullName: "",
    dateOfBirth: "",
    gender: "Male",
    bloodGroup: "",
    maritalStatus: "Single",
    nationality: "Indian",
  },
  contact: {
    mobileNumber: "",
    alternateMobileNumber: "",
    email: "",
    emergencyContactName: "",
    emergencyContactNumber: "",
    relationship: "Family",
  },
  license: {
    licenseNumber: "",
    licenseType: "LMV",
    issuingAuthority: "",
    issueDate: "",
    expiryDate: "",
    drivingExperience: 3,
    licenseFrontUrl: "",
    licenseBackUrl: "",
  },
  address: {
    addressLine1: "",
    addressLine2: "",
    country: "India",
    state: "",
    city: "",
    district: "",
    pincode: "",
  },
  employment: {
    employeeId: "",
    joiningDate: new Date().toISOString().slice(0, 10),
    employmentType: "Full Time",
    driverCategory: "Standard",
    assignedVehicleId: "",
    assignedVehicleName: "",
    assignedBranch: "Main Hub",
    shiftType: "Day Shift",
    workingHours: "9 Hours / Day",
    salaryType: "Monthly",
    salaryAmount: "",
  },
  documents: {
    aadhaarNumber: "",
    aadhaarFrontUrl: "",
    aadhaarBackUrl: "",
    panNumber: "",
    panCardUrl: "",
    policeVerificationUrl: "",
    addressProofUrl: "",
    medicalFitnessUrl: "",
  },
  bank: {
    accountHolderName: "",
    bankName: "",
    accountNumber: "",
    confirmAccountNumber: "",
    ifscCode: "",
    branchName: "",
    upiId: "",
  },
  availabilitySection: {
    driverStatus: "Active",
    availability: "Available",
    verificationStatus: "Pending",
    driverRating: "4.8",
    languages: "English, Tamil, Hindi",
    additionalNotes: "",
  },
});

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[#004D40] focus:bg-white focus:ring-2 focus:ring-[#004D40]/10";

const labelClass = "mb-1.5 block text-xs font-bold text-slate-700";

const VERIFICATION_BADGES = {
  Verified: {
    classes: "bg-emerald-50 text-[#004D40] border-emerald-200",
    icon: BadgeCheck,
  },
  Pending: {
    classes: "bg-amber-50 text-amber-800 border-amber-200",
    icon: ShieldCheck,
  },
  Rejected: {
    classes: "bg-rose-50 text-rose-700 border-rose-200",
    icon: XCircle,
  },
};

function FieldError({ message }) {
  if (!message) return null;
  return <p className="mt-1 text-[11px] font-semibold text-rose-600">{message}</p>;
}

function AddDriver() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(createInitialState);
  const [vehicles, setVehicles] = useState([]);
  const [loadingPage, setLoadingPage] = useState(isEditing);
  const [submittingMode, setSubmittingMode] = useState("");
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let active = true;

    api.get("/vehicles")
      .then(({ data }) => {
        if (active && Array.isArray(data)) {
          setVehicles(data);
        }
      })
      .catch((error) => {
        console.error("Could not load registered vehicles:", error);
      });

    if (isEditing) {
      api.get(`/drivers/${id}`)
        .then(({ data }) => {
          if (!active || !data) return;
          const profile = data.profileData || {};
          const defaults = createInitialState();

          setForm({
            driverCode: data.driverCode || defaults.driverCode,
            personal: {
              ...defaults.personal,
              ...(profile.personal || {}),
              fullName: profile.personal?.fullName || data.name || "",
              profilePhoto: profile.personal?.profilePhoto || data.portrait || "",
            },
            contact: {
              ...defaults.contact,
              ...(profile.contact || {}),
              mobileNumber: profile.contact?.mobileNumber || data.phone || "",
            },
            license: {
              ...defaults.license,
              ...(profile.license || {}),
              licenseNumber: profile.license?.licenseNumber || data.licenseNumber || "",
              drivingExperience:
                profile.license?.drivingExperience || data.experienceYears || 3,
            },
            address: {
              ...defaults.address,
              ...(profile.address || {}),
              city: profile.address?.city || data.city || "",
            },
            employment: {
              ...defaults.employment,
              ...(profile.employment || {}),
              assignedVehicleId: profile.employment?.assignedVehicleId
                ? String(profile.employment.assignedVehicleId)
                : "",
            },
            documents: {
              ...defaults.documents,
              ...(profile.documents || {}),
            },
            bank: {
              ...defaults.bank,
              ...(profile.bank || {}),
              confirmAccountNumber: profile.bank?.accountNumber || "",
            },
            availabilitySection: {
              ...defaults.availabilitySection,
              ...(profile.availabilitySection || {}),
              driverStatus: data.status || "Active",
              availability: data.availability || "Available",
              verificationStatus: data.verificationStatus || "Pending",
              driverRating: String(data.rating || "4.8"),
              languages: Array.isArray(data.languages)
                ? data.languages.join(", ")
                : defaults.availabilitySection.languages,
              additionalNotes: profile.availabilitySection?.additionalNotes || data.bio || "",
            },
          });
        })
        .catch((error) => {
          console.error("Failed to fetch driver for edit:", error);
          if (active) {
            toast.error(error.response?.data?.message || "Could not load driver profile.");
          }
        })
        .finally(() => {
          if (active) setLoadingPage(false);
        });
    } else {
      api.get("/drivers/next-code")
        .then(({ data }) => {
          if (active && data?.driverCode) {
            setForm((prev) => ({
              ...prev,
              driverCode: data.driverCode,
              employment: {
                ...prev.employment,
                employeeId: prev.employment.employeeId || `EMP-${data.driverCode}`,
              },
            }));
          }
        })
        .catch((error) => {
          console.error("Could not preview the driver code:", error);
          if (active) toast.error(error.response?.data?.message || "Could not generate a driver code.");
        });
    }

    return () => {
      active = false;
    };
  }, [id, isEditing]);

  const updateSection = (section, key, value) => {
    setForm((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: value,
      },
    }));
    const errKey = `${section}.${key}`;
    if (errors[errKey]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[errKey];
        return next;
      });
    }
  };

  const handleVehicleSelect = (vehicleIdValue) => {
    const found = vehicles.find((v) => String(v.id) === String(vehicleIdValue));
    const vehicleTitle = found
      ? found.name || [found.brand, found.model, found.variant].filter(Boolean).join(" ")
      : "";

    setForm((prev) => ({
      ...prev,
      employment: {
        ...prev.employment,
        assignedVehicleId: vehicleIdValue,
        assignedVehicleName: vehicleTitle,
      },
    }));
  };

  const validateFullRegistration = () => {
    const nextErrors = {};

    if (!form.personal.fullName.trim()) {
      nextErrors["personal.fullName"] = "Full name is required.";
    }
    if (!form.personal.dateOfBirth) {
      nextErrors["personal.dateOfBirth"] = "Date of birth is required.";
    }

    if (!form.contact.mobileNumber.trim()) {
      nextErrors["contact.mobileNumber"] = "Mobile number is required.";
    } else if (!/^[0-9+()\-\s]{10,18}$/.test(form.contact.mobileNumber.trim())) {
      nextErrors["contact.mobileNumber"] = "Enter a valid mobile number (at least 10 digits).";
    }

    if (!form.contact.email.trim()) {
      nextErrors["contact.email"] = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contact.email.trim())) {
      nextErrors["contact.email"] = "Enter a valid email address.";
    }

    if (!form.license.licenseNumber.trim()) {
      nextErrors["license.licenseNumber"] = "Licence number is required.";
    }
    if (!form.license.expiryDate) {
      nextErrors["license.expiryDate"] = "Licence expiry date is required.";
    } else if (Date.parse(form.license.expiryDate) <= Date.now()) {
      nextErrors["license.expiryDate"] = "Licence expiry date must be in the future.";
    }

    if (!form.address.addressLine1.trim()) {
      nextErrors["address.addressLine1"] = "Address Line 1 is required.";
    }
    if (!form.address.state.trim()) {
      nextErrors["address.state"] = "State is required.";
    }
    if (!form.address.city.trim()) {
      nextErrors["address.city"] = "City is required.";
    }
    if (form.address.pincode && !/^\d{6}$/.test(form.address.pincode.trim())) {
      nextErrors["address.pincode"] = "Enter a valid 6-digit pincode.";
    }

    if (
      form.bank.accountNumber &&
      form.bank.accountNumber !== form.bank.confirmAccountNumber
    ) {
      nextErrors["bank.confirmAccountNumber"] = "Account numbers do not match.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors);
  };

  const handleSubmit = async (isDraft = false) => {
    if (isDraft) {
      if (!form.personal.fullName.trim()) {
        setErrors({ "personal.fullName": "Enter at least the driver full name to save a draft." });
        toast.error("Enter the driver's full name before saving draft.");
        return;
      }
    } else {
      const errorKeys = validateFullRegistration();
      if (errorKeys.length > 0) {
        toast.error("Please fix the highlighted required fields before registering.");
        return;
      }
    }

    setSubmittingMode(isDraft ? "draft" : "register");

    const languagesArray = form.availabilitySection.languages
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      driverCode: form.driverCode,
      isDraft,
      name: form.personal.fullName.trim(),
      designation: `${form.employment.driverCategory || "Standard"} Chauffeur`,
      experienceYears: Number(form.license.drivingExperience) || 1,
      rating: Number(form.availabilitySection.driverRating) || 4.8,
      languages: languagesArray.length > 0 ? languagesArray : ["English"],
      vehicleExpertise: form.employment.assignedVehicleName
        ? [form.employment.assignedVehicleName, `${form.employment.driverCategory} Fleet`]
        : [`${form.employment.driverCategory} Fleet`],
      licenseNumber: form.license.licenseNumber.trim(),
      licenseVerified:
        !isDraft && form.availabilitySection.verificationStatus === "Verified",
      availability: form.availabilitySection.availability,
      verificationStatus: isDraft
        ? "Pending"
        : form.availabilitySection.verificationStatus,
      city: form.address.city.trim() || "Chennai",
      phone: form.contact.mobileNumber.trim(),
      email: form.contact.email.trim(),
      portrait: form.personal.profilePhoto,
      bio: form.availabilitySection.additionalNotes.trim(),
      status: isDraft ? "Inactive" : form.availabilitySection.driverStatus,
      personal: form.personal,
      contact: form.contact,
      license: form.license,
      address: form.address,
      employment: form.employment,
      documents: form.documents,
      bank: form.bank,
      availabilitySection: form.availabilitySection,
    };

    try {
      if (isEditing) {
        await api.put(`/drivers/${id}`, payload);
        toast.success(isDraft ? "Driver draft saved." : "Driver profile updated successfully.");
      } else {
        await api.post("/drivers", payload);
        toast.success(isDraft ? "Driver saved as draft." : "Driver registered successfully!");
      }
      navigate("/admin/drivers");
    } catch (error) {
      console.error("Failed saving driver:", error);
      toast.error(error.response?.data?.message || "Could not save driver details.");
    } finally {
      setSubmittingMode("");
    }
  };

  const handleReset = () => {
    const fresh = createInitialState();
    setForm({
      ...fresh,
      driverCode: form.driverCode,
      employment: {
        ...fresh.employment,
        employeeId: `EMP-${form.driverCode}`,
      },
    });
    setErrors({});
    toast.success("Form fields cleared.");
  };

  const completionScore = useMemo(() => {
    const checks = [
      Boolean(form.personal.profilePhoto),
      Boolean(form.personal.fullName.trim()),
      Boolean(form.contact.mobileNumber.trim()),
      Boolean(form.contact.email.trim()),
      Boolean(form.license.licenseNumber.trim()),
      Boolean(form.license.licenseFrontUrl),
      Boolean(form.address.city.trim()),
      Boolean(form.documents.aadhaarNumber.trim()),
      Boolean(form.bank.accountNumber.trim()),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [form]);

  const verificationBadge =
    VERIFICATION_BADGES[form.availabilitySection.verificationStatus] || VERIFICATION_BADGES.Pending;
  const VerificationIcon = verificationBadge.icon;
  const profilePreviewUrl = form.personal.profilePhoto
    ? resolveMediaUrl(form.personal.profilePhoto)
    : "";

  if (loadingPage) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-36">
        <div className="h-11 w-11 animate-spin rounded-full border-4 border-[#004D40]/20 border-t-[#004D40]" />
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Loading driver profile...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Page Intro Banner Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <Link
            to="/admin/drivers"
            aria-label="Back to drivers"
            className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </Link>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
              Employees &amp; Chauffeurs
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold tracking-tight">
                {isEditing ? "Edit Driver Profile" : "Add New Driver"}
              </h1>
              <span className="inline-flex items-center rounded-full border border-[#F5C45E]/40 bg-white/10 px-3 py-0.5 text-xs font-extrabold tracking-wider text-[#F5C45E]">
                ID: {form.driverCode}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${verificationBadge.classes}`}
              >
                <VerificationIcon size={12} aria-hidden="true" />
                {form.availabilitySection.verificationStatus}
              </span>
            </div>
            <p className="mt-1 text-sm text-emerald-100/85">
              {isEditing
                ? "Update chauffeur profile, KYC documents, bank details, and availability."
                : "Onboard a new chauffeur with licence verification, KYC documents, and payout details."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/admin/drivers"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            All Drivers
          </Link>
          <Link
            to="/admin/drivers/assigned"
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <UserCheck size={14} aria-hidden="true" />
            Driver Assigned
          </Link>
        </div>
      </div>

      {/* Profile Overview / Completion Banner */}
      <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs">
        <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-[#D4A017]/50 bg-[#002F28] shadow-sm">
              {profilePreviewUrl ? (
                <img
                  src={profilePreviewUrl}
                  alt={form.personal.fullName || "Driver portrait"}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[#F5C45E]">
                  <UserCheck size={28} aria-hidden="true" />
                </div>
              )}
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-800">
                {form.personal.fullName || "New Chauffeur Profile"}
              </p>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                {form.employment.driverCategory} Driver · {form.employment.employmentType} ·{" "}
                {form.availabilitySection.availability}
              </p>
              <div className="mt-2.5 flex items-center gap-2.5">
                <div className="h-2 w-36 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#004D40] transition-all duration-300"
                    style={{ width: `${completionScore}%` }}
                  />
                </div>
                <span className="text-[11px] font-bold text-[#0F766E]">
                  {completionScore}% Complete
                </span>
              </div>
            </div>
          </div>

          <div className="w-full sm:w-80">
            <DriverDocumentUploadField
              label="Driver Profile Photo"
              value={form.personal.profilePhoto}
              onChange={(url) => updateSection("personal", "profilePhoto", url)}
              endpoint="/uploads/image"
              fieldName="image"
              accept="image/jpeg,image/png,image/webp"
              helperText="PNG, JPG or WEBP portrait up to 5 MB"
              compact
            />
          </div>
        </div>
      </div>

      {/* Form Sections */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit(false);
        }}
        className="space-y-6"
      >
        {/* 1. Personal Information */}
        <DriverFormSectionCard
          stepNumber="01"
          title="Personal Information"
          subtitle="Identity details, nationality, and demographic records."
          icon={User}
          badge="Required"
        >
          <div>
            <label className={labelClass}>
              Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.personal.fullName}
              onChange={(e) => updateSection("personal", "fullName", e.target.value)}
              placeholder="e.g. Arun Kumar"
              className={inputClass}
            />
            <FieldError message={errors["personal.fullName"]} />
          </div>

          <div>
            <label className={labelClass}>
              Date of Birth <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              value={form.personal.dateOfBirth}
              onChange={(e) => updateSection("personal", "dateOfBirth", e.target.value)}
              className={inputClass}
            />
            <FieldError message={errors["personal.dateOfBirth"]} />
          </div>

          <div>
            <label className={labelClass}>Gender</label>
            <select
              value={form.personal.gender}
              onChange={(e) => updateSection("personal", "gender", e.target.value)}
              className={inputClass}
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Blood Group</label>
            <select
              value={form.personal.bloodGroup}
              onChange={(e) => updateSection("personal", "bloodGroup", e.target.value)}
              className={inputClass}
            >
              <option value="">Select Blood Group</option>
              {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Marital Status</label>
            <select
              value={form.personal.maritalStatus}
              onChange={(e) => updateSection("personal", "maritalStatus", e.target.value)}
              className={inputClass}
            >
              <option value="Single">Single</option>
              <option value="Married">Married</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Nationality</label>
            <input
              type="text"
              value={form.personal.nationality}
              onChange={(e) => updateSection("personal", "nationality", e.target.value)}
              placeholder="Indian"
              className={inputClass}
            />
          </div>
        </DriverFormSectionCard>

        {/* 2. Contact Information */}
        <DriverFormSectionCard
          stepNumber="02"
          title="Contact Information"
          subtitle="Direct communication numbers and emergency point of contact."
          icon={Phone}
          badge="Required"
        >
          <div>
            <label className={labelClass}>
              Mobile Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="tel"
              value={form.contact.mobileNumber}
              onChange={(e) => updateSection("contact", "mobileNumber", e.target.value)}
              placeholder="+91 98765 43210"
              className={inputClass}
            />
            <FieldError message={errors["contact.mobileNumber"]} />
          </div>

          <div>
            <label className={labelClass}>Alternate Mobile Number</label>
            <input
              type="tel"
              value={form.contact.alternateMobileNumber}
              onChange={(e) => updateSection("contact", "alternateMobileNumber", e.target.value)}
              placeholder="+91 91234 56789"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>
              Email Address <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              value={form.contact.email}
              onChange={(e) => updateSection("contact", "email", e.target.value)}
              placeholder="driver@drivenow.in"
              className={inputClass}
            />
            <FieldError message={errors["contact.email"]} />
          </div>

          <div>
            <label className={labelClass}>Emergency Contact Name</label>
            <input
              type="text"
              value={form.contact.emergencyContactName}
              onChange={(e) => updateSection("contact", "emergencyContactName", e.target.value)}
              placeholder="e.g. Lakshmi Narayanan"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Emergency Contact Number</label>
            <input
              type="tel"
              value={form.contact.emergencyContactNumber}
              onChange={(e) => updateSection("contact", "emergencyContactNumber", e.target.value)}
              placeholder="+91 98765 00001"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Relationship</label>
            <select
              value={form.contact.relationship}
              onChange={(e) => updateSection("contact", "relationship", e.target.value)}
              className={inputClass}
            >
              <option value="Family">Family / Parent</option>
              <option value="Spouse">Spouse</option>
              <option value="Sibling">Sibling</option>
              <option value="Friend">Friend</option>
            </select>
          </div>
        </DriverFormSectionCard>

        {/* 3. Driving Licence Details */}
        <DriverFormSectionCard
          stepNumber="03"
          title="Driving Licence Details"
          subtitle="Valid commercial driving credentials and front/back scans."
          icon={CreditCard}
          badge="Required"
        >
          <div>
            <label className={labelClass}>
              Licence Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.license.licenseNumber}
              onChange={(e) => updateSection("license", "licenseNumber", e.target.value.toUpperCase())}
              placeholder="TN-23-2019-0014821"
              className={inputClass}
            />
            <FieldError message={errors["license.licenseNumber"]} />
          </div>

          <div>
            <label className={labelClass}>Licence Type</label>
            <select
              value={form.license.licenseType}
              onChange={(e) => updateSection("license", "licenseType", e.target.value)}
              className={inputClass}
            >
              <option value="LMV">LMV (Light Motor Vehicle)</option>
              <option value="HMV">HMV (Heavy Motor Vehicle)</option>
              <option value="Transport">Transport / Commercial Badge</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Issuing Authority</label>
            <input
              type="text"
              value={form.license.issuingAuthority}
              onChange={(e) => updateSection("license", "issuingAuthority", e.target.value)}
              placeholder="e.g. RTO Chennai Central"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Driving Experience (Years)</label>
            <input
              type="number"
              min="1"
              max="50"
              value={form.license.drivingExperience}
              onChange={(e) => updateSection("license", "drivingExperience", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Issue Date</label>
            <input
              type="date"
              value={form.license.issueDate}
              onChange={(e) => updateSection("license", "issueDate", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>
              Expiry Date <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              value={form.license.expiryDate}
              onChange={(e) => updateSection("license", "expiryDate", e.target.value)}
              className={inputClass}
            />
            <FieldError message={errors["license.expiryDate"]} />
          </div>

          <DriverDocumentUploadField
            label="Licence Front Image"
            value={form.license.licenseFrontUrl}
            onChange={(url) => updateSection("license", "licenseFrontUrl", url)}
          />

          <DriverDocumentUploadField
            label="Licence Back Image"
            value={form.license.licenseBackUrl}
            onChange={(url) => updateSection("license", "licenseBackUrl", url)}
          />
        </DriverFormSectionCard>

        {/* 4. Address Information */}
        <DriverFormSectionCard
          stepNumber="04"
          title="Address Information"
          subtitle="Current residential address for verification and dispatch records."
          icon={MapPin}
        >
          <div>
            <label className={labelClass}>
              Address Line 1 <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.address.addressLine1}
              onChange={(e) => updateSection("address", "addressLine1", e.target.value)}
              placeholder="Door No, Street Name"
              className={inputClass}
            />
            <FieldError message={errors["address.addressLine1"]} />
          </div>

          <div>
            <label className={labelClass}>Address Line 2</label>
            <input
              type="text"
              value={form.address.addressLine2}
              onChange={(e) => updateSection("address", "addressLine2", e.target.value)}
              placeholder="Area, Landmark (optional)"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Country</label>
            <input
              type="text"
              value={form.address.country}
              onChange={(e) => updateSection("address", "country", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>
              State <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.address.state}
              onChange={(e) => updateSection("address", "state", e.target.value)}
              placeholder="e.g. Tamil Nadu"
              className={inputClass}
            />
            <FieldError message={errors["address.state"]} />
          </div>

          <div>
            <label className={labelClass}>
              City <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.address.city}
              onChange={(e) => updateSection("address", "city", e.target.value)}
              placeholder="e.g. Chennai"
              className={inputClass}
            />
            <FieldError message={errors["address.city"]} />
          </div>

          <div>
            <label className={labelClass}>District</label>
            <input
              type="text"
              value={form.address.district}
              onChange={(e) => updateSection("address", "district", e.target.value)}
              placeholder="e.g. Chennai"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Pincode</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={form.address.pincode}
              onChange={(e) =>
                updateSection("address", "pincode", e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="600001"
              className={inputClass}
            />
            <FieldError message={errors["address.pincode"]} />
          </div>
        </DriverFormSectionCard>

        {/* 5. Employment Information */}
        <DriverFormSectionCard
          stepNumber="05"
          title="Employment Information"
          subtitle="Role classification, fleet assignment, shift schedule, and compensation."
          icon={Briefcase}
          badge="Fleet Setup"
        >
          <div>
            <label className={labelClass}>Employee ID</label>
            <input
              type="text"
              value={form.employment.employeeId}
              onChange={(e) => updateSection("employment", "employeeId", e.target.value)}
              placeholder="EMP-DRV001"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Joining Date</label>
            <input
              type="date"
              value={form.employment.joiningDate}
              onChange={(e) => updateSection("employment", "joiningDate", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Employment Type</label>
            <select
              value={form.employment.employmentType}
              onChange={(e) => updateSection("employment", "employmentType", e.target.value)}
              className={inputClass}
            >
              <option value="Full Time">Full Time</option>
              <option value="Part Time">Part Time</option>
              <option value="Contract">Contract</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Driver Category</label>
            <select
              value={form.employment.driverCategory}
              onChange={(e) => updateSection("employment", "driverCategory", e.target.value)}
              className={inputClass}
            >
              <option value="Standard">Standard</option>
              <option value="Premium">Premium</option>
              <option value="Luxury">Luxury</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Assigned Vehicle</label>
            <select
              value={form.employment.assignedVehicleId}
              onChange={(e) => handleVehicleSelect(e.target.value)}
              className={inputClass}
            >
              <option value="">Select Registered Vehicle (Optional)</option>
              {vehicles.map((vehicle) => {
                const title =
                  vehicle.name ||
                  [vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" ");
                return (
                  <option key={vehicle.id} value={vehicle.id}>
                    {title}
                    {vehicle.registration_number ? ` (${vehicle.registration_number})` : ""}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className={labelClass}>Assigned Branch</label>
            <input
              type="text"
              value={form.employment.assignedBranch}
              onChange={(e) => updateSection("employment", "assignedBranch", e.target.value)}
              placeholder="e.g. Chennai Central Hub"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Shift Type</label>
            <select
              value={form.employment.shiftType}
              onChange={(e) => updateSection("employment", "shiftType", e.target.value)}
              className={inputClass}
            >
              <option value="Day Shift">Day Shift</option>
              <option value="Night Shift">Night Shift</option>
              <option value="Rotational">Rotational</option>
              <option value="Outstation Flexible">Outstation Flexible</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Working Hours</label>
            <input
              type="text"
              value={form.employment.workingHours}
              onChange={(e) => updateSection("employment", "workingHours", e.target.value)}
              placeholder="9 Hours / Day"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Salary Type</label>
            <select
              value={form.employment.salaryType}
              onChange={(e) => updateSection("employment", "salaryType", e.target.value)}
              className={inputClass}
            >
              <option value="Monthly">Monthly</option>
              <option value="Daily">Daily</option>
              <option value="Per Trip">Per Trip</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Salary Amount (₹)</label>
            <input
              type="number"
              min="0"
              value={form.employment.salaryAmount}
              onChange={(e) => updateSection("employment", "salaryAmount", e.target.value)}
              placeholder="e.g. 28000"
              className={inputClass}
            />
          </div>
        </DriverFormSectionCard>

        {/* 6. Driver Documents */}
        <DriverFormSectionCard
          stepNumber="06"
          title="Driver Documents"
          subtitle="KYC, background police clearance, and medical fitness records (encrypted storage)."
          icon={FileText}
          badge="Protected KYC"
        >
          <div>
            <label className={labelClass}>Aadhaar Number</label>
            <input
              type="text"
              maxLength={14}
              value={form.documents.aadhaarNumber}
              onChange={(e) => updateSection("documents", "aadhaarNumber", e.target.value)}
              placeholder="XXXX XXXX XXXX"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>PAN Number</label>
            <input
              type="text"
              maxLength={10}
              value={form.documents.panNumber}
              onChange={(e) => updateSection("documents", "panNumber", e.target.value.toUpperCase())}
              placeholder="ABCDE1234F"
              className={inputClass}
            />
          </div>

          <DriverDocumentUploadField
            label="Aadhaar Front"
            value={form.documents.aadhaarFrontUrl}
            onChange={(url) => updateSection("documents", "aadhaarFrontUrl", url)}
          />

          <DriverDocumentUploadField
            label="Aadhaar Back"
            value={form.documents.aadhaarBackUrl}
            onChange={(url) => updateSection("documents", "aadhaarBackUrl", url)}
          />

          <DriverDocumentUploadField
            label="PAN Card"
            value={form.documents.panCardUrl}
            onChange={(url) => updateSection("documents", "panCardUrl", url)}
          />

          <DriverDocumentUploadField
            label="Police Verification Certificate"
            value={form.documents.policeVerificationUrl}
            onChange={(url) => updateSection("documents", "policeVerificationUrl", url)}
          />

          <DriverDocumentUploadField
            label="Address Proof"
            value={form.documents.addressProofUrl}
            onChange={(url) => updateSection("documents", "addressProofUrl", url)}
          />

          <DriverDocumentUploadField
            label="Medical Fitness Certificate"
            value={form.documents.medicalFitnessUrl}
            onChange={(url) => updateSection("documents", "medicalFitnessUrl", url)}
          />
        </DriverFormSectionCard>

        {/* 7. Bank Details */}
        <DriverFormSectionCard
          stepNumber="07"
          title="Bank Details"
          subtitle="Payroll settlement account and UPI payout details (never exposed publicly)."
          icon={Landmark}
          badge="Confidential"
        >
          <div>
            <label className={labelClass}>Account Holder Name</label>
            <input
              type="text"
              value={form.bank.accountHolderName}
              onChange={(e) => updateSection("bank", "accountHolderName", e.target.value)}
              placeholder="Name as per bank passbook"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Bank Name</label>
            <input
              type="text"
              value={form.bank.bankName}
              onChange={(e) => updateSection("bank", "bankName", e.target.value)}
              placeholder="e.g. State Bank of India"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Account Number</label>
            <input
              type="password"
              autoComplete="off"
              value={form.bank.accountNumber}
              onChange={(e) => updateSection("bank", "accountNumber", e.target.value)}
              placeholder="Enter bank account number"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Confirm Account Number</label>
            <input
              type="text"
              autoComplete="off"
              value={form.bank.confirmAccountNumber}
              onChange={(e) => updateSection("bank", "confirmAccountNumber", e.target.value)}
              placeholder="Re-enter account number"
              className={inputClass}
            />
            <FieldError message={errors["bank.confirmAccountNumber"]} />
          </div>

          <div>
            <label className={labelClass}>IFSC Code</label>
            <input
              type="text"
              value={form.bank.ifscCode}
              onChange={(e) => updateSection("bank", "ifscCode", e.target.value.toUpperCase())}
              placeholder="SBIN0001234"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Branch Name</label>
            <input
              type="text"
              value={form.bank.branchName}
              onChange={(e) => updateSection("bank", "branchName", e.target.value)}
              placeholder="e.g. T. Nagar Branch"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>UPI ID</label>
            <input
              type="text"
              value={form.bank.upiId}
              onChange={(e) => updateSection("bank", "upiId", e.target.value)}
              placeholder="driver@okaxis"
              className={inputClass}
            />
          </div>
        </DriverFormSectionCard>

        {/* 8. Availability & Verification */}
        <DriverFormSectionCard
          stepNumber="08"
          title="Availability & Verification"
          subtitle="Live duty state, verification approval, languages, and profile bio."
          icon={ShieldCheck}
        >
          <div>
            <label className={labelClass}>Driver Status</label>
            <select
              value={form.availabilitySection.driverStatus}
              onChange={(e) => updateSection("availabilitySection", "driverStatus", e.target.value)}
              className={inputClass}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Availability</label>
            <select
              value={form.availabilitySection.availability}
              onChange={(e) => updateSection("availabilitySection", "availability", e.target.value)}
              className={inputClass}
            >
              <option value="Available">Available</option>
              <option value="Busy">Busy</option>
              <option value="On Leave">On Leave</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Verification Status</label>
            <select
              value={form.availabilitySection.verificationStatus}
              onChange={(e) =>
                updateSection("availabilitySection", "verificationStatus", e.target.value)
              }
              className={inputClass}
            >
              <option value="Pending">Pending</option>
              <option value="Verified">Verified</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>
              Driver Rating <Star size={12} className="inline fill-[#D4A017] text-[#D4A017]" />
            </label>
            <input
              type="number"
              step="0.1"
              min="1"
              max="5"
              value={form.availabilitySection.driverRating}
              onChange={(e) => updateSection("availabilitySection", "driverRating", e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass}>Languages Known (comma-separated)</label>
            <input
              type="text"
              value={form.availabilitySection.languages}
              onChange={(e) => updateSection("availabilitySection", "languages", e.target.value)}
              placeholder="English, Tamil, Hindi"
              className={inputClass}
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass}>Additional Notes / Driver Bio</label>
            <textarea
              rows={3}
              value={form.availabilitySection.additionalNotes}
              onChange={(e) =>
                updateSection("availabilitySection", "additionalNotes", e.target.value)
              }
              placeholder="Summary of driver experience, route familiarity, or onboarding remarks..."
              className={inputClass}
            />
          </div>
        </DriverFormSectionCard>

        {/* Footer Actions Bar */}
        <div className="sticky bottom-4 z-20 flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-[0_14px_40px_rgba(0,47,40,0.14)] backdrop-blur-md sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <FileCheck2 size={16} className="text-[#004D40]" aria-hidden="true" />
            <span>
              Fields marked with <span className="font-bold text-rose-500">*</span> are required for full registration.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/admin/drivers"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
            >
              Cancel
            </Link>

            <button
              type="button"
              onClick={handleReset}
              disabled={Boolean(submittingMode)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reset Form
            </button>

            <button
              type="button"
              onClick={() => void handleSubmit(true)}
              disabled={Boolean(submittingMode)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F766E] bg-white px-4 py-2.5 text-xs font-extrabold text-[#0F766E] transition hover:bg-teal-50 disabled:opacity-50"
            >
              <Save size={14} aria-hidden="true" />
              {submittingMode === "draft" ? "Saving Draft..." : "Save as Draft"}
            </button>

            <button
              type="submit"
              disabled={Boolean(submittingMode)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-6 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#002F28] disabled:opacity-50"
            >
              <CheckCircle2 size={15} className="text-[#D4A017]" aria-hidden="true" />
              {submittingMode === "register"
                ? isEditing
                  ? "Updating Driver..."
                  : "Registering..."
                : isEditing
                  ? "Update Driver"
                  : "Register Driver"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default AddDriver;
