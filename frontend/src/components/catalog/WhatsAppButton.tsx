"use client";

// Floating "message us" button on the customer shop: opens a chat with the
// shop on WhatsApp (wa.me/<digits>). On computers it opens into a pill on hover.
export default function WhatsAppButton({ phone }: { phone: string }) {
  const digits = phone.replace(/[^\d]/g, "");
  if (!digits) return null;

  return (
    <div className="flex items-center gap-2">
      <a
        href={`https://wa.me/${encodeURIComponent(digits)}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Message us on WhatsApp"
        title="Message us on WhatsApp"
        style={{ backgroundColor: "#25D366" }}
        className="group pointer-events-auto relative flex h-14 items-center overflow-hidden rounded-full text-white shadow-lg shadow-black/25 ring-[3px] ring-white transition-all duration-300 hover:shadow-xl active:scale-95"
      >
        <span className="relative flex h-14 w-14 shrink-0 items-center justify-center">
          <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden>
            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.08c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.15.31-.29.48-.15.17-.31.38-.44.51-.14.14-.3.3-.13.59.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.69-.17 1.37z" />
          </svg>
        </span>
        {/* computers: opens into a pill on hover */}
        <span className="relative hidden max-w-0 whitespace-nowrap pr-0 text-sm font-semibold opacity-0 transition-all duration-300 group-hover:max-w-56 group-hover:pr-5 group-hover:opacity-100 sm:block">
          Message us on WhatsApp
        </span>
      </a>
    </div>
  );
}
