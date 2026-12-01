export function RequiredMark() {
  return (
    <span className="text-destructive">
      <span aria-hidden="true"> *</span>
      <span className="sr-only">(obrigatório)</span>
    </span>
  )
}
