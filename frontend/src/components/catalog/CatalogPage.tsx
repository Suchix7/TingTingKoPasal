"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Gift,
  Images,
  MapPin,
  Play,
  Phone,
  Loader2,
  LogOut,
  Search,
  Tag,
  SlidersHorizontal,
  X,
} from "lucide-react";

import {
  useCatalogCategories,
  useCatalogModels,
  useCatalogSession,
  useCatalogStore,
  useCovers,
  fitsModels,
} from "@/hooks/useCatalog";
import type { CatalogCategory, Cover } from "@/hooks/useCatalog";
import { useDebounced } from "@/hooks/useDebounced";
import SoldOutMark from "./SoldOutMark";
import { coverImage, blurBehind, clearBlur, preloadFull } from "./image";
import { pcs, priceLabel, same, type Tr } from "./format";
import { useLang } from "@/lib/i18n";
import { zhColour } from "@/lib/colourNames";
import InstagramButton from "./InstagramButton";
import WhatsAppButton from "./WhatsAppButton";
import axiosInstance from "@/lib/axiosInstance";
import CoverViewer from "./CoverViewer";
import FilterSheet from "./FilterSheet";
import ShopSplash from "./ShopSplash";
import ChristmasBanner from "./ChristmasBanner";
import ChristmasMusic from "./ChristmasMusic";
import Snowfall from "./Snowfall";

const inStockModels = (c: Cover) => c.models.filter((m) => m.quantity > 0);

// Card photo & matching variant: when the cover photo shows a colour that is
// sold out, show the first colour still in stock instead.
// `models`: the phone models picked in the filter; a colour made for one of
// them is shown, not the product's first photo (another phone's case).
const cardDisplay = (c: Cover, models: string[]) => {
  if (!c.in_stock || !c.variants?.length) {
    return { photo: c.photo_url, variant: undefined };
  }
  const coverAt = c.cover_index ?? 0;
  const fits = c.variants.find((v) => v.media_index >= 0 && fitsModels(v, models));
  if (fits) {
    return {
      photo: fits.media_index === coverAt ? c.photo_url : c.media[fits.media_index]?.poster || c.photo_url,
      variant: fits,
    };
  }
  const first = c.variants.find((v) => v.media_index === coverAt);
  // the cover isn't a colour (e.g. a group shot of every colour), or its
  // colour is still in stock: keep the cover
  if (!first || first.quantity > 0) {
    return { photo: c.photo_url, variant: first };
  }
  const available = c.variants.find((v) => v.quantity > 0 && v.media_index >= 0);
  return {
    photo: available ? c.media[available.media_index]?.poster || c.photo_url : c.photo_url,
    variant: available,
  };
};
const cardPhoto = (c: Cover, models: string[]) => cardDisplay(c, models).photo;

// chips shown on a card; the full list is in the full-screen view
const MAX_CHIPS = 3;

