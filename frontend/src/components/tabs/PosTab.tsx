"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useProducts, useProductModels } from "@/hooks/useProducts";
import { getActiveProductPrice } from "@/lib/pricing";
import { compareModelOrSize } from "@/lib/phoneModels";
import { usePaymentMethods } from "@/hooks/usePaymentMethods";
import { useCreateSale, useUploadSalePaymentProof } from "@/hooks/useSales";
import {
  Search,
  CreditCard,
  Banknote,
  QrCode,
  Package,
  X,
  ShoppingCart,
  ChevronDown,
} from "lucide-react";
import {
  useCustomers,
  Customer,
} from "@/hooks/useCustomers";
import CustomerModal from "@/components/customers/modal";
import CustomerPurchasesModal from "@/components/customers/CustomerPurchasesModal";
import BillingSection from "@/components/pos/billing";
import type { PaymentMethod } from "@/hooks/usePaymentMethods";
import type { Product } from "@/hooks/useProducts";
import ProductGrid from "@/components/pos/productGrid";
import ScrollTopButton from "@/components/pos/ScrollTopButton";
import { useCategoryOrder } from "@/hooks/useCategories";
import type { SalePayment } from "@/hooks/useSales";
import toast from "react-hot-toast";
import { useDebounced } from "@/hooks/useDebounced";
import ReceiptPrinter, { ReceiptData } from "@/components/pos/ReceiptPrinter";
import { prepareReceiptData } from "@/utils/receiptHelper";
import { useStore } from "@/hooks/useStoreInfo";
import Tn from "@/components/layout/Tn";
import { linePhoto } from "@/components/catalog/image";
import { useLang } from "@/lib/i18n";
import { byLabel } from "@/lib/sortOptions";
import { CardGridSkeleton, SlowNotice } from "@/components/layout/Skeleton";
export type CartItem = {
  product_id: string;
  product_name: string;
  sku: string;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  tax_amount?: number;
  tax_inclusive?: boolean;
  total_price: number;
  batch_id?: string;
  batch_number?: string;
  // the line's colour photo, or the product's cover
  photo_url?: string | null;
  cost_price?: number;
  // Optional: price actually charged when lower than the marked unit_price
  sold_price?: number;
  discount_reason?: string;
};

// Single place that works out an item's discount and line total, so quantity,
// tax and "sold at" changes can never disagree with each other.
const repriceItem = (item: CartItem): CartItem => {
  const discount =
    item.sold_price !== undefined && item.sold_price < item.unit_price
      ? Math.round((item.unit_price - item.sold_price) * item.quantity * 100) / 100
      : 0;
  const gross = item.unit_price * item.quantity - discount;
  const tax = (item.tax_amount || 0) * item.quantity;

  return {
    ...item,
    discount_amount: discount,
    total_price: item.tax_inclusive ? gross : gross + tax,
  };
};

