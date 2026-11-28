"use client";

import { useActionState, useMemo, useState } from "react";
import {
  submitModificationRequest,
  type RequestFormState,
} from "@/app/actions/orders";

type Variant = { id: string; shadeName: string; stock: number; pricePkr: number };
type Item = {
  id: string;
  name: string;
  shadeName: string | null;
  qty: number;
  productId: string | null;
  variants: Variant[];
};
type CatalogProduct = { id: string; name: string; category: string; variants: Variant[] };

type Props = {
  orderNumber: string;
  items: Item[];
  catalog: CatalogProduct[];
  address: {
    shippingName: string;
    shippingPhone: string;
    shippingCity: string;
    shippingAddress: string;
  };
  notes: string | null;
};

const OPTIONS = [
  { value: "CHANGE_SHADE", label: "Change product shade / option" },
  { value: "CHANGE_QUANTITY", label: "Change product quantity" },
  { value: "REPLACE_PRODUCT", label: "Replace a product" },
  { value: "CHANGE_ADDRESS", label: "Change delivery address" },
  { value: "SPECIAL_INSTRUCTIONS", label: "Add special instructions" },
  { value: "CANCEL_ORDER", label: "Request order cancellation" },
] as const;

const input =
  "mt-1 w-full rounded-xl border border-outline bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary";
const label = "text-xs font-bold uppercase tracking-wide text-taupe";

export function ModificationRequestForm({ orderNumber, items, catalog, address, notes }: Props) {
  const [state, action, pending] = useActionState<RequestFormState, FormData>(
    submitModificationRequest,
    {}
  );
  const [type, setType] = useState<string>("CHANGE_SHADE");
  const [itemId, setItemId] = useState(items[0]?.id ?? "");
  const [replacementProductId, setReplacementProductId] = useState(catalog[0]?.id ?? "");
  const item = items.find((i) => i.id === itemId) ?? items[0];
  const replacement = useMemo(
    () => catalog.find((p) => p.id === replacementProductId),
    [catalog, replacementProductId]
  );
  const grouped = useMemo(() => {
    const map = new Map<string, CatalogProduct[]>();
    for (const p of catalog) {
      map.set(p.category, [...(map.get(p.category) ?? []), p]);
    }
    return [...map.entries()];
  }, [catalog]);

  const needsItem = ["CHANGE_SHADE", "CHANGE_QUANTITY", "REPLACE_PRODUCT"].includes(type);

  return (
    <form
      action={action}
      key={state.ok ? `done-${state.message}` : "form"}
      className="space-y-4 rounded-2xl border border-outline/40 bg-white p-5"
    >
      <input type="hidden" name="orderNumber" value={orderNumber} />
      {state.error ? (
        <p className="rounded-lg bg-critical/10 px-3 py-2 text-sm text-critical">{state.error}</p>
      ) : null}
      {state.ok ? (
        <p className="rounded-lg bg-success/10 px-3 py-2 text-sm text-success">{state.message}</p>
      ) : null}

      <div>
        <label className={label} htmlFor="req-type">
          What would you like to change?
        </label>
        <select
          id="req-type"
          name="type"
          value={type}
          onChange={(e) => setType(e.target.value)}
          className={input}
        >
          {OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      {needsItem ? (
        <div>
          <label className={label} htmlFor="req-item">
            Product in your order
          </label>
          <select
            id="req-item"
            name="itemId"
            value={itemId}
            onChange={(e) => setItemId(e.target.value)}
            className={input}
          >
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
                {i.shadeName ? ` · ${i.shadeName}` : ""} ×{i.qty}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {type === "CHANGE_SHADE" ? (
        <div>
          <label className={label} htmlFor="req-variant">
            New shade / option
          </label>
          {item && item.variants.length > 1 ? (
            <select id="req-variant" name="variantId" className={input} key={item.id}>
              {item.variants
                .filter((v) => v.shadeName !== item.shadeName)
                .map((v) => (
                  <option key={v.id} value={v.id} disabled={v.stock < item.qty}>
                    {v.shadeName}
                    {v.stock < item.qty ? " — out of stock" : ""}
                  </option>
                ))}
            </select>
          ) : (
            <p className="mt-1 text-sm text-taupe">
              This product has no other shades. Try “Replace a product” instead.
            </p>
          )}
        </div>
      ) : null}

      {type === "CHANGE_QUANTITY" ? (
        <div>
          <label className={label} htmlFor="req-qty">
            New quantity
          </label>
          <input
            id="req-qty"
            name="qty"
            type="number"
            min={1}
            max={20}
            defaultValue={item?.qty ?? 1}
            key={item?.id}
            className={input}
          />
        </div>
      ) : null}

      {type === "REPLACE_PRODUCT" ? (
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_90px]">
          <div>
            <label className={label} htmlFor="req-product">
              Replace with
            </label>
            <select
              id="req-product"
              value={replacementProductId}
              onChange={(e) => setReplacementProductId(e.target.value)}
              className={input}
            >
              {grouped.map(([category, products]) => (
                <optgroup key={category} label={category}>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="req-rvariant">
              Shade / option
            </label>
            <select id="req-rvariant" name="variantId" className={input} key={replacementProductId}>
              {(replacement?.variants ?? []).map((v) => (
                <option key={v.id} value={v.id} disabled={v.stock < 1}>
                  {v.shadeName} · Rs {v.pricePkr.toLocaleString("en-PK")}
                  {v.stock < 1 ? " — out of stock" : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="req-rqty">
              Qty
            </label>
            <input id="req-rqty" name="qty" type="number" min={1} max={20} defaultValue={1} className={input} />
          </div>
        </div>
      ) : null}

      {type === "CHANGE_ADDRESS" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="req-name">Full name</label>
            <input id="req-name" name="shippingName" defaultValue={address.shippingName} className={input} required />
          </div>
          <div>
            <label className={label} htmlFor="req-phone">Phone</label>
            <input id="req-phone" name="shippingPhone" defaultValue={address.shippingPhone} className={input} required />
          </div>
          <div>
            <label className={label} htmlFor="req-city">City</label>
            <input id="req-city" name="shippingCity" defaultValue={address.shippingCity} className={input} required />
          </div>
          <div className="sm:col-span-2">
            <label className={label} htmlFor="req-address">Address</label>
            <textarea id="req-address" name="shippingAddress" rows={2} defaultValue={address.shippingAddress} className={input} required />
          </div>
        </div>
      ) : null}

      {type === "SPECIAL_INSTRUCTIONS" ? (
        <div>
          <label className={label} htmlFor="req-instructions">
            Instructions for our team / courier
          </label>
          <textarea
            id="req-instructions"
            name="instructions"
            rows={3}
            defaultValue={notes ?? ""}
            placeholder="e.g. Please gift wrap · Call before delivery · Deliver after 5pm"
            className={input}
            required
          />
        </div>
      ) : null}

      {type === "CANCEL_ORDER" ? (
        <div>
          <label className={label} htmlFor="req-reason">
            Reason (optional)
          </label>
          <textarea id="req-reason" name="reason" rows={2} className={input} />
        </div>
      ) : null}

      {type !== "CANCEL_ORDER" ? (
        <div>
          <label className={label} htmlFor="req-note">
            Note to our team (optional)
          </label>
          <input id="req-note" name="customerNote" className={input} />
        </div>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-espresso py-3 text-sm font-semibold text-white transition hover:bg-primary disabled:opacity-60"
      >
        {pending ? "Submitting…" : "Submit modification request"}
      </button>
    </form>
  );
}
