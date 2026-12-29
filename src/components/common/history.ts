/** React Router stores the position in its own history stack in history.state.idx */
export function canGoBack(): boolean {
  const state = window.history.state as { idx?: number } | null;
  return (state?.idx ?? 0) > 0;
}
