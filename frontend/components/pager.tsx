export function Pager({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (p: number) => void;
}) {
  return (
    <nav aria-label="Halaman" className="mt-6 flex items-center justify-end gap-3 text-base">
      <span>
        Halaman {page} dari {pages}
      </span>
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="btn-secondary"
      >
        Sebelumnya
      </button>
      <button
        type="button"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
        className="btn-secondary"
      >
        Berikutnya
      </button>
    </nav>
  );
}
