/**
 * Hand-off between an island view and the ocean (D-049): "Back" on an island asks the ocean to open zoomed in on that
 * island and zoom out. In memory only (a reload simply opens the ocean zoomed out).
 */
let pending: string | null = null;

export function requestZoomOut(islandId: string): void {
  pending = islandId;
}

/** The island to zoom out from, once (null when the ocean was opened any other way). */
export function takeZoomOut(): string | null {
  const id = pending;
  pending = null;
  return id;
}
