import { CanSlot } from "@/components/can-slot";
import { PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { PreferencesForm } from "@/components/retailers/preferences-form";
import { products } from "@/lib/catalog";
import { formatDate } from "@/lib/retail/format";
import { requirePartner } from "@/lib/retail/server-deps";

export default async function ProductsPage() {
  const { ctx } = await requirePartner("/retailers/products");
  const { business } = ctx;

  return (
    <div className="grid gap-10">
      <PageTitle
        title="Products"
        intro={
          <p>
            All six pairings are concepts in development. Names, recipes, packaging and availability may change, and we
            may launch with just a couple of flavors first. Your picks help us decide.
          </p>
        }
      />

      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {products.map((product) => (
          <li key={product.slug} className="flex flex-col gap-3 p-4" style={{ backgroundColor: product.surfaceHex }}>
            <StatusPill>Concept</StatusPill>
            <CanSlot product={product} stage="row" />
            <p className="font-flavor text-[26px] leading-none">
              <span className="block">{product.berry}</span>
              <span className="block">+ {product.partner}</span>
            </p>
            <p className="text-[14px] leading-5">{product.descriptor}</p>
            {business.flavorIds.includes(product.slug) ? (
              <p className="text-[14px] leading-5 font-bold">✓ On your list</p>
            ) : null}
          </li>
        ))}
      </ul>

      <section aria-labelledby="prefs-heading" className="portal-card">
        <h2 id="prefs-heading" className="text-[32px]">
          Your preferences
        </h2>
        <p className="mt-2 mb-6 text-[16px] leading-[22px]">
          {business.preferencesUpdatedAt
            ? `Last updated ${formatDate(business.preferencesUpdatedAt)}.`
            : "Started from your inquiry."}{" "}
          These stay with your business, separate from your original inquiry.
        </p>
        <PreferencesForm
          url="/api/retailers/portal/preferences.update"
          initialFlavors={business.flavorIds}
          initialQuantity={business.openingQuantity}
        />
      </section>
    </div>
  );
}