export default function PointOfSalesPage() {
  const { t, tn, lang } = useLang();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 300);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  const [showQrModal, setShowQrModal] = useState(false);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [selectedCustomerObj, setSelectedCustomerObj] =
    useState<Customer | null>(null);
  const [viewPurchasesCustomer, setViewPurchasesCustomer] =
    useState<Customer | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null,
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | "all">(
    "all",
  );
  const [isDiscountEnabled, setIsDiscountEnabled] = useState(false);
  // Cash on Delivery: order goes out now, saved as Pending until paid
  const [isCod, setIsCod] = useState(false);
  const [notes, setNotes] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  // Below xl the layout stacks (products above, bill below). The bill
  // stays in normal document flow - a sticky summary bar just scrolls to
  // it, rather than trying to overlay it as a fixed sheet.
  const billingRef = useRef<HTMLDivElement>(null);
  // the products section (the "back to top" button watches it scroll)
  const productsRef = useRef<HTMLDivElement>(null);
  // is the bill on screen? (mobile bar then offers to go back to products)
  const [billInView, setBillInView] = useState(false);
  useEffect(() => {
    const el = billingRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setBillInView(entry.isIntersecting),
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // every category, in the same order as the shop
  const { data: categoriesData } = useCategoryOrder();

  const categories = categoriesData ?? [];

  // Phone model chosen inside a category, e.g. "iPhone 13 Pro" under Covers
  const [selectedModel, setSelectedModel] = useState("");
  const [sortBy, setSortBy] = useState<
    "" | "price_asc" | "price_desc" | "name_asc"
  >("");
  // "Load more" just grows the page size; it resets whenever a filter changes
  const PAGE_SIZE = 48;
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [lastCategoryId, setLastCategoryId] = useState(selectedCategoryId);
  if (selectedCategoryId !== lastCategoryId) {
    setLastCategoryId(selectedCategoryId);
    setSelectedModel("");
  }
  const filterKey = `${debouncedSearch}|${selectedCategoryId}|${selectedModel}|${sortBy}`;
  const [lastFilterKey, setLastFilterKey] = useState(filterKey);
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey);
    setLimit(PAGE_SIZE);
  }

  // phone models (or sizes) in the chosen category, for the model list
  const { data: categoryModels = [] } = useProductModels(
    selectedCategoryId === "all" ? "" : selectedCategoryId,
  );
  // One straight line: sizes S, M, L..., iPhone X ... 11, 11 Pro, 12..., others A-Z
  const sortedModels = useMemo(
    () =>
      // Sold-out models are hidden (the selected one stays so it can be cleared)
      categoryModels
        .filter((m) => m.quantity > 0 || m.model === selectedModel)
        .sort((a, b) => compareModelOrSize(a.model, b.model)),
    [categoryModels, selectedModel],
  );

  const {
    data: productsData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useProducts({
    search: debouncedSearch.trim(),
    status: "Active",
    page: 1,
    limit,
    category: selectedCategoryId === "all" ? "" : selectedCategoryId,
    model: selectedModel,
    sort: sortBy,
  });
  const totalProducts = productsData?.totalCount ?? 0;
  // Still fetching a bigger page while the current one is on screen
  const isLoadingMore =
    isFetching && (productsData?.data.length ?? 0) < limit &&
    (productsData?.data.length ?? 0) < totalProducts;
  const hasActiveFilters =
    search !== "" ||
    selectedCategoryId !== "all" ||
    sortBy !== "";
  const clearFilters = () => {
    setSearch("");
    setSelectedCategoryId("all");
    setSelectedModel("");
    setSortBy("");
  };

  const { data: storeData } = useStore();
  const store = storeData?.data || null;
  const discountsActive =
    (store as { discounts_active?: boolean; discounts_enabled?: boolean } | null)
      ?.discounts_active ??
    store?.discounts_enabled !== false;

  const { data: paymentMethodsData, isLoading: paymentMethodsLoading } =
    usePaymentMethods(1, 100, "Active");
  const [payments, setPayments] = useState<SalePayment[]>([]);
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null);
  const uploadPaymentProof = useUploadSalePaymentProof();

  const createSale = useCreateSale();
  const { data: customersData } = useCustomers(1, 100, "", "Active");

  const customers = customersData?.data ?? [];

  const selectedBillCustomer =
    (customerId && selectedCustomerObj?.id === customerId
      ? selectedCustomerObj
      : customers.find((customer) => customer.id === customerId)) ||
    selectedCustomerObj ||
    null;

  const products = productsData?.data ?? [];
  const paymentMethods = paymentMethodsData?.data ?? [];

  // Calculate subtotal (before tax)
  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.unit_price * item.quantity,
    0,
  );

  // Calculate total tax from all products
  const totalTax = cartItems.reduce(
    (sum, item) => sum + (item.tax_amount || 0) * item.quantity,
    0,
  );

  // Calculate total price including tax (considering tax inclusive)
  const totalWithTax = cartItems.reduce((sum, item) => {
    const basePrice = item.unit_price * item.quantity;
    const taxAmount = (item.tax_amount || 0) * item.quantity;

    if (item.tax_inclusive) {
      // If tax inclusive, total_price already includes tax
      return sum + item.total_price - item.discount_amount;
    } else {
      // If tax exclusive, add tax on top
      return sum + item.total_price + taxAmount - item.discount_amount;
    }
  }, 0);

  const paidAmount = payments.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0,
  );

  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">(
    "percentage",
  );
  const [discountValue, setDiscountValue] = useState(0);

  const grandTotal = useMemo(() => {
    let total = cartItems.reduce((sum, item) => sum + item.total_price, 0);

    // Apply global discount
    total -= discountAmount;

    return Math.max(0, total);
  }, [cartItems, discountAmount]);

  const changeAmount = Math.max(paidAmount - grandTotal, 0);
  const remainingAmount = Math.max(grandTotal - paidAmount, 0);

  const cartSummary = {
    subtotal,
    totalItems: cartItems.reduce(
      (sum, item) => sum + Number(item.quantity || 0),
      0,
    ),
    grandTotal,
    changeAmount,
    remainingAmount,
  };

  const selectedPaymentMethod = paymentMethods.find(
    (method: PaymentMethod) =>
      method.id ===
      payments.find((payment) => payment.payment_method_id)?.payment_method_id,
  );

  const addToCart = (
    product: Product,
    unitPrice?: number,
    batchId?: string,
  ) => {
    const selectedBatch = batchId
      ? product.batches?.find((b) => b.id === batchId)
      : null;

    const active = getActiveProductPrice(product, selectedBatch);
    const hasCustomPrice =
      unitPrice !== undefined &&
      unitPrice > 0 &&
      unitPrice !== active.regular &&
      unitPrice !== active.price;
    const hasDiscount = discountsActive && !hasCustomPrice && active.hasDiscount;
    const regular = hasCustomPrice ? unitPrice : active.regular;
    const finalPrice = hasCustomPrice
      ? unitPrice
      : discountsActive
        ? active.price
        : active.regular;
    const discountAmount = hasDiscount
      ? Math.max(regular - finalPrice, 0)
      : 0;

    const costPrice = selectedBatch?.cost_price ?? product.cost_price;

    const availableStock = selectedBatch
      ? selectedBatch.quantity
      : product.stock_quantity;

    if (availableStock <= 0) return;

    setCartItems((prev) => {
      const existingItem = prev.find(
        (item) =>
          item.product_id === product.id &&
          (batchId ? item.batch_id === batchId : !item.batch_id),
      );

      if (existingItem) {
        if (existingItem.quantity >= availableStock) return prev;

        return prev.map((item) => {
          if (
            item.product_id !== product.id ||
            (batchId ? item.batch_id !== batchId : item.batch_id)
          )
            return item;

          return repriceItem({ ...item, quantity: item.quantity + 1 });
        });
      }

      return [
        ...prev,
        {
          product_id: product.id,
          product_name: product.product_name,
          sku: product.sku,
          quantity: 1,
          unit_price: regular,
          sold_price: hasDiscount ? finalPrice : undefined,
          discount_amount: discountAmount,
          tax_amount: 0,
          tax_inclusive: false,
          total_price: finalPrice,
          cost_price: costPrice,
          batch_id: batchId,
          batch_number: selectedBatch?.batch_number,
          photo_url: linePhoto(product, selectedBatch),
        },
      ];
    });
  };

  // Updated removeFromCart function
  const removeFromCart = (productId: string, batchId?: string) => {
    setCartItems((prev) =>
      prev.filter((item) => {
        if (batchId) {
          // Remove specific batch item
          return !(item.product_id === productId && item.batch_id === batchId);
        } else {
          // Remove standard (non-batch) item
          return !(item.product_id === productId && !item.batch_id);
        }
      }),
    );
  };

  // Updated updateQuantity function
  const updateQuantity = (
    productId: string,
    delta: number,
    batchId?: string,
  ) => {
    setCartItems((prev) =>
      prev.map((item) => {
        // Check if this is the correct item to update
        const isCorrectItem = batchId
          ? item.product_id === productId && item.batch_id === batchId
          : item.product_id === productId && !item.batch_id;

        if (!isCorrectItem) return item;

        const product = products.find((p) => p.id === productId);
        const newQuantity = item.quantity + delta;

        if (newQuantity <= 0) return item;
        // Stock limit comes from the phone model / batch when one was chosen
        const stockLimit = item.batch_id
          ? (product?.batches?.find((b) => b.id === item.batch_id)?.quantity ??
            product?.stock_quantity ??
            0)
          : (product?.stock_quantity ?? 0);
        if (product && newQuantity > stockLimit) {
          return item;
        }

        return repriceItem({ ...item, quantity: newQuantity });
      }),
    );
  };

  // Updated updateProductTax function
  const updateProductTax = (
    productId: string,
    taxAmount: number,
    batchId?: string,
  ) => {
    setCartItems((prev) =>
      prev.map((item) => {
        const isCorrectItem = batchId
          ? item.product_id === productId && item.batch_id === batchId
          : item.product_id === productId && !item.batch_id;

        if (!isCorrectItem) return item;

        return repriceItem({ ...item, tax_amount: taxAmount });
      }),
    );
  };

  // Updated updateProductTaxInclusive function
  const updateProductTaxInclusive = (
    productId: string,
    isInclusive: boolean,
    batchId?: string,
  ) => {
    setCartItems((prev) =>
      prev.map((item) => {
        const isCorrectItem = batchId
          ? item.product_id === productId && item.batch_id === batchId
          : item.product_id === productId && !item.batch_id;

        if (!isCorrectItem) return item;

        return repriceItem({ ...item, tax_inclusive: isInclusive });
      }),
    );
  };

  // Optional per-item "sold at" price (lower than marked) and the reason why.
  // Works the same for cash and online payments: the discount is stored on
  // the sale item, and the payment is whatever was actually paid.
  const updateItemDiscount = (
    productId: string,
    batchId: string | undefined,
    patch: { sold_price?: number | undefined; discount_reason?: string },
  ) => {
    setCartItems((prev) =>
      prev.map((item) => {
        const isCorrectItem = batchId
          ? item.product_id === productId && item.batch_id === batchId
          : item.product_id === productId && !item.batch_id;

        if (!isCorrectItem) return item;

        return repriceItem({ ...item, ...patch });
      }),
    );
  };

  const clearBill = () => {
    setCartItems([]);
    setPayments([]);
    setPaymentProofFile(null);
    setShowQrModal(false);
    setCustomerId(null);
    setSelectedCustomerObj(null);
    setDiscountAmount(0);
    setDiscountValue(0);
    setIsDiscountEnabled(false);
    setIsCod(false);
    setNotes("");
  };

  // Cash on Delivery: nothing is paid now. The order is saved as Pending
  // (stock goes out with it) and is completed from Sales once paid.
  const handleCodCheckout = () => {
    if (!customerId) {
      toast.error(t("Choose the customer this order goes to."));
      return;
    }

    const totalTaxAmount = cartItems.reduce(
      (sum, item) => sum + (item.tax_amount || 0) * item.quantity,
      0,
    );
    const hasTaxInclusive = cartItems.some((item) => item.tax_inclusive);

    createSale.mutate(
      {
        invoice_no: `INV-${Date.now()}`,
        customer_id: customerId,
        customer_name: selectedBillCustomer?.name ?? null,
        customer_phone: selectedBillCustomer?.phone ?? null,
        customer_address: selectedBillCustomer?.address ?? null,
        subtotal,
        tax_amount: totalTaxAmount,
        discount_amount: discountAmount,
        grand_total: grandTotal,
        paid_amount: 0,
        change_amount: 0,
        remaining_amount: grandTotal,
        payments: [],
        payment_status: "Unpaid",
        sale_status: "Pending",
        is_cod: true,
        notes: notes.trim() || null,
        items: cartItems.map((item) => ({
          ...item,
          tax_amount: item.tax_amount || 0,
          tax_inclusive: item.tax_inclusive || false,
        })),
        is_tax_inclusive: hasTaxInclusive,
      },
      {
        onSuccess: (data) => {
          const receipt = prepareReceiptData(
            data.data.invoice_no || `INV-${Date.now()}`,
            cartItems,
            [],
            paymentMethods,
            {
              subtotal,
              discountAmount,
              taxAmount: totalTaxAmount,
              grandTotal,
              paidAmount: 0,
              changeAmount: 0,
              remainingAmount: grandTotal,
            },
            {
              customerName: selectedBillCustomer?.name,
              customerPhone: selectedBillCustomer?.phone,
              cashierName: "Admin",
              notes: `CASH ON DELIVERY - collect Rs. ${grandTotal.toLocaleString()}${
                selectedBillCustomer?.address
                  ? ` | Deliver to: ${selectedBillCustomer.address}`
                  : ""
              }${notes.trim() ? ` | ${notes.trim()}` : ""}`,
              paymentStatus: "COD - PENDING",
              store,
            },
          );
          setReceiptData(receipt);
          setShowReceipt(true);
          clearBill();
          toast.success(t("COD order placed - pending payment"));
        },
      },
    );
  };

  const handleCheckout = () => {
    if (cartItems.length === 0) {
      toast.error(t("Please add at least one product to the cart"));
      return;
    }
    if (isCod) {
      handleCodCheckout();
      return;
    }
    const validPayments = payments.filter(
      (payment) => payment.payment_method_id && Number(payment.amount) > 0,
    );

    // A Rs 0 bill can go through without any payment method
    if (validPayments.length === 0 && grandTotal > 0) {
      toast.error(t("Please add at least one valid payment method"));
      return;
    }

    if (customerId === null && paidAmount < grandTotal) {
      toast.error(t("Please select a customer or adjust the payment amount"));
      return;
    }

    if (changeAmount > 0) {
      toast.error(
        t("Change amount is greater than 0. Please adjust the payment amount."),
      );
      return;
    }

    // Calculate total tax from all products
    const totalTaxAmount = cartItems.reduce(
      (sum, item) => sum + (item.tax_amount || 0) * item.quantity,
      0,
    );

    const hasTaxInclusive = cartItems.some((item) => item.tax_inclusive);

    createSale.mutate(
      {
        invoice_no: `INV-${Date.now()}`,
        customer_id: customerId,
        customer_name: selectedBillCustomer?.name ?? null,
        customer_phone: selectedBillCustomer?.phone ?? null,
        customer_address: selectedBillCustomer?.address ?? null,
        subtotal: subtotal,
        tax_amount: totalTaxAmount,
        discount_amount: discountAmount,
        grand_total: grandTotal,
        paid_amount: paidAmount,
        change_amount: changeAmount,
        remaining_amount: remainingAmount,
        payments: validPayments,
        payment_status: paidAmount >= grandTotal ? "Paid" : "Partial",
        sale_status: "Completed",
        notes: notes.trim() || null,
        items: cartItems.map((item) => ({
          ...item,
          tax_amount: item.tax_amount || 0,
          tax_inclusive: item.tax_inclusive || false,
        })),
        is_tax_inclusive: hasTaxInclusive,
      },
      {
        onSuccess: (data) => {
          const receipt = prepareReceiptData(
            data.data.invoice_no || `INV-${Date.now()}`,
            cartItems,
            validPayments,
            paymentMethods,
            {
              subtotal,
              discountAmount,
              taxAmount: totalTaxAmount,
              grandTotal,
              paidAmount,
              changeAmount,
              remainingAmount,
            },
            {
              customerName: selectedBillCustomer?.name,
              customerPhone: selectedBillCustomer?.phone,
              cashierName: "Admin",
              notes: notes.trim() || undefined,
              store,
            },
          );

          if (paymentProofFile && data.data.id) {
            uploadPaymentProof.mutate({
              id: data.data.id,
              file: paymentProofFile,
            });
          }

          setReceiptData(receipt);
          setShowReceipt(true);
          setCartItems([]);
          setPayments([]);
          setPaymentProofFile(null);
          setShowQrModal(false);
          setCustomerId(null);
          setDiscountAmount(0);
          setDiscountValue(0);
          setIsDiscountEnabled(false);
          toast.success(t("Sale completed successfully"));
        },
      },
    );
  };

  const resetSale = () => {
    setPayments([]);
    setCustomerId(null);
    setDiscountAmount(0);
    setDiscountValue(0);
    setIsDiscountEnabled(false);
    setSelectedCategoryId("all");
  };

  return (
    // At xl the POS fills the shell's <main> (which already sits under the
    // app header), and the product grid and the bill each scroll on their own.
    <div className="h-auto xl:h-full xl:min-h-0 flex flex-col xl:flex-row gap-4 p-4 pb-[calc(5rem+env(safe-area-inset-bottom))] xl:pb-4 bg-gray-50 xl:overflow-hidden">
      {/* Products Section */}
      <div
        ref={productsRef}
        className="relative flex-1 min-h-0 min-w-0 flex flex-col bg-white rounded-2xl border border-gray-200 overflow-hidden"
      >
        <div className="shrink-0 px-4 py-4 sm:px-6 border-b border-gray-100 space-y-3">
          <div className="flex flex-col lg:flex-row items-left lg:items-center gap-3 justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {t("Point of Sale")}
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                {t("Select products to add to bill")}
              </p>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("Search name, phone model or barcode...")}
                className="w-full md:w-80 pl-10 pr-9 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white outline-none focus:ring-2 focus:ring-gray-900/10 focus:border-gray-900 transition-all"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                  aria-label={t("Clear search")}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Filters as drop-down lists: on phones each opens the phone's own
              scrolling picker, so nothing has to be swiped sideways */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <FilterSelect
              label={t("Category")}
              value={selectedCategoryId}
              active={selectedCategoryId !== "all"}
              onChange={(v) => setSelectedCategoryId(v)}
              className="col-span-2 sm:w-56"
            >
              <option value="all">{t("All Products")}</option>
              {byLabel(categories, (c) => tn(c.category_name), lang).map((category) => (
                <option key={category.id} value={String(category.id)}>
                  {tn(category.category_name)}
                </option>
              ))}
            </FilterSelect>

            {/* phone models (or sizes) in the chosen category, with how many are in stock */}
            {sortedModels.length > 0 && (
              <FilterSelect
                label={t("Phone model")}
                value={selectedModel}
                active={!!selectedModel}
                onChange={(v) => setSelectedModel(v)}
                className="col-span-2 sm:w-64"
              >
                <option value="">{t("All models")}</option>
                {sortedModels.map((m) => (
                  <option key={m.model} value={m.model}>
                    {m.model} · {m.quantity > 0 ? `${m.quantity} ${t("in stock")}` : t("sold out")}
                  </option>
                ))}
              </FilterSelect>
            )}

            <FilterSelect
              label={t("Sort")}
              value={sortBy}
              active={false}
              onChange={(v) => setSortBy(v as typeof sortBy)}
              className="sm:w-48"
            >
              <option value="">{t("Newest first")}</option>
              <option value="price_asc">{t("Price: low to high")}</option>
              <option value="price_desc">{t("Price: high to low")}</option>
              <option value="name_asc">{t("Name: A to Z")}</option>
            </FilterSelect>

            <span className="flex items-center justify-end gap-3 px-1 text-sm text-gray-500 sm:justify-start">
              {totalProducts} {totalProducts === 1 ? t("product") : t("products")}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="cursor-pointer font-medium text-gray-700 underline-offset-2 hover:underline"
                >
                  {t("Clear filters")}
                </button>
              )}
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6" aria-busy>
            <CardGridSkeleton
              count={8}
              className="grid grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-2 sm:gap-4"
            />
            <div className="flex justify-center">
              <SlowNotice loading={isLoading} />
            </div>
          </div>
        ) : isError && products.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-gray-500">
            <Package className="h-12 w-12 text-gray-300" />
            <p className="text-sm">{t("Failed to load products")}</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="cursor-pointer rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
            >
              {t("Retry")}
            </button>
          </div>
        ) : (
          <div
            className={`flex min-h-0 flex-1 flex-col transition-opacity ${
              isFetching && !isLoadingMore ? "opacity-60" : ""
            }`}
          >
            <ProductGrid
              products={products}
              cartItems={cartItems}
              addToCart={addToCart}
              totalCount={totalProducts}
              onLoadMore={() => setLimit((l) => l + PAGE_SIZE)}
              isLoadingMore={isLoadingMore}
              selectedModel={selectedModel}
            />
          </div>
        )}
        {/* floating "back to top" for the product list */}
        <ScrollTopButton area={productsRef} raised={cartItems.length > 0} />
      </div>

      {/* Billing Section - normal document flow at every width (stacked
          below the products on mobile, side-by-side at xl+). The sticky
          bar below just scrolls down to this ref instead of overlaying
          it, so there's nothing here that can conflict with billing's own
          internal modals (tax edit, etc.), which are also fixed/z-50. */}
      <div ref={billingRef} className="xl:flex xl:min-h-0">
        <BillingSection
          cartItems={cartItems}
          cartSummary={cartSummary}
          removeFromCart={removeFromCart}
          updateQuantity={updateQuantity}
          updateProductTax={updateProductTax}
          updateProductTaxInclusive={updateProductTaxInclusive}
          updateItemDiscount={updateItemDiscount}
          customerId={customerId}
          setCustomerId={setCustomerId}
          selectedCustomer={selectedBillCustomer}
          onSelectCustomer={(c) => setSelectedCustomerObj(c)}
          openCustomerModal={(customer) => {
            setSelectedCustomer(customer || null);
            setIsModalOpen(true);
          }}
          onViewPurchases={(c) => setViewPurchasesCustomer(c)}
          paymentMethods={paymentMethods}
          paymentMethodsLoading={paymentMethodsLoading}
          payments={payments}
          setPayments={setPayments}
          paymentProofFile={paymentProofFile}
          setPaymentProofFile={setPaymentProofFile}
          paidAmount={paidAmount}
          handleCheckout={handleCheckout}
          isCheckingOut={createSale.isPending}
          isCod={isCod}
          setIsCod={setIsCod}
          isDiscountEnabled={isDiscountEnabled}
          setIsDiscountEnabled={setIsDiscountEnabled}
          discountAmount={discountAmount}
          setDiscountAmount={setDiscountAmount}
          discountType={discountType}
          setDiscountType={setDiscountType}
          discountValue={discountValue}
          setDiscountValue={setDiscountValue}
          notes={notes}
          setNotes={setNotes}
        />
      </div>

      {/* Mobile sticky summary bar: jumps to the bill, and once the bill is
          on screen, back up to the products to add more. */}
      {cartItems.length > 0 && (
        <button
          type="button"
          onClick={() => {
            if (billInView) {
              billingRef.current
                ?.closest("main")
                ?.scrollTo({ top: 0, behavior: "smooth" });
            } else {
              billingRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            }
          }}
          className="pos-summary-bar fixed inset-x-0 z-30 flex items-center justify-between gap-2 border-t border-gray-200 bg-gray-900 px-4 pt-3 text-white shadow-2xl xl:hidden"
        >
          <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
            <ShoppingCart className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {cartSummary.totalItems}{" "}
              {cartSummary.totalItems === 1 ? t("item") : t("items")} · Rs.{" "}
              {cartSummary.grandTotal.toLocaleString()}
            </span>
          </span>
          <span className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-gray-900">
            {billInView ? t("Add more items") : t("View Bill")}
          </span>
        </button>
      )}

      {/* QR Modal */}
      {showQrModal && selectedPaymentMethod?.qr_code && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">
                <Tn v={selectedPaymentMethod.payment_method} />
              </h3>
              <button
                onClick={() => setShowQrModal(false)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="bg-gray-50 rounded-xl p-6 mb-4">
              <img
                src={selectedPaymentMethod.qr_code}
                alt={selectedPaymentMethod.payment_method}
                className="w-full h-64 object-contain"
              />
            </div>

            <p className="text-center text-gray-600 text-sm">
              {t("Scan QR code to pay")} Rs. {cartSummary.grandTotal}
            </p>

            <button
              onClick={() => setShowQrModal(false)}
              className="w-full mt-4 bg-gray-900 text-white py-3 rounded-xl hover:bg-gray-800 transition-colors"
            >
              {t("Close")}
            </button>
          </div>
        </div>
      )}
      {isModalOpen && (
        <CustomerModal
          selectedCustomer={selectedCustomer}
          setIsModalOpen={setIsModalOpen}
          onSaved={(customer, isNew) => {
            // A customer added or updated from the bill goes straight onto the bill
            if (isNew) {
              setCustomerId(customer.id);
              setSelectedCustomerObj(customer);
            } else if (customerId === customer.id) {
              setSelectedCustomerObj(customer);
            }
          }}
          onDeleted={(deletedId) => {
            if (customerId === deletedId) {
              setCustomerId(null);
              setSelectedCustomerObj(null);
            }
          }}
        />
      )}

      {viewPurchasesCustomer && (
        <CustomerPurchasesModal
          customer={viewPurchasesCustomer}
          onClose={() => setViewPurchasesCustomer(null)}
          onEditCustomer={(cust) => {
            setSelectedCustomer(cust);
            setIsModalOpen(true);
          }}
        />
      )}

      {showReceipt && receiptData && (
        <ReceiptPrinter
          data={receiptData}
          onClose={() => setShowReceipt(false)}
        />
      )}
    </div>
  );
}

// One POS filter: a small label inside the box, the choice below it, and an
// arrow on the right. A chosen filter gets a dark outline.
function FilterSelect({
  label,
  value,
  active,
  onChange,
  className = "",
  children,
}: {
  label: string;
  value: string;
  active: boolean;
  onChange: (value: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`relative block min-w-0 ${className}`}>
      <span className="pointer-events-none absolute left-3.5 top-1.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className={`h-12 w-full cursor-pointer appearance-none truncate rounded-xl border bg-white pb-1.5 pl-3.5 pr-9 pt-[1.15rem] text-sm font-semibold text-gray-900 outline-none transition focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10 ${
          active ? "border-gray-900 ring-1 ring-gray-900" : "border-gray-200 hover:border-gray-300"
        }`}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
    </label>
  );
}
