import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="font-medium text-3xl">Halaman tidak ditemukan</h1>
      <p className="text-muted-foreground">Titik lokasi atau menu ini tidak ada. Pilih salah satu kebun di bawah.</p>
      <div className="flex gap-2">
        <Link href="/rt03" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 font-medium text-primary-foreground">
          Kebun RT 03
        </Link>
        <Link href="/rt09" className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 font-medium">
          Kebun RT 09
        </Link>
      </div>
    </main>
  );
}
