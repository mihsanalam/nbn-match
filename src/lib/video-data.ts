export type VideoEntry = {
  id: string;
  title: string;
  category: string;
  description: string;
  /** Instagram embed iframe URL (https://www.instagram.com/p/{code}/embed/). */
  embedUrl?: string;
};

// Videos shown in the "stories" section.
// Add NBN's own videos here (embedUrl) once the client provides them. The
// previous three entries were other companies' Instagram reels, not NBN's,
// so they were removed. An empty list shows the "no videos added" state.
export const videoEntries: VideoEntry[] = [];
