"use client";

import { useEffect, useRef } from "react";
import { SessionProvider, useSession } from "next-auth/react";
import { Session } from "next-auth";
import posthog from "posthog-js";

// Keeps PostHog identity in sync with the NextAuth session: identifies the
// user (login, or page load while already logged in) with their stable id,
// and resets if the session ends without an explicit logout (e.g. expiry).
function PostHogIdentify() {
  const { data: session, status } = useSession();
  const identifiedId = useRef<string | null>(null);

  const userId = session?.user?._id;
  const email = session?.user?.email;
  const name = session?.user?.name;
  const role = session?.user?.role;

  useEffect(() => {
    if (!posthog.__loaded) {
      return;
    }

    if (status === "authenticated" && userId) {
      if (identifiedId.current !== userId) {
        posthog.identify(userId, { email, name, role });
        identifiedId.current = userId;
      }
    } else if (status === "unauthenticated" && identifiedId.current) {
      posthog.reset();
      identifiedId.current = null;
    }
  }, [status, userId, email, name, role]);

  return null;
}

export default function NextAuthProvider({
  children,
  session,
}: {
  children: React.ReactNode;
  session: Session | null;
}) {
  return (
    <SessionProvider session={session}>
      <PostHogIdentify />
      {children}
    </SessionProvider>
  );
}
