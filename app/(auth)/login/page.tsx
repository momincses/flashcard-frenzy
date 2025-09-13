// app/(auth)/login/page.tsx
'use client';

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { FcGoogle } from "react-icons/fc"; // You may need to install react-icons: npm install react-icons

export default function LoginPage() {
  // Get the Supabase client
  const supabase = createClient();

  const handleLoginWithGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        // This will redirect the user back to your app's homepage after logging in
        redirectTo: `${location.origin}/`,
      },
    });
  };

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-full max-w-sm p-8 space-y-6 bg-white rounded-lg shadow-md">
        <h1 className="text-2xl font-bold text-center">Welcome</h1>
        <Button
          onClick={handleLoginWithGoogle}
          className="w-full flex items-center justify-center gap-2"
          variant="outline"
        >
          <FcGoogle size={20} />
          <span>Login with Google</span>
        </Button>
      </div>
    </div>
  );
}