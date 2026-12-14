import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/components/admin/admin-skeleton";
import { requireAdmin } from "@/lib/admin";

export const metadata: Metadata = { title: "Dashboard" };

/**
 * Every admin page checks for itself: the layout's check does not stop a page
 * from rendering or from being sent in the RSC payload.
 */
export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  await requireAdmin();
  return (
    <>
      <header className="border-b pb-6">
        <p className="eyebrow text-muted">Atelier admin</p>
        <h1 className="mt-3 text-heading">Dashboard</h1>
      </header>
      <p className="mt-8 max-w-prose text-body text-muted">
        Product, category and stock management will appear here.
      </p>
    </>
  );
}
