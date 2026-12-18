import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CarFront,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  FileText,
  Gauge,
  ImagePlus,
  Info,
  LoaderCircle,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import { toast } from "react-hot-toast";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";

const featureOptions = [
  "Air Conditioning", "GPS Navigation", "Bluetooth", "Touchscreen Display", "Sunroof",
  "Parking Sensors", "Rear Camera", "ABS", "Airbags", "Cruise Control", "Power Steering",
  "Power Windows", "Child Safety Lock", "Central Locking", "USB Charging", "Android Auto",
  "Apple CarPlay", "Leather Seats", "360 Camera", "Electric Charging",
];
const imageViews = [
  "Main Vehicle Image", "Front View", "Rear View", "Left Side View", "Right Side View",
  "Interior View", "Dashboard View", "Boot Space View",
];
const documentTypes = [
  "RC Book", "Insurance Certificate", "Pollution Certificate (PUC)",
  "Fitness Certificate", "Permit Document", "Vehicle Inspection Report",
];
const emptyVehicle = {
  name: "", brand: "", model: "", variant: "", registration_number: "", manufacturing_year: "",
  category: "", vehicle_type: "", vin: "", chassis_number: "", engine_number: "",
  fuel_type: "", transmission: "", seating_capacity: "", number_of_doors: "", engine_capacity: "",
  mileage: "", maximum_speed: "", color: "", boot_space: "", drive_type: "", air_conditioning: "",
  features: [], price_per_hour: "", price_per_day: "", price_per_week: "", price_per_month: "",
  security_deposit: "", extra_km_charge: "", included_daily_km: "", late_return_charge: "",
  discount_percentage: "", tax_percentage: "", status: "Available", vehicle_location: "",
  pickup_location: "", dropoff_location: "", available_from: "", available_until: "",
  minimum_booking_duration: "", maximum_booking_duration: "", operating_hours: "",
  delivery_available: "", insurance_provider: "", insurance_policy_number: "", insurance_status: "",
  insurance_start_date: "", insurance_expiry_date: "", puc_expiry_date: "", last_service_date: "",
  next_service_date: "", service_notes: "", maintenance_status: "Up to date", short_description: "",
  description: "", rental_terms: "", cancellation_policy: "", additional_instructions: "",
  slug: "", meta_title: "", meta_description: "", featured: "No", popular: "No",
  display_order: "0", publish_status: "Draft", images: [], documents: [],
};
const textFields = [
  { name: "name", label: "Vehicle name", required: true, placeholder: "e.g. City Hybrid ZX" },
  { name: "brand", label: "Brand", required: true, placeholder: "e.g. Honda" },
  { name: "model", label: "Model", required: true, placeholder: "e.g. City" },
  { name: "variant", label: "Variant", placeholder: "e.g. ZX CVT" },
  { name: "registration_number", label: "Registration number", required: true, placeholder: "e.g. TN 01 AB 1234" },
  { name: "manufacturing_year", label: "Manufacturing year", required: true, type: "number", min: 1886, max: new Date().getFullYear() + 1 },
  { name: "category", label: "Vehicle category", required: true, type: "select", placeholder: "Choose category" },
  { name: "vehicle_type", label: "Vehicle type", type: "select", options: ["Personal", "Commercial", "Chauffeur driven", "Self drive"], placeholder: "Choose type" },
  { name: "vin", label: "Vehicle identification number (VIN)", placeholder: "17-character VIN" },
  { name: "chassis_number", label: "Chassis number" },
  { name: "engine_number", label: "Engine number" },
];
const specificationFields = [
  { name: "fuel_type", label: "Fuel type", required: true, type: "select", options: ["Petrol", "Diesel", "Electric", "Hybrid", "CNG"], placeholder: "Select fuel" },
  { name: "transmission", label: "Transmission", required: true, type: "select", options: ["Manual", "Automatic"], placeholder: "Select transmission" },
  { name: "seating_capacity", label: "Seating capacity", required: true, type: "number", min: 1, suffix: "seats" },
  { name: "number_of_doors", label: "Number of doors", type: "number", min: 1, suffix: "doors" },
  { name: "engine_capacity", label: "Engine capacity", type: "number", min: 0, suffix: "CC" },
  { name: "mileage", label: "Mileage", type: "number", min: 0, suffix: "KM/L" },
  { name: "maximum_speed", label: "Maximum speed", type: "number", min: 0, suffix: "km/h" },
  { name: "color", label: "Exterior color", required: true, placeholder: "e.g. Pearl white" },
  { name: "boot_space", label: "Boot space", type: "number", min: 0, suffix: "L" },
  { name: "drive_type", label: "Drive type", type: "select", options: ["FWD", "RWD", "AWD", "4WD"], placeholder: "Select drive type" },
  { name: "air_conditioning", label: "Air conditioning", type: "select", options: ["Yes", "No"], placeholder: "Choose" },
];
const pricingFields = [
  { name: "price_per_hour", label: "Price per hour", type: "number", min: 0, prefix: "₹" },
  { name: "price_per_day", label: "Price per day", required: true, type: "number", min: 0, prefix: "₹" },
  { name: "price_per_week", label: "Price per week", type: "number", min: 0, prefix: "₹" },
  { name: "price_per_month", label: "Price per month", type: "number", min: 0, prefix: "₹" },
  { name: "security_deposit", label: "Security deposit", type: "number", min: 0, prefix: "₹" },
  { name: "extra_km_charge", label: "Extra KM charge", type: "number", min: 0, prefix: "₹" },
  { name: "included_daily_km", label: "Included daily KM", type: "number", min: 0, suffix: "km" },
  { name: "late_return_charge", label: "Late return charge", type: "number", min: 0, prefix: "₹" },
  { name: "discount_percentage", label: "Discount", type: "number", min: 0, max: 100, suffix: "%" },
  { name: "tax_percentage", label: "Tax", type: "number", min: 0, max: 100, suffix: "%" },
];
const availabilityFields = [
  { name: "status", label: "Availability status", type: "select", options: ["Available", "Booked", "Maintenance", "Inactive"] },
  { name: "vehicle_location", label: "Vehicle location", placeholder: "City or branch" },
  { name: "pickup_location", label: "Pickup location" },
  { name: "dropoff_location", label: "Drop-off location" },
  { name: "available_from", label: "Available from", type: "date" },
  { name: "available_until", label: "Available until", type: "date" },
  { name: "minimum_booking_duration", label: "Minimum booking duration", type: "number", min: 0, suffix: "hours" },
  { name: "maximum_booking_duration", label: "Maximum booking duration", type: "number", min: 0, suffix: "days" },
  { name: "operating_hours", label: "Operating hours", placeholder: "e.g. 8:00 AM – 10:00 PM" },
  { name: "delivery_available", label: "Delivery available", type: "select", options: ["Yes", "No"], placeholder: "Choose" },
];
const insuranceFields = [
  { name: "insurance_provider", label: "Insurance provider" },
  { name: "insurance_policy_number", label: "Policy number" },
  { name: "insurance_status", label: "Insurance status", type: "select", options: ["Active", "Expired", "Pending"] },
  { name: "insurance_start_date", label: "Insurance start date", type: "date" },
  { name: "insurance_expiry_date", label: "Insurance expiry date", type: "date" },
  { name: "puc_expiry_date", label: "PUC expiry date", type: "date" },
  { name: "last_service_date", label: "Last service date", type: "date" },
  { name: "next_service_date", label: "Next service date", type: "date" },
  { name: "maintenance_status", label: "Maintenance status", type: "select", options: ["Up to date", "Service due", "Under maintenance"] },
];
const displayFields = [
  { name: "slug", label: "Vehicle slug", placeholder: "city-hybrid-zx" },
  { name: "meta_title", label: "Meta title" },
  { name: "featured", label: "Featured vehicle", type: "select", options: ["Yes", "No"] },
  { name: "popular", label: "Popular vehicle", type: "select", options: ["Yes", "No"] },
  { name: "display_order", label: "Display order", type: "number", min: 0 },
  { name: "publish_status", label: "Publish status", type: "select", options: ["Draft", "Published", "Unpublished"] },
];
const fieldNames = Object.keys(emptyVehicle).filter((name) => !["features", "images", "documents"].includes(name));
const numericFieldNames = [
  "seating_capacity", "number_of_doors", "engine_capacity", "mileage", "maximum_speed",
  "boot_space", "price_per_hour", "price_per_day", "price_per_week", "price_per_month",
  "security_deposit", "extra_km_charge", "included_daily_km", "late_return_charge",
  "discount_percentage", "tax_percentage", "minimum_booking_duration",
  "maximum_booking_duration", "display_order",
];
const vehicleSchema = z.object({
  ...Object.fromEntries(fieldNames.map((name) => [name, z.string()])),
  features: z.array(z.string()),
  images: z.array(z.object({ url: z.string(), view: z.string(), isMain: z.boolean() })),
  documents: z.array(z.object({
    type: z.string(), name: z.string(), url: z.string(), upload_date: z.string(), expiry_date: z.string(),
  })),
}).superRefine((vehicle, context) => {
  const required = ["name", "brand", "model", "registration_number", "manufacturing_year",
    "category", "fuel_type", "transmission", "seating_capacity", "color", "price_per_day"];
  required.forEach((name) => {
    if (!vehicle[name]?.trim()) {
      context.addIssue({ code: "custom", path: [name], message: "This field is required." });
    }
  });
  if (vehicle.registration_number && !/^[A-Z0-9 -]{4,16}$/i.test(vehicle.registration_number.trim())) {
    context.addIssue({ code: "custom", path: ["registration_number"], message: "Enter a valid registration number." });
  }
  if (vehicle.vin && !/^[A-HJ-NPR-Z0-9]{17}$/i.test(vehicle.vin.trim())) {
    context.addIssue({ code: "custom", path: ["vin"], message: "VIN must be 17 characters and cannot contain I, O or Q." });
  }
  const year = Number(vehicle.manufacturing_year);
  if (vehicle.manufacturing_year && (!Number.isInteger(year) || year < 1886 || year > new Date().getFullYear() + 1)) {
    context.addIssue({ code: "custom", path: ["manufacturing_year"], message: "Enter a valid manufacturing year." });
  }
  numericFieldNames.forEach((name) => {
    if (vehicle[name] && (!Number.isFinite(Number(vehicle[name])) || Number(vehicle[name]) < 0)) {
      context.addIssue({ code: "custom", path: [name], message: "Enter a non-negative number." });
    }
  });
  ["seating_capacity", "number_of_doors"].forEach((name) => {
    if (vehicle[name] && !Number.isInteger(Number(vehicle[name]))) {
      context.addIssue({ code: "custom", path: [name], message: "Enter a whole number." });
    }
  });
  if (vehicle.price_per_day && Number(vehicle.price_per_day) <= 0) {
    context.addIssue({ code: "custom", path: ["price_per_day"], message: "Price per day must be greater than zero." });
  }
  if (vehicle.discount_percentage && Number(vehicle.discount_percentage) > 100) {
    context.addIssue({ code: "custom", path: ["discount_percentage"], message: "Discount cannot exceed 100%." });
  }
  if (vehicle.tax_percentage && Number(vehicle.tax_percentage) > 100) {
    context.addIssue({ code: "custom", path: ["tax_percentage"], message: "Tax cannot exceed 100%." });
  }
  if (vehicle.available_from && vehicle.available_until && vehicle.available_until < vehicle.available_from) {
    context.addIssue({ code: "custom", path: ["available_until"], message: "End date must be after the start date." });
  }
});

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#1AA728] focus:ring-4 focus:ring-[#1AA728]/10 disabled:bg-slate-50";
const labelClass = "mb-1.5 block text-[11px] font-bold uppercase tracking-[.09em] text-slate-500";

