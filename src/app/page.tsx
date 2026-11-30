import { redirect } from "next/navigation";

// proxy.ts normally handles "/", this is just a fallback.
export default function Index() {
  redirect("/home");
}
