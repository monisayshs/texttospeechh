const { PROGRAMMATIC_ROUTER, LANGUAGE_PROFILES, KEYWORD_REDIRECTS, OLD_BLOG_REDIRECTS } = require('../seo/programmaticPages');
const { LEGAL_PAGES } = require('../pages/legalPages');
const { AUTHOR_PAGES } = require('../pages/authorPages');
const { TEXT_TO_SPEECH_PILLAR_PAGE } = require('../pages/textToSpeechPillar');
const { TEXT_TO_SPEECH_SUBPAGES } = require('../pages/textToSpeechSubpages');
const { TOOL_PAGES, TOOLS_HUB_PAGE } = require('../pages/toolPages');
const { BLOG_ARTICLES_MAP, getBlogHubPage } = require('../pages/textToSpeechBlogHub');
const { getSaaSFooterHtml } = require('../pages/footerComponent');
const schemaGenerator = require('../seo/schemaGenerator');
const hreflangMap = require('../seo/hreflangMap');
const { getAllTrackingSnippetsHtml, getAdSenseHtml } = require('../seo/gaSnippet');

const DOMAIN = "https://www.texttospeechh.com";
const BRAND_NAME = "TextToSpeechH AI";

// Comprehensive 301 Redirect Mapping for Hub & Spoke Consolidation
const AUTO_REDIRECT_MAP = {
  "blog": "text-to-speech/blog",
  "blog/text-to-speech": "text-to-speech",
  "blog/ai-text-to-speech": "text-to-speech/ai-text-to-speech",
  "blog/free-text-to-speech": "text-to-speech/free-text-to-speech",
  "blog/online-text-to-speech": "text-to-speech/online-text-to-speech",
  "blog/text-to-voice": "text-to-speech/text-to-voice",
  "blog/voice-generator": "text-to-speech/voice-generator",
  "blog/read-aloud": "text-to-speech/read-aloud",
  "blog/pdf-to-speech": "text-to-speech/pdf-to-speech",
  "blog/word-to-speech": "text-to-speech/word-to-speech",
  "blog/best-ai-voices": "text-to-speech/blog/best-ai-voices",
  "blog/how-text-to-speech-works": "text-to-speech/blog/how-text-to-speech-works",
  "blog/text-to-speech-for-students": "text-to-speech/blog/text-to-speech-for-students",
  "blog/text-to-speech-for-youtube": "text-to-speech/blog/text-to-speech-for-youtube",
  "blog/elevenlabs-alternatives": "text-to-speech/blog/elevenlabs-alternatives",

  // Legacy Keyword Aliases
  "text-to-speech-free": "text-to-speech/free-text-to-speech",
  "mp3-voice-generator": "text-to-speech/mp3-voice-generator",
  "keyword/text-to-speech-free": "text-to-speech/free-text-to-speech",
  "keyword/free-ai-texttospeechh.com": "text-to-speech",
  "keyword/faceless-youtube-ai-voice": "text-to-speech/blog/text-to-speech-for-youtube",
  "keyword/ai-voice-cloning": "text-to-speech/ai-text-to-speech",
  "keyword/ai-text-to-speech": "text-to-speech/ai-text-to-speech",
  "keyword/free-text-to-speech": "text-to-speech/free-text-to-speech",
  "keyword/online-text-to-speech": "text-to-speech/online-text-to-speech",
  "keyword/text-to-voice": "text-to-speech/text-to-voice",
  "keyword/voice-generator": "text-to-speech/voice-generator",
  "text-to-speech/tts-to-speech": "text-to-speech",

  // Standalone tools moved to top-level iLovePDF-style routes (2026-10-31)
  "text-to-speech/voice-pitch-changer": "voice-pitch-changer"
};

function getRequestPathname(req) {
  const rawUrl = req.headers['x-matched-path'] || req.headers['x-forwarded-uri'] || req.url || '/';
  try {
    const parsed = new URL(rawUrl, DOMAIN);
    return parsed.pathname;
  } catch (e) {
    return rawUrl.split('?')[0];
  }
}

