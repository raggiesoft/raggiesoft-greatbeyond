#!/usr/bin/env node
/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: scripts/build.mjs
 * Property: https://greatbeyond.raggiesoft.com (The Great Beyond — Grand Concourse Zero)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The complete zero-dependency Node.js ES Module static site generator (SSG)
 *   for `https://greatbeyond.raggiesoft.com` — the official concourse portal,
 *   interactive arrivals/departures split-flap board, illustrated handcrafted
 *   stop-motion district guide, Stationmaster's Ledger, and **The Great Beyond
 *   Library** gateway run by **The Timekeeper** (`they/them/their`).
 *
 * WHY WE USE ZERO EXTERNAL NPM PACKAGES:
 *   1. Zero Supply-Chain Risk & Instant Builds: Relies strictly on built-in
 *      Node.js modules (`node:crypto`, `node:fs`, `node:http`, `node:path`,
 *      `node:url`) so builds run offline in milliseconds with zero package rot.
 *   2. Automatic Catalog Synchronization With `books.raggiesoft.com`:
 *      Reads `raggiesoft-assets/raggiesoft-books/books/catalog.json` at build
 *      time so every volume tagged `"library": "great-beyond"` and all of its
 *      `"Where They Lived in Life"` (`earthly_books`) companion links stay in
 *      1:1 lockstep with RaggieSoft Book Reader!
 *   3. Automated Consumer Language & Zero-Sparkle Gates:
 *      Scans every generated HTML page before writing to `dist/` and aborts
 *      with a clear error if any developer jargon, forbidden AI sparkle glyph,
 *      or overshot `<title>` (`<= 60` chars) / `<meta name="description">`
 *      (`<= 155` chars) appears.
 * ============================================================================
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ----------------------------------------------------------------------------
// 1. RESOLVE WORKSPACE PATHS & SHARED ECOSYSTEM CONSTANTS
// ----------------------------------------------------------------------------
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const srcRoot = path.join(projectRoot, 'src');
const distRoot = path.join(projectRoot, 'dist');

// Sibling `raggiesoft-assets` catalog path (falls back to embedded metadata if absent on CI)
const localCatalogPath = path.resolve(
  projectRoot,
  '../../../raggiesoft-assets/raggiesoft-books/books/catalog.json'
);

const SITE_ORIGIN = 'https://greatbeyond.raggiesoft.com';
const BOOKS_ORIGIN = 'https://books.raggiesoft.com';
const CDN_ORIGIN = 'https://assets.raggiesoft.com';
const GB_IMAGES = `${CDN_ORIGIN}/raggiesoft-greatbeyond/images`;
const INDEXNOW_KEY = '726167676965736f6674696e6465786e';
const NETWORK_ASSET_VERSION = '20261214b';
const GA_MEASUREMENT_ID = 'G-P9RG9JVYB6';
const BUILD_ISO_DATE = new Date().toISOString().slice(0, 10);

const COMPASS_EMBLEM_SVG = `${GB_IMAGES}/timekeeper-compass-emblem.svg`;

// ----------------------------------------------------------------------------
// 2. AUTOMATED CONSUMER LANGUAGE & ZERO-SPARKLE GUARDRAILS
// ----------------------------------------------------------------------------
const BANNED_CONSUMER_JARGON_REGEX =
  /\b(?:AMD64|ARM64|x86_64|Inno\s+Setup|WebVTT|HUMAN_VERIFIED|Named\s+Pipes|Zero-Database|Flat-File|WCAG|Section\s+508|Choose\s+Your\s+Own\s+Adventure|CYOA)\b|\.vtt\b/i;

const BANNED_SPARKLE_REGEX =
  /(?:\bph-(?:sparkles?|magic-wand)\b|\bfa-(?:[a-z0-9-]+-)?sparkles?\b|\bfa-stars\b|\bbi-stars\b|\blucide-sparkles?\b|\u2728)/u;

/**
 * Escapes `<`, `>`, `&`, `"`, and `'` so interpolated strings are 100% XSS-safe
 * inside HTML elements and attributes.
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Clamps SEO `<title>` (`<= 60`) and `<meta name="description">` (`<= 155`)
 * cleanly on a word boundary so search snippets never truncate mid-word.
 */
function clampMetaText(raw, maxLen) {
  const clean = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (escapeHtml(clean).length <= maxLen) {
    return clean;
  }
  let target = maxLen - 1;
  while (target > 10) {
    const sliced = clean.slice(0, target);
    const lastSpace = sliced.lastIndexOf(' ');
    const base = lastSpace > Math.floor(target * 0.55) ? sliced.slice(0, lastSpace) : sliced;
    const candidate = `${base.replace(/[.,;:—–-\s]+$/, '')}…`;
    if (escapeHtml(candidate).length <= maxLen) {
      return candidate;
    }
    target -= 3;
  }
  return clean.slice(0, maxLen - 1) + '…';
}

// ----------------------------------------------------------------------------
// 3. LOAD GREAT BEYOND LIBRARY BOOKS (WITH FALLBACK MANIFEST)
// ----------------------------------------------------------------------------
const FALLBACK_GREAT_BEYOND_BOOKS = [
  {
    slug: 'orchard-light',
    title: 'Orchard Light',
    short_description:
      'Arriving at Grand Concourse Zero, Alex, Chloé, and Megan reunite at twenty-five and step into forever.',
    description:
      'Beginning the afternoon after Lake Memphremagog as a kneeling midnight-teal coach and a brass-and-mahogany sleeper train glide into Grand Concourse Zero, Orchard Light welcomes Alex Miller, Chloé Mason, and Megan Carter into Check-In with The Timekeeper, an unmarked U.S. versus Canadian border-shelf edition, and Blossom Crescent.',
    image: '/raggiesoft-books/images/covers/2x3/orchard-light.jpg',
    earthly_books: [
      {
        slug: 'alex-chloe',
        title: 'Beyond Words',
        relationship: 'Where Alex Miller, Chloé Mason & Megan Carter Lived in Life'
      }
    ]
  },
  {
    slug: 'harbor-line-bennetts',
    title: 'Harbor Line',
    short_description:
      'Arriving together on February 14, 2058, twins Patrick and Nichole Bennett open a harborfront workshop forever.',
    description:
      'Moments after closing their eyes together in Portsmouth, Rhode Island on Valentine’s Day 2058, fraternal twins Patrick and Nichole Bennett glide pain-free into Grand Concourse Zero, check in at twenty-eight with Nichole’s cherished titanium chair and voice bond intact, and board the accessible Harbor Line ferry to Pier Four.',
    image: '/raggiesoft-books/images/covers/2x3/harbor-line-bennetts.jpg',
    earthly_books: [
      {
        slug: 'nichole',
        title: 'Nichole',
        relationship: 'Where Fraternal Twins Patrick & Nichole Bennett Lived in Life'
      }
    ]
  },
  {
    slug: 'early-train-home',
    title: 'The Early Train Home',
    short_description:
      'At Grand Concourse Zero, beloved parents and grandparents build homes, tend workshops, and keep cocoa warm.',
    description:
      'Anchored by retired Chesapeake Navy machinist Walter Lennox reuniting at the Main Lobby Waiting Bench with Maggie, Arthur, and Claire Lennox—alongside Uncle Richard Jenkins, Drew and Maggie’s father, and transit engineer David Prairie—The Early Train Home celebrates the quiet joy of getting forever ready.',
    image: '/raggiesoft-books/images/covers/2x3/early-train-home.jpg',
    earthly_books: [
      {
        slug: 'waystation',
        title: 'The Uncharted Waystation',
        relationship: 'Where Grandpa Walter, Grandma Maggie, Arthur & Claire Lennox Lived in Life'
      },
      {
        slug: 'katie',
        title: 'Katie & Nathaniel',
        relationship: 'Where Transit Engineer David Prairie Lived in Life'
      },
      {
        slug: 'drew',
        title: 'The Drew Narrative',
        relationship: "Where Drew & Maggie's Father Lived in Life"
      },
      {
        slug: 'aubrie',
        title: 'The Eleventh Child',
        relationship: 'Where Uncle Richard Jenkins Lived in Life'
      },
      {
        slug: 'bob-emily',
        title: 'The Heart-Hum',
        relationship: 'Supporting Family Ties Across the Ocean View Archives'
      }
    ]
  }
];

