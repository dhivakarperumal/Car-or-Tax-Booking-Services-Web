import api from "../../api";

export async function getReceiptSettings() {
  const { data } = await api.get("/receipt-settings");
  return {
    ...data,
    shopName: data.businessName || data.shopName || "",
    gstNumber: data.gstin || data.gstNumber || "",
    footerMessage: data.footerNote || data.footerMessage || "",
  };
}
