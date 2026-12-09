# Afiq — Personal Portfolio

A responsive, playful retro portfolio about web development, networking, Linux, and containers.
Built with HTML5, CSS3, and vanilla JavaScript. The welcome hero pairs a short introduction with
rotating operating-system ASCII logos inside an illustrated beige CRT computer. The reference-inspired
palette combines pale blue-gray, acid yellow, white cards, black borders, and red buttons. Small lilac
hardware details, offset shadows, serif headings, and monospace labels complete the retro design.
The original project artwork carries through the gallery.

The frontend uses no frameworks, external fonts, or build step. A small Node.js server serves the
portfolio and sends contact messages using Express and Nodemailer with Gmail SMTP.

## Run locally

Use Node.js 22.9 or newer. From the repository root:

```bash
npm install
cp .env.example .env
chmod 600 .env
npm start
```

Open http://localhost:8080. `npm run dev` restarts the server when its source changes. A Python
static server can still preview the appearance, but cannot send contact messages.

## Contact email

The **Say hello** button opens a native modal with message, name, email, organization, and topic
fields. It supports Escape, backdrop dismissal, keyboard focus restoration, pending/success/error
feedback, and preserving the draft when delivery fails. Enter `Personal` for the organization when
contacting as an individual.

Like API Marketplace, the server uses Nodemailer with Gmail SMTP. Configure these private values in
`.env` or the deployment environment:

- `CONTACT_TO_EMAIL`: destination mailbox.
- `CONTACT_SMTP_USER`: Gmail account sending the email.
- `CONTACT_SMTP_APP_PASSWORD`: that account’s Google App Password.

Restart after changing the environment. Keep credentials out of `frontend-web/profile.js` and all
other public files. `.env` is ignored by Git and excluded from Docker images. The local `.env` may
reuse your existing API Marketplace contact settings; `.env.example` contains no password.

`POST /api/public/contact` validates input, accepts only same-origin JSON requests, limits bodies to
16 KB, and allows at most two simultaneous sends. Per-process limits allow five submissions per IP
and fifty sitewide in fifteen minutes; counters reset on restart and are not shared across replicas.
No database or message archive is created. Messages are delivered as plain text with the visitor’s
email marked as unverified, using the configured Gmail sender and recipient rather than visitor
addresses in the mail headers. Success means Gmail accepted the recipient; inbox delivery still
depends on the mail provider.

Behind an HTTPS reverse proxy, set `APP_ORIGIN` to the exact public origin, such as
`https://portfolio.example.com`. Set `TRUSTED_PROXY_IPS` only to your own proxy IPs/CIDRs if you
need limits based on the visitor IP. Without trusted proxies, limits use the direct connection
address.

## Run with Docker

```bash
docker build -t personal-landing .
docker run --rm --env-file .env -p 8081:8080 personal-landing
```

Open http://localhost:8081. The image now runs the Node server on port **8080**, replacing the
previous static Nginx process on port 80. Update any hosting target port to 8080 and supply the
three contact settings as private runtime environment variables. If you override `PORT`, adjust the
container port mapping to match.

## Verification

```bash
npm test
```

Tests use an injected mail transport and never send real email.

## Make it yours

- `frontend-web/profile.js`: public email, GitHub, LinkedIn, résumé path, and project source/demo
  links. Empty values remain hidden. Web links should use full HTTPS URLs. For a résumé, place your
  PDF in `frontend-web` and set `resume` to its filename. Configuration is public; never include
  secrets.
- `frontend-web/index.html`: introduction, about text, skills, project cards, title, search
  description, social sharing text, and Person structured data.
- `frontend-web/projects.js`: expanded project descriptions, technologies, and notes.
- `frontend-web/script.js`: navigation, theme, gallery, dialog, and contact behaviour, grouped into
  scoped initialization functions.
- `frontend-web/motion.js` and `motion.css`: optional section reveals, hover and dialog transitions,
  and a page-reading indicator. The hero cycles through Omarchy, Ubuntu, Kali Linux, Puppy Linux,
  and Windows ASCII logos every four seconds, with a short fade. Click, tap, Enter, or Space switches
  to the next logo immediately. Rotation pauses while hovering, using keyboard focus, viewing
  another tab, or scrolling the hero out of view. All logos share a 40-column, 24-row responsive
  frame to prevent layout shifts. The footer's saved Motion preference and device reduced-motion
  settings stop automatic rotation; manual switching remains available.
  Phone logos are 120 pixels tall; tablet and desktop logos use larger text.
  Without JavaScript, the Omarchy ASCII logo stays visible.
- `frontend-web/style.css`: the retro palette, serif display headings, system body fonts, monospace
  details, responsive layouts, and light/dark variants. Light is the default; the
  `portfolio-retro-theme` storage key keeps preferences independent from earlier designs.
- `frontend-web/os-logos.js`: plain ASCII renditions of the Omarchy symbol, Ubuntu Circle of
  Friends, Kali dragon, Puppy Linux dog, and Windows panes. Preserve the spaces in each line.
  The original SVGs in `frontend-web/assets/os-logos/` are retained as references, with source
  credits in that directory's `README.md`; the hero renders text without image requests.
