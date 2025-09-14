// app/(auth)/login/page.tsx
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { FcGoogle } from "react-icons/fc";
import { Hand } from "lucide-react"; // A playful icon for sign language

export default function LoginPage() {
  const supabase = createClient();

  const handleLoginWithGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${location.origin}/`,
      },
    });
  };

  return (
    <div className="flex items-center justify-center min-h-screen  p-4 bg-background/50 backdrop-blur-lg border rounded-xl shadow-lg">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <Hand className="mx-auto h-12 w-12 text-primary mb-4" />
          <CardTitle className="text-2xl font-bold tracking-tight">Join the Frenzy!</CardTitle>
          <CardDescription>
            Sign in with your Google account to start playing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            onClick={handleLoginWithGoogle}
            className="w-full flex items-center justify-center gap-2"
            size="lg"
          >
            <FcGoogle size={22} />
            <span>Sign in with Google</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}