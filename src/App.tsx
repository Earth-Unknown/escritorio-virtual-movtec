import { useState } from "react";
import { Login } from "./components/Login";
import { Office } from "./components/Office";
import type { MediaSession } from "./office/types";

export default function App() {
  const [session, setSession] = useState<MediaSession | null>(null);
  return session ? <Office session={session} /> : <Login onEnter={setSession} />;
}
