# Wallpaper Gallery

A beautiful, static wallpaper gallery with categories, tags, search, sorting, lazy loading, and a lightbox. Images are embedded from external hosting providers (e.g., Unsplash URLs), not stored locally.

## Files

- `index.html` — Main page with UI controls and gallery container.
- `styles.css` — Modern responsive styles and light/dark themes.
- `gallery.js` — Loads data, renders gallery, filtering, search, sorting, lazy load, and lightbox.
- `wallpapers.json` — Sample data with external image URLs and metadata.

## Run locally

Since this is a static site, you can open `index.html` directly in your browser. For best results (and to avoid some browser CORS quirks), use a local server, e.g. VS Code Live Server or Python:

```bash
# Option 1: Python 3
python -m http.server 5173
# then open http://localhost:5173/
```

## Add wallpapers

Edit `wallpapers.json` and add more entries.

Each entry supports:

```json
{
  "id": "unique-id",
  "title": "Readable Title",
  "url": "https://host/path/fullsize.jpg",         // Full image URL (opened in lightbox)
  "thumbnail": "https://host/path/thumb.jpg",      // Optional; falls back to url
  "category": "Nature",                             // Any string
  "tags": ["night", "stars", "mountain"],        // Array of strings
  "author": "Photo by ...",                        // Optional credit
  "source": "https://page/of/source"               // Optional source page
}
```

- Categories are pulled from your data and auto-populate the category dropdown.
- Tags are aggregated and shown as selectable chips in the Tags panel.

## Features

- Categories, tags, and search filters.
- Sort by relevance (search), title, or random.
- Responsive grid with lazy-loaded thumbnails.
- Lightbox with prev/next, open original, download, and copy URL.
- Theme toggle (dark/light) saved to `localStorage`.

## Tips

- If your external host blocks hotlinking, ensure `thumbnail` and `url` accept requests from your domain or allow cross-origin image loads. Thumbnails use `img.referrerPolicy = "no-referrer"` to help in some cases.
- Prefer using a smaller `thumbnail` for faster grid loading.
- For very large `wallpapers.json`, consider pagination or chunked loading.

## License

You are responsible for ensuring that you have the rights to embed and share the images you include. For the sample Unsplash images, observe Unsplash's license and attribution requirements.
