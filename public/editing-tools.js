(() => {
  const marquee = document.querySelector(".marquee-section");
  if (!marquee || document.querySelector(".editing-tools")) return;

  const section = document.createElement("section");
  section.className = "editing-tools";
  section.id = "tools";
  section.setAttribute("aria-labelledby", "epToolsHeading");

  section.innerHTML = `
    <div class="ep-tools-waves" aria-hidden="true">
      <span class="ep-tools-wave ep-tools-wave--left"></span>
      <span class="ep-tools-wave ep-tools-wave--right"></span>
      <span class="ep-tools-wave ep-tools-wave--bottom"></span>
      <svg class="ep-tools-ribbon ep-tools-ribbon--left" viewBox="0 0 320 560" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M-40 16C74 76 116 184 54 282C-2 370 18 468 128 548" stroke="url(#epWaveBlue)" stroke-width="2.2" stroke-opacity="0.65"/>
        <path d="M-64 62C42 126 88 228 24 318C-24 388 -6 482 92 558" stroke="url(#epWaveBlue)" stroke-width="1.2" stroke-opacity="0.38"/>
        <defs>
          <linearGradient id="epWaveBlue" x1="0" y1="0" x2="120" y2="540" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#22D3EE" stop-opacity="0"/>
            <stop offset="40%" stop-color="#22D3EE" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#6D28D9" stop-opacity="0"/>
          </linearGradient>
        </defs>
      </svg>
      <svg class="ep-tools-ribbon ep-tools-ribbon--right" viewBox="0 0 320 560" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M360 18C246 86 206 188 268 286C322 372 302 470 192 548" stroke="url(#epWavePurple)" stroke-width="2.2" stroke-opacity="0.65"/>
        <path d="M382 68C276 132 232 232 294 322C344 394 326 484 228 558" stroke="url(#epWavePurple)" stroke-width="1.2" stroke-opacity="0.38"/>
        <defs>
          <linearGradient id="epWavePurple" x1="320" y1="0" x2="200" y2="540" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#C058FF" stop-opacity="0"/>
            <stop offset="42%" stop-color="#B44BFF" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#2563EB" stop-opacity="0"/>
          </linearGradient>
        </defs>
      </svg>
    </div>

    <div class="ep-tools-inner">
      <div class="editing-tools-head">
        <div class="ep-tools-sparkle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 1.5L14.8 9.2L22.5 12L14.8 14.8L12 22.5L9.2 14.8L1.5 12L9.2 9.2L12 1.5Z"/>
          </svg>
        </div>

        <h2 id="epToolsHeading">
          <em>powerful tools.</em>
        </h2>

        <p>
          Professional editing, motion design, color grading and AI-powered
          workflows for high-quality content.
        </p>
      </div>

      <div class="tools-grid">
        <!-- 1. Adobe Premiere Pro -->
        <a href="#work" class="tool-card tool-card--blue" aria-label="Adobe Premiere Pro — Professional video editing">
          <div class="tool-card-top">
            <div class="tool-icon tool-icon--pr" aria-hidden="true">
              <svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
                <rect width="80" height="80" rx="18" fill="#00005B"/>
                <rect x="2" y="2" width="76" height="76" rx="16" fill="none" stroke="#9999FF" stroke-opacity="0.72" stroke-width="2.6"/>
                <text x="40" y="52.5" text-anchor="middle" fill="#9999FF" font-family="'DM Sans', 'Helvetica Neue', Arial, sans-serif" font-weight="700" font-size="38" letter-spacing="-1.6">Pr</text>
              </svg>
            </div>
          </div>
          <div class="tool-card-bottom">
            <div class="tool-copy">
              <h3>Premiere Pro</h3>
              <p>Professional video editing</p>
            </div>
            <span class="tool-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 12h14"/>
                <path d="m12 5 7 7-7 7"/>
              </svg>
            </span>
          </div>
        </a>

        <!-- 2. Adobe After Effects -->
        <a href="#work" class="tool-card tool-card--purple" aria-label="Adobe After Effects — Motion graphics and VFX">
          <div class="tool-card-top">
            <div class="tool-icon tool-icon--ae" aria-hidden="true">
              <svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
                <rect width="80" height="80" rx="18" fill="#00005B"/>
                <rect x="2" y="2" width="76" height="76" rx="16" fill="none" stroke="#A78BFA" stroke-opacity="0.75" stroke-width="2.6"/>
                <text x="40" y="52.5" text-anchor="middle" fill="#B69CFF" font-family="'DM Sans', 'Helvetica Neue', Arial, sans-serif" font-weight="700" font-size="37" letter-spacing="-1.8">Ae</text>
              </svg>
            </div>
          </div>
          <div class="tool-card-bottom">
            <div class="tool-copy">
              <h3>After Effects</h3>
              <p>Motion graphics &amp; VFX</p>
            </div>
            <span class="tool-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 12h14"/>
                <path d="m12 5 7 7-7 7"/>
              </svg>
            </span>
          </div>
        </a>

        <!-- 3. Alight Motion -->
        <a href="#work" class="tool-card tool-card--blue" aria-label="Alight Motion — Mobile motion design">
          <div class="tool-card-top">
            <div class="tool-icon tool-icon--am" aria-hidden="true">
              <svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
                <defs>
                  <linearGradient id="epAmSwirl" x1="14" y1="16" x2="66" y2="66" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#00FFB2"/>
                    <stop offset="55%" stop-color="#00E5B8"/>
                    <stop offset="100%" stop-color="#00C8FF"/>
                  </linearGradient>
                </defs>
                <rect width="80" height="80" rx="18" fill="#041319"/>
                <rect x="2" y="2" width="76" height="76" rx="16" fill="none" stroke="#00E5B8" stroke-opacity="0.4" stroke-width="2.2"/>
                <path d="M40 16.5C53 16.5 63.5 27 63.5 40C63.5 53 53 63.5 40 63.5C30.8 63.5 22.8 58.2 19 50.5" stroke="url(#epAmSwirl)" stroke-width="4.6" stroke-linecap="round" fill="none"/>
                <path d="M35.5 22.5C47.2 20.5 57.5 29.5 57.5 40.5C57.5 49.4 50.2 56.8 41.2 57.2C34 57.5 27.6 53.3 24.8 47" stroke="url(#epAmSwirl)" stroke-width="4" stroke-linecap="round" fill="none"/>
                <path d="M22.8 36C24.4 29 30.8 23.5 38.4 23.5" stroke="url(#epAmSwirl)" stroke-width="3.6" stroke-linecap="round" fill="none"/>
                <path d="M40 29.8C45.6 29.8 50.2 34.4 50.2 40C50.2 45.6 45.6 50.2 40 50.2C37 50.2 34.2 48.9 32.3 46.8" stroke="url(#epAmSwirl)" stroke-width="3.8" stroke-linecap="round" fill="none"/>
                <path d="M31 38.5C31.8 34.2 35.5 31 40 31" stroke="url(#epAmSwirl)" stroke-width="3.2" stroke-linecap="round" fill="none"/>
                <circle cx="40" cy="40" r="3" fill="#00F5B8"/>
              </svg>
            </div>
          </div>
          <div class="tool-card-bottom">
            <div class="tool-copy">
              <h3>Alight Motion</h3>
              <p>Mobile motion design</p>
            </div>
            <span class="tool-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 12h14"/>
                <path d="m12 5 7 7-7 7"/>
              </svg>
            </span>
          </div>
        </a>

        <!-- 4. CapCut -->
        <a href="#work" class="tool-card tool-card--purple" aria-label="CapCut — Fast social content editing">
          <div class="tool-card-top">
            <div class="tool-icon tool-icon--cc" aria-hidden="true">
              <svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
                <rect width="80" height="80" rx="18" fill="#050507"/>
                <rect x="2" y="2" width="76" height="76" rx="16" fill="none" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="2"/>
                <!-- Crisp geometric CapCut crossing-ribbon emblem -->
                <path d="M21 25H44.5" stroke="#FFFFFF" stroke-width="5.6" stroke-linecap="round"/>
                <path d="M21 55H44.5" stroke="#FFFFFF" stroke-width="5.6" stroke-linecap="round"/>
                <path d="M21 25V34.5" stroke="#FFFFFF" stroke-width="5.2" stroke-linecap="round"/>
                <path d="M21 55V45.5" stroke="#FFFFFF" stroke-width="5.2" stroke-linecap="round"/>
                <path d="M21 31.5L59 48.5" stroke="#FFFFFF" stroke-width="5.6" stroke-linecap="round"/>
                <path d="M21 48.5L59 31.5" stroke="#FFFFFF" stroke-width="5.6" stroke-linecap="round"/>
              </svg>
            </div>
          </div>
          <div class="tool-card-bottom">
            <div class="tool-copy">
              <h3>CapCut</h3>
              <p>Fast social content editing</p>
            </div>
            <span class="tool-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 12h14"/>
                <path d="m12 5 7 7-7 7"/>
              </svg>
            </span>
          </div>
        </a>

        <!-- 5. DaVinci Resolve -->
        <a href="#work" class="tool-card tool-card--blue" aria-label="DaVinci Resolve — Color grading and finishing">
          <div class="tool-card-top">
            <div class="tool-icon tool-icon--dr" aria-hidden="true">
              <svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
                <defs>
                  <linearGradient id="epDrRing" x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#3FE2FF"/>
                    <stop offset="50%" stop-color="#FFE44D"/>
                    <stop offset="100%" stop-color="#FF477E"/>
                  </linearGradient>
                  <radialGradient id="epDrTop" cx="48%" cy="32%" r="68%">
                    <stop offset="0%" stop-color="#5FE8FF"/>
                    <stop offset="55%" stop-color="#20A9F5"/>
                    <stop offset="100%" stop-color="#1759B8"/>
                  </radialGradient>
                  <radialGradient id="epDrLeft" cx="40%" cy="38%" r="68%">
                    <stop offset="0%" stop-color="#FFF56E"/>
                    <stop offset="60%" stop-color="#F7CC1C"/>
                    <stop offset="100%" stop-color="#C98A00"/>
                  </radialGradient>
                  <radialGradient id="epDrRight" cx="62%" cy="38%" r="68%">
                    <stop offset="0%" stop-color="#FF6B8A"/>
                    <stop offset="58%" stop-color="#F0365A"/>
                    <stop offset="100%" stop-color="#A8183D"/>
                  </radialGradient>
                </defs>
                <rect width="80" height="80" rx="18" fill="#0B0F1A"/>
                <rect x="2" y="2" width="76" height="76" rx="16" fill="none" stroke="url(#epDrRing)" stroke-opacity="0.58" stroke-width="2.2"/>
                <circle cx="40" cy="26.5" r="12.8" fill="url(#epDrTop)"/>
                <circle cx="27.8" cy="47.5" r="12.8" fill="url(#epDrLeft)"/>
                <circle cx="52.2" cy="47.5" r="12.8" fill="url(#epDrRight)"/>
                <circle cx="40" cy="40.5" r="5.6" fill="#0B0F1A"/>
              </svg>
            </div>
          </div>
          <div class="tool-card-bottom">
            <div class="tool-copy">
              <h3>DaVinci Resolve</h3>
              <p>Color grading &amp; finishing</p>
            </div>
            <span class="tool-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 12h14"/>
                <path d="m12 5 7 7-7 7"/>
              </svg>
            </span>
          </div>
        </a>

        <!-- 6. AI Tools -->
        <a href="#work" class="tool-card tool-card--purple" aria-label="AI Tools — AI-powered creative workflow">
          <div class="tool-card-top">
            <div class="tool-icon tool-icon--ai" aria-hidden="true">
              <svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
                <rect width="80" height="80" rx="18" fill="#050609"/>
                <rect x="2" y="2" width="76" height="76" rx="16" fill="none" stroke="#FFFFFF" stroke-opacity="0.24" stroke-width="2"/>
                <!-- Official 6-lobe geometric AI neural rosette emblem -->
                <g fill="none" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M40 16.5C47.2 16.5 52.8 21.8 52.8 28.8V41.2L40 48.6"/>
                  <path d="M60.3 28.2C63.9 34.4 62.1 42 56.1 45.5L45.4 51.7L32.6 44.3"/>
                  <path d="M60.3 51.8C56.7 58 49.1 59.8 43.1 56.3L32.4 50.1V35.3"/>
                  <path d="M40 63.5C32.8 63.5 27.2 58.2 27.2 51.2V38.8L40 31.4"/>
                  <path d="M19.7 51.8C16.1 45.6 17.9 38 23.9 34.5L34.6 28.3L47.4 35.7"/>
                  <path d="M19.7 28.2C23.3 22 30.9 20.2 36.9 23.7L47.6 29.9V44.7"/>
                </g>
              </svg>
            </div>
          </div>
          <div class="tool-card-bottom">
            <div class="tool-copy">
              <h3>AI Tools</h3>
              <p>AI-powered creative workflow</p>
            </div>
            <span class="tool-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 12h14"/>
                <path d="m12 5 7 7-7 7"/>
              </svg>
            </span>
          </div>
        </a>
      </div>

      <!-- Bottom Feature Strip -->
      <div class="ep-tools-strip" role="list" aria-label="Core editing capabilities">
        <div class="ep-tools-strip-item" role="listitem">
          <svg class="ep-strip-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" fill="#A855F7"/>
          </svg>
          <span>Motion<br>Design</span>
        </div>

        <div class="ep-tools-strip-item" role="listitem">
          <svg class="ep-strip-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7z" fill="#1FA8FF"/>
            <circle cx="12" cy="12" r="3.4" fill="#050816"/>
            <circle cx="12" cy="12" r="1.4" fill="#FFFFFF"/>
          </svg>
          <span>Visual<br>Storytelling</span>
        </div>

        <div class="ep-tools-strip-item" role="listitem">
          <svg class="ep-strip-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 4h12l4 5.5L12 21 2 9.5 6 4z" fill="#8B5CF6"/>
            <path d="M6 4l6 17 6-17" fill="#C4B5FD" opacity="0.48"/>
          </svg>
          <span>Next-Level<br>Editing</span>
        </div>
      </div>
    </div>
  `;

  marquee.parentNode.insertBefore(section, marquee);
})();
