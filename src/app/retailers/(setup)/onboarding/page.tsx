import { OnboardingFlow } from "@/components/retailers/onboarding-flow";
import { requirePartner } from "@/lib/retail/server-deps";

export default async function OnboardingPage() {
  const { ctx } = await requirePartner("/retailers/onboarding");
  const { business } = ctx;
  return (
    <OnboardingFlow
      key={business.onboardingStep}
      step={business.onboardingStep}
      businessName={business.name}
      contact={{
        firstName: business.contact.firstName,
        lastName: business.contact.lastName,
        email: business.contact.email,
        phone: business.contact.phone ?? "",
        title: business.contact.title ?? "",
      }}
      flavorIds={business.flavorIds}
      openingQuantity={business.openingQuantity}
    />
  );
}
