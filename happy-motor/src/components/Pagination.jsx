import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PAGE_SIZE } from '../lib/paging'

export default function Pagination({ page, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const startN = total === 0 ? 0 : page * PAGE_SIZE + 1
  const endN = Math.min(total, (page + 1) * PAGE_SIZE)

  return (
    <div className="pager">
      <span className="muted">Showing {startN}-{endN} of {total}</span>
      <div className="pager-btns">
        <button className="icon-btn" title="Previous page" disabled={page === 0}
          onClick={() => onPage(page - 1)}>
          <ChevronLeft size={20} />
        </button>
        <span>Page {page + 1} of {pages}</span>
        <button className="icon-btn" title="Next page" disabled={page + 1 >= pages}
          onClick={() => onPage(page + 1)}>
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  )
}