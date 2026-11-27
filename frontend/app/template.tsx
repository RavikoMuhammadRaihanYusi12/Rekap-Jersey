// Template dibuat ulang di setiap pindah halaman, jadi animasi masuk ikut berjalan tiap navigasi.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter flex min-h-0 flex-1 flex-col">{children}</div>;
}
