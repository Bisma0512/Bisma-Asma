import { MapPin, Navigation, Phone } from "lucide-react";
import { Reveal } from "@/components/Reveal";

type Props = {
  latitude: number;
  longitude: number;
  address: string;
  phone?: string | null;
  storeName: string;
};

/** Interactive map (zoom / pan) with a one-tap directions link. */
export function StoreMap({ latitude, longitude, address, phone, storeName }: Props) {
  const embed = `https://maps.google.com/maps?q=${latitude},${longitude}&z=15&hl=en&output=embed`;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
  const openMap = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

  return (
    <section id="visit-us" className="w-full py-16 md:py-24">
      <Reveal>
        <div className="mx-auto grid max-w-[1440px] gap-8 px-5 md:px-8 lg:grid-cols-[1fr_1.6fr] lg:items-center lg:px-12">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
              Visit us
            </p>
            <h2 className="mt-2 font-display text-3xl text-espresso md:text-4xl">
              Find {storeName}
            </h2>
            <p className="mt-4 flex items-start gap-2 text-taupe">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              {address}
            </p>
            {phone ? (
              <p className="mt-2 flex items-center gap-2 text-taupe">
                <Phone className="h-4 w-4 text-primary" />
                <a href={`tel:${phone}`} className="hover:text-primary">
                  {phone}
                </a>
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={directions}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-espresso px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-primary"
              >
                <Navigation className="h-4 w-4" /> Get directions
              </a>
              <a
                href={openMap}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-outline px-5 py-3 text-sm font-semibold text-espresso transition hover:border-primary hover:text-primary"
              >
                Open in Google Maps
              </a>
            </div>
          </div>
          <div className="overflow-hidden rounded-3xl border border-outline/40 shadow-lg">
            <iframe
              title={`Map showing ${storeName}`}
              src={embed}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-[340px] w-full md:h-[420px]"
              allowFullScreen
            />
          </div>
        </div>
      </Reveal>
    </section>
  );
}
