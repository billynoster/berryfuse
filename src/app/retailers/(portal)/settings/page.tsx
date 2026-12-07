import { SignOutButton } from "@/components/retailers/action-button";
import { PageTitle } from "@/components/retailers/portal-shell";
import { SettingsForm } from "@/components/retailers/settings-form";
import { requirePartner } from "@/lib/retail/server-deps";

export default async function SettingsPage() {
  const { ctx } = await requirePartner("/retailers/settings");
  const { business, viewer } = ctx;

  return (
    <div className="grid gap-10">
      <PageTitle title="Settings" intro={<p>Keep your business and contact details current.</p>} />
      <section aria-labelledby="account-heading" className="portal-card">
        <h2 id="account-heading" className="text-[28px]">
          Your sign-in
        </h2>
        <p className="mt-2">
          Signed in as <strong>{viewer.email}</strong>. Sign-in links go to this address. To change it, ask us through
          Support and we&apos;ll send a new invitation.
        </p>
        <div className="mt-2">
          <SignOutButton />
        </div>
      </section>
      <SettingsForm
        initial={{
          name: business.name,
          type: business.type,
          typeOther: business.typeOther ?? "",
          website: business.website ?? "",
          street: business.street ?? "",
          city: business.city,
          state: business.state,
          zip: business.zip,
          firstName: business.contact.firstName,
          lastName: business.contact.lastName,
          email: business.contact.email,
          phone: business.contact.phone ?? "",
          title: business.contact.title ?? "",
          contactByEmail: business.contactByEmail,
          contactByPhone: business.contactByPhone,
        }}
      />
    </div>
  );
}
