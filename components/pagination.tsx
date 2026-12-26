'use client';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages: number[] = [];
  for (let i = 1; i <= totalPages; i++) {
    pages.push(i);
  }

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-center gap-1.5 mt-10"
    >
      {pages.map((page) => {
        const isActive = page === currentPage;
        return (
          <button
            key={page}
            type="button"
            onClick={() => onPageChange(page)}
            aria-current={isActive ? 'page' : undefined}
            className={`min-w-[38px] h-[36px] px-3 text-[13px] font-semibold rounded-[3px] transition-colors tabular-nums cursor-pointer ${
              isActive
                ? 'bg-[#b87b07] text-white'
                : 'bg-[#e9e9e9] text-[#333333] hover:bg-[#dcdcdc]'
            }`}
          >
            {page}
          </button>
        );
      })}

      {currentPage < totalPages && (
        <>
          <button
            type="button"
            onClick={() => onPageChange(currentPage + 1)}
            className="h-[36px] px-4 text-[13px] font-semibold bg-[#e9e9e9] text-[#333333] hover:bg-[#dcdcdc] rounded-[3px] transition-colors cursor-pointer"
          >
            Next
          </button>
          <button
            type="button"
            onClick={() => onPageChange(totalPages)}
            className="h-[36px] px-4 text-[13px] font-semibold bg-[#e9e9e9] text-[#333333] hover:bg-[#dcdcdc] rounded-[3px] transition-colors cursor-pointer"
          >
            Last
          </button>
        </>
      )}
    </nav>
  );
}
