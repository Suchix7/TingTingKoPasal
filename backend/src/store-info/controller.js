import StoreInfo from "../models/StoreInfo.js";

// the shop's Instagram until another is saved
export const DEFAULT_INSTAGRAM = "tingtingkopasal";

// "@name", "name" or an instagram.com link -> "name" ("" when it isn't one)
export const cleanInstagram = (value) => {
  let v = String(value ?? "").trim();
  const link = v.match(/instagram\.com\/([^/?#\s]+)/i);
  if (link) v = link[1];
  v = v.replace(/^@/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(v) ? v : "";
};

// Phone number or wa.me link -> digits with country code ("" when invalid/empty)
export const cleanWhatsapp = (value) => {
  let v = String(value ?? "").trim();
  if (!v) return "";
  const waLink = v.match(/(?:wa\.me\/|whatsapp\.com\/send\?phone=)(\+?\d+)/i);
  if (waLink) v = waLink[1];
  let digits = v.replace(/[^\d]/g, "").replace(/^00/, "");
  // 10-digit Nepali mobile numbers (98.../97...) -> prepend 977
  if (/^9[78]\d{8}$/.test(digits)) digits = `977${digits}`;
  return digits.length >= 7 && digits.length <= 15 ? digits : "";
};

export const isDiscountsActive = (doc) => {
  if (doc?.discountsEnabled === false) return false;
  if (doc?.saleEndsAt && Date.now() > new Date(doc.saleEndsAt).getTime()) return false;
  return true;
};

const toApiStore = (doc) => ({
  id: doc._id.toString(),
  store_name: doc.storeName,
  address: doc.address,
  phone: doc.phone,
  map_url: doc.mapUrl || "",
  instagram: doc.instagram ?? DEFAULT_INSTAGRAM,
  whatsapp: doc.whatsapp !== undefined ? doc.whatsapp : cleanWhatsapp(doc.phone),
  pan_vat_number: doc.panVatNumber,
  discounts_enabled: doc.discountsEnabled !== false,
  discounts_active: isDiscountsActive(doc),
  sale_ends_at: doc.saleEndsAt || null,
  created_at: doc.createdAt,
  updated_at: doc.updatedAt,
});

export const createStore = async (req, res) => {
  try {
    const { store_name, address, phone, pan_vat_number, map_url, instagram, whatsapp, discounts_enabled } = req.body;

    if (!store_name || !address || !phone) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields",
      });
    }

    const trimmedStoreName = store_name.trim();
    const trimmedAddress = address.trim();
    const trimmedPhone = phone.trim();
    const trimmedPanVatNumber = String(pan_vat_number || "").trim();

    if (!trimmedStoreName || !trimmedAddress || !trimmedPhone) {
      return res.status(400).json({
        success: false,
        message: "All store fields are required",
      });
    }

    const existingStore = await StoreInfo.findOne();

    if (existingStore) {
      return res.status(409).json({
        success: false,
        message: "Store information already exists",
      });
    }

    const newStore = await StoreInfo.create({
      storeName: trimmedStoreName,
      address: trimmedAddress,
      phone: trimmedPhone,
      panVatNumber: trimmedPanVatNumber,
      mapUrl: String(map_url || "").trim(),
      instagram: instagram === undefined ? DEFAULT_INSTAGRAM : cleanInstagram(instagram),
      whatsapp: whatsapp === undefined ? cleanWhatsapp(trimmedPhone) : cleanWhatsapp(whatsapp),
      discountsEnabled: discounts_enabled !== undefined ? Boolean(discounts_enabled) : true,
    });

    return res.status(201).json({
      success: true,
      message: "Store created successfully",
      data: toApiStore(newStore),
    });
  } catch (error) {
    console.error("Create store error:", error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A store with this PAN/VAT number already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const getStore = async (req, res) => {
  try {
    const store = await StoreInfo.findOne();

    if (!store) {
      return res.status(404).json({
        success: false,
        message: "Store information not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: toApiStore(store),
    });
  } catch (error) {
    console.error("Get store error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const updateStore = async (req, res) => {
  try {
    const { store_name, address, phone, pan_vat_number, map_url, instagram, whatsapp, discounts_enabled } = req.body;

    const existingStore = await StoreInfo.findOne();

    if (!existingStore) {
      return res.status(404).json({
        success: false,
        message: "Store information not found",
      });
    }

    const updatedStoreName =
      store_name !== undefined ? store_name.trim() : existingStore.storeName;

    const updatedAddress =
      address !== undefined ? address.trim() : existingStore.address;

    const updatedPhone =
      phone !== undefined ? phone.trim() : existingStore.phone;

    const updatedPanVatNumber =
      pan_vat_number !== undefined
        ? pan_vat_number.trim()
        : existingStore.panVatNumber;

    if (!updatedStoreName) {
      return res.status(400).json({
        success: false,
        message: "Store name is required",
      });
    }

    if (!updatedAddress) {
      return res.status(400).json({
        success: false,
        message: "Address is required",
      });
    }

    if (!updatedPhone) {
      return res.status(400).json({
        success: false,
        message: "Phone number is required",
      });
    }

    existingStore.storeName = updatedStoreName;
    existingStore.address = updatedAddress;
    existingStore.phone = updatedPhone;
    if (map_url !== undefined) existingStore.mapUrl = String(map_url || "").trim();
    if (instagram !== undefined) existingStore.instagram = cleanInstagram(instagram);
    if (whatsapp !== undefined) existingStore.whatsapp = cleanWhatsapp(whatsapp);
    if (discounts_enabled !== undefined) existingStore.discountsEnabled = Boolean(discounts_enabled);
    existingStore.panVatNumber = updatedPanVatNumber;

    await existingStore.save();

    return res.status(200).json({
      success: true,
      message: "Store updated successfully",
      data: toApiStore(existingStore),
    });
  } catch (error) {
    console.error("Update store error:", error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A store with this PAN/VAT number already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const deleteStore = async (req, res) => {
  try {
    const existingStore = await StoreInfo.findOne();

    if (!existingStore) {
      return res.status(404).json({
        success: false,
        message: "Store information not found",
      });
    }

    await StoreInfo.deleteOne({ _id: existingStore._id });

    return res.status(200).json({
      success: true,
      message: "Store deleted successfully",
    });
  } catch (error) {
    console.error("Delete store error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
