import Link from "next/link";
export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center p-8 text-center">
      <div>
        <p className="font-display text-8xl">404</p>
        <p className="mt-4 text-muted">This page has been tailored out of existence.</p>
        <Link href="/" className="btn-dark mt-8">Back to LIBAAS</Link>
      </div>
    </div>
  );
}
