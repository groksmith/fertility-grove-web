/* The signed-out pages. A member who signed in but hasn't finished onboarding is sent back to
   it from the open pages (OnboardingGate). */

import { OnboardingGate } from "@/components/common/OnboardingGate";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <OnboardingGate />
      {children}
    </>
  );
}