function loadGreatBeyondBooks() {
  if (fs.existsSync(localCatalogPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(localCatalogPath, 'utf8'));
      const matched = Array.isArray(parsed)
        ? parsed.filter((b) => b && b.library === 'great-beyond' && !b.hide)
        : [];
      if (matched.length > 0) {
        return matched;
      }
    } catch {
      /* Fall back cleanly to embedded manifest if JSON read fails */
    }
  }
  return FALLBACK_GREAT_BEYOND_BOOKS;
}

// ----------------------------------------------------------------------------
// 4. CANONICAL SPLIT-FLAP TIMETABLE, DISTRICTS, & STATIONMASTER DISPATCHES
// ----------------------------------------------------------------------------
const SPLIT_FLAP_LINES = [
  {
    direction: 'inbound',
    bayOrTrack: 'BUS BAY 00',
    corridor: 'Low-Floor Accessible Coach',
    originOrDest: 'City & Regional Routes -> Outer Bus Bays',
    accessibility: 'Kneeling right-hand curb ramp · Pain-free ride',
    status: 'KNEELING AT CURB'
  },
  {
    direction: 'inbound',
    bayOrTrack: 'TRACK 01',
    corridor: 'Brass & Mahogany Sleeper Express',
    originOrDest: 'Long-Distance & Cross-World Lines -> Outer Rail',
    accessibility: 'Zero-gap stone platform · Restful compartments',
    status: 'LEVEL BOARDING'
  },
  {
    direction: 'outbound',
    bayOrTrack: 'PROMENADE A',
    corridor: 'Orchard Line Open-Air Streetcar',
    originOrDest: 'Departures Promenade -> Blossom Crescent & Lake',
    accessibility: 'Flush terrazzo rails · Hot cocoa kiosk adjacent',
    status: 'COCOA READY'
  },
  {
    direction: 'outbound',
    bayOrTrack: 'PIER 04',
    corridor: 'Harbor Line Accessible Ferry',
    originOrDest: 'Harbor Slip -> Waterfront Cottages & Hearthwood',
    accessibility: 'Wide hydraulic gangway · Counterweight gondola link',
    status: 'CLEAR GANGWAY'
  },
  {
    direction: 'outbound',
    bayOrTrack: 'PROMENADE B',
    corridor: 'Ironstone & Starlight Express',
    originOrDest: 'Departures Promenade -> Starlight Amphitheater',
    accessibility: 'Step-free curved terraces · Sensory-tuned acoustics',
    status: 'ON SCHEDULE'
  },
  {
    direction: 'outbound',
    bayOrTrack: 'VIADUCT 07',
    corridor: 'Glass-Dome Mountain Excursion Loop',
    originOrDest: 'Infinite Archive -> River Gorge Scenic Viaduct',
    accessibility: 'Panoramic dome cars · Pure transit joyrides forever',
    status: 'OPEN OBSERVATION'
  }
];

const DISTRICTS_CATALOG = [
  {
    slug: 'orchard-district',
    categories: 'homes transit',
    kicker: 'Residential Sanctuary · Flush-Rail Streetcars',
    title: 'The Orchard District',
    image: `${GB_IMAGES}/orchard-district-homes.jpg`,
    alt: 'Handcrafted stop-motion miniature diorama of The Orchard District: smooth flagstone lanes wind past cedar-and-brick cottages with step-free wooden porch ramps, pink apple blossoms, a sapphire-and-gold lake, and a midnight-teal streetcar crossing a stone arch bridge.',
    body: 'Rolling hills of pink and cream apple blossoms overlooking a tranquil sapphire-and-gold lake. Every cottage, farmhouse, and beloved first ground-floor apartment waits with wide timber porch ramps, wooden rocking chairs, and open-air streetcars chiming gently along smooth flagstone lanes.',
    tags: ['Step-Free Cottages', 'Orchard Streetcar', 'Sapphire Lake']
  },
  {
    slug: 'harbor-and-hearthwood',
    categories: 'homes transit',
    kicker: 'Coastal Workshops & Star-Moss Forest Glades',
    title: 'The Harbor Quarter & Hearthwood Glades',
    image: `${GB_IMAGES}/harbor-and-hearthwood-quarters.jpg`,
    alt: 'Handcrafted stop-motion miniature diorama of The Harbor Quarter and Hearthwood hills: a midnight-teal Harbor Line ferry lowers a wide level brass gangway onto a timber boardwalk pier beside cedar waterfront cottages, a stone lighthouse, and a level mountain gondola.',
    body: 'Mirror-calm starlit coves where accessible Harbor Line ferries lower wide brass gangways flush onto cedar boardwalks beside waterfront twin-bench workshops, while silent counterweight gondolas glide up into bioluminescent star-moss glades for travelers from fantasy and twin-moon worlds.',
    tags: ['Harbor Line Ferry', 'Waterfront Workshops', 'Level Gondolas']
  },
  {
    slug: 'departures-promenade',
    categories: 'cocoa transit',
    kicker: 'Zone 3 · Right Beyond Check-In',
    title: 'The District Departures Promenade & Cocoa Kiosk',
    image: `${GB_IMAGES}/departures-promenade-cocoa.jpg`,
    alt: 'Handcrafted stop-motion miniature diorama of the sunlit-meets-starlight District Departures Promenade: reunited loved ones clink steaming ceramic mugs of hot chocolate between a carved mahogany Hot Cocoa kiosk, a brass signpost, and a level-boarding Orchard District streetcar.',
    body: 'Stepping out the rear stained-glass doors of the Main Lobby brings newly checked-in travelers onto a sunlit-meets-starlight portico scented with melted chocolate. Nobody stands empty-handed while getting their bearings—every ceramic mug of stovetop hot chocolate and every streetcar transfer is already paid in full.',
    tags: ['Stovetop Hot Chocolate', 'Zero Fares', 'Reunion Tables']
  },
  {
    slug: 'starlight-amphitheater',
    categories: 'music cocoa',
    kicker: 'Live Music · Zero Curfews · Sensory-Safe Sound',
    title: 'The Starlight Amphitheater & Ironstone Green',
    image: `${GB_IMAGES}/starlight-amphitheater-concert.jpg`,
    alt: 'Handcrafted stop-motion miniature diorama of The Starlight Amphitheater beneath a starry indigo-and-gold sky: a five-piece synth-rock band featuring a guitarist in a manual wheelchair performs under a stained-glass acoustic shell surrounded by curved step-free ramps, rehearsal barns, and late-night cocoa pavilions.',
    body: 'An Art-Nouveau stained-glass acoustic shell tuned so warmly that live analog synthesizers, acoustic strings, and electric guitars fill the night air without ever overwhelming sensitive ears—surrounded by wide wheelchair companion terraces, open rehearsal barns, and late-night cocoa pavilions.',
    tags: ['Sensory-Safe Concerts', 'Rehearsal Barns', 'Companion Terraces']
  },
  {
    slug: 'infinite-archive',
    categories: 'making transit',
    kicker: 'Books, Tabletop Games, Workshops & Scenic Loops',
    title: 'The Infinite Archive, Maker Observatory & Excursion Viaduct',
    image: `${GB_IMAGES}/infinite-archive-maker-excursion.jpg`,
    alt: 'Handcrafted stop-motion miniature diorama inside The Infinite Archive and Maker Observatory: friends gather around a wooden board game with cocoa mugs beside curved mahogany bookshelves, a brass cage elevator, a wooden workbench, and a glass turtle conservatory overlooking a midnight-teal glass-dome excursion train on a mountain viaduct.',
    body: 'Soaring mahogany reading galleries, cozy board-game parlors, woodworking and electronics benches where no bolt ever seizes, sunlit rescued-wildlife conservatories, brass telescopes, and midnight-teal glass-dome excursion trains looping across mountain river gorges purely for the joy of riding transit together.',
    tags: ['Maker Workbenches', 'Tabletop Parlors', 'Glass-Dome Trains']
  }
];