- The hero computer is built with HTML and CSS: a beveled monitor, curved pale screen, speaker
  grille, power light, stand, and keyboard. Its hardware is decorative; the screen remains a real
  button with live ASCII text and keyboard/touch controls. Screen reflections and scanlines are
  static, and the complete computer scales down for phones.
- Project cards use the existing `flow_card.png`, `api_card.png`, `hugegraph_card.png`, and
  `gibble_card.png` assets. The Hybrid AOMDV-PWRR Protocol card uses `fyp.png`, fitted without
  cropping the presentation slide. The portfolio and homelab cards retain their original CSS
  illustrations. Artwork markup lives in `index.html` and its styles live in `style.css`.
- `frontend-web/assets/myself-02.jpeg`: the photo used in the About section.

The active stylesheets are `style.css` and `motion.css`. The origami, professional, and Persona
stylesheets and unused avatar assets are retained for reference and are not loaded by the retro
theme.

- `frontend-web/favicon.svg`: browser icon.

Public direct-email and social links remain optional. The contact form uses private server settings.
The résumé button appears only after a path is supplied; no résumé details have been invented.
Project illustrations are conceptual; add real screenshots and verified project results when
available. For a social preview image, add a raster image and an `og:image` meta tag using its full
hosted URL.

The Projects gallery includes flow (03), TM API Marketplace (04), HugeGraph Portal (05), and Gibble
(06), alongside the existing portfolio, networking, and homelab cards. Descriptions are based on the
local project documentation. Add public source or demo URLs to the matching keys in `profile.js`
when available.

To add another project, duplicate a `project-card` article inside `project-gallery` in `index.html`,
give its button a unique `data-project` key, and add the matching details to `portfolioProjects` in
`projects.js`. Use `data-category="web"` or `"systems"` for the existing filters. The total count
updates automatically when JavaScript runs; update the HTML count and initial status text as well
for the initial page. Artwork markup lives alongside each card in `index.html`; project images live
in `frontend-web/assets/`.

Each card has a status tag above its project type. Update the text and `data-status` on its
`tags-status` list item together: `in-development` (In Development), `completed` (Completed), or
`in-review` (In Review). The three statuses have distinct colors in both light and dark mode; cards
currently default to In Development.

## Source formatting

Source comments identify the main page sections, the matching project keys, and the gallery, theme,
and dialog behavior. HTML attributes and nested content are expanded for easier editing. The
formatting rules live in `.prettierrc.json`; generated output and dependencies are excluded by
`.prettierignore`.

With Node.js and npm available, run these commands from the repository root:

```bash
npx --yes prettier@3.9.10 --write .
npx --yes prettier@3.9.10 --check .
```

The first command formats supported files, including SVG artwork. The second checks formatting
without changing files. Prettier is an optional development tool; previewing and serving the
portfolio still require no npm installation or frontend build.

## Features

- A “Welcome to my portfolio” hero with an introduction and project links on the left, and the
  rotating operating-system ASCII logos in a retro computer on the right. Phones show the computer
  above the welcome text; tablets stack it below the introduction. All five logos share consistent
  dimensions.
- One retro theme across navigation, projects, About, toolkit, contact, footer, and dialogs, with
  pastel panels, status badges, rounded corners, and buttons that press down when motion is on.
- Original project images and illustrations, shell-command section labels, and a personal portrait
  presented as an image file in the About section.

- Responsive navigation with keyboard support, 44-pixel tap targets, and an Escape-to-close menu on
  phones and tablets up to 850 pixels wide.
- Navigation links have no background highlight; the current section remains identified for
  assistive technology, and keyboard focus stays visible.
- Light/dark retro theme selection, saved locally when browser storage is available. The mobile
  browser's toolbar follows the black navigation header in both modes.
- A horizontally scrolling project gallery with responsive card widths, touch swiping, Previous/Next
  controls, and Left/Right/Home/End keyboard navigation when the gallery is focused. Filters reset
  the gallery to its first matching card. At 600 pixels and below, projects stack vertically for
  natural page scrolling; unused gallery hints and navigation controls hide automatically.
- A matching toolkit gallery for Programming Languages, Languages, Systems, Operating Systems, and
  Frameworks, with the same desktop controls and vertical phone layout as Projects.
- Fluid page gutters, readable phone typography, wrapping tool labels, responsive project images,
  and single-column phone contact forms.
- Compact phone introductions and project cards with shorter artwork frames, status, title, and a
  View details button. Card descriptions live in the project modals on every screen; project types
  and technology tags stay on desktop cards and in the modals, keeping phone browsing concise.
- Accessible project filters and native modal project details with keyboard focus management.
- A contact modal with server-side Gmail delivery, validation, submission limits, and accessible
  feedback; optional direct-email, social, project, and résumé links.
- Skip link, visible focus indicators, reduced-motion support, and semantic sections.
- Search and social metadata, structured data, a local favicon, and system fonts.

## Hosting

Serve the portfolio through `npm start` or the supplied Node Docker image so the contact endpoint is
available on the same origin as the page. Static-only hosting can display the site but cannot
process contact submissions. Configure private Gmail settings and the public origin at runtime. No
commit, push, or live deployment has been performed.
