import { redirect } from "next/navigation";

/** The proxy sends signed-out visitors to /sign-in, so the root only needs to reach the dashboard. */
export default function Home() {
  redirect("/dashboard");
}
