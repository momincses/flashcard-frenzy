// app/(main)/layout.tsx
import Navbar from "@/components/shared/Navbar";
import AuthProvider from "@/context/AuthProvider";
import { Toaster } from "@/components/ui/sonner"; // <-- Change this import

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <div className="flex flex-col min-h-screen">
        <Navbar />
        <main className="flex-grow">{children}</main>
        <Toaster position="top-center" richColors  /> {/* This component now comes from sonner */}
      </div>
    </AuthProvider>
  );
}