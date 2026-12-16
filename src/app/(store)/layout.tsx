import { PrivacyBanner } from "@/components/privacy-banner";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

/** Storefront chrome. The admin area (src/app/admin) has its own layout. */
export default function StoreLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <PrivacyBanner />
    </>
  );
}
