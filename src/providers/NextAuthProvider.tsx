"use client";

import { SessionProvider, useSession } from "next-auth/react";
import { Session } from "next-auth";
import posthog from "posthog-js";
import { useEffect } from "react";

// Ties the PostHog person to the signed-in user. Runs on login and on refresh while
// already logged in; posthog.identify is a no-op merge when the id is unchanged.
function PostHogIdentify() {
  const { data: session } = useSession();
  const userId = session?.user?._id;
  const email = session?.user?.email;
  const name = session?.user?.name;
  const role = session?.user?.role;
  const telephone = session?.user?.telephone;

  useEffect(() => {
    // Only identify with the app's own stable user id, never an email fallback.
    if (!userId || userId === email) return;
    if (posthog.get_distinct_id() === userId) return;
    posthog.identify(userId, {
      ...(email ? { email } : {}),
      ...(name ? { name } : {}),
      ...(role ? { role } : {}),
      ...(telephone ? { telephone } : {}),
    });
  }, [userId, email, name, role, telephone]);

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
