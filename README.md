# Type Studio

Build display type from shapes, animate it, and export it as PNG, SVG, MP4 or an installable font (OTF).

## Upload

This is a static website: no build step, no server code. Upload the whole folder as it is, keeping the structure:

```
index.html
favicon.svg
css/styles.css
js/app.js
vendor/        opentype.js (font export), mp4-muxer (video export), fflate (zip)
```

Any static host works, for example:

- **Netlify Drop:** go to app.netlify.com/drop and drag this folder onto the page.
- **Vercel, Cloudflare Pages or GitHub Pages:** put the folder in a repository and deploy it as a static site with no build command.
- **Your own server:** upload the folder by FTP or SFTP into any directory that serves web pages.

`index.html` must stay at the top of the folder. You can also open it straight from your computer by double-clicking it.

## Good to know

- The interface font, Geist, loads from Google Fonts. Without a connection the app falls back to Helvetica or Arial and still works.
- Settings are saved in the visitor's own browser, so everyone starts from the default design and keeps their own.
- Video export uses the browser's built-in encoder: Chrome, Edge and Safari support it; older Firefox versions don't. PNG, SVG and font export work everywhere.
- The three libraries in `vendor/` are MIT licensed; their licences are in `vendor/licenses/`.
