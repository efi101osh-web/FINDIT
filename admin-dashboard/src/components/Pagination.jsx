// "Page 2 of 5" with Previous and Next buttons.
export default function Pagination({ meta, onPage }) {
  // No results yet, or only one page: nothing to show.
  if (!meta) return null;
  // Pick the numbers out of the paging details.
  const { page, totalPages, total } = meta;
  // Show the count, and the buttons only when there is more than one page.
  return (
    <div className="pagination">
      {/* How many results there are. */}
      <span>{total === 1 ? '1 result' : `${total} results`}</span>
      {/* The buttons. */}
      {totalPages > 1 ? (
        <div className="pagination-buttons">
          {/* Go back one page (disabled on the first page). */}
          <button type="button" className="btn btn-small btn-outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            Previous
          </button>
          {/* Which page this is. */}
          <span aria-live="polite">
            Page {page} of {totalPages}
          </span>
          {/* Go forward one page (disabled on the last page). */}
          <button type="button" className="btn btn-small btn-outline" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
