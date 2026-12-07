/** True once the bottom of a scroll box is inside the visible area, or the box fits without scrolling. */
export function hasReachedDocumentEnd(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
  slack = 8,
) {
  if (clientHeight <= 0 || scrollHeight <= 0) {
    return false
  }

  return scrollTop + clientHeight >= scrollHeight - slack
}