const LEDGER_DISPATCHES = [
  {
    id: 'entry-1',
    kicker: 'Ledger Note I · Grand Concourse Zero Architecture',
    title: 'Why Every Ride Arrives Outside the Main Lobby Doors',
    paragraphs: [
      'People sometimes expect the hereafter to be a blinding white room with a clipboard and a queue number. Never on my watch. If you loved the steady hum of a neighborhood bus or the gentle rock of a night train in life, you deserve to arrive by proper public transit—with every fare paid in full long before you stepped aboard.',
      'Just as importantly, trains and buses stay out on the covered Arrivals Bays where they belong. You step or roll onto a level limestone platform under the stained glass, catch your breath without a single engine idling indoors, and walk through the brass doors into the warm quiet of the Main Lobby when you are ready. Nobody gets rushed at Grand Concourse Zero.'
    ]
  },
  {
    id: 'entry-2',
    kicker: 'Ledger Note II · The Two-Stage Crossing',
    title: 'Pain-Free on the Ride In, and Zero Forms at the Desk',
    paragraphs: [
      'The first mercy happens the moment the coach or sleeper doors close behind you: every ache, every hospital monitor, every shallow breath, and every dark memory that ever made you afraid to close your eyes lifts right off your shoulders so you can rest all the way into the terminal.',
      'The second happens when you step up to my mahogany counter. You never have to explain yourself, defend what hurt, or fill out a single line of paperwork—the Cosmic Ledger already knows your heart. If you spent seventy years waiting to run and speak out loud at twenty-five, consider your clock set. And if your brushed-titanium chair or your synthesized voice was part of your brilliance and your pride, we keep every inch of what you loved and clear away 100 percent of the pain.'
    ]
  },
  {
    id: 'entry-3',
    kicker: 'Ledger Note III · The Waiting Bench & Hot Chocolate',
    title: 'For the Parents, Grandparents, and Partners Who Arrive First',
    paragraphs: [
      'Some of my favorite regulars are the folks who caught an early train decades ahead of the kids they raised, or three impatient days ahead of the partners they spent sixty winters beside. My carved walnut Waiting Benches are always polished, the split-flap board overhead clicks softly the exact minute your party pulls onto the outer platform, and nobody waits alone.',
      'Keep in mind one gentle house rule when your loved ones step through the archway from the platforms: patience for thirty seconds while they check in at the desk first so I can wind their clocks back too! Right after that hug, the rear doors open onto the Departures Promenade, where the stovetop hot chocolate is always hot and the Orchard and Harbor streetcars run all eternity long.'
    ]
  },
  {
    id: 'entry-4',
    kicker: 'Ledger Note IV · Unbreakable Sanctuary',
    title: 'Why Every Concourse, Streetcar, and Porch Is Safe Forever',
    paragraphs: [
      'Checking people in and dispatching streetcars are only half my job. My proudest duty is tending the Unbreakable Sanctuary Firewall.',
      'Anyone who harmed others without remorse in life is turned aside at Check-In into a permanently sealed ward with zero rails, zero ferries, zero streetcar stops, and zero sightlines leading anywhere near our districts. Out on these platforms, on the Harbor piers, under the Starlight shell, and along the Orchard lanes, you will never once have to look over your shoulder again. Welcome home.'
    ]
  }
];

