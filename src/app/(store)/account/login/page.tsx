import { Suspense } from "react";
import { AuthForm } from "@/components/store/Account";
export const metadata = { title: "Sign in" };
export default function Page() {
  return (
    <Suspense>
      <AuthForm />
    </Suspense>
  );
}