function escapeHtmlAttribute(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderSeoPage(pageData, pathSlug) {
  if (!pageData) return "";
  const canonicalUrl = `${DOMAIN}/${pathSlug}`;
  const orgSchema = JSON.stringify(schemaGenerator.getOrganizationSchema());
  const webSiteSchema = JSON.stringify(schemaGenerator.getWebSiteSchema());
  const softwareSchema = JSON.stringify(schemaGenerator.getSoftwareApplicationSchema());
  // SEO audit 2026-09-28: emit FAQPage JSON-LD ONLY when the page defines
  // page-specific faqs. The old fallback to generic default FAQs produced
  // schema/content mismatches on pages whose visible FAQs differ (or that
  // have no visible FAQs at all).
  const hasPageFaqs = Array.isArray(pageData.faqs) && pageData.faqs.length > 0;
  const faqSchemaJsonLd = hasPageFaqs
    ? `<script type="application/ld+json">${JSON.stringify(schemaGenerator.getFAQSchema(pageData.faqs))}</script>\n  `
    : "";
  // SEO audit 2026-10-26 (Phase 1): the Oct 14-26 article batch defines faqs
  // (so FAQPage JSON-LD is emitted) but its content has no visible FAQ section —
  // schema must match visible content (Google policy) and AI extractors cannot
  // use Q&A that exists only in JSON-LD. Render the same Q&A visibly, using the
  // guide-page accordion markup (contentHandler.js), ONLY when the body does
  // not already contain it — older articles and programmatic pages embed their
  // own visible FAQ sections and are left untouched.
  let visibleFaqHtml = "";
  if (hasPageFaqs) {
    const bodyHtml = pageData.content || "";
    const firstQ = String(pageData.faqs[0].q || "").replace(/^Q\d+:\s*/, "");
    const firstA = String(pageData.faqs[0].a || "");
    const faqAlreadyVisible =
      (firstQ && bodyHtml.includes(firstQ.slice(0, 30))) ||
      (firstA && bodyHtml.includes(firstA.slice(0, 40)));
    if (!faqAlreadyVisible) {
      visibleFaqHtml = `
      <h2>Frequently Asked Questions</h2>
      <div class="faq-accordion" style="display: flex; flex-direction: column; gap: 16px; margin-top: 20px;">
        ${pageData.faqs.map(f => `
        <div style="background: var(--color-bg-secondary); border: 1px solid var(--color-border); padding: 18px; border-radius: 10px;">
          <h4 style="margin-top: 0; color: var(--color-primary);">${f.q}</h4>
          <p style="margin: 0; font-size: 0.92rem; line-height: 1.6;">${f.a}</p>
        </div>`).join("")}
      </div>`;
    }
  }
  // Language-page quality pass 2026-12-02: every /language/* page gets a
  // page-specific closing section built from LANGUAGE_PROFILES — language
  // facts in the page's own language (script, direction, characters), a
  // link to the matching tested tools guide where one exists and is not
  // already linked in the body, and cross-links to all other language
  // pages (previously the language cluster had no in-body cross-linking).
  let languageExtrasHtml = "";
  if (pathSlug.startsWith("language/") && LANGUAGE_PROFILES && LANGUAGE_PROFILES[pathSlug]) {
    const profile = LANGUAGE_PROFILES[pathSlug];
    const bodyHtml = pageData.content || "";
    let guideBoxHtml = "";
    if (profile.guideSlug) {
      const guideKey = `text-to-speech/blog/${profile.guideSlug}`;
      const guideArticle = BLOG_ARTICLES_MAP && BLOG_ARTICLES_MAP[guideKey];
      if (guideArticle && !bodyHtml.includes(profile.guideSlug)) {
        guideBoxHtml = `
      <div style="background: var(--color-bg-secondary); border: 1px solid var(--color-border); border-radius: 12px; padding: 24px; margin: 32px 0;">
        <h3 style="margin-top: 0; color: var(--color-primary);">${profile.guideLabel}</h3>
        <p style="margin: 0; line-height: 1.7;"><a href="/${guideKey}" style="color: var(--color-primary); font-weight: 600;">${guideArticle.title}</a></p>
      </div>`;
      }
    }
    const otherLanguages = Object.keys(LANGUAGE_PROFILES)
      .filter(slug => slug !== pathSlug)
      .map(slug => `<a href="/${slug}" style="display: inline-block; padding: 6px 14px; border: 1px solid var(--color-border); border-radius: 20px; color: var(--color-primary); text-decoration: none; font-size: 0.9rem; background: var(--color-bg-secondary);">${LANGUAGE_PROFILES[slug].nativeName}</a>`)
      .join("\n          ");
    languageExtrasHtml = `
      <div style="background: var(--color-bg-secondary); border: 1px solid var(--color-border); border-left: 4px solid var(--color-primary); padding: 20px; border-radius: 8px; margin: 32px 0 8px;">
        <h2 style="font-size: 1.15rem; margin-top: 0; color: var(--color-primary);">${profile.factsHeading}</h2>
        <p style="margin: 0 0 12px; line-height: 1.7;">${profile.factNote}</p>
        <p style="margin: 0; line-height: 1.7; font-size: 0.92rem; color: var(--color-text-muted);"><strong>Script:</strong> ${profile.script} &nbsp;·&nbsp; <strong>Writing direction:</strong> ${profile.direction}</p>
      </div>${guideBoxHtml}
      <div style="margin: 28px 0 8px;">
        <h2 style="font-size: 1.15rem; margin-top: 0; color: var(--color-primary);">Text to Speech in Other Languages</h2>
        <div style="display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px;">
          ${otherLanguages}
        </div>
      </div>`;
  }
  // E-E-A-T 2026-10-06: author profile pages emit Person JSON-LD.
  const personSchemaJsonLd = pageData.isAuthorPage
    ? `<script type="application/ld+json">${JSON.stringify(schemaGenerator.getPersonSchema())}</script>
  `
    : "";
  const breadcrumbSchema = JSON.stringify(schemaGenerator.getBreadcrumbSchema([
    { name: "Home", url: `${DOMAIN}/` },
    { name: "Text to Speech", url: `${DOMAIN}/text-to-speech` },
    ...(pathSlug !== "text-to-speech" ? [{ name: pageData.h1 || pageData.title || pathSlug, url: canonicalUrl }] : [])
  ]));

  const rawTitle = pageData.title || "Text to Speech | TextToSpeechH AI";
  const rawDesc = pageData.metaDesc || "";
  const safeTitle = escapeHtmlAttribute(rawTitle);
  const safeDesc = escapeHtmlAttribute(rawDesc);
  // Per-article OG image (blog image rollout 2026-10-05); falls back to the site default.
  const ogImageUrl = pageData.ogImage ? `${DOMAIN}${pageData.ogImage}` : `${DOMAIN}/og-image.png`;

  const articleSchema = (pathSlug.startsWith("text-to-speech/blog/") || pathSlug === "text-to-speech")
    ? `<script type="application/ld+json">${JSON.stringify(schemaGenerator.getArticleSchema(pageData.title || "Text to Speech", pageData.metaDesc || "", canonicalUrl, pageData.datePublished, pageData.dateModified, pageData.ogImage ? `${DOMAIN}${pageData.ogImage}` : undefined))}</script>\n  `
    : "";

  const category = pageData.category ? `<span class="blog-category" style="font-size:0.8em; color:var(--color-primary); text-transform:uppercase; letter-spacing:1px; font-weight:600;">${pageData.category}</span>` : '';
  const readingTime = pageData.readingTime ? `<span class="blog-reading-time" style="font-size:0.85em; color:var(--color-text-muted); margin-left:12px;">${pageData.readingTime}</span>` : '';

  const hreflangTags = hreflangMap.getHreflangHtmlTags(pathSlug);
  const pageLang = hreflangMap.LANGUAGE_HREFLANG[pathSlug] || "en";
  const footerHtml = getSaaSFooterHtml();
  // AdSense policy: Persian is not a supported language — its page carries no ad code.
  const adsenseHtml = pathSlug === "language/persian" ? getAdSenseHtml({ exclude: true }) : getAdSenseHtml();
  const trackingHtml = getAllTrackingSnippetsHtml() + "\n" + adsenseHtml;

  const isArticle = pathSlug.startsWith("text-to-speech/blog/") || pathSlug === "text-to-speech";
  const authorBylineHtml = isArticle ? `
      <div class="article-byline" style="display:flex; flex-wrap:wrap; gap:12px; align-items:center; margin:14px 0 4px; padding:12px 16px; background:var(--color-bg-secondary); border:1px solid var(--color-border); border-radius:10px; font-size:0.85rem; color:var(--color-text-muted);">
        <span style="display:inline-flex; align-items:center; gap:8px;"><strong style="color:var(--color-text);">By <a href="/author/mauhnish" style="color:var(--color-primary);">Mauhnish</a></strong></span>
        <span aria-hidden="true">|</span>
        <span>Published: <strong style="color:var(--color-text);">${pageData.datePublished || "July 29, 2026"}</strong></span>
        <span aria-hidden="true">|</span>
        <span>Last Updated: <strong style="color:var(--color-text);">${pageData.dateModified || pageData.datePublished || "July 29, 2026"}</strong></span>
        <span aria-hidden="true">|</span>
        <span>Fact-Checked by <strong style="color:var(--color-text);">TextToSpeechH AI Research Team</strong></span>
      </div>` : '';

  const referencesHtml = isArticle ? `
      <div class="article-references" style="margin-top:36px; padding-top:20px; border-top:1px solid var(--color-border);">
        <h3 style="font-size:1.05rem; color:var(--color-primary); margin:0 0 12px;">Sources & References</h3>
        <ul style="margin:0; padding-left:18px; line-height:1.9; font-size:0.85rem; color:var(--color-text-muted);">
          <li>W3C Web Accessibility Initiative — "Audio Content & Video Content" text-to-speech guidance: <a href="https://www.w3.org/WAI/media/av/av-content/" target="_blank" rel="noopener noreferrer" style="color:var(--color-primary);">www.w3.org/WAI/media/av/av-content/</a></li>
          <li>Wikipedia — Speech Synthesis & Speech Recognition: <a href="https://en.wikipedia.org/wiki/Speech_synthesis" target="_blank" rel="noopener noreferrer" style="color:var(--color-primary);">en.wikipedia.org/wiki/Speech_synthesis</a></li>
          <li>van den Oord et al. — WaveNet: A Generative Model for Raw Audio: <a href="https://arxiv.org/abs/1609.03499" target="_blank" rel="noopener noreferrer" style="color:var(--color-primary);">arxiv.org/abs/1609.03499</a></li>
          <li>Shen et al. — Natural TTS Synthesis by Conditioning WaveNet on Mel Spectrogram Predictions (Tacotron 2): <a href="https://arxiv.org/abs/1712.05884" target="_blank" rel="noopener noreferrer" style="color:var(--color-primary);">arxiv.org/abs/1712.05884</a></li>
          <li>Google — Neural Text-to-Speech & AI Overview documentation: <a href="https://cloud.google.com/text-to-speech" target="_blank" rel="noopener noreferrer" style="color:var(--color-primary);">cloud.google.com/text-to-speech</a></li>
        </ul>
      </div>` : '';

  return `<!DOCTYPE html>
<html lang="${pageLang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">

${trackingHtml}

  <!-- SEO Primary Meta Tags -->
  <title>${safeTitle}</title>
  <meta name="title" content="${safeTitle}">
  <meta name="description" content="${safeDesc}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${canonicalUrl}">
  ${hreflangTags}

  <!-- Favicon & PWA Assets -->
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
  <link rel="shortcut icon" href="/favicon.ico">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">

  <!-- OpenGraph -->
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${BRAND_NAME}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:title" content="${safeTitle}">
  <meta property="og:description" content="${safeDesc}">
  <meta property="og:image" content="${ogImageUrl}">

  <!-- Twitter Cards -->
  <meta property="twitter:card" content="summary_large_image">
  <meta property="twitter:url" content="${canonicalUrl}">
  <meta property="twitter:title" content="${safeTitle}">
  <meta property="twitter:description" content="${safeDesc}">
  <meta property="twitter:image" content="${ogImageUrl}">

  <!-- JSON-LD Schemas -->
  <script type="application/ld+json">${orgSchema}</script>
  <script type="application/ld+json">${webSiteSchema}</script>
  <script type="application/ld+json">${softwareSchema}</script>
  ${faqSchemaJsonLd}${personSchemaJsonLd}<script type="application/ld+json">${breadcrumbSchema}</script>
  ${articleSchema}

  <link rel="stylesheet" href="/style.css?v=8.3.0">
  <link rel="preload" as="font" type="font/woff2" href="/fonts/inter-latin.woff2" crossorigin>
  <script>
    (function(){var t=localStorage.getItem('tts_theme');if(!t){t=window.matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)})();
  </script>
</head>
<body>
  <!-- Ambient Particle Background -->
  <div class="particle-background" id="particle-bg"></div>

  <!-- Sticky Top Utility Navigation Bar -->
  <div class="top-utility-bar">
    <div class="top-bar-inner">
      <a href="/" class="top-bar-logo" aria-label="TextToSpeechH AI Home">
        <img src="/logo-icon.svg" alt="TextToSpeechH AI Logo Icon" class="logo-icon-sm" width="24" height="24">
        <span class="logo-text-sm">TextToSpeechH AI</span>
      </a>
      <nav class="top-utility-nav" id="top-utility-nav" aria-label="Top Utility Navigation">
        <ul>
          <li><a href="/" ${pathSlug === '' ? 'class="active"' : ''}>Home</a></li>
          <li><a href="/text-to-speech" ${pathSlug.startsWith('text-to-speech') ? 'class="active"' : ''}>Text to Speech</a></li>
          <li><a href="/about" ${pathSlug === 'about' ? 'class="active"' : ''}>About Us</a></li>
          <li><a href="/contact" ${pathSlug === 'contact' ? 'class="active"' : ''}>Contact</a></li>
          <li><a href="/privacy-policy" ${pathSlug === 'privacy-policy' ? 'class="active"' : ''}>Privacy Policy</a></li>
          <li><a href="/terms" ${pathSlug === 'terms' || pathSlug === 'terms-of-service' ? 'class="active"' : ''}>Terms of Service</a></li>
          <li><a href="/disclaimer" ${pathSlug === 'disclaimer' ? 'class="active"' : ''}>Disclaimer</a></li>
        </ul>
      </nav>
      <div class="top-bar-actions">
        <button class="search-trigger" id="search-trigger" aria-label="Search the site" type="button">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        </button>
        <button class="theme-toggle" id="theme-toggle" type="button" aria-label="Switch to dark mode" title="Toggle theme">
          <svg class="sun-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
          <svg class="moon-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        </button>
        <button class="mobile-menu-toggle" id="mobile-menu-toggle" type="button" aria-label="Toggle navigation menu" aria-expanded="false">
          <svg class="hamburger-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          <svg class="close-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    </div>

    <!-- Search Modal -->
    <div class="search-modal" id="search-modal">
      <div class="search-modal-content">
        <div class="search-modal-header">
          <h2 class="search-modal-title">Search TextToSpeechH AI</h2>
          <button class="search-modal-close" id="search-modal-close" aria-label="Close search" type="button">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="search-input-wrapper">
          <svg class="search-input-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" class="search-input" id="search-input" placeholder="Search articles, guides, pages..." aria-label="Search">
        </div>
        <div class="search-suggestions">
          <h3 class="search-suggestions-title">Popular Searches</h3>
          <ul class="search-suggestions-list">
            <li><a href="/text-to-speech/blog/best-ai-voices">Best AI Voices</a></li>
            <li><a href="/text-to-speech/blog/how-text-to-speech-works">How Text to Speech Works</a></li>
            <li><a href="/text-to-speech/blog/text-to-speech-for-youtube">Text to Speech for YouTube</a></li>
            <li><a href="/text-to-speech/blog/elevenlabs-alternatives">ElevenLabs Alternatives</a></li>
            <li><a href="/language/english">English Text to Speech</a></li>
          </ul>
        </div>
      </div>
    </div>
  </div>

  <div class="app-container">
    <!-- Header with Official Logo Emblem matching Home Page -->
    <header class="app-header">
      <div class="header-top-bar">
        <div class="logo-badge">
          <a href="/" style="text-decoration:none; color:inherit; display:flex; align-items:center; gap:10px;">
            <img src="/logo-icon.svg" alt="TextToSpeechH AI Logo Icon" class="logo-badge-icon" width="26" height="26">
            <h1 class="speakable-headline">${pageData.h1 || pageData.title}</h1>
          </a>
        </div>
        <div class="status-pill-group">
          <span class="status-pill provider-pill">Engine: Kokoro / Edge Active</span>
          <span class="status-pill">Trust Governance</span>
        </div>
      </div>
      <p class="subtitle speakable-summary">${category}${readingTime} ${pageData.metaDesc || ""}</p>
    </header>

    <!-- Main Card Panel -->
    <main class="main-card glass-panel">
      ${authorBylineHtml}
      <div class="page-body-content">
        ${pageData.content || ""}
        ${visibleFaqHtml}
        ${languageExtrasHtml}
      </div>
      ${referencesHtml}
      <div style="margin-top:32px; display:flex; gap:12px; flex-wrap:wrap;">
        <a href="/" class="primary-btn" style="display:inline-flex; text-decoration:none;">◀ Try Voice Generator Tool</a>
        ${pathSlug !== 'text-to-speech' ? `<a href="/text-to-speech" style="display:inline-flex; text-decoration:none; background:var(--color-primary-soft); color:var(--color-primary); padding:10px 20px; border-radius:8px; font-weight:600;">Text to Speech Main Guide ◀</a>` : ''}
      </div>
    </main>

    ${footerHtml}
  </div>

  <script src="/app.js?v=8.3.0"></script>
</body>
</html>`;
}

function renderToolPage(pageData, pathSlug) {
  if (!pageData) return "";
  const canonicalUrl = `${DOMAIN}/${pathSlug}`;
  const orgSchema = JSON.stringify(schemaGenerator.getOrganizationSchema());
  const webSiteSchema = JSON.stringify(schemaGenerator.getWebSiteSchema());
  const softwareSchema = JSON.stringify(schemaGenerator.getSoftwareApplicationSchema());
  const hasPageFaqs = Array.isArray(pageData.faqs) && pageData.faqs.length > 0;
  const faqSchemaJsonLd = hasPageFaqs
    ? `<script type="application/ld+json">${JSON.stringify(schemaGenerator.getFAQSchema(pageData.faqs))}</script>\n  `
    : "";
  const breadcrumbItems = pageData.isHub
    ? [{ name: "Home", url: `${DOMAIN}/` }, { name: "Tools", url: canonicalUrl }]
    : [{ name: "Home", url: `${DOMAIN}/` }, { name: "Tools", url: `${DOMAIN}/tools` }, { name: pageData.h1 || pageData.title || pathSlug, url: canonicalUrl }];
  const breadcrumbSchema = JSON.stringify(schemaGenerator.getBreadcrumbSchema(breadcrumbItems));
  const safeTitle = escapeHtmlAttribute(pageData.title || "Free Online Tools | TextToSpeechH AI");
  const safeDesc = escapeHtmlAttribute(pageData.metaDesc || "");
  const ogImageUrl = pageData.ogImage ? `${DOMAIN}${pageData.ogImage}` : `${DOMAIN}/og-image.png`;
  const hreflangTags = hreflangMap.getHreflangHtmlTags(pathSlug);
  const pageLang = hreflangMap.LANGUAGE_HREFLANG[pathSlug] || "en";
  const trackingHtml = getAllTrackingSnippetsHtml() + "\n" + getAdSenseHtml();
  const tagline = pageData.tagline || pageData.metaDesc || "";

  return `<!DOCTYPE html>
<html lang="${pageLang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
${trackingHtml}
  <title>${safeTitle}</title>
  <meta name="title" content="${safeTitle}">
  <meta name="description" content="${safeDesc}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${canonicalUrl}">
  ${hreflangTags}
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
  <link rel="shortcut icon" href="/favicon.ico">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${BRAND_NAME}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:title" content="${safeTitle}">
  <meta property="og:description" content="${safeDesc}">
  <meta property="og:image" content="${ogImageUrl}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="${canonicalUrl}">
  <meta name="twitter:title" content="${safeTitle}">
  <meta name="twitter:description" content="${safeDesc}">
  <meta name="twitter:image" content="${ogImageUrl}">
  <script type="application/ld+json">${orgSchema}</script>
  <script type="application/ld+json">${webSiteSchema}</script>
  <script type="application/ld+json">${softwareSchema}</script>
  ${faqSchemaJsonLd}<script type="application/ld+json">${breadcrumbSchema}</script>
  <link rel="stylesheet" href="/style.css?v=8.3.0">
  <link rel="preload" as="font" type="font/woff2" href="/fonts/inter-latin.woff2" crossorigin>
  <script>
    (function(){var t=localStorage.getItem('tts_theme');if(!t){t=window.matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)})();
  </script>
  <style>
    .tool-topbar { background:var(--color-surface); border-bottom:1px solid var(--color-border); }
    .tool-topbar-inner { max-width:1080px; margin:0 auto; padding:14px 20px; display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; }
    .tool-nav a { color:var(--color-text-secondary); text-decoration:none; font-weight:600; font-size:0.95rem; margin-left:22px; }
    .tool-nav a:hover { color:var(--color-primary); }
    .tool-hero { max-width:820px; margin:0 auto; padding:52px 20px 8px; text-align:center; }
    .tool-hero h1 { font-size:2.5rem; line-height:1.15; margin:0 0 14px; color:var(--color-text); }
    .tool-hero p { font-size:1.08rem; line-height:1.65; color:var(--color-text-muted); margin:0; }
    .tool-main { max-width:920px; margin:0 auto; padding:30px 20px 10px; }
    .tool-main-wide { max-width:1240px; width:100%; }
    .hub-pills { display:flex; gap:10px; flex-wrap:wrap; justify-content:center; margin:4px 0 28px; }
    .hub-pill { border:1.5px solid var(--color-border); background:var(--color-surface); color:var(--color-text-secondary); font:inherit; font-weight:600; font-size:0.92rem; padding:9px 18px; border-radius:999px; cursor:pointer; transition:all .18s ease; }
    .hub-pill:hover { border-color:var(--color-primary); color:var(--color-primary); }
    .hub-pill.active { background:var(--color-primary); border-color:var(--color-primary); color:#fff; }
    .hub-fill { grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); }
    .tool-main h2 { color:var(--color-text); margin-top:34px; }
    .tool-main p, .tool-main li { color:var(--color-text-secondary); }
    .tool-footer { max-width:1080px; margin:36px auto 0; padding:22px 20px 34px; border-top:1px solid var(--color-border); display:flex; justify-content:space-between; gap:14px; flex-wrap:wrap; font-size:0.9rem; color:var(--color-text-muted); }
    .tool-footer a { color:var(--color-text-muted); text-decoration:none; margin-left:18px; }
    .tool-footer a:hover { color:var(--color-primary); }
    @media (max-width:640px){ .tool-hero{padding-top:38px} .tool-hero h1{font-size:2rem} .tool-nav a{margin-left:14px} }
  </style>
</head>
<body style="background:var(--color-bg);">
  <div class="tool-topbar">
    <div class="tool-topbar-inner">
      <a href="/" style="display:flex; align-items:center; gap:9px; text-decoration:none; color:var(--color-text); font-weight:800; font-size:1.05rem;">
        <img src="/logo-icon.svg" alt="TextToSpeechH AI Logo" width="26" height="26"> TextToSpeechH AI
      </a>
      <nav class="tool-nav" aria-label="Tool Navigation">
        <a href="/">Text to Speech</a>
        <a href="/tools">All Tools</a>
        <a href="/text-to-speech/blog">Blog</a>
        <a href="/about">About</a>
      </nav>
    </div>
  </div>

  <div class="tool-hero">
    <h1>${pageData.h1 || pageData.title}</h1>
    <p>${tagline}</p>
  </div>

  <main class="tool-main${pageData.isHub ? " tool-main-wide" : ""}">
    ${pageData.content || ""}
  </main>

  <footer class="tool-footer">
    <span>&copy; 2026 TextToSpeechH AI - Free online tools, no sign-up.</span>
    <span><a href="/tools">All Tools</a><a href="/">Text to Speech</a><a href="/privacy-policy">Privacy Policy</a><a href="/terms">Terms</a></span>
  </footer>
</body>
</html>`;
}

async function seoHandler(req, res) {
  try {
    const pathname = getRequestPathname(req);
    let pathSlug = pathname.replace(/^\/+|\/+$/g, '');

    if (!pathSlug) return false;

    // 0. 301 Permanent Redirects for consolidation
    const redirectKey = Object.keys(AUTO_REDIRECT_MAP).find(k => k === pathSlug) ||
                        (KEYWORD_REDIRECTS && KEYWORD_REDIRECTS[pathSlug]) ||
                        (OLD_BLOG_REDIRECTS && OLD_BLOG_REDIRECTS[pathSlug]);

    if (AUTO_REDIRECT_MAP[pathSlug] || (KEYWORD_REDIRECTS && KEYWORD_REDIRECTS[pathSlug]) || (OLD_BLOG_REDIRECTS && OLD_BLOG_REDIRECTS[pathSlug])) {
      const redirectTarget = AUTO_REDIRECT_MAP[pathSlug] || KEYWORD_REDIRECTS[pathSlug] || OLD_BLOG_REDIRECTS[pathSlug];
      const destination = `/${redirectTarget}`;
      if (typeof res.redirect === 'function') {
        res.redirect(301, destination);
      } else {
        res.statusCode = 301;
        res.setHeader('Location', destination);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(`<html><head><meta http-equiv="refresh" content="0;url=${destination}"><title>301 Permanent Redirect</title></head><body><a href="${destination}">Redirecting to ${destination}</a></body></html>`);
      }
      return true;
    }

    // 1. Dedicated Top-Level Pillar Page (/text-to-speech)
    if (pathSlug === 'text-to-speech') {
      const html = renderSeoPage(TEXT_TO_SPEECH_PILLAR_PAGE, pathSlug);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(html);
      return true;
    }

    // 2. Supporting Spokes (/text-to-speech/*)
    if (TEXT_TO_SPEECH_SUBPAGES[pathSlug]) {
      const html = renderSeoPage(TEXT_TO_SPEECH_SUBPAGES[pathSlug], pathSlug);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(html);
      return true;
    }

    // 2b. Standalone Tool Pages (interactive client-side tools at top-level
    // routes, e.g. /voice-pitch-changer) — dedicated iLovePDF-style template
    if (TOOL_PAGES[pathSlug]) {
      const toolData = TOOL_PAGES[pathSlug];
      const html = toolData.standaloneTool ? renderToolPage(toolData, pathSlug) : renderSeoPage(toolData, pathSlug);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(html);
      return true;
    }

    // 2c. Tools Hub (/tools) — grid of all free tools, iLovePDF-style
    if (pathSlug === 'tools' && TOOLS_HUB_PAGE) {
      const html = renderToolPage(TOOLS_HUB_PAGE, pathSlug);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(html);
      return true;
    }

    // 3. Blog Hub (/text-to-speech/blog)
    if (pathSlug === 'text-to-speech/blog') {
      const blogHubData = getBlogHubPage();
      const html = renderSeoPage(blogHubData, pathSlug);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(html);
      return true;
    }

    // 4. Blog Articles under Hub (/text-to-speech/blog/*)
    if (BLOG_ARTICLES_MAP[pathSlug]) {
      const html = renderSeoPage(BLOG_ARTICLES_MAP[pathSlug], pathSlug);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(html);
      return true;
    }

    // 4b. Author Profile Pages (E-E-A-T 2026-10-06)
    if (AUTHOR_PAGES[pathSlug]) {
      const html = renderSeoPage(AUTHOR_PAGES[pathSlug], pathSlug);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(html);
      return true;
    }

    // 5. Legal Pages
    let pageData = null;
    if (pathSlug === 'about' && LEGAL_PAGES.about) pageData = LEGAL_PAGES.about;
    else if ((pathSlug === 'privacy-policy' || pathSlug === 'privacy') && LEGAL_PAGES.privacy) pageData = LEGAL_PAGES.privacy;
    else if ((pathSlug === 'terms' || pathSlug === 'terms-of-service') && LEGAL_PAGES.terms) pageData = LEGAL_PAGES.terms;
    else if (pathSlug === 'disclaimer' && LEGAL_PAGES.disclaimer) pageData = LEGAL_PAGES.disclaimer;
    else if (pathSlug === 'contact' && LEGAL_PAGES.contact) pageData = LEGAL_PAGES.contact;
    else if (LEGAL_PAGES[pathSlug]) pageData = LEGAL_PAGES[pathSlug];

    // 6. Programmatic Comparison Hub (/compare/*, /language/*)
    if (!pageData && PROGRAMMATIC_ROUTER && PROGRAMMATIC_ROUTER[pathSlug]) {
      pageData = PROGRAMMATIC_ROUTER[pathSlug];
    }

    if (pageData) {
      const html = renderSeoPage(pageData, pathSlug);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(html);
      return true;
    }

    return false;
  } catch (err) {
    console.error('[SEO Handler Error]:', err);
    return false;
  }
}

module.exports = seoHandler;
module.exports.seoHandler = seoHandler;
module.exports.renderSeoPage = renderSeoPage;
module.exports.renderToolPage = renderToolPage;