function Field({ field, register, errors }) {
  const error = errors[field.name]?.message;
  const inputProps = {
    ...register(field.name),
    id: field.name,
    type: field.type || "text",
    placeholder: field.placeholder || "",
    min: field.min,
    max: field.max,
    step: field.type === "number" ? "any" : undefined,
    disabled: field.disabled,
    className: `${inputClass} ${field.prefix ? "pl-8" : ""} ${field.suffix ? "pr-14" : ""} ${error ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100" : ""}`,
    "aria-invalid": Boolean(error),
  };
  return (
    <div className="min-w-0">
      <label className={labelClass} htmlFor={field.name}>
        {field.label}{field.required && <span className="ml-1 text-[#1AA728]">*</span>}
      </label>
      <div className="relative">
        {field.prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">{field.prefix}</span>}
        {field.type === "select" ? (
          <div className="relative">
            <select {...inputProps} className={`${inputProps.className} appearance-none pr-9`}>
              {field.placeholder && <option value="">{field.placeholder}</option>}
              {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        ) : <input {...inputProps} />}
        {field.suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400">{field.suffix}</span>}
      </div>
      {error && <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}

function FormSection({ icon: Icon, title, description, children, className = "" }) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_24px_rgba(16,24,40,.035)] ${className}`}>
      <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF8EC] text-[#159323]"><Icon size={18} /></span>
        <div>
          <h2 className="text-sm font-bold text-[#11161D]">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
        </div>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

function FieldGrid({ fields, register, errors, columns = "grid-cols-1 sm:grid-cols-2" }) {
  return <div className={`grid ${columns} gap-x-4 gap-y-4`}>{fields.map((field) => <Field key={field.name} field={field} register={register} errors={errors} />)}</div>;
}

const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(Number(value) || 0);

export default function AddVehicle() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const currentUserId = user?.user_id == null ? "" : String(user.user_id);
  const actionRef = useRef("publish");
  const imageUploadRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(Boolean(id));
  const [storedCreatedBy, setStoredCreatedBy] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!previewOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setPreviewOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [previewOpen]);
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState(false);
  const {
    register, handleSubmit, watch, setValue, getValues, setError, clearErrors, reset,
    formState: { errors },
  } = useForm({ defaultValues: emptyVehicle, resolver: zodResolver(vehicleSchema), mode: "onSubmit" });
  const values = watch();
  const images = values.images || [];
  const documents = values.documents || [];
  const vehicleTextFields = useMemo(() => textFields.map((field) => {
    if (field.name !== "category") return field;

    return {
      ...field,
      options: categoryOptions,
      placeholder: categoriesLoading
        ? "Loading categories..."
        : categoriesError
          ? "Categories unavailable"
          : categoryOptions.length
            ? "Choose category"
            : currentUserId
              ? "No active categories created by you"
              : "User ID unavailable",
      disabled: categoriesLoading || categoriesError || categoryOptions.length === 0,
    };
  }), [categoryOptions, categoriesError, categoriesLoading, currentUserId]);
  const completionFields = ["name", "brand", "model", "registration_number", "manufacturing_year", "category", "fuel_type", "transmission", "seating_capacity", "color", "price_per_day"];
  const completion = Math.round(completionFields.filter((name) => String(values[name] || "").trim()).length / completionFields.length * 100);
  const dailyFinal = useMemo(() => {
    const day = Number(values.price_per_day) || 0;
    const discount = Number(values.discount_percentage) || 0;
    const tax = Number(values.tax_percentage) || 0;
    return day * (1 - discount / 100) * (1 + tax / 100);
  }, [values.price_per_day, values.discount_percentage, values.tax_percentage]);

  useEffect(() => {
    let active = true;

    api.get("/categories")
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The category API returned an invalid response.");
        }

        const options = Array.from(new Set(
          data
            .filter((category) =>
              category &&
              category.created_by != null &&
              String(category.created_by) === currentUserId &&
              category.status !== "Inactive" &&
              typeof category.name === "string",
            )
            .map((category) => category.name.trim())
            .filter(Boolean),
        )).sort((left, right) => left.localeCompare(right));

        if (active) setCategoryOptions(options);
      })
      .catch((error) => {
        console.error("Could not load vehicle categories:", error);
        if (active) {
          setCategoriesError(true);
          toast.error(error.response?.data?.message || "Could not load vehicle categories.");
        }
      })
      .finally(() => {
        if (active) setCategoriesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentUserId]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    api.get(`/vehicles/${id}`)
      .then(({ data }) => {
        if (active) {
          setStoredCreatedBy(data.created_by ?? null);
          reset({
            ...emptyVehicle,
            ...data,
            features: data.features || [],
            images: (data.images || []).map((image) => ({ ...image, url: resolveMediaUrl(image.url) })),
            documents: data.documents || [],
          });
        }
      })
      .catch((error) => {
        toast.error(error.response?.data?.message || "Could not load vehicle details.");
        navigate("/admin/products/all", { replace: true });
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [id, navigate, reset]);

  const updateImages = (next) => setValue("images", next, { shouldDirty: true, shouldValidate: true });
  const handleImageFiles = async (fileList) => {
    if (imageUploadRef.current) {
      toast.error("Please wait for the current image upload to finish.");
      return;
    }
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const accepted = files.filter((file) => ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 5 * 1024 * 1024);
    if (accepted.length !== files.length) toast.error("Choose JPG, PNG or WEBP images up to 5 MB each.");
    if (images.length + accepted.length > 8) {
      toast.error("You can add up to 8 vehicle images.");
      return;
    }
    if (!accepted.length) return;
    imageUploadRef.current = true;
    setIsUploadingImages(true);
    const previews = accepted.map((file, index) => ({
      url: URL.createObjectURL(file),
      view: imageViews[Math.min(images.length + index, imageViews.length - 1)],
      isMain: images.length === 0 && index === 0,
      uploading: true,
    }));
    updateImages([...images, ...previews]);
    setUploadProgress(0);
    const formData = new FormData();
    accepted.forEach((file) => formData.append("images", file));
    try {
      const { data } = await api.post("/uploads/vehicle-images", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (event) => {
          if (event.total) setUploadProgress(Math.round((event.loaded / event.total) * 100));
        },
      });
      if (!Array.isArray(data.images) || data.images.length !== accepted.length) {
        throw new Error("The server did not confirm every image upload.");
      }
      const uploaded = data.images.map((url, index) => ({
        ...previews[index],
        url: resolveMediaUrl(url),
        uploading: false,
      }));
      previews.forEach((image) => URL.revokeObjectURL(image.url));
      updateImages([...images, ...uploaded]);
      setUploadProgress(100);
      toast.success(`${uploaded.length} image${uploaded.length === 1 ? "" : "s"} uploaded.`);
    } catch (error) {
      previews.forEach((image) => URL.revokeObjectURL(image.url));
      updateImages(images);
      toast.error(error.response?.data?.message || "Image upload failed. Please try again.");
    } finally {
      imageUploadRef.current = false;
      setIsUploadingImages(false);
    }
  };

  const removeImage = (index) => {
    const image = images[index];
    if (image?.uploading) URL.revokeObjectURL(image.url);
    const next = images.filter((_, current) => current !== index);
    if (image?.isMain && next.length) next[0] = { ...next[0], isMain: true };
    updateImages(next);
  };
  const makeMainImage = (index) => updateImages(images.map((image, current) => ({ ...image, isMain: current === index })));
  const setImageView = (index, view) => updateImages(images.map((image, current) => current === index ? { ...image, view } : image));

  const uploadDocument = async (type, file) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Documents must be 10 MB or smaller.");
      return;
    }
    const formData = new FormData();
    formData.append("document", file);
    try {
      const { data } = await api.post("/uploads/document", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const next = documents.filter((document) => document.type !== type);
      next.push({ type, name: file.name, url: data.url, upload_date: new Date().toISOString().slice(0, 10), expiry_date: "" });
      setValue("documents", next, { shouldDirty: true });
      toast.success(`${type} uploaded.`);
    } catch (error) {
      toast.error(error.response?.data?.message || `Could not upload ${type.toLowerCase()}.`);
    }
  };
  const updateDocument = (type, key, value) => {
    setValue("documents", documents.map((document) => document.type === type ? { ...document, [key]: value } : document), { shouldDirty: true });
  };
  const removeDocument = (type) => setValue("documents", documents.filter((document) => document.type !== type), { shouldDirty: true });

  const persistVehicle = async (data, action) => {
    if (imageUploadRef.current) {
      toast.error("Wait for image uploads to finish before saving.");
      return;
    }
    setSaving(true);
    clearErrors("registration_number");
    const payload = {
      ...data,
      status: data.publish_status === "Published" ? "Available" : (data.status || "Available"),
      images: data.images.map(({ url, view, isMain }) => ({ url, view, isMain })),
      documents: data.documents,
    };
    if (action === "draft") payload.publish_status = "Draft";
    if (action === "publish") payload.publish_status = "Published";
    try {
      if (id) await api.put(`/vehicles/${id}`, payload);
      else await api.post("/vehicles", payload);
      toast.success(action === "draft" ? "Draft saved." : id ? "Vehicle updated." : "Vehicle added to your fleet.");
      if (action === "another") {
        reset(emptyVehicle);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (action !== "draft") {
        navigate("/admin/products/all");
      } else {
        setValue("publish_status", "Draft");
      }
    } catch (error) {
      const message = error.response?.data?.message || "Vehicle could not be saved.";
      if (error.response?.status === 409) {
        setError("registration_number", { type: "server", message });
      }
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };
  const submitVehicle = (data) => persistVehicle(data, actionRef.current);
  const saveDraft = () => persistVehicle(getValues(), "draft");
  const creatorUserId = id ? storedCreatedBy : user?.user_id;
  const resetForm = () => {
    if (window.confirm("Reset all vehicle details entered on this form?")) {
      reset(emptyVehicle);
      toast.success("Form reset.");
    }
  };
  const deleteVehicle = async () => {
    if (!id || !window.confirm("Permanently delete this vehicle?")) return;
    try {
      await api.delete(`/vehicles/${id}`);
      toast.success("Vehicle deleted.");
      navigate("/admin/products/all");
    } catch (error) {
      toast.error(error.response?.data?.message || "Vehicle could not be deleted.");
    }
  };

  if (loading) {
    return <div className="flex min-h-[50vh] items-center justify-center text-sm font-medium text-slate-500"><LoaderCircle className="mr-2 animate-spin" size={18} /> Loading vehicle details…</div>;
  }

  return (
    <div className="mx-auto max-w-[1480px] space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Page Intro Banner Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <button
            type="button"
            onClick={() => navigate("/admin/products/all")}
            aria-label="Back to vehicles"
            className="mt-0.5 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
              Fleet Management
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
              {id ? "Edit Vehicle" : "Add New Vehicle"}
            </h1>
            <p className="mt-1 text-sm text-emerald-100/85">
              {id
                ? "Update vehicle details, rental rates, availability, and fleet documents."
                : "Register a new vehicle into your rental and taxi fleet inventory."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/admin/products/all")}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <CarFront size={14} />
            All Vehicles
          </button>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Sparkles size={15} />
            Preview Vehicle
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit(submitVehicle)} noValidate>
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            <FormSection icon={CarFront} title="Basic vehicle information" description="Start with the vehicle identity and registration details.">
              <FieldGrid fields={vehicleTextFields} register={register} errors={errors} columns="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" />
            </FormSection>

            <FormSection icon={Gauge} title="Vehicle specifications" description="Technical details help renters find the right ride.">
              <FieldGrid fields={specificationFields} register={register} errors={errors} columns="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" />
            </FormSection>

            <FormSection icon={Sparkles} title="Features & amenities" description="Select the amenities included with this vehicle.">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {featureOptions.map((feature) => {
                  const checked = (values.features || []).includes(feature);
                  return (
                    <label key={feature} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${checked ? "border-[#1AA728]/30 bg-[#F0FBF2] text-[#147D20]" : "border-slate-100 bg-slate-50/60 text-slate-600 hover:border-slate-200"}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => setValue("features", event.target.checked ? [...(values.features || []), feature] : (values.features || []).filter((item) => item !== feature), { shouldDirty: true })}
                        className="h-4 w-4 rounded border-slate-300 accent-[#1AA728]"
                      />
                      {feature}
                    </label>
                  );
                })}
              </div>
            </FormSection>

            <FormSection icon={CircleDollarSign} title="Vehicle pricing" description="Set rental rates and see the discounted, tax-inclusive daily rate.">
              <FieldGrid fields={pricingFields} register={register} errors={errors} columns="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" />
              <div className="mt-5 flex flex-col gap-4 rounded-xl border border-[#D8F1DC] bg-gradient-to-r from-[#F3FBF4] to-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#159323] shadow-sm"><CircleDollarSign size={19} /></span>
                  <div><p className="text-xs font-semibold text-slate-500">Estimated final price per day</p><p className="mt-0.5 text-[11px] text-slate-400">After discount and tax</p></div>
                </div>
                <p className="text-2xl font-extrabold tracking-tight text-[#147D20]">{money(dailyFinal)}<span className="ml-1 text-xs font-medium text-slate-400">/ day</span></p>
              </div>
            </FormSection>

            <FormSection icon={MapPin} title="Vehicle availability" description="Set the fleet status, operating area and rental windows.">
              <FieldGrid fields={availabilityFields} register={register} errors={errors} columns="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" />
            </FormSection>

            <FormSection icon={ImagePlus} title="Vehicle images & gallery" description="Upload up to 8 JPG, PNG or WEBP images. Maximum 5 MB per image.">
              <div
                onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => { event.preventDefault(); setDragging(false); handleImageFiles(event.dataTransfer.files); }}
                className={`rounded-2xl border-2 border-dashed px-5 py-8 text-center transition ${dragging ? "border-[#1AA728] bg-[#F0FBF2]" : "border-slate-200 bg-slate-50/70 hover:border-[#1AA728]/50"}`}
              >
                <input id="vehicle-images" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(event) => { handleImageFiles(event.target.files); event.target.value = ""; }} />
                <label htmlFor="vehicle-images" className="mx-auto flex max-w-sm cursor-pointer flex-col items-center">
                  <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#159323] shadow-sm"><UploadCloud size={22} /></span>
                  <span className="text-sm font-bold text-slate-800">Drop vehicle photos here</span>
                  <span className="mt-1 text-xs text-slate-500">or <span className="font-semibold text-[#159323]">browse files</span> from your device</span>
                  <span className="mt-3 text-[10px] font-medium uppercase tracking-wider text-slate-400">JPG · JPEG · PNG · WEBP</span>
                </label>
              </div>
              {uploadProgress > 0 && uploadProgress < 100 && <div className="mt-4"><div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-500"><span>Uploading images</span><span>{uploadProgress}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#1AA728] transition-all" style={{ width: `${uploadProgress}%` }} /></div></div>}
              {images.length > 0 && (
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {images.map((image, index) => (
                    <div key={`${image.url}-${index}`} className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white">
                      <div className="relative aspect-[4/3] bg-slate-100">
                        <img src={image.url} alt={image.view || `Vehicle view ${index + 1}`} className="h-full w-full object-cover" />
                        {image.isMain && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#1AA728] px-2 py-1 text-[9px] font-bold text-white"><Check size={10} /> Main image</span>}
                        {image.uploading && <div className="absolute inset-0 flex items-center justify-center bg-slate-900/35 text-white"><LoaderCircle className="animate-spin" size={20} /></div>}
                        <button type="button" disabled={isUploadingImages} onClick={() => removeImage(index)} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-slate-600 shadow-sm transition hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50" aria-label="Remove image"><X size={14} /></button>
                      </div>
                      <div className="space-y-2 p-2.5">
                        <select value={image.view} disabled={isUploadingImages} onChange={(event) => setImageView(index, event.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-[10px] font-semibold text-slate-600 outline-none focus:border-[#1AA728] disabled:bg-slate-50">
                          {imageViews.map((view) => <option key={view}>{view}</option>)}
                        </select>
                        {!image.isMain && <button type="button" disabled={image.uploading || isUploadingImages} onClick={() => makeMainImage(index)} className="text-[10px] font-semibold text-[#159323] disabled:opacity-40">Set as main image</button>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {images.length === 0 && <p className="mt-3 flex items-center gap-1 text-[11px] text-slate-400"><Info size={12} /> Your first image will be the main vehicle image.</p>}
            </FormSection>

            <FormSection icon={FileText} title="Vehicle documents" description="Add registration, insurance and compliance documents with expiry details.">
              <div className="space-y-3">
                {documentTypes.map((type) => {
                  const document = documents.find((item) => item.type === type);
                  return (
                    <div key={type} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 sm:p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${document ? "bg-[#EAF8EC] text-[#159323]" : "bg-white text-slate-400"}`}><FileText size={17} /></span>
                          <div className="min-w-0"><p className="text-xs font-bold text-slate-700">{type}</p><p className="truncate text-[10px] text-slate-400">{document ? `${document.name} · Uploaded ${document.upload_date}` : "No file added"}</p></div>
                        </div>
                        <div className="flex items-center gap-2">
                          {document && <button type="button" onClick={() => removeDocument(type)} className="rounded-lg p-2 text-slate-400 hover:bg-white hover:text-rose-600" aria-label={`Remove ${type}`}><Trash2 size={15} /></button>}
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-slate-600 transition hover:border-[#1AA728]/40 hover:text-[#159323]">
                            <Plus size={14} /> {document ? "Replace" : "Upload"}
                            <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => { uploadDocument(type, event.target.files?.[0]); event.target.value = ""; }} />
                          </label>
                        </div>
                      </div>
                      {document && (
                        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div><label className={labelClass}>Document name</label><input value={document.name} onChange={(event) => updateDocument(type, "name", event.target.value)} className={inputClass} /></div>
                          <div><label className={labelClass}>Expiry date</label><input type="date" value={document.expiry_date || ""} onChange={(event) => updateDocument(type, "expiry_date", event.target.value)} className={inputClass} /></div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </FormSection>

            <FormSection icon={ShieldCheck} title="Insurance & maintenance" description="Keep policy dates and service records in one place.">
              <FieldGrid fields={insuranceFields} register={register} errors={errors} columns="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4" />
              <div className="mt-4">
                <label className={labelClass} htmlFor="service_notes">Service notes</label>
                <textarea id="service_notes" {...register("service_notes")} rows={3} placeholder="Recent work, upcoming checks or maintenance details…" className={`${inputClass} resize-y`} />
              </div>
            </FormSection>

            <FormSection icon={FileText} title="Vehicle description" description="Give renters the details they need before booking.">
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  ["short_description", "Short description", 2, "A quick one-line summary shown in vehicle cards."],
                  ["description", "Full vehicle description", 4, "Describe the vehicle, comfort and ideal use cases."],
                  ["rental_terms", "Rental terms", 3, "Driving requirements, mileage terms and renter responsibilities."],
                  ["cancellation_policy", "Cancellation policy", 3, "Explain the cancellation and refund policy."],
                  ["additional_instructions", "Additional instructions", 3, "Pickup notes or other helpful instructions."],
                ].map(([name, label, rows, placeholder]) => (
                  <div key={name} className={name === "description" ? "sm:col-span-2" : ""}>
                    <label className={labelClass} htmlFor={name}>{label}</label>
                    <textarea id={name} {...register(name)} rows={rows} placeholder={placeholder} className={`${inputClass} resize-y`} />
                  </div>
                ))}
              </div>
            </FormSection>

            <FormSection icon={Sparkles} title="SEO & display settings" description="Control how the vehicle is presented in your rental catalogue.">
              <FieldGrid fields={displayFields} register={register} errors={errors} columns="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" />
              <div className="mt-4">
                <label className={labelClass} htmlFor="meta_description">Meta description</label>
                <textarea id="meta_description" {...register("meta_description")} rows={3} maxLength={300} placeholder="A concise search description for this vehicle…" className={`${inputClass} resize-y`} />
              </div>
            </FormSection>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-5">
            <div className="overflow-hidden rounded-2xl border border-[#153920] bg-[#071210] text-white shadow-[0_16px_40px_rgba(7,18,16,.16)]">
              <div className="relative overflow-hidden px-5 pb-5 pt-5">
                <div className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[#1AA728]/20 blur-3xl" />
                <div className="relative flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-[#2ADB79]" /> Fleet listing</span>
                  <span className="text-[10px] text-white/50">{id ? "EDIT MODE" : "NEW VEHICLE"}</span>
                </div>
                <p className="relative mt-5 text-xs font-medium text-white/55">Estimated daily rental</p>
                <p className="relative mt-1 text-3xl font-extrabold tracking-tight">{money(dailyFinal)}</p>
                <p className="relative mt-1 text-[11px] text-white/45">Tax and discount applied · per day</p>
                <div className="relative mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs">
                  <span className="text-white/55">Vehicle status</span><span className="rounded-full bg-[#1AA728]/15 px-2.5 py-1 font-semibold text-[#6FE395]">{values.status || "Available"}</span>
                </div>
              </div>
              <div className="border-t border-white/10 px-5 py-4">
                <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold text-white/75">Listing completeness</span><span className="text-xs font-bold text-[#6FE395]">{completion}%</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#1AA728] to-[#2ADB79] transition-all" style={{ width: `${completion}%` }} /></div>
                <p className="mt-2 text-[10px] text-white/40">Complete the required fields to publish your vehicle.</p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_rgba(16,24,40,.035)]">
              <h3 className="text-xs font-bold text-slate-800">Vehicle snapshot</h3>
              <div className="mt-3 overflow-hidden rounded-xl bg-slate-100">
                {images.find((image) => image.isMain) ? (
                  <img src={images.find((image) => image.isMain).url} alt="Main vehicle preview" className="aspect-[16/10] w-full object-cover" />
                ) : <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 text-slate-300"><CarFront size={36} /><span className="text-[10px] font-medium text-slate-400">Your main image appears here</span></div>}
              </div>
              <p className="mt-3 truncate text-sm font-bold text-slate-800">{values.name || "Your vehicle name"}</p>
              <p className="mt-0.5 truncate text-xs text-slate-500">{[values.brand, values.model, values.variant].filter(Boolean).join(" · ") || "Brand · Model · Variant"}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[values.category, values.transmission, values.seating_capacity ? `${values.seating_capacity} seats` : ""].filter(Boolean).map((tag) => <span key={tag} className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500">{tag}</span>)}
              </div>
            </div>

            <div className="rounded-2xl border border-[#D8F1DC] bg-[#F5FBF6] p-4">
              <div className="flex gap-2.5">
                <span className="mt-0.5 text-[#159323]"><BadgeCheck size={17} /></span>
                <div><p className="text-xs font-bold text-[#174D21]">Ready for your fleet</p><p className="mt-1 text-[11px] leading-relaxed text-[#5D7962]">Your registration number is checked for duplicates when you save.</p></div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_rgba(16,24,40,.035)]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Created By</p>
              <p className="mt-1 break-all text-sm font-semibold text-slate-700">
                {creatorUserId == null || creatorUserId === "" ? "Not available" : String(creatorUserId)}
              </p>
            </div>
          </aside>
        </div>

        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_rgba(16,24,40,.035)] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
          <div className="flex flex-wrap gap-2">
            {id && <button type="button" onClick={deleteVehicle} className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"><Trash2 size={15} /> Delete vehicle</button>}
            <button type="button" onClick={() => navigate("/admin/products/all")} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"><ArrowLeft size={15} /> Cancel</button>
            <button type="button" disabled={saving || isUploadingImages} onClick={resetForm} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"><RotateCcw size={14} /> Reset form</button>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" disabled={saving || isUploadingImages} onClick={saveDraft} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"><Save size={15} /> Save as draft</button>
            <button type="button" onClick={() => setPreviewOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"><Sparkles size={15} /> Preview</button>
            {!id && <button type="submit" disabled={saving || isUploadingImages} onClick={() => { actionRef.current = "another"; }} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1AA728]/25 bg-[#F1FBF2] px-4 py-2.5 text-xs font-bold text-[#168522] transition hover:bg-[#E7F8E9] disabled:opacity-50"><Plus size={15} /> Save & add another</button>}
            <button type="submit" disabled={saving || isUploadingImages} onClick={() => { actionRef.current = "publish"; }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1AA728] px-5 py-2.5 text-xs font-bold text-white shadow-[0_6px_14px_rgba(26,167,40,.22)] transition hover:bg-[#168F23] disabled:cursor-not-allowed disabled:opacity-60">
              {saving ? <LoaderCircle size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
              {saving ? "Saving…" : id ? "Save changes" : "Add vehicle"} <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </form>

      {previewOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setPreviewOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="vehicle-preview-title"
              className="my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-gradient-to-r from-[#002F28] to-[#004D40] px-6 py-4 text-white">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#F5C45E]">
                    Listing preview
                  </p>
                  <h2 id="vehicle-preview-title" className="mt-1 text-lg font-extrabold">
                    {values.name || "New vehicle"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"
                  aria-label="Close preview"
                >
                  <X size={18} />
                </button>
              </div>
              {images.length > 0 ? (
                <img
                  src={resolveMediaUrl((images.find((image) => image.isMain) || images[0]).url)}
                  alt="Vehicle listing"
                  className="aspect-[16/8] w-full bg-slate-100 object-cover"
                />
              ) : (
                <div className="flex aspect-[16/8] items-center justify-center bg-slate-100 text-slate-400">
                  <ImagePlus size={32} />
                </div>
              )}
              <div className="p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <p className="text-xl font-bold text-slate-900">
                      {[values.brand, values.model, values.variant].filter(Boolean).join(" ") ||
                        "Brand · Model"}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin size={13} /> {values.vehicle_location || "Location not specified"}
                    </p>
                  </div>
                  <p className="text-lg font-extrabold text-[#159323]">
                    {money(dailyFinal)}
                    <span className="text-xs font-medium text-slate-400"> / day</span>
                  </p>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  {values.short_description ||
                    values.description ||
                    "Vehicle description will appear here."}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {[
                    values.category,
                    values.fuel_type,
                    values.transmission,
                    values.seating_capacity ? `${values.seating_capacity} seats` : "",
                  ]
                    .filter(Boolean)
                    .map((tag) => (
                      <span
                        key={tag}
                        className="rounded-lg bg-[#F1FBF2] px-3 py-1.5 text-xs font-semibold text-[#168522]"
                      >
                        {tag}
                      </span>
                    ))}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
