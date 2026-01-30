# Style Pick

Style Pick is a Chrome extension that lets you click any element on a page and extract its CSS styles into a readable Markdown report. It is designed to help diagnose layout, typography, and visual issues quickly.

## Features

- Pick elements on any page and extract CSS styles
- Show selected element and parent styles in Markdown
- Copy Markdown output to clipboard
- Download prompt files (workflow.md / SKILL.md) for CSS analysis
- Optional Vue component tags (Vue 2 / Vue 3)

## Project Structure

- `manifest.json`: Extension definition and permissions
- `src/content.js` + `src/content.css`: Page-side selection and overlay UI
- `src/popup.html` + `src/popup.js`: Extension popup UI
- `src/prompt/`: Prompt assets (workflow.md, skill.md)
- `icons/`: Extension icons
- `md/style_result.md`: Example of extracted style output

## Development

This project has no build step. Load it as an unpacked extension:

1) Open `chrome://extensions`
2) Enable Developer mode
3) Click "Load unpacked" and select this folder
4) After changes, click "Reload" and refresh the target page

## Usage

1) Click the extension icon
2) Choose Vue mode if needed
3) Click "Start Picking"
4) Click any element on the page to extract styles
5) Use "Copy Markdown" to copy the report
6) Use "Download" to download prompt files

## Notes

- If content scripts do not respond, reload the target page and try again.
- Download files are served from `src/prompt/` and exposed via web_accessible_resources.
