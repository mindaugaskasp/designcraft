/* The read-only diagrams: the hero on the overview and the reference answer.
 * Mermaid comes from a CDN, so every call here copes with it being absent. */

let mermaidReady = false;
let rid = 0;

function cssVar(n: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(n).trim();
}

/** Points Mermaid at the current theme's colours. Call again when it changes. */
export function initMermaid(): boolean {
  const mermaid = window.mermaid;
  if (!mermaid) return false;
  try {
    mermaid.initialize({
      startOnLoad: false, securityLevel: "loose", theme: "base", suppressErrorRendering: true,
      flowchart: {curve: "basis", padding: 14, nodeSpacing: 34, rankSpacing: 46, useMaxWidth: true},
      themeVariables: {
        background: "transparent", primaryColor: cssVar("--panel-2"), primaryTextColor: cssVar("--ink"),
        primaryBorderColor: cssVar("--blueprint"), secondaryColor: cssVar("--panel"),
        tertiaryColor: cssVar("--panel"), lineColor: cssVar("--ink-faint"), textColor: cssVar("--ink"),
        nodeBorder: cssVar("--blueprint"), clusterBkg: "transparent", clusterBorder: cssVar("--line"),
        edgeLabelBackground: cssVar("--panel"),
        fontFamily: "'IBM Plex Mono', ui-monospace, monospace", fontSize: "13px",
      },
    });
    mermaidReady = true;
  } catch {
    mermaidReady = false;
  }
  return mermaidReady;
}

/** Forgets the current theme, so the next draw re-reads the colours. */
export function resetMermaid(): void {
  mermaidReady = false;
  initMermaid();
}

/** Renders Mermaid source into a host element, or leaves it as it was. */
export function draw(code: string, host: HTMLElement | null): void {
  if (!host) return;
  const mermaid = window.mermaid;
  if (!mermaid || (!mermaidReady && !initMermaid())) {
    if (!host.querySelector("svg")) host.innerHTML = '<p class="lbl">Renderer unavailable</p>';
    return;
  }
  mermaid.parse(code)
    .then(() => mermaid.render("mmd" + (++rid), code))
    .then(function (r) {
      host.innerHTML = r.svg;
      host.classList.remove("fade");
      void host.offsetWidth;
      host.classList.add("fade");
    })
    .catch(() => { /* a half-drawn diagram is not an error worth showing */ });
}
