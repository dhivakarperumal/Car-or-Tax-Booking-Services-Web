import { useState } from "react";
import { toast } from "react-hot-toast";
import {
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

function DriverDocumentUploadField({
  label,
  value,
  onChange,
  required = false,
  endpoint = "/uploads/document",
  fieldName = "document",
  accept = "image/jpeg,image/png,image/webp,application/pdf",
  helperText = "JPG, PNG, WEBP or PDF up to 10 MB",
  compact = false,
}) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const isPdf = typeof value === "string" && value.toLowerCase().endsWith(".pdf");
  const resolvedUrl = value ? resolveMediaUrl(value) : "";

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const payload = new FormData();
    payload.append(fieldName, file);

    setUploading(true);
    setProgress(8);

    try {
      const { data } = await api.post(endpoint, payload, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setProgress(Math.min(98, Math.max(10, percent)));
          }
        },
      });

      const uploadedUrl = data?.url || data?.filePath || data?.path || "";
      if (!uploadedUrl) {
        throw new Error("Upload succeeded without a file URL.");
      }
      setProgress(100);
      onChange(uploadedUrl);
      toast.success(`${label} uploaded.`);
    } catch (error) {
      console.error(`Failed uploading ${label}:`, error);
      toast.error(error.response?.data?.message || `Failed to upload ${label}.`);
      setProgress(0);
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-700">
          {label} {required && <span className="text-rose-500">*</span>}
        </span>
        {value && !uploading && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F766E]">
            <CheckCircle2 size={12} aria-hidden="true" />
            Uploaded
          </span>
        )}
      </div>

      {value ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
          <div className="flex min-w-0 items-center gap-3">
            {isPdf ? (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-[#004D40]">
                <FileText size={22} aria-hidden="true" />
              </div>
            ) : (
              <img
                src={resolvedUrl}
                alt={label}
                className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 object-cover"
              />
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-800">{label}</p>
              <a
                href={resolvedUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-semibold text-[#0F766E] underline"
              >
                Preview file
              </a>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:border-[#004D40] hover:text-[#004D40]">
              <RefreshCw size={12} aria-hidden="true" />
              Replace
              <input
                type="file"
                accept={accept}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                onChange("");
                setProgress(0);
              }}
              aria-label={`Remove ${label}`}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50"
            >
              <Trash2 size={12} aria-hidden="true" />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <label
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 text-center transition hover:border-[#004D40]/60 hover:bg-emerald-50/30 ${
            compact ? "p-3.5" : "p-5"
          }`}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#004D40] shadow-xs">
            {fieldName === "image" ? <ImageIcon size={18} /> : <UploadCloud size={18} />}
          </div>
          <p className="mt-2 text-xs font-bold text-slate-700">
            {uploading ? `Uploading... ${progress}%` : `Click to upload ${label}`}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">{helperText}</p>
          <input
            type="file"
            accept={accept}
            disabled={uploading}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      )}

      {uploading && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-[#004D40] transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}

export default DriverDocumentUploadField;
