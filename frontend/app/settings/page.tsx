"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { backupNow, exportCsv, restoreFromFile } from "@/lib/api/client";
import { ApiError } from "@/lib/api/mock";
import type { Period } from "@/lib/api/period";
import { getTheme, saveTheme, type Theme } from "@/lib/theme";
import { isFullscreen, setFullscreen } from "@/lib/window";

const THEMES: { value: Theme; label: string }[] = [
  { value: "system", label: "Ikuti sistem" },
  { value: "light", label: "Terang" },
  { value: "dark", label: "Gelap" },
];

const PERIODS: { value: Period; label: string }[] = [
  { value: "bulan_ini", label: "Bulan ini" },
  { value: "bulan_lalu", label: "Bulan lalu" },
  { value: "3_bulan", label: "3 bulan" },
  { value: "tahun_ini", label: "Tahun ini" },
];

export default function SettingsPage() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [theme, setTheme] = useState<Theme>("system");
  const [period, setPeriod] = useState<Period>("bulan_ini");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [fullscreen, setFs] = useState(false);

  useEffect(() => {
    setTheme(getTheme());
    isFullscreen().then(setFs).catch(() => setFs(false));
  }, []);

  const toggleFullscreen = async () => {
    const next = !fullscreen;
    try {
      await setFullscreen(next);
      setFs(next);
    } catch {
      setMessage("Gagal mengubah mode layar penuh.");
    }
  };

  const chooseTheme = (t: Theme) => {
    setTheme(t);
    saveTheme(t);
  };

  const exportNow = async () => {
    setBusy(true);
    setMessage("");
    try {
      const n = await exportCsv(period);
      setMessage(n > 0 ? `${n} baris item diekspor.` : "Tidak ada item untuk diekspor, atau ekspor dibatalkan.");
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Gagal mengekspor.");
    } finally {
      setBusy(false);
    }
  };

  const backup = async () => {
    setMessage("");
    try {
      setMessage(await backupNow());
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Gagal membuat cadangan.");
    }
  };

  // Semua data diganti. Pemulihan di browser menyimpan data lama dulu (lihat client.ts).
  const restoreFrom = async (file: File) => {
    if (!window.confirm("Semua data saat ini akan diganti dengan isi berkas cadangan. Lanjutkan?")) {
      return;
    }
    try {
      await restoreFromFile(file);
      await qc.invalidateQueries();
      setMessage("Data dipulihkan dari berkas cadangan.");
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Gagal memulihkan cadangan.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <>
      <header className="border-b-2 border-foreground px-6 py-4">
        <h1 className="text-3xl font-bold">Pengaturan</h1>
      </header>

      <section className="max-w-2xl space-y-10 p-6">
        <div className="space-y-4">
          <h2 className="text-2xl font-bold">Tampilan</h2>
          <div role="group" aria-label="Tema" className="inline-flex gap-2">
            {THEMES.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={theme === t.value}
                onClick={() => chooseTheme(t.value)}
                className={`border-2 px-3 py-1 text-base ${
                  theme === t.value
                    ? "border-foreground bg-foreground font-bold text-background"
                    : "border-foreground bg-background text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl font-bold">Layar</h2>
          <p className="text-base">Tampilkan aplikasi memenuhi seluruh layar.</p>
          <button
            type="button"
            aria-pressed={fullscreen}
            onClick={toggleFullscreen}
            className={`border-2 px-3 py-2 text-base ${
              fullscreen
                ? "border-foreground bg-foreground font-bold text-background"
                : "border-foreground bg-background text-foreground"
            }`}
          >
            {fullscreen ? "Layar penuh: aktif" : "Layar penuh: nonaktif"}
          </button>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl font-bold">Cadangan</h2>
          <p className="text-base">Simpan salinan seluruh data ke satu berkas.</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={backup} className="btn-primary">
              Backup sekarang
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary">
              Pulihkan dari berkas
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              aria-label="Berkas cadangan"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void restoreFrom(f);
              }}
            />
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl font-bold">Ekspor CSV</h2>
          <p className="text-base">Ekspor item pesanan dengan tanggal pesan pada periode terpilih.</p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex flex-col text-base">
              <span className="mb-1 font-bold">Periode</span>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as Period)}
                className="border-2 border-foreground bg-background px-3 py-2 text-base"
              >
                {PERIODS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" disabled={busy} onClick={exportNow} className="btn-primary self-end">
              Ekspor CSV
            </button>
          </div>
        </div>

        {message && (
          <p role="status" className="border-l-4 border-primary px-3 py-2 text-base">
            {message}
          </p>
        )}
      </section>
    </>
  );
}
