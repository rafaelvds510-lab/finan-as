import { useOutletContext } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";

export function useSession(): Session {
  const { session } = useOutletContext<{ session: Session }>();
  return session;
}
