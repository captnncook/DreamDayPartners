import { isDemoMode } from "@/lib/demo-mode";
import LoginClient from "./LoginClient";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return <LoginClient demoEnabled={isDemoMode()} />;
}
