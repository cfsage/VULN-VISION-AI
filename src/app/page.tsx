import { Dashboard } from "@/components/vapt/Dashboard";
import { Toaster } from "@/components/ui/toaster";

export default function Home() {
  return (
    <main className="min-h-screen">
      <Dashboard />
      <Toaster />
    </main>
  );
}