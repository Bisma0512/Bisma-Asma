import {
  Bot,
  CheckCircle2,
  Globe,
  AtSign,
  Mail,
  MapPin,
  MessageCircle,
  Palette,
  Phone,
  PlugZap,
  Save,
  Settings,
  Share2,
  Store,
} from "lucide-react";
import { getSiteSettings, DEFAULT_MAP } from "@/lib/site";
import { updateSiteSettings } from "@/app/actions/admin";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { PageHeader, Panel, TonePill, fieldClass, labelClass, primaryButton, type Tone } from "@/components/admin/ui";
import { whatsappConfigured, whatsappSandbox } from "@/lib/whatsapp";
import { emailSandbox } from "@/lib/email";
import { isGoogleAuthEnabled } from "@/lib/auth";

export const dynamic = "force-dynamic";

function integrations(): { name: string; icon: React.ComponentType<{ className?: string }>; status: string; tone: Tone; note: string }[] {
  const waSandbox = whatsappSandbox();
  const emSandbox = emailSandbox();
  const gemini = Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);
  const gateway = Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);
  return [
    {
      name: "WhatsApp confirmations",
      icon: MessageCircle,
      status: waSandbox ? "Sandbox" : whatsappConfigured() ? "Live" : "Missing keys",
      tone: waSandbox ? "amber" : whatsappConfigured() ? "emerald" : "rose",
      note: waSandbox ? "Messages shown as a preview, not sent" : "Sent through Meta Cloud API",
    },
    {
      name: "Emails",
      icon: Mail,
      status: emSandbox ? "Sandbox" : process.env.RESEND_API_KEY ? "Live" : "Missing key",
      tone: emSandbox ? "amber" : process.env.RESEND_API_KEY ? "emerald" : "rose",
      note: emSandbox ? "Written to the server log" : "Sent through Resend",
    },
    {
      name: "Continue with Google",
      icon: CheckCircle2,
      status: isGoogleAuthEnabled ? "Live" : "Not set up",
      tone: isGoogleAuthEnabled ? "emerald" : "slate",
      note: isGoogleAuthEnabled ? "Customers can sign in with Google" : "Add GOOGLE_CLIENT_ID / SECRET",
    },
    {
      name: "AI beauty assistant",
      icon: Bot,
      status: gemini ? "Gemini" : gateway ? "Vercel Gateway" : "Not set up",
      tone: gemini || gateway ? "emerald" : "slate",
      note: gemini ? process.env.GEMINI_MODEL || "gemini-3.5-flash-lite" : gateway ? "AI Gateway key present" : "Add GOOGLE_GENERATIVE_AI_API_KEY",
    },
  ];
}

export default async function AdminSettingsPage() {
  const site = await getSiteSettings();
  const lat = site.mapLatitude ?? DEFAULT_MAP.latitude;
  const lng = site.mapLongitude ?? DEFAULT_MAP.longitude;

  return (
    <div className="space-y-6">
      <PageHeader icon={Settings} tone="slate" title="Site settings" subtitle="Brand, social links, store location and integrations" />

      <form action={updateSiteSettings} className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Panel title="Brand" icon={Palette} tone="rose">
            <div className="grid gap-5 md:grid-cols-[1fr_220px]">
              <div>
                <label className={labelClass}>Store name</label>
                <input name="storeName" defaultValue={site.storeName} className={fieldClass} />
                <p className="mt-1 text-xs text-taupe">Shown in the header, footer, emails and WhatsApp messages.</p>
              </div>
              <ImageUploadField name="logoUrl" label="Logo" defaultValue={site.logoUrl} />
            </div>
          </Panel>

          <Panel title="Social links" icon={Share2} tone="violet">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className={`${labelClass} flex items-center gap-1.5`}><Globe className="h-3.5 w-3.5 text-sky-600" />Facebook</label>
                <input name="facebookUrl" defaultValue={site.facebookUrl ?? ""} placeholder="https://facebook.com/…" className={fieldClass} />
              </div>
              <div>
                <label className={`${labelClass} flex items-center gap-1.5`}><AtSign className="h-3.5 w-3.5 text-pink-600" />Instagram</label>
                <input name="instagramUrl" defaultValue={site.instagramUrl ?? ""} placeholder="https://instagram.com/…" className={fieldClass} />
              </div>
            </div>
          </Panel>

          <Panel title="Store location" icon={Store} tone="emerald">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className={`${labelClass} flex items-center gap-1.5`}><MapPin className="h-3.5 w-3.5" />Address</label>
                <input name="storeAddress" defaultValue={site.storeAddress ?? ""} placeholder="Shop #, street, area, city" className={fieldClass} />
              </div>
              <div>
                <label className={`${labelClass} flex items-center gap-1.5`}><Phone className="h-3.5 w-3.5" />Phone / WhatsApp</label>
                <input name="storePhone" defaultValue={site.storePhone ?? ""} placeholder="03XXXXXXXXX" className={fieldClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={labelClass}>Latitude</label><input name="mapLatitude" defaultValue={site.mapLatitude ?? ""} placeholder={String(DEFAULT_MAP.latitude)} className={fieldClass} /></div>
                <div><label className={labelClass}>Longitude</label><input name="mapLongitude" defaultValue={site.mapLongitude ?? ""} placeholder={String(DEFAULT_MAP.longitude)} className={fieldClass} /></div>
              </div>
            </div>
            <div className="mt-4 overflow-hidden rounded-2xl border border-outline/40">
              <iframe title="Store location preview" src={`https://maps.google.com/maps?q=${lat},${lng}&z=15&hl=en&output=embed`} loading="lazy" className="h-56 w-full" />
            </div>
            <p className="mt-2 text-xs text-taupe">
              {site.mapLatitude == null ? `Showing the default location (${DEFAULT_MAP.label}). ` : ""}
              Tip: in Google Maps, right-click your shop and click the coordinates to copy them.
            </p>
          </Panel>

          <div className="sticky bottom-4 z-10 flex justify-end">
            <button className={`${primaryButton} px-8 py-3`}>
              <Save className="h-4 w-4" /> Save settings
            </button>
          </div>
        </div>

        <div className="space-y-6">
          <Panel title="Integrations" icon={PlugZap} tone="amber">
            <ul className="space-y-3">
              {integrations().map((it) => {
                const Icon = it.icon;
                return (
                  <li key={it.name} className="flex items-center gap-3 rounded-2xl bg-surface-low p-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-espresso shadow-sm"><Icon className="h-5 w-5" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-espresso">{it.name}</p>
                      <p className="truncate text-xs text-taupe">{it.note}</p>
                    </div>
                    <TonePill tone={it.tone}>{it.status}</TonePill>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs text-taupe">Keys live in <code>.env</code> / Vercel environment variables and are never shown here. See the Integrations Setup Guide to switch to live.</p>
          </Panel>
        </div>
      </form>
    </div>
  );
}
