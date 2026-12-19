import { Suspense } from "react";
import Dashboard from "../../components/Dashboard";

// useSearchParams (membaca ?dompet=...) di Next harus dibungkus Suspense
export default function HalamanDashboard() {
  return (
    <Suspense fallback={<p className="p-4 text-gray-500">Memuat...</p>}>
      <Dashboard />
    </Suspense>
  );
}
