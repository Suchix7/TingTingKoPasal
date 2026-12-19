import mongoose from "mongoose";

const storeInfoSchema = new mongoose.Schema(
  {
    storeName: { type: String, default: "" },
    address: { type: String, default: "" },
    phone: { type: String, default: "" },
    // Google Maps link opened when a customer taps the location
    mapUrl: { type: String, default: "" },
    // Instagram username for the "message us" button on the shop ("" hides it)
    instagram: { type: String, default: "tingtingkopasal" },
    // WhatsApp number (with country code) for the "message us" button on the shop ("" hides it)
    whatsapp: { type: String },
    panVatNumber: { type: String, default: "" },
    // When enabled, customer shop shows promotional banner and crossed-out discount prices
    discountsEnabled: { type: Boolean, default: true },
    // Optional end timestamp for the active seasonal sale (null = no expiry)
    saleEndsAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export default mongoose.model("StoreInfo", storeInfoSchema);
