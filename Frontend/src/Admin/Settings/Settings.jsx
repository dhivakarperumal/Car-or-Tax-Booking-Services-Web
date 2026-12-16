import { Link } from "react-router-dom";
import {
  FiArrowRight,
  FiFileText,
  FiHash,
  FiPercent,
  FiPrinter,
  FiTag,
  FiUser,
} from "react-icons/fi";

const settingsLinks = [
  {
    title: "Receipt Settings",
    description:
      "Configure the studio logo, shop name, contact information, address, and footer printed on bills.",
    path: "/admin/settings/receipt",
    label: "Configure receipt",
    icon: <FiPrinter />,
  },
  {
    title: "GST & Tax Settings",
    description:
      "Configure GST slabs (0%–28%), exclusive or inclusive pricing mode, CGST/SGST split, GSTIN, and SAC code.",
    path: "/admin/settings/gst",
    label: "Configure GST",
    icon: <FiFileText />,
  },
  {
    title: "Code Generation",
    description:
      "Customize the boutique prefix, record type codes, separators, and sequence length used for new records.",
    path: "/admin/settings/codes",
    label: "Configure codes",
    icon: <FiHash />,
  },
  {
    title: "Coupon Management",
    description:
      "Create and manage discount codes, validity periods, usage limits, and product eligibility.",
    path: "/admin/coupons",
    label: "Manage coupons",
    icon: <FiTag />,
  },
  {
    title: "Tag Offers Management",
    description:
      "Create promotions, set discount percentages, and choose which offers appear in the website header.",
    path: "/admin/tagoffers",
    label: "Manage offers",
    icon: <FiPercent />,
  },
  {
    title: "Profile & Security",
    description:
      "Update your personal details, profile photo, password, and notification preferences.",
    path: "/admin/profile",
    label: "Open profile",
    icon: <FiUser />,
  },
];

const Settings = () => {
  return (
    <div className="min-h-screen space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
          System Preferences
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Admin Settings</h1>
        <p className="mt-1 text-sm text-emerald-100/85">
          Manage billing receipts, record ID prefixes, promo coupons, header tag offers, and account security.
        </p>
      </div>

      {/* Settings Directory Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {settingsLinks.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className="group flex flex-col justify-between rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-[#004D40]/40 hover:shadow-md"
          >
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8FAF9] text-xl text-[#004D40] ring-1 ring-[#E2E8E5] transition group-hover:bg-[#004D40] group-hover:text-[#F5C45E]">
                {item.icon}
              </div>
              <h2 className="mt-4 text-lg font-extrabold text-slate-800">{item.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{item.description}</p>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-extrabold uppercase tracking-wider text-[#004D40]">
              <span>{item.label}</span>
              <FiArrowRight className="text-base transition group-hover:translate-x-1" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default Settings;