// `priceView`: the /prices page, for the signed-in price viewer
export default function CatalogPage({ priceView = false }: { priceView?: boolean }) {
  const [search, setSearch] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [category, setCategory] = useState("");
  const [saleOnly, setSaleOnly] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  // cost prices stay hidden until the price viewer turns on "CP", so someone
  // looking over their shoulder does not see them; off again on every visit
  const [showCost, setShowCost] = useState(false);
  // the price page can be read in Chinese (the 中文 switch); the public shop
  // stays in English
  const { t: tLang, lang, setLang } = useLang();
  const zh = priceView && lang === "zh";
  const t: Tr = zh ? tLang : same;
  // colour names in Chinese too ("Light Blue" -> 浅蓝色); others stay as typed
  const colour = (name: string) => (zh ? zhColour(name) : name);
  // product name on the price page, in Chinese when one is set
  const productName = (c: Cover) => (zh && c.name_zh) || c.name || "";
  const nameOf = (c?: CatalogCategory) => (c ? (zh && c.name_zh) || c.name : undefined);

  const q = useDebounced(search.trim(), 350);

  // the open category (?c=) and phone models (?m=) live in the address, so a
  // reload or a shared link opens the same page; the phone back button
  // returns to the menu instead of leaving the site
  const urlRead = useRef(false);
  useEffect(() => {
    const readUrl = () => {
      const p = new URLSearchParams(window.location.search);
      setCategory(p.get("c") ?? "");
      setModels(p.get("m")?.split(",").filter(Boolean) ?? []);
    };
    readUrl();
    urlRead.current = true;
    window.addEventListener("popstate", readUrl);
    return () => window.removeEventListener("popstate", readUrl);
  }, []);
  useEffect(() => {
    if (!urlRead.current) return;
    const url = new URL(window.location.href);
    if (models.length) url.searchParams.set("m", models.join(","));
    else url.searchParams.delete("m");
    if (url.href !== window.location.href) {
      window.history.replaceState(window.history.state, "", url);
    }
  }, [models]);
  const pick = (id: string) => {
    window.history.pushState({ category: id }, "", `${window.location.pathname}?c=${encodeURIComponent(id)}`);
    setCategory(id);
    setModels([]);
    setSearch("");
    window.scrollTo({ top: 0 });
  };
  const back = () => {
    // opened straight from a link: there is no menu behind it to go back to
    if (window.history.state?.category) window.history.back();
    else {
      window.history.replaceState(null, "", window.location.pathname);
      setCategory("");
      setModels([]);
      window.scrollTo({ top: 0 });
    }
  };

  const { data: store } = useCatalogStore();
  const { data: session, isSuccess: sessionReady } = useCatalogSession();
  const priceUser = session?.prices?.username;
  // /prices without the price login: sign in first
  useEffect(() => {
    if (priceView && sessionReady && !priceUser) {
      window.location.replace("/admin/auth?for=prices");
    }
  }, [priceView, sessionReady, priceUser]);
  // signs out the price viewer only; an admin signed in here stays signed in
  const signOut = async () => {
    try {
      await axiosInstance.post("/logout", { scope: "prices" });
    } finally {
      window.location.href = "/";
    }
  };
  const { data: modelList = [] } = useCatalogModels(category);
  const {
    data: categories = [],
    isLoading: categoriesLoading,
    isError: categoriesError,
    isSuccess: categoriesReady,
    isFetching: categoriesFetching,
    refetch: refetchCategories,
  } = useCatalogCategories();

  // landing screen: the category menu, until a category is picked or a search is typed
  const showMenu = !category && !q;
  const {
    data,
    isLoading,
    isError,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useCovers({ q, models, category }, !showMenu && (!priceView || !!priceUser), priceView);

  const covers = useMemo(
    () => data?.pages.flatMap((p) => p.data) ?? [],
    [data],
  );
  const total = data?.pages[0]?.pagination.total ?? 0;
  const suggestions = data?.pages[0]?.suggestions ?? [];
  const fuzzy = Boolean(data?.pages[0]?.fuzzy);

  // load the next page when the sentinel scrolls into view
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasNextPage) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isFetchingNextPage) fetchNextPage();
      },
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, covers.length]);

  const categoryName = categories.find((c) => c.id === category)?.name;
  const shownCategoryName = nameOf(categories.find((c) => c.id === category));
  // a saved link to a category that no longer exists: show the menu
  useEffect(() => {
    if (categoriesReady && category && !categoryName) {
      window.history.replaceState(null, "", window.location.pathname);
      setCategory("");
      setModels([]);
    }
  }, [categoriesReady, category, categoryName]);
  // phone cases are matched to phone models; accessories are plain items
  const isCase = /case|cover/i.test(categoryName ?? "");
  const noun = isCase ? "case" : "item";
  const sizedCategoryIds = new Set(
    categories.filter((c) => c.has_sizes).map((c) => c.id),
  );
  const activeCount = models.length;
  const showFestive =
    !priceView && (store?.discounts_active ?? store?.discounts_enabled !== false);

  const displayedCovers = useMemo(() => {
    if (!saleOnly || !showFestive) return covers;
    return covers.filter((c) => {
      const { variant: dv } = cardDisplay(c, models);
      const origMin =
        dv?.original_price_min !== undefined
          ? dv.original_price_min
          : c.original_price_min;
      const priceMin =
        dv?.price_min !== undefined ? dv.price_min : c.price_min || 0;
      return c.in_stock && origMin != null && origMin > priceMin;
    });
  }, [covers, saleOnly, showFestive, models]);

  const scrollToShop = () => {
    document
      .querySelector("main")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div
      className={`flex min-h-dvh flex-col ${
        showFestive
          ? "bg-[#fff8f8]"
          : "bg-gray-50"
      }`}
    >
      <ShopSplash
        t={t}
        ready={categoriesReady}
        error={categoriesError && !categoriesFetching}
        onRetry={() => refetchCategories()}
        festive={
          !priceView &&
          (store?.discounts_active ??
            (store?.discounts_enabled !== false &&
              Date.now() <= new Date("2026-12-25T23:59:59+05:45").getTime()))
        }
      />
      {showFestive && <Snowfall />}
      {showFestive && <ChristmasMusic />}
      {showFestive && (
        <ChristmasBanner
          onExplore={scrollToShop}
          endsAt={store?.sale_ends_at}
        />
      )}
      <header
        className={`backdrop-blur ${
          showFestive
            ? "border-b border-red-900/10 bg-gradient-to-b from-[#fff8f6] to-white/95"
            : "border-b border-gray-200 bg-white/95 pt-[env(safe-area-inset-top)]"
        }`}
      >
        {priceView && (
          <div className="bg-emerald-600 text-white">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-1.5 text-xs">
              <span className="flex min-w-0 items-center gap-1.5 font-medium">
                <Tag className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t("Price view")} · {priceUser}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLang(zh ? "en" : "zh")}
                  aria-label={zh ? "English" : "中文"}
                  className="flex h-8 min-w-11 items-center justify-center rounded-full bg-white/15 px-2.5 font-bold active:bg-white/25"
                >
                  {zh ? "EN" : "中文"}
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showCost}
                  aria-label={t("Show cost prices")}
                  onClick={() => setShowCost((v) => !v)}
                  className={`flex h-8 items-center gap-1.5 rounded-full pl-2.5 pr-1 font-bold transition-colors ${showCost ? "bg-orange-500 text-white" : "bg-white/15 text-white active:bg-white/25"
                    }`}
                >
                  CP
                  <span
                    className={`relative h-5 w-9 rounded-full transition-colors ${showCost ? "bg-white/40" : "bg-black/20"
                      }`}
                  >
                    <span
                      className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left] ${showCost ? "left-[1.125rem]" : "left-0.5"
                        }`}
                    />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  className="flex h-8 items-center gap-1 rounded-full bg-white/15 px-2.5 font-semibold active:bg-white/25"
                  aria-label={t("Sign out")}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden min-[420px]:inline">{t("Sign out")}</span>
                </button>
              </span>
            </div>
          </div>
        )}
        <div className="mx-auto max-w-5xl px-4 pb-3 pt-3">
          <div className="relative flex flex-col items-center gap-1.5 text-center">
            {category && (
              <button
                type="button"
                onClick={back}
                className="absolute left-0 top-0 -ml-2 shrink-0 rounded-full p-2 text-gray-700 active:bg-gray-100"
                aria-label={t("Back to categories")}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={showFestive ? "/logo_christmas.png" : "/logo.png"}
              alt="Ting Ting ko pasal"
              width={56}
              height={56}
              className={`h-14 w-14 shrink-0 rounded-full object-cover sm:h-16 sm:w-16 ${
                showFestive ? "ring-2 ring-red-800/25 shadow-sm" : ""
              }`}
            />
            <div className="min-w-0 max-w-full px-10">
              <h1 className="truncate text-base font-semibold leading-tight tracking-tight text-gray-900 sm:text-lg">
                {category ? (shownCategoryName ?? t("Items")) : "Ting Ting ko pasal"}
              </h1>
              {category && (
                <p className="truncate text-xs leading-tight text-gray-500">
                  Ting Ting ko pasal
                </p>
              )}
            </div>
          </div>

          {(store?.address || store?.phone) && (
            <div
              className={`mb-3 mt-3 flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-xs ${
                showFestive
                  ? "bg-red-50/70 ring-1 ring-red-900/10"
                  : "bg-gray-50 ring-1 ring-gray-200"
              }`}
            >
              {store?.address && (
                <a
                  href={
                    store.map_url ||
                    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.address)}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-w-0 items-center gap-1.5 text-gray-700 active:text-gray-900"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-red-500" />
                  <span className="truncate underline decoration-gray-300 underline-offset-2">
                    {store.address}
                  </span>
                </a>
              )}
              {store?.phone && (
                <a
                  href={`tel:${store.phone.replace(/[^\d+]/g, "")}`}
                  className="flex shrink-0 items-center gap-1.5 font-semibold text-gray-900"
                >
                  <Phone className="h-3.5 w-3.5 text-green-600" />
                  {store.phone}
                </a>
              )}
            </div>
          )}

          {!showMenu && (
            <div className="flex gap-2">
              {
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t("Search")}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3 pl-10 pr-10 text-sm outline-none focus:border-gray-400 focus:bg-white"
                    enterKeyHint="search"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-gray-400"
                      aria-label={t("Clear search")}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              }
              {!showMenu && isCase && (
                <button
                  type="button"
                  onClick={() => setFilterOpen(true)}
                  className="relative flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-800 active:bg-gray-50"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  <span className="hidden sm:inline">{t("Filter")}</span>
                  {activeCount > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gray-900 px-1 text-[11px] font-semibold text-white">
                      {activeCount}
                    </span>
                  )}
                </button>
              )}
            </div>
          )}

          {((!showMenu && showFestive) || (models.length > 0 && !showMenu && isCase)) && (
            <div className="-mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-0.5">
              {!showMenu && showFestive && (
                <button
                  type="button"
                  onClick={() => setSaleOnly((v) => !v)}
                  aria-pressed={saleOnly}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95 ${
                    saleOnly
                      ? "bg-gradient-to-r from-red-700 to-red-800 text-white ring-1 ring-amber-300/60 shadow-xs"
                      : "border border-red-200 bg-red-50/70 text-red-900 hover:bg-red-100/70"
                  }`}
                >
                  <Gift className={`h-3.5 w-3.5 ${saleOnly ? "text-amber-200" : "text-red-700"}`} />
                  <span>Christmas Sale</span>
                </button>
              )}
              {models.length > 0 && isCase &&
                models.map((m) => (
                  <Chip
                    key={m}
                    label={m}
                    t={t}
                    onRemove={() =>
                      setModels((cur) => cur.filter((x) => x !== m))
                    }
                  />
                ))}
            </div>
          )}
        </div>
      </header>

      <main
        className={`mx-auto w-full max-w-5xl flex-1 px-3 pt-4 sm:px-4 ${
          showFestive ? "pb-8" : "pb-[max(6rem,env(safe-area-inset-bottom))]"
        }`}
      >
        {showMenu ? (
          <CategoryMenu
            categories={categories}
            loading={categoriesLoading}
            error={categoriesError}
            onRetry={() => refetchCategories()}
            onPick={pick}
            t={t}
            nameOf={nameOf}
            discountsEnabled={store?.discounts_enabled !== false}
          />
        ) : (
          <>
            {q && suggestions.length > 0 && (
              <div className="mb-3 px-1">
                <p className="mb-2 text-xs text-gray-500">
                  {fuzzy
                    ? `${t("No exact match for")} "${q}". ${t("Did you mean:")}`
                    : t("Did you mean:")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSearch(m)}
                      className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 active:bg-gray-100"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!isLoading && !isError && covers.length > 0 && (
              <p className="mb-3 px-1 text-xs text-gray-500">
                {total} {t(total === 1 ? noun : `${noun}s`)}
              </p>
            )}

            {isLoading ? (
              <>
                <WakingNotice loading t={t} />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="skeleton aspect-[3/4] rounded-2xl"
                    />
                  ))}
                </div>
              </>
            ) : isError ? (
              <div className="py-20 text-center">
                <p className="text-sm text-gray-600">
                  {t("Couldn't load items.")}
                </p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="mt-3 rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-medium text-white"
                >
                  {t("Try again")}
                </button>
              </div>
            ) : displayedCovers.length === 0 ? (
              <div className="py-20 text-center">
                <p className="text-sm font-medium text-gray-800">
                  {t("Nothing found")}
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  {saleOnly
                    ? "No discounted items in this view."
                    : t("Try a different search.")}
                </p>
                {(search || activeCount > 0 || saleOnly) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setModels([]);
                      setSaleOnly(false);
                    }}
                    className="mt-4 rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-800"
                  >
                    {t("Clear all")}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {displayedCovers.map((cover, i) => {
                  const { photo: displayPhoto, variant: displayVariant } = cardDisplay(cover, models);
                  const shownPrice =
                    (displayVariant ? priceLabel(displayVariant.price_min, displayVariant.price_max) : "") ||
                    priceLabel(cover.price_min, cover.price_max);
                  const shownCost =
                    (displayVariant ? priceLabel(displayVariant.cost_min, displayVariant.cost_max) : "") ||
                    priceLabel(cover.cost_min, cover.cost_max);
                  const shownOrigMin =
                    displayVariant?.original_price_min !== undefined
                      ? displayVariant.original_price_min
                      : cover.original_price_min;
                  const shownOrigMax =
                    displayVariant?.original_price_max !== undefined
                      ? displayVariant.original_price_max
                      : cover.original_price_max;
                  const shownPriceMin =
                    displayVariant?.price_min !== undefined
                      ? displayVariant.price_min
                      : cover.price_min || 0;
                  const isOnSale =
                    cover.in_stock &&
                    shownOrigMin != null &&
                    shownOrigMin > shownPriceMin;

                  return (
                    <button
                      key={cover.id}
                      type="button"
                      onClick={() => setViewing(i)}
                      // the full photo starts loading as the finger goes down
                      onPointerDown={() => preloadFull(displayPhoto)}
                      className={`group relative aspect-[3/4] overflow-hidden rounded-2xl bg-white shadow-sm active:scale-[0.98] ${
                        isOnSale
                          ? "ring-2 ring-red-700/55 shadow-md shadow-red-950/10"
                          : "ring-1 ring-gray-200"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={coverImage(displayPhoto, 480)}
                        style={blurBehind(displayPhoto)}
                        onLoad={clearBlur}
                        alt=""
                        loading={i < 6 ? "eager" : "lazy"}
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      {!cover.in_stock && <SoldOutMark zh={zh} />}
                      {((cover.media?.length ?? 0) > 1 ||
                        cover.media?.some((m) => m.type === "video")) && (
                          <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
                            {cover.media.some((m) => m.type === "video") && (
                              <Play className="h-3 w-3 fill-white" />
                            )}
                            {cover.media.length > 1 && (
                              <>
                                <Images className="h-3 w-3" />
                                {cover.media.length}
                              </>
                            )}
                          </span>
                        )}
                      {(cover.variants?.length ?? 0) > 1 && (
                        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-gray-900 shadow-sm">
                          {cover.variants!.filter((v) => v.quantity > 0).length ||
                            cover.variants!.length}{" "}
                          {t("colours")}
                        </span>
                      )}
                      {(shownPrice || (showCost && shownCost)) && (
                        // cost in orange, then the selling price in green
                        <span className="absolute left-2 top-9 flex flex-col items-start gap-1">
                          {showCost && shownCost && (
                            <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">
                              {shownCost}
                            </span>
                          )}
                          {shownPrice && (
                            <span className="flex items-center gap-1 flex-wrap">
                              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">
                                {shownPrice}
                              </span>
                              {shownOrigMin != null &&
                                shownOrigMin > shownPriceMin && (
                                  <>
                                    <span className="rounded-full bg-black/65 px-1.5 py-0.5 text-[10px] font-medium text-white/80 line-through backdrop-blur-sm shadow-sm">
                                      {priceLabel(shownOrigMin, shownOrigMax)}
                                    </span>
                                    <span className="rounded-full bg-rose-600 px-1 py-0.5 text-[9px] font-extrabold text-white shadow-sm">
                                      -
                                      {Math.round(
                                        ((shownOrigMin - shownPriceMin) /
                                          shownOrigMin) *
                                        100,
                                      )}
                                      %
                                    </span>
                                  </>
                                )}
                            </span>
                          )}
                        </span>
                      )}
                      {!cover.in_stock ? (
                        // the band on the photo says it; screen readers get the words
                        <>
                          <span className="sr-only">{t("Out of stock")}</span>
                          {productName(cover) && (
                            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-2 pt-8 text-left">
                              <span className="block truncate text-xs font-bold text-white">
                                {productName(cover)}
                              </span>
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent px-2 pb-2 pt-10 text-left">
                          {productName(cover) && (
                            <span className="mb-1 block truncate text-xs font-bold leading-tight text-white">
                              {productName(cover)}
                            </span>
                          )}
                          {inStockModels(cover).length > 0 ? (
                            <>
                              <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-white/70">
                                {cover.has_sizes ||
                                  sizedCategoryIds.has(cover.category_id ?? "")
                                  ? t("Sizes")
                                  : cover.variants?.length && !cover.has_models
                                    ? t("Colours")
                                    : t("Available for")}
                              </span>
                              <span className="flex flex-wrap gap-1">
                                {inStockModels(cover)
                                  .slice(0, MAX_CHIPS)
                                  .map((m) => (
                                    <span
                                      key={m.model}
                                      className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold leading-4 text-gray-900"
                                    >
                                      {colour(m.model)} · {pcs(m.quantity, t)}
                                    </span>
                                  ))}
                                {inStockModels(cover).length > MAX_CHIPS && (
                                  <span className="rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-semibold leading-4 text-white">
                                    +{inStockModels(cover).length - MAX_CHIPS}{" "}
                                    {t("more")}
                                  </span>
                                )}
                              </span>
                            </>
                          ) : (
                            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold leading-4 text-gray-900">
                              {pcs(cover.quantity, t)} {t("left")}
                            </span>
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div ref={sentinel} className="h-px" />
            {isFetchingNextPage && (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
              </div>
            )}
          </>
        )}
      </main>

      {showFestive && (
        <footer className="w-full bg-red-900 text-white">
          {/* Crisp snow-drift transition from page background into solid crimson footer */}
          <div aria-hidden className="w-full overflow-hidden leading-none bg-[#fff8f8]">
            <svg
              viewBox="0 0 1440 48"
              preserveAspectRatio="none"
              className="block h-7 w-full sm:h-10"
            >
              <path
                d="M0,24 C180,48 360,0 540,22 C720,44 900,6 1080,24 C1260,42 1360,18 1440,26 L1440,48 L0,48 Z"
                fill="#7f1d1d"
              />
            </svg>
          </div>

          {/* Draped Christmas string lights across the top of the footer */}
          <div aria-hidden className="w-full overflow-hidden leading-none">
            <svg
              viewBox="0 0 1200 36"
              preserveAspectRatio="none"
              className="block h-7 w-full sm:h-9"
              fill="none"
            >
              <path
                d="M0,6 Q150,28 300,8 T600,8 T900,8 T1200,6"
                stroke="#450a0a"
                strokeWidth="2.5"
              />
              {[
                { x: 75, y: 15, c: "#FDE047", cls: "light-twinkle-a" },
                { x: 150, y: 18, c: "#34D399", cls: "light-twinkle-b" },
                { x: 225, y: 15, c: "#FFFFFF", cls: "light-twinkle-a" },
                { x: 300, y: 8, c: "#F87171", cls: "light-twinkle-b" },
                { x: 375, y: 15, c: "#FDE047", cls: "light-twinkle-a" },
                { x: 450, y: 18, c: "#FFFFFF", cls: "light-twinkle-b" },
                { x: 525, y: 15, c: "#34D399", cls: "light-twinkle-a" },
                { x: 600, y: 8, c: "#FDE047", cls: "light-twinkle-b" },
                { x: 675, y: 15, c: "#F87171", cls: "light-twinkle-a" },
                { x: 750, y: 18, c: "#FFFFFF", cls: "light-twinkle-b" },
                { x: 825, y: 15, c: "#FDE047", cls: "light-twinkle-a" },
                { x: 900, y: 8, c: "#34D399", cls: "light-twinkle-b" },
                { x: 975, y: 15, c: "#FFFFFF", cls: "light-twinkle-a" },
                { x: 1050, y: 18, c: "#FDE047", cls: "light-twinkle-b" },
                { x: 1125, y: 15, c: "#F87171", cls: "light-twinkle-a" },
              ].map((b, i) => (
                <g key={i} className={b.cls}>
                  <rect x={b.x - 2} y={b.y - 1} width="4" height="4" rx="1" fill="#1F2937" />
                  <ellipse cx={b.x} cy={b.y + 7} rx="4.5" ry="6.5" fill={b.c} />
                </g>
              ))}
            </svg>
          </div>

          <div className="mx-auto max-w-5xl px-4 pt-3 pb-[max(5.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-4 sm:pb-8">
            <div className="flex flex-col items-center justify-between gap-6 sm:flex-row sm:items-end">
              {/* Left: Christmas tree, gingerbread house, gingerbread man & greeting */}
              <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-left">
                <svg
                  viewBox="0 0 220 124"
                  className="h-28 w-48 shrink-0 sm:h-32 sm:w-56"
                  fill="none"
                  aria-hidden="true"
                >
                  {/* Snowy ground */}
                  <ellipse cx="110" cy="114" rx="98" ry="7" fill="#FFFFFF" fillOpacity="0.18" />

                  {/* Gingerbread House (right side) */}
                  {/* Chimney + icing */}
                  <rect x="166" y="44" width="11" height="18" rx="1.5" fill="#92400E" />
                  <path d="M164 44 H179 Q179 49 175 49 Q171.5 46 168 49 Q164 49 164 44 Z" fill="#FFFFFF" />
                  {/* House body */}
                  <rect x="128" y="64" width="56" height="46" rx="3" fill="#B45309" />
                  {/* Roof */}
                  <polygon points="156,38 120,68 192,68" fill="#78350F" />
                  {/* White icing roof trim */}
                  <path
                    d="M120 68 L156 38 L192 68"
                    stroke="#FFFFFF"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Scalloped icing under eaves */}
                  <path
                    d="M128 68 Q135 74 142 68 Q149 74 156 68 Q163 74 170 68 Q177 74 184 68"
                    fill="#FFFFFF"
                  />
                  {/* Candy cane door & glowing window */}
                  <rect x="140" y="83" width="16" height="27" rx="8" fill="#78350F" stroke="#FFFFFF" strokeWidth="2.5" />
                  <circle cx="152" cy="98" r="1.6" fill="#FDE047" />
                  <rect x="164" y="80" width="13" height="13" rx="2" fill="#FDE047" stroke="#FFFFFF" strokeWidth="2" />
                  <line x1="170.5" y1="80" x2="170.5" y2="93" stroke="#92400E" strokeWidth="1.5" />
                  <line x1="164" y1="86.5" x2="177" y2="86.5" stroke="#92400E" strokeWidth="1.5" />
                  {/* Roof gumdrops */}
                  <circle cx="156" cy="48" r="2.8" fill="#EF4444" />
                  <circle cx="144" cy="57" r="2.5" fill="#34D399" />
                  <circle cx="168" cy="57" r="2.5" fill="#FDE047" />

                  {/* Christmas Tree (left side) */}
                  <rect x="52" y="94" width="12" height="17" rx="1.5" fill="#78350F" />
                  <polygon points="58,46 18,96 98,96" fill="#065F46" />
                  <polygon points="58,28 24,72 92,72" fill="#047857" />
                  <polygon points="58,13 33,48 83,48" fill="#059669" />
                  {/* Tree star */}
                  <polygon
                    points="58,2 60.6,8.2 67.2,8.8 62.2,13.2 63.7,19.7 58,16.2 52.3,19.7 53.8,13.2 48.8,8.8 55.4,8.2"
                    fill="#FCD34D"
                  />
                  {/* Tree fairy light garland */}
                  <path d="M39 43 Q58 51 77 43" stroke="#FDE68A" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M29 66 Q58 76 87 66" stroke="#FDE68A" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M23 90 Q58 100 93 90" stroke="#FDE68A" strokeWidth="1.5" strokeLinecap="round" />
                  {/* Ornaments / lights */}
                  <circle cx="49" cy="39" r="2.6" fill="#EF4444" />
                  <circle cx="66" cy="40" r="2.4" fill="#FDE047" />
                  <circle cx="43" cy="60" r="2.8" fill="#FDE047" />
                  <circle cx="60" cy="57" r="2.8" fill="#EF4444" />
                  <circle cx="74" cy="62" r="2.5" fill="#FFFFFF" />
                  <circle cx="34" cy="83" r="3" fill="#EF4444" />
                  <circle cx="52" cy="80" r="2.8" fill="#FFFFFF" />
                  <circle cx="69" cy="84" r="3" fill="#FDE047" />
                  <circle cx="82" cy="81" r="2.6" fill="#EF4444" />

                  {/* Gift boxes under tree */}
                  <rect x="20" y="98" width="16" height="13" rx="1.5" fill="#DC2626" />
                  <rect x="26.5" y="98" width="3" height="13" fill="#FDE68A" />
                  <rect x="20" y="103" width="16" height="2.5" fill="#FDE68A" />

                  <rect x="74" y="100" width="15" height="11" rx="1.5" fill="#047857" />
                  <rect x="80" y="100" width="3" height="11" fill="#FDE68A" />
                  <rect x="74" y="104" width="15" height="2.5" fill="#FDE68A" />

                  {/* Gingerbread Man (between tree and house) */}
                  <circle cx="109" cy="83" r="7.5" fill="#C26D2D" />
                  {/* Gingerbread arms & body */}
                  <rect x="97" y="91" width="24" height="5" rx="2.5" fill="#C26D2D" />
                  <rect x="103" y="90" width="12" height="14" rx="4" fill="#C26D2D" />
                  {/* Gingerbread legs */}
                  <rect x="103" y="101" width="5" height="10" rx="2.5" fill="#C26D2D" />
                  <rect x="110" y="101" width="5" height="10" rx="2.5" fill="#C26D2D" />
                  {/* Gingerbread icing face & buttons */}
                  <circle cx="106.5" cy="81.5" r="1.1" fill="#FFFFFF" />
                  <circle cx="111.5" cy="81.5" r="1.1" fill="#FFFFFF" />
                  <path d="M106.5 85 Q109 87.5 111.5 85" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
                  <circle cx="109" cy="95" r="1.3" fill="#EF4444" />
                  <circle cx="109" cy="99" r="1.3" fill="#34D399" />
                </svg>

                <div>
                  <p className="text-base font-bold tracking-tight text-amber-200 sm:text-lg">
                    Merry Christmas from TingTingKoPasal
                  </p>
                  <p className="mt-1 text-xs text-white/80 sm:text-sm">
                    Christmas Sale · Special holiday prices across the store until Dec 25
                  </p>
                </div>
              </div>

              {/* Right: Back to top */}
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="shrink-0 cursor-pointer rounded-full border border-amber-200/40 bg-red-950/60 px-4 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-red-950 active:scale-95"
              >
                Back to top ↑
              </button>
            </div>

            <div className="mt-6 flex flex-col items-center justify-between gap-2 border-t border-white/15 pt-4 text-[11px] text-white/70 sm:flex-row">
              <span>© {new Date().getFullYear()} TingTingKoPasal</span>
              <span>Happy Holidays</span>
            </div>
          </div>
        </footer>
      )}

      {/* customers can message the shop; the price page is for staff */}
      {!priceView && (store?.whatsapp || store?.instagram) && (
        <div className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
          {store?.whatsapp && <WhatsAppButton phone={store.whatsapp} />}
          {store?.instagram && <InstagramButton username={store.instagram} />}
        </div>
      )}

      <FilterSheet
        key={String(filterOpen)}
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        models={modelList}
        selectedModels={models}
        onApply={setModels}
        t={t}
      />

      {viewing !== null && displayedCovers[viewing] && (
        <CoverViewer
          cover={displayedCovers[viewing]}
          isCase={isCase}
          showPrices={priceView}
          showCost={priceView && showCost}
          models={models}
          t={t}
          zh={zh}
          hasSizes={
            !!displayedCovers[viewing].has_sizes ||
            sizedCategoryIds.has(displayedCovers[viewing].category_id ?? "")
          }
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

function Chip({ label, onRemove, t }: { label: string; onRemove: () => void; t: Tr }) {
  return (
    <span className="flex shrink-0 items-center gap-1 rounded-full bg-gray-900 py-1.5 pl-3 pr-1.5 text-xs font-medium text-white">
      {label}
      <button
        type="button"
        onClick={onRemove}
        className="rounded-full p-0.5 hover:bg-white/20"
        aria-label={`${t("Remove")} ${label}`}
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

// After a few seconds of loading, explain why: the server is waking up.
function WakingNotice({ loading, t = same }: { loading: boolean; t?: Tr }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setSlow(true), 4000);
    return () => {
      clearTimeout(t);
      setSlow(false);
    };
  }, [loading]);
  if (!loading || !slow) return null;
  return (
    <div
      role="status"
      className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3"
    >
      <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-amber-600" />
      <p className="text-sm text-amber-900">
        <span className="font-semibold">{t("Waking up the shop…")}</span>
        <span className="block text-xs text-amber-800/80">
          {t(
            "It was resting, so the first load can take up to a minute. It will show up by itself, no need to refresh.",
          )}
        </span>
      </p>
    </div>
  );
}

function CategoryMenu({
  categories,
  loading,
  error,
  onRetry,
  onPick,
  t,
  nameOf,
  discountsEnabled = true,
}: {
  categories: CatalogCategory[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onPick: (id: string) => void;
  t: Tr;
  nameOf: (c: CatalogCategory) => string | undefined;
  discountsEnabled?: boolean;
}) {
  if (loading) {
    return (
      <>
        <WakingNotice loading t={t} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="skeleton aspect-square rounded-2xl"
            />
          ))}
        </div>
      </>
    );
  }
  if (error) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-gray-600">{t("Couldn't load categories.")}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-medium text-white"
        >
          {t("Try again")}
        </button>
      </div>
    );
  }
  if (categories.length === 0) {
    return (
      <p className="py-20 text-center text-sm text-gray-500">
        {t("Nothing in stock right now. Please check back soon.")}
      </p>
    );
  }
  return (
    <>
      <h2 className="mb-3 px-1 text-sm font-medium text-gray-600">
        {t("What are you looking for?")}
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onPick(c.id)}
            className={`group relative aspect-square overflow-hidden rounded-2xl bg-white shadow-sm active:scale-[0.98] ${c.has_discount
              ? "ring-2 ring-red-700/55 shadow-md shadow-red-950/10"
              : "ring-1 ring-gray-200"
              }`}
          >
            {c.has_discount && (
              <span className="absolute left-2.5 top-2.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-red-800 to-red-700 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-md ring-1 ring-amber-200/70">
                <Gift className="gift-wiggle h-3.5 w-3.5 shrink-0 text-amber-200" />
                <span>
                  {c.max_discount_pct && c.max_discount_pct > 0
                    ? `Up to ${c.max_discount_pct}% Off`
                    : "Holiday Sale"}
                </span>
              </span>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={coverImage(c.photo_url, 480)}
              style={blurBehind(c.photo_url)}
              onLoad={clearBlur}
              alt=""
              loading="eager"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/80 via-black/50 to-transparent px-3 pb-3 pt-12 text-left">
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-white">
                  {nameOf(c)}
                </span>
                <span className="block text-[11px] text-white/70">
                  {c.count} {t(c.count === 1 ? "item" : "items")}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-white/80" />
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
