import { Link } from "wouter";
import { Button } from "@/shared/ui/button";

export function NotFoundPage() {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <h2 className="font-heading text-4xl">404</h2>
      <p className="text-muted-foreground">Halaman tidak ditemukan.</p>
      <Button asChild>
        <Link href="/">Kembali ke Dashboard</Link>
      </Button>
    </section>
  );
}
