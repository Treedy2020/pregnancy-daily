const paths = {"calendar": "M5 6h14v14H5zM8 3v6m8-6v6M5 11h14M8 14h2m4 0h2m-8 3h2", "report": "M6 3h9l4 4v14H6zM15 3v5h4M9 12h7m-7 4h5", "heart": "M12 20C6 16 3 12 4 8c1-4 6-5 8-1 2-4 7-3 8 1 1 4-2 8-8 12Z", "spark": "M12 3c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9Z", "check": "m5 12 4 5L19 6", "plus": "M12 4v16M4 12h16", "download": "M12 3v13m-5-5 5 5 5-5M5 18v3h14v-3", "left": "m15 5-7 7 7 7", "right": "m9 5 7 7-7 7", "info": "M12 10v7m0-11v1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0", "settings": "M4 7h16M4 17h16M9 4v6m6 4v6", "edit": "m5 16-1 5 5-1L20 9l-4-4ZM13 8l4 4", "scan": "M4 4h16v14H4zM8 21h8m-4-3v3M7 13c2-6 8-6 10 0M9 13c1-3 5-3 6 0"};
export function inkIcon(name = "report") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("class", "ink-icon"); svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path"); path.setAttribute("d", paths[name] || paths.report); path.setAttribute("pathLength", "1"); svg.append(path); return svg;
}