// ----------------------------------------------------------------------------
// 5. SHARED HTML5 SHELL (SINGLE-HAMBURGER MOBILE HEADER + NETWORK BAR + SEO)
// ----------------------------------------------------------------------------
function renderDocumentShell({
  pageTitle,
  metaDescription,
  canonicalPath,
  ogImage,
  ogImageAlt,
  robots = 'index, follow',
  activeNav = '/',
  jsonLdObject,
  cssHref,
  jsHref,
  mainHtml
}) {
  const safeTitle = clampMetaText(pageTitle, 60);
  const safeDesc = clampMetaText(metaDescription, 155);
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
  const jsonLdHtml = jsonLdObject
    ? `<script type="application/ld+json">${JSON.stringify(jsonLdObject)}</script>`
    : '';

  const navItems = [
    { href: '/', label: 'Concourse' },
    { href: '/transit', label: 'Transit Lines' },
    { href: '/districts', label: 'Sanctuary Districts' },
    { href: '/library', label: 'Great Beyond Library' },
    { href: '/ledger', label: "Timekeeper's Ledger" }
  ];

  const navLinksHtml = navItems
    .map((item) => {
      const currentAttr = activeNav === item.href ? ' aria-current="page"' : '';
      return `<li><a class="nav-pill" href="${item.href}"${currentAttr}>${escapeHtml(item.label)}</a></li>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en" data-lamp-mode="auto">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(safeTitle)}</title>
  <meta name="description" content="${escapeHtml(safeDesc)}" />
  <meta name="robots" content="${escapeHtml(robots)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <link rel="icon" type="image/svg+xml" href="${escapeHtml(COMPASS_EMBLEM_SVG)}" />

  <meta property="og:site_name" content="The Great Beyond — Grand Concourse Zero" />
  <meta property="og:locale" content="en_US" />
  <meta property="og:logo" content="https://assets.raggiesoft.com/common/images/favicons/web-app-manifest-512x512.png" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(safeTitle)}" />
  <meta property="og:description" content="${escapeHtml(safeDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(ogImage)}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(safeTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(safeDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
  <meta name="twitter:image:alt" content="${escapeHtml(ogImageAlt)}" />

  <script>
    (function () {
      try {
        var m = window.localStorage.getItem('rs_greatbeyond_lamp_mode');
        if (m === 'light' || m === 'dark') {
          document.documentElement.setAttribute('data-lamp-mode', m);
        }
      } catch (e) {}
    })();
  </script>

  <link rel="stylesheet" href="${CDN_ORIGIN}/common/css/raggiesoft-network.css?v=${NETWORK_ASSET_VERSION}" />
  <link rel="stylesheet" href="${escapeHtml(cssHref)}" />
  ${jsonLdHtml}
  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    (function () {
      var cfg = { anonymize_ip: true };
      var socialEvt = null;
      try {
        var u = new URL(window.location.href);
        var sp = u.searchParams;
        var ref = (document.referrer || '').toLowerCase();
        var fbSrc = ref.indexOf('instagram.com') !== -1 ? 'instagram' : (ref.indexOf('threads.net') !== -1 ? 'threads' : 'facebook');
        var clickMap = [['fbclid', fbSrc, 'social'], ['mibextid', 'facebook', 'social'], ['sfnsn', 'facebook', 'social'], ['fb_source', 'facebook', 'social'], ['fb_ref', 'facebook', 'social'], ['igshid', 'instagram', 'social'], ['igsh', 'instagram', 'social'], ['ttclid', 'tiktok', 'social'], ['li_fat_id', 'linkedin', 'social'], ['twclid', 'x', 'social'], ['rdt_cid', 'reddit', 'social'], ['msclkid', 'bing', 'cpc']];
        for (var i = 0; i < clickMap.length; i++) {
          if (sp.has(clickMap[i][0])) {
            if (!sp.has('utm_source')) cfg.campaign_source = clickMap[i][1];
            if (!sp.has('utm_medium')) cfg.campaign_medium = clickMap[i][2];
            if (!sp.has('utm_campaign')) cfg.campaign_name = clickMap[i][1] + '_share';
            socialEvt = { social_network: clickMap[i][1], click_id_param: clickMap[i][0], landing_path: u.pathname || '/' };
            break;
          }
        }
        var noiseKeys = ['fbclid', 'mibextid', 'sfnsn', 'fb_action_ids', 'fb_action_types', 'fb_source', 'fb_ref', 'igshid', 'igsh', 'ttclid', 'li_fat_id', 'twclid', 'rdt_cid', 'msclkid'];
        var stripped = false;
        for (var j = 0; j < noiseKeys.length; j++) { if (sp.has(noiseKeys[j])) { sp.delete(noiseKeys[j]); stripped = true; } }
        if (stripped) {
          var cleanQuery = sp.toString();
          var cleanRel = u.pathname + (cleanQuery ? '?' + cleanQuery : '') + u.hash;
          cfg.page_location = u.origin + cleanRel;
          var cleanBar = function () { try { if (window.history && typeof window.history.replaceState === 'function') window.history.replaceState(window.history.state, '', cleanRel); } catch (e2) {} };
          if (document.readyState === 'complete') cleanBar(); else window.addEventListener('load', cleanBar, { once: true });
        }
      } catch (e) {}
      gtag('config', '${GA_MEASUREMENT_ID}', cfg);
      if (socialEvt) gtag('event', 'social_click_arrival', socialEvt);
    })();
  </script>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <nav class="rs-network-bar" aria-label="RaggieSoft Ecosystem Network">
    <div class="rs-network-bar-inner">
      <span class="rs-network-label">RaggieSoft Network:</span>
      <ul class="rs-network-links">
        <li><a href="https://raggiesoft.com">🌐 Hub</a></li>
        <li><a href="https://greatbeyond.raggiesoft.com" aria-current="page" class="is-active">🚂 Great Beyond</a></li>
        <li><a href="https://books.raggiesoft.com">📚 Books</a></li>
        <li><a href="https://crossroads.raggiesoft.com">🧭 Crossroads</a></li>
        <li><a href="https://lore.raggiesoft.com">📖 Lore</a></li>
        <li><a href="https://updates.raggiesoft.com">📰 Updates</a></li>
        <li><a href="https://waystation.raggiesoft.com">🔮 Waystation</a></li>
      </ul>
    </div>
  </nav>

  <header class="site-header" data-theme="dark">
    <div class="header-inner">
      <a class="brand-link" href="/">
        <img class="brand-emblem" src="${escapeHtml(COMPASS_EMBLEM_SVG)}" width="32" height="32" alt="" aria-hidden="true" />
        <span class="brand-text-group">
          <span class="brand-title">The Great Beyond</span>
          <span class="brand-subtitle">Grand Concourse Zero · Run by The Timekeeper</span>
        </span>
      </a>

      <button
        type="button"
        class="rs-mobile-header-toggle"
        data-rs-mobile-toggle
        data-open-label="Open navigation menu"
        data-close-label="Close navigation menu"
        aria-expanded="false"
        aria-controls="header-navigation-panel"
        aria-label="Open navigation menu"
      >
        <svg class="rs-icon-bars" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" aria-hidden="true">
          <line x1="3" y1="6" x2="21" y2="6"></line>
          <line x1="3" y1="12" x2="21" y2="12"></line>
          <line x1="3" y1="18" x2="21" y2="18"></line>
        </svg>
        <svg class="rs-icon-close" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>

      <div id="header-navigation-panel" class="header-nav-panel" data-rs-collapsible="true">
        <nav aria-label="Grand Concourse navigation">
          <ul class="primary-nav-list">
            ${navLinksHtml}
          </ul>
        </nav>

        <div class="lamp-switcher" role="group" aria-label="Concourse lantern lighting">
          <button type="button" class="lamp-btn" data-lamp-btn="light" aria-pressed="false">Daylight</button>
          <button type="button" class="lamp-btn" data-lamp-btn="auto" aria-pressed="true">Auto</button>
          <button type="button" class="lamp-btn" data-lamp-btn="dark" aria-pressed="false">Starlight</button>
        </div>
      </div>
    </div>
  </header>

  <main id="main-content" class="main-container" tabindex="-1">
    ${mainHtml}
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <div>
        <strong>The Great Beyond — Grand Concourse Zero (greatbeyond.raggiesoft.com)</strong> — Curated across every world in the RaggieSoft literary universe by <strong>The Timekeeper</strong>, paired with <a href="${BOOKS_ORIGIN}/great-beyond">The Great Beyond Library</a> in RaggieSoft Book Reader.
      </div>
      <ul class="footer-links">
        <li><a href="/">Grand Concourse Zero</a></li>
        <li><a href="/transit">Celestial Transit Network</a></li>
        <li><a href="/districts">Sanctuary Districts</a></li>
        <li><a href="/library">The Great Beyond Library</a></li>
        <li><a href="/ledger">Stationmaster’s Ledger</a></li>
        <li><a href="${BOOKS_ORIGIN}/great-beyond">Read in Book Reader</a></li>
        <li><a href="https://backstage.raggiesoft.com/universal/the-great-beyond-and-grand-concourse-zero">Universal Backstage Codex</a></li>
        <li><a href="https://lore.raggiesoft.com/places/grand-concourse-zero-and-the-great-beyond">Lore Encyclopedia</a></li>
        <li><a href="https://raggiesoft.com">RaggieSoft Home</a></li>
        <li><a href="https://raggiesoft.com/about/privacy">Privacy Policy</a></li>
        <li><a href="https://raggiesoft.com/about/terms">Terms of Service</a></li>
      </ul>
      <p class="fictitious-disclaimer">
        <strong>Licensing &amp; Fictitious Persons &amp; Entities Notice:</strong> Source code is licensed under the <strong>MIT License</strong>; narrative prose, character profiles, and original handcrafted stop-motion artwork are licensed under <strong>CC BY-SA 4.0</strong> (commercial licensing via <a href="https://raggiesoft.com/raggiesoft-media/licensing/commercial">RaggieSoft Media</a>). All characters (including The Timekeeper, Alex Miller, Chloé Mason, Megan Carter, Patrick &amp; Nichole Bennett, and Walter Lennox), realms (The Great Beyond, Grand Concourse Zero, Vaeloria), bands, biographies, universities (CPI, VDU, The Forgers, The Crucible), firms (OmniCorp, Apex Records, Engine Room Records, LLC, Prairie Coachworks, Sainte-Claire), transit agencies (BRT, CVTA), filings, and story events are works of fiction.
      </p>
    </div>
  </footer>

  <script src="${escapeHtml(jsHref)}" defer></script>
  <script src="${CDN_ORIGIN}/common/js/raggiesoft-portal-i18n.js?v=${NETWORK_ASSET_VERSION}" defer></script>
  <script src="${CDN_ORIGIN}/common/js/raggiesoft-network.js?v=${NETWORK_ASSET_VERSION}" defer></script>
</body>
</html>
`;
}

// ----------------------------------------------------------------------------
// 6. REUSABLE UI PARTIALS (SPLIT-FLAP BOARD & LIBRARY SHOWCASE CARDS)
// ----------------------------------------------------------------------------
function renderSplitFlapSection() {
  const rowsHtml = SPLIT_FLAP_LINES.map(
    (line) => `
          <tr data-board-row="${escapeHtml(line.direction)}">
            <td><span class="flap-code">${escapeHtml(line.bayOrTrack)}</span></td>
            <td><strong>${escapeHtml(line.corridor)}</strong></td>
            <td>${escapeHtml(line.originOrDest)}</td>
            <td>${escapeHtml(line.accessibility)}</td>
            <td><span class="flap-status" data-flap-status>${escapeHtml(line.status)}</span></td>
          </tr>`
  ).join('');

  return `
    <section class="section-block" aria-labelledby="concourse-board-heading">
      <div class="section-header">
        <span class="section-kicker">Live From the Main Lobby Split-Flap Board</span>
        <h2 id="concourse-board-heading" class="section-title">Arrivals &amp; District Departures</h2>
        <p class="section-lead">Every passenger steps off an accessible coach or sleeper train on the outer platforms, checks in at The Timekeeper’s Main Lobby desk, and boards step-free district lines out on the promenade.</p>
      </div>

      <div class="split-flap-shell">
        <div class="split-flap-toolbar">
          <div class="board-filter-group" role="group" aria-label="Filter concourse lines">
            <button type="button" class="board-pill" data-board-filter="all" aria-pressed="true">All Lines (6)</button>
            <button type="button" class="board-pill" data-board-filter="inbound" aria-pressed="false">Outer Arrivals (2)</button>
            <button type="button" class="board-pill" data-board-filter="outbound" aria-pressed="false">District Departures (4)</button>
          </div>
          <button type="button" id="btn-cycle-board" class="board-pill">Update Split-Flap Status</button>
        </div>

        <p id="board-live-status" class="sr-only" aria-live="polite">Showing 6 concourse lines — all fares paid in full.</p>

        <div class="split-flap-table-wrap">
          <table class="split-flap-table">
            <thead>
              <tr>
                <th scope="col">Bay / Track</th>
                <th scope="col">Transit Line</th>
                <th scope="col">Corridor</th>
                <th scope="col">Comfort &amp; Access</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    </section>`;
}

function renderBookShowcaseCard(book) {
  const coverSrc = `${CDN_ORIGIN}${book.image || `/raggiesoft-books/images/covers/2x3/${book.slug}.jpg`}`;
  const bookUrl = `${BOOKS_ORIGIN}/${book.slug}`;
  const earthlyList = Array.isArray(book.earthly_books) ? book.earthly_books : [];

  const earthlyButtonsHtml = earthlyList
    .map(
      (eb) =>
        `<a class="btn-surface" href="${BOOKS_ORIGIN}/${escapeHtml(eb.slug)}" title="${escapeHtml(eb.relationship || '')}">Read ${escapeHtml(eb.title)}</a>`
    )
    .join('');

  return `
    <article class="book-showcase-card">
      <a href="${escapeHtml(bookUrl)}" aria-label="Read ${escapeHtml(book.title)} in RaggieSoft Book Reader">
        <img class="book-cover-img" src="${escapeHtml(coverSrc)}" width="848" height="1264" loading="lazy" alt="Cover for ${escapeHtml(book.title)}" />
      </a>
      <div>
        <span class="section-kicker">The Great Beyond Library · Handcrafted Stop-Motion Edition</span>
        <h3 class="concourse-card-title" style="margin-bottom:0.45rem;">${escapeHtml(book.title)}</h3>
        <p style="color:var(--ink-secondary);margin:0 0 0.9rem;">${escapeHtml(book.description || book.short_description)}</p>
        <div class="cta-row">
          <a class="btn-teal" href="${escapeHtml(bookUrl)}">Read in Book Reader</a>
        </div>
        ${
          earthlyList.length > 0
            ? `<div class="earthly-links-box">
                 <span class="earthly-links-label">Where They Lived in Life — Connected Mortal ${earthlyList.length > 1 ? 'Volumes' : 'Volume'}</span>
                 <div class="cta-row">${earthlyButtonsHtml}</div>
               </div>`
            : ''
        }
      </div>
    </article>`;
}

// ----------------------------------------------------------------------------
// 7. PAGE BUILDERS (`/`, `/transit`, `/districts`, `/library`, `/ledger`, `404`)
// ----------------------------------------------------------------------------
function buildHomePage(books) {
  const booksPreviewHtml = books.map((b) => renderBookShowcaseCard(b)).join('');

  return `
    <section class="hero-cathedral" aria-labelledby="hero-heading">
      <div>
        <span class="eyebrow-badge">Grand Concourse Zero · Fare Paid in Full</span>
        <h1 id="hero-heading" class="hero-title">Welcome to the Cathedral of Transit</h1>
        <p class="hero-lead">
          Across every contemporary, sci-fi, and fantasy story in the RaggieSoft universe, every traveler arrives pain-free by low-floor coach or sleeper train—stepping into a warm, handcrafted stop-motion sanctuary to check in with <strong>The Timekeeper</strong> before eternity begins.
        </p>
        <div class="cta-row">
          <a class="btn-brass" href="/library">Explore The Great Beyond Library</a>
          <a class="btn-outline-light" href="/districts">Tour the Sanctuary Districts</a>
          <a class="btn-outline-light" href="${BOOKS_ORIGIN}/great-beyond">Open Shelf in Book Reader</a>
        </div>
      </div>
      <figure class="hero-frame">
        <img src="${GB_IMAGES}/main-lobby-cathedral-wide.jpg" width="1200" height="675" fetchpriority="high" alt="Handcrafted stop-motion miniature diorama of the stained-glass Main Lobby inside Grand Concourse Zero: beneath a split-flap board reading MAIN LOBBY CHECK IN, the seven-foot skeletal Timekeeper in a midnight-teal waistcoat stands behind a circular mahogany pavilion with the glowing Cosmic Ledger open before them." />
        <figcaption>The Main Lobby of Grand Concourse Zero — where outer Bus Bays and Rail Platforms meet The Timekeeper’s Check-In Pavilion.</figcaption>
      </figure>
    </section>

    ${renderSplitFlapSection()}

    <section class="section-block" aria-labelledby="stewardship-heading">
      <div class="section-header">
        <span class="section-kicker">Stewardship Across Eternity</span>
        <h2 id="stewardship-heading" class="section-title">What The Timekeeper Runs Beyond Check-In</h2>
        <p class="section-lead">Welcoming newcomers at the mahogany counter is only the opening beat. Towering seven feet tall in a midnight-teal stationmaster waistcoat, The Timekeeper keeps the entire realm running smoothly.</p>
      </div>

      <div class="cards-grid-2">
        <article class="concourse-card">
          <div class="concourse-card-body">
            <span class="section-kicker">Duty I · Effortless Knowing</span>
            <h3 class="concourse-card-title">Timeline Clock-Setting Without Forms</h3>
            <p>By the time you reach the desk, The Timekeeper already knows your heart—setting your clock to a cherished prime year and lifting only the pain or limitations you wish removed, while honoring wheelchair riders and synthesized-voice users who choose to keep their cherished setups pain-free forever.</p>
            <div class="tag-row"><span class="info-pill">Zero Paperwork</span><span class="info-pill">Chosen Prime Year</span></div>
          </div>
        </article>
        <article class="concourse-card">
          <div class="concourse-card-body">
            <span class="section-kicker">Duty II · Intermodal Dispatch</span>
            <h3 class="concourse-card-title">Trains, Coaches, Streetcars &amp; Ferries</h3>
            <p>From kneeling low-floor coaches and whisper-quiet sleeper trains on the outer platforms to open-air orchard streetcars, accessible Harbor Line ferries, and glass-dome mountain excursion loops, every line runs step-free and unhurried.</p>
            <div class="tag-row"><span class="info-pill">Level Boarding</span><span class="info-pill">Fare Paid in Full</span></div>
          </div>
        </article>
        <article class="concourse-card">
          <div class="concourse-card-body">
            <span class="section-kicker">Duty III · Unbreakable Sanctuary</span>
            <h3 class="concourse-card-title">Permanent Protection for Every Survivor</h3>
            <p>Unrepentant harm-doers and abusers are turned aside at Check-In into a permanently sealed ward with zero rails, zero ferries, and zero sightlines leading here—so every survivor and family walks every promenade in complete peace forever.</p>
            <div class="tag-row"><span class="info-pill">Sealed Firewall</span><span class="info-pill">Safe Reunion Benches</span></div>
          </div>
        </article>
        <article class="concourse-card">
          <div class="concourse-card-body">
            <span class="section-kicker">Duty IV · Living Stories &amp; Warm Cocoa</span>
            <h3 class="concourse-card-title">The Great Beyond Library &amp; Promenade</h3>
            <p>Right past the rear stained-glass doors, stovetop hot chocolate steams beside the streetcar island while ongoing volumes in The Great Beyond Library connect directly back to the novels where every soul lived in life.</p>
            <div class="tag-row"><span class="info-pill">Stovetop Hot Chocolate</span><span class="info-pill">Linked Volumes</span></div>
          </div>
        </article>
      </div>
    </section>

    <section class="section-block" aria-labelledby="library-preview-heading">
      <div class="section-header">
        <span class="section-kicker">Read Inside RaggieSoft Book Reader</span>
        <h2 id="library-preview-heading" class="section-title">The Great Beyond Library</h2>
        <p class="section-lead">Every volume set in The Great Beyond links directly back to the companion book(s) where those characters lived their mortal lives.</p>
      </div>
      <div style="display:flex;flex-direction:column;gap:1.35rem;">
        ${booksPreviewHtml}
      </div>
    </section>`;
}

function buildTransitPage() {
  return `
    <section class="hero-cathedral" aria-labelledby="transit-heading">
      <div>
        <span class="eyebrow-badge">Three-Zone Cathedral · Step-Free Forever</span>
        <h1 id="transit-heading" class="hero-title">The Celestial Transit Network</h1>
        <p class="hero-lead">
          Why cross over through a sterile waiting room when you can step off a kneeling low-floor city coach or a gleaming brass-and-mahogany sleeper train? Every vehicle in The Great Beyond is built for unhurried comfort, dignity, and pure transit joy.
        </p>
        <div class="cta-row">
          <a class="btn-brass" href="/districts">Explore Where the Lines Lead</a>
          <a class="btn-outline-light" href="/ledger">Read Stationmaster Notes</a>
        </div>
      </div>
      <figure class="hero-frame">
        <img src="${GB_IMAGES}/outer-arrivals-platforms.jpg" width="1200" height="675" fetchpriority="high" alt="Handcrafted stop-motion miniature diorama of the outer arrivals platforms at Grand Concourse Zero: on the left a brass-and-mahogany sleeper train sits flush at a stone platform, while on the right a midnight-teal 00 low-floor coach kneels with its right-hand ramp deployed outside the doorway marked TO MAIN LOBBY." />
        <figcaption>Zone 1: Outer Arrivals Platforms — vehicles remain outdoors beneath stained-glass canopies so the Main Lobby stays peaceful inside.</figcaption>
      </figure>
    </section>

    <section class="section-block" aria-labelledby="two-stage-heading">
      <div class="section-header">
        <span class="section-kicker">Mercy on the Ride &amp; Choice at the Desk</span>
        <h2 id="two-stage-heading" class="section-title">How the Two-Stage Crossing Works</h2>
      </div>
      <div class="cards-grid-2">
        <article class="concourse-card">
          <img src="${GB_IMAGES}/timekeeper-checkin-desk.jpg" width="1200" height="675" loading="lazy" alt="Close handcrafted stop-motion miniature portrait of The Timekeeper in a midnight-teal stationmaster waistcoat writing with a gold fountain pen in the glowing Cosmic Ledger inside Grand Concourse Zero." />
          <div class="concourse-card-body">
            <span class="section-kicker">Stage 1 · Immediate Comfort Aboard Transit</span>
            <h3 class="concourse-card-title">A Pain-Free, Worry-Free Ride Into the Terminal</h3>
            <p>The instant the coach or railcar doors close, physical pain, illness, oxygen-concentrator fatigue, and fear vanish completely. For survivors of trauma, painful memories that made it frightening to close their eyes are gently veiled so they can sleep peacefully all the way to the platform.</p>
          </div>
        </article>
        <article class="concourse-card">
          <img src="${GB_IMAGES}/departures-promenade-cocoa.jpg" width="1200" height="675" loading="lazy" alt="Handcrafted stop-motion miniature diorama of the District Departures Promenade with travelers sharing ceramic mugs of hot chocolate beside the level-boarding Orchard District streetcar." />
          <div class="concourse-card-body">
            <span class="section-kicker">Stage 2 · Check-In Timeline Adjustment</span>
            <h3 class="concourse-card-title">Your Clock Set Exactly How You Wish</h3>
            <p>Travelers walk or roll from the outer platforms into the Main Lobby at their peaceful earthly departure age. At the desk, without a single form, The Timekeeper winds your clock to your cherished prime year and removes only what you want removed—before opening the rear doors onto the hot-chocolate promenade.</p>
          </div>
        </article>
      </div>
    </section>

    ${renderSplitFlapSection()}`;
}

function buildDistrictsPage() {
  const districtCardsHtml = DISTRICTS_CATALOG.map(
    (d) => `
        <article class="concourse-card" data-district-card="${escapeHtml(d.categories)}" id="${escapeHtml(d.slug)}">
          <img src="${escapeHtml(d.image)}" width="1200" height="675" loading="lazy" alt="${escapeHtml(d.alt)}" />
          <div class="concourse-card-body">
            <span class="section-kicker">${escapeHtml(d.kicker)}</span>
            <h2 class="concourse-card-title">${escapeHtml(d.title)}</h2>
            <p>${escapeHtml(d.body)}</p>
            <div class="tag-row">
              ${d.tags.map((t) => `<span class="info-pill">${escapeHtml(t)}</span>`).join('')}
            </div>
          </div>
        </article>`
  ).join('');

  return `
    <section class="hero-cathedral" aria-labelledby="districts-heading">
      <div>
        <span class="eyebrow-badge">All Eternity Ahead · Handcrafted Stop-Motion Atlas</span>
        <h1 id="districts-heading" class="hero-title">Where to Live &amp; What to Do Forever</h1>
        <p class="hero-lead">
          Once you step through the rear stained-glass doors of Grand Concourse Zero with a warm ceramic mug of hot chocolate in hand, an entire world of step-free neighborhoods, concerts, maker benches, and scenic excursion lines opens ahead of you.
        </p>
        <div class="cta-row">
          <a class="btn-brass" href="/library">Read Stories Set in These Districts</a>
          <a class="btn-outline-light" href="/transit">View Streetcar &amp; Ferry Lines</a>
        </div>
      </div>
      <figure class="hero-frame">
        <img src="${GB_IMAGES}/orchard-district-homes.jpg" width="1200" height="675" fetchpriority="high" alt="Handcrafted stop-motion miniature diorama of The Orchard District with cedar-and-brick cottages, step-free porch ramps, apple blossoms, and a midnight-teal streetcar crossing a stone arch bridge." />
        <figcaption>The Orchard District — beloved first apartments, blossom-lined flagstone lanes, and open-air streetcars.</figcaption>
      </figure>
    </section>

    <section class="section-block" aria-labelledby="explore-districts-heading">
      <div class="section-header">
        <span class="section-kicker">Filter Sanctuary Destinations</span>
        <h2 id="explore-districts-heading" class="section-title">Neighborhoods, Music, &amp; Eternal Pursuits</h2>
      </div>

      <div class="board-filter-group" role="group" aria-label="Filter sanctuary destinations" style="margin-bottom:1.35rem;">
        <button type="button" class="board-pill" data-district-filter="all" aria-pressed="true">All Destinations (5)</button>
        <button type="button" class="board-pill" data-district-filter="homes" aria-pressed="false">Places to Live</button>
        <button type="button" class="board-pill" data-district-filter="music" aria-pressed="false">Live Music &amp; Evenings</button>
        <button type="button" class="board-pill" data-district-filter="making" aria-pressed="false">Books, Games &amp; Workshops</button>
        <button type="button" class="board-pill" data-district-filter="cocoa" aria-pressed="false">Hot Cocoa &amp; Gatherings</button>
      </div>

      <p id="district-filter-status" class="sr-only" aria-live="polite">Showing 5 sanctuary destinations.</p>

      <div class="cards-grid-2">
        ${districtCardsHtml}
      </div>
    </section>

    <section class="section-block" aria-labelledby="firewall-heading">
      <div class="sanctuary-callout">
        <span class="section-kicker">The Timekeeper’s Highest Rule</span>
        <h2 id="firewall-heading" class="section-title">The Unbreakable Sanctuary Firewall</h2>
        <p style="margin:0;color:var(--ink-secondary);max-width:74ch;">
          Every survivor in the RaggieSoft universe enters The Great Beyond under an ironclad promise: those who harmed others without remorse in life are routed at Check-In into a permanently sealed accountability ward with <strong>zero transit connections, zero ferries, zero streetcar stops, and zero sightlines</strong> to any Sanctuary District. Every streetcar island, porch swing, amphitheater terrace, and harbor boardwalk belongs solely to safe, welcoming company forever.
        </p>
      </div>
    </section>`;
}

function buildLibraryPage(books) {
  const cardsHtml = books.map((b) => renderBookShowcaseCard(b)).join('');

  return `
    <section class="hero-cathedral" aria-labelledby="library-heading">
      <div>
        <span class="eyebrow-badge">RaggieSoft Book Reader · Companion Shelf</span>
        <h1 id="library-heading" class="hero-title">The Great Beyond Library</h1>
        <p class="hero-lead">
          Stories do not end at Check-In. Every volume in <strong>The Great Beyond Library</strong> chronicles life across The Orchard District, The Harbor Quarter, and the Waiting Bench—and links directly back to the book where those characters lived in life.
        </p>
        <div class="cta-row">
          <a class="btn-brass" href="${BOOKS_ORIGIN}/great-beyond">Open Shelf in Book Reader</a>
          <a class="btn-outline-light" href="${BOOKS_ORIGIN}/library">Browse All Ocean View Volumes</a>
        </div>
      </div>
      <figure class="hero-frame">
        <img src="${GB_IMAGES}/infinite-archive-maker-excursion.jpg" width="1200" height="675" fetchpriority="high" alt="Handcrafted stop-motion miniature diorama inside The Infinite Archive and Maker Observatory overlooking a glass-dome scenic excursion train on a stone viaduct." />
        <figcaption>The Infinite Archive — where every earthly chapter and every hereafter story stay forever connected.</figcaption>
      </figure>
    </section>

    <section class="section-block" aria-labelledby="volumes-heading">
      <div class="section-header">
        <span class="section-kicker">${books.length} Inaugural Volumes · Free EPUB, PDF &amp; Web Reader Editions</span>
        <h2 id="volumes-heading" class="section-title">Volumes &amp; Where They Lived in Life</h2>
        <p class="section-lead">Read in your browser on RaggieSoft Book Reader, download free illustrated or text-only editions, or jump straight to each character’s earthly story.</p>
      </div>
      <div style="display:flex;flex-direction:column;gap:1.4rem;">
        ${cardsHtml}
      </div>
    </section>`;
}

function buildLedgerPage() {
  const entriesHtml = LEDGER_DISPATCHES.map(
    (entry) => `
      <article class="ledger-entry" id="${escapeHtml(entry.id)}">
        <span class="section-kicker">${escapeHtml(entry.kicker)}</span>
        <h2>${escapeHtml(entry.title)}</h2>
        ${entry.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
        <p class="ledger-signature">— The Timekeeper, Main Lobby Check-In Pavilion, Grand Concourse Zero</p>
      </article>`
  ).join('');

  return `
    <section class="hero-cathedral" aria-labelledby="ledger-heading">
      <div>
        <span class="eyebrow-badge">First-Person Notes · Main Lobby Desk</span>
        <h1 id="ledger-heading" class="hero-title">The Stationmaster’s Ledger</h1>
        <p class="hero-lead">
          Reflections from behind the circular mahogany Check-In Pavilion on keeping coaches on time, winding clocks to good years, polishing the Waiting Bench, and keeping hot chocolate warm on the promenade.
        </p>
        <div class="cta-row">
          <a class="btn-brass" href="/library">Read The Great Beyond Library</a>
          <a class="btn-outline-light" href="https://lore.raggiesoft.com/characters/the-timekeeper">View Lore Profile</a>
        </div>
      </div>
      <figure class="hero-frame">
        <img src="${GB_IMAGES}/timekeeper-checkin-desk.jpg" width="1200" height="675" fetchpriority="high" alt="Handcrafted stop-motion miniature portrait of The Timekeeper in a rumpled midnight-teal waistcoat writing with a gold fountain pen in the Cosmic Ledger beside a brass chronometer." />
        <figcaption>Behind the Check-In Pavilion — brass pocket-watch chains, stained-glass banker’s lamp, and the Cosmic Ledger.</figcaption>
      </figure>
    </section>

    <section class="section-block" aria-label="Stationmaster Ledger Entries">
      ${entriesHtml}
    </section>`;
}

function buildNotFoundPage() {
  return `
    <section class="sanctuary-callout" style="margin-top:1.5rem;">
      <span class="section-kicker">Track Not Listed on Split-Flap Board · 404</span>
      <h1 class="section-title">That Platform Could Not Be Found</h1>
      <p style="color:var(--ink-secondary);max-width:64ch;margin:0 0 1.25rem;">
        Don’t worry—The Timekeeper has never lost a single passenger. Step back into the Main Lobby of Grand Concourse Zero or head straight to The Great Beyond Library.
      </p>
      <div class="cta-row">
        <a class="btn-teal" href="/">Return to Grand Concourse Zero</a>
        <a class="btn-surface" href="/library">Open The Great Beyond Library</a>
        <a class="btn-surface" href="https://waystation.raggiesoft.com">Visit Network Waystation</a>
      </div>
    </section>`;
}

// ----------------------------------------------------------------------------
// 8. COMPILE ALL ROUTES, VALIDATE GUARDRAILS, & WRITE `dist/`
// ----------------------------------------------------------------------------
function buildSite() {
  fs.rmSync(distRoot, { recursive: true, force: true });
  fs.mkdirSync(path.join(distRoot, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(distRoot, 'api'), { recursive: true });

  const rawCss = fs.readFileSync(path.join(srcRoot, 'styles.css'), 'utf8');
  const rawJs = fs.readFileSync(path.join(srcRoot, 'client.js'), 'utf8');

  const cssHash = crypto.createHash('sha256').update(rawCss).digest('hex').slice(0, 10);
  const jsHash = crypto.createHash('sha256').update(rawJs).digest('hex').slice(0, 10);

  const cssFileName = `styles.${cssHash}.css`;
  const jsFileName = `client.${jsHash}.js`;
  fs.writeFileSync(path.join(distRoot, 'assets', cssFileName), rawCss, 'utf8');
  fs.writeFileSync(path.join(distRoot, 'assets', jsFileName), rawJs, 'utf8');

  const cssHref = `/assets/${cssFileName}`;
  const jsHref = `/assets/${jsFileName}`;
  const books = loadGreatBeyondBooks();

  const pages = [
    {
      outFile: 'index.html',
      canonicalPath: '/',
      activeNav: '/',
      pageTitle: 'The Great Beyond — Grand Concourse Zero | RaggieSoft',
      metaDescription:
        'Step inside Grand Concourse Zero, check in with The Timekeeper, tour handcrafted stop-motion sanctuary districts, and browse The Great Beyond Library.',
      ogImage: `${GB_IMAGES}/og/og-home.jpg`,
      ogImageAlt: 'Check In With The Timekeeper inside the stained-glass Cathedral of Transit at Grand Concourse Zero.',
      indexable: true,
      jsonLdObject: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'The Great Beyond — Grand Concourse Zero',
        url: `${SITE_ORIGIN}/`,
        description:
          'Official concourse portal, sanctuary district guide, and Great Beyond Library gateway curated by The Timekeeper across the RaggieSoft universe.',
        publisher: {
          '@type': 'Organization',
          name: 'RaggieSoft Media',
          url: 'https://raggiesoft.com'
        }
      },
      mainHtml: buildHomePage(books)
    },
    {
      outFile: 'transit/index.html',
      canonicalPath: '/transit',
      activeNav: '/transit',
      pageTitle: 'Celestial Transit Network | The Great Beyond',
      metaDescription:
        'Explore the pain-free low-floor coaches, sleeper trains, orchard streetcars, Harbor Line ferries, and scenic dome loops of Grand Concourse Zero.',
      ogImage: `${GB_IMAGES}/og/og-transit.jpg`,
      ogImageAlt: 'Celestial Transit Network at Grand Concourse Zero featuring accessible low-floor coaches and sleeper trains.',
      indexable: true,
      jsonLdObject: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Celestial Transit Network — Grand Concourse Zero',
        url: `${SITE_ORIGIN}/transit`
      },
      mainHtml: buildTransitPage()
    },
    {
      outFile: 'districts/index.html',
      canonicalPath: '/districts',
      activeNav: '/districts',
      pageTitle: 'Sanctuary Districts & Eternal Life | The Great Beyond',
      metaDescription:
        'Tour The Orchard District, Harbor Quarter, Hearthwood Glades, Starlight Amphitheater, Infinite Archive, and the Unbreakable Sanctuary Firewall.',
      ogImage: `${GB_IMAGES}/og/og-districts.jpg`,
      ogImageAlt: 'Places to live and explore across The Orchard District, Harbor Quarter, and Infinite Archive.',
      indexable: true,
      jsonLdObject: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Sanctuary Districts & Eternal Life — The Great Beyond',
        url: `${SITE_ORIGIN}/districts`
      },
      mainHtml: buildDistrictsPage()
    },
    {
      outFile: 'library/index.html',
      canonicalPath: '/library',
      activeNav: '/library',
      pageTitle: 'The Great Beyond Library | RaggieSoft Book Reader',
      metaDescription:
        'Read Orchard Light, Harbor Line, and The Early Train Home—each linked directly back to the RaggieSoft novel where those characters lived in life.',
      ogImage: `${GB_IMAGES}/og/og-library.jpg`,
      ogImageAlt: 'The Great Beyond Library companion shelf linking hereafter stories to where every character lived in life.',
      indexable: true,
      jsonLdObject: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'The Great Beyond Library',
        url: `${SITE_ORIGIN}/library`
      },
      mainHtml: buildLibraryPage(books)
    },
    {
      outFile: 'ledger/index.html',
      canonicalPath: '/ledger',
      activeNav: '/ledger',
      pageTitle: "The Stationmaster's Ledger | The Great Beyond",
      metaDescription:
        'Read first-person dispatches from The Timekeeper on setting clocks without forms, tending the Waiting Bench, and guarding every sanctuary door.',
      ogImage: `${GB_IMAGES}/og/og-ledger.jpg`,
      ogImageAlt: "The Timekeeper's Ledger notes from the Main Lobby Check-In Pavilion.",
      indexable: true,
      jsonLdObject: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: "The Stationmaster's Ledger — The Timekeeper",
        url: `${SITE_ORIGIN}/ledger`
      },
      mainHtml: buildLedgerPage()
    },
    {
      outFile: '404.html',
      canonicalPath: '/404.html',
      activeNav: '',
      pageTitle: 'Platform Not Found | Grand Concourse Zero',
      metaDescription:
        'This track or page was not found on Grand Concourse Zero. Return to the Main Lobby or open The Great Beyond Library.',
      ogImage: `${GB_IMAGES}/og/og-home.jpg`,
      ogImageAlt: 'Grand Concourse Zero Main Lobby.',
      robots: 'noindex, follow',
      indexable: false,
      jsonLdObject: null,
      mainHtml: buildNotFoundPage()
    }
  ];

  const sitemapUrls = [];

  for (const page of pages) {
    const html = renderDocumentShell({
      pageTitle: page.pageTitle,
      metaDescription: page.metaDescription,
      canonicalPath: page.canonicalPath,
      ogImage: page.ogImage,
      ogImageAlt: page.ogImageAlt,
      robots: page.robots || 'index, follow',
      activeNav: page.activeNav,
      jsonLdObject: page.jsonLdObject,
      cssHref,
      jsHref,
      mainHtml: page.mainHtml
    });

    // Audit visible body markup (excluding `<script>` blocks where `localStorage` lives)
    const visibleCheck = html.replace(/<script[\s\S]*?<\/script>/gi, '');
    const jargonHit = visibleCheck.match(BANNED_CONSUMER_JARGON_REGEX);
    if (jargonHit) {
      throw new Error(`Consumer jargon "${jargonHit[0]}" detected in ${page.outFile}`);
    }
    const sparkleHit = html.match(BANNED_SPARKLE_REGEX);
    if (sparkleHit) {
      throw new Error(`Forbidden sparkle glyph "${sparkleHit[0]}" detected in ${page.outFile}`);
    }

    const fullOutPath = path.join(distRoot, page.outFile);
    fs.mkdirSync(path.dirname(fullOutPath), { recursive: true });
    fs.writeFileSync(fullOutPath, html, 'utf8');

    if (page.indexable) {
      sitemapUrls.push(`${SITE_ORIGIN}${page.canonicalPath}`);
    }
  }

  // Emit read-only JSON summary endpoint (`/api/concourse.json`)
  const concourseApiPayload = {
    portal: SITE_ORIGIN,
    steward: 'The Timekeeper (they/them)',
    libraryUrl: `${BOOKS_ORIGIN}/great-beyond`,
    lines: SPLIT_FLAP_LINES,
    districts: DISTRICTS_CATALOG.map((d) => ({ slug: d.slug, title: d.title, kicker: d.kicker })),
    books: books.map((b) => ({
      slug: b.slug,
      title: b.title,
      readerUrl: `${BOOKS_ORIGIN}/${b.slug}`,
      earthlyBooks: b.earthly_books || []
    }))
  };
  fs.writeFileSync(
    path.join(distRoot, 'api', 'concourse.json'),
    JSON.stringify(concourseApiPayload, null, 2) + '\n',
    'utf8'
  );

  // Emit `sitemap.xml`, `robots.txt`, and IndexNow verification file
  const sitemapXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    sitemapUrls
      .map((loc) => `  <url>\n    <loc>${escapeHtml(loc)}</loc>\n    <lastmod>${BUILD_ISO_DATE}</lastmod>\n  </url>`)
      .join('\n') +
    `\n</urlset>\n`;
  fs.writeFileSync(path.join(distRoot, 'sitemap.xml'), sitemapXml, 'utf8');

  const robotsTxt = [
    '# The Great Beyond — Grand Concourse Zero (https://greatbeyond.raggiesoft.com)',
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
    ''
  ].join('\n');
  fs.writeFileSync(path.join(distRoot, 'robots.txt'), robotsTxt, 'utf8');
  fs.writeFileSync(path.join(distRoot, `${INDEXNOW_KEY}.txt`), INDEXNOW_KEY, 'utf8');

  console.log(
    `🚂 [greatbeyond.raggiesoft.com] Built ${sitemapUrls.length} concourse routes + ${books.length} Great Beyond Library links into ${distRoot}`
  );
}

// Optional `--serve` local preview mode for `npm run dev`
function startPreviewServer() {
  const port = Number(process.env.PORT || 4328);
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.svg': 'image/svg+xml'
  };

  const server = http.createServer((req, res) => {
    const cleanPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const candidates = [
      path.join(distRoot, cleanPath),
      path.join(distRoot, `${cleanPath}.html`),
      path.join(distRoot, cleanPath, 'index.html')
    ];
    for (const candidate of candidates) {
      if (candidate.startsWith(distRoot) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        const ext = path.extname(candidate).toLowerCase();
        res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
        res.end(fs.readFileSync(candidate));
        return;
      }
    }
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(distRoot, '404.html')));
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`🕰️  Previewing Grand Concourse Zero at http://127.0.0.1:${port}`);
  });
}

buildSite();
if (process.argv.includes('--serve')) {
  startPreviewServer();
}
