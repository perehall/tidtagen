// Our own icons as static strings. Must never contain text from the user.
const SVG=(b,x)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+b+(x||'')+'</svg>';
const ICON={
  swim:SVG('<path d="M4.5 13.5c3-.2 6-.9 9-2.4M13.5 11.1l-2-4.6 3.2-1.8"/><path d="M2.5 18c1.7 0 1.7-1.3 3.4-1.3s1.7 1.3 3.4 1.3 1.7-1.3 3.4-1.3 1.7 1.3 3.4 1.3 1.7-1.3 3.4-1.3 1.7 1.3 3.4 1.3"/><path d="M2.5 21.5c1.7 0 1.7-1.3 3.4-1.3s1.7 1.3 3.4 1.3 1.7-1.3 3.4-1.3 1.7 1.3 3.4 1.3 1.7-1.3 3.4-1.3 1.7 1.3 3.4 1.3"/>','<circle cx="17.5" cy="9.5" r="2" fill="currentColor" stroke="none"/>'),
  bike:SVG('<circle cx="5.5" cy="16.5" r="3.6"/><circle cx="18.5" cy="16.5" r="3.6"/><path d="M5.5 16.5l4-7h7l2 7M9.5 9.5l2.5 7 4.5-7M5.5 16.5H12M8 7.5h3M16.5 9.5L15.5 7h2.5"/>'),
  run:SVG('<path d="M13.4 8.4L11 14M11 14l3.6 2.2-1 4.2M11 14l-2.6 2.6-3.2 1.6M13.4 8.4l3.2 2.6 2.4-1.2M13.4 8.4L9.6 10l-1.6 2.4"/>','<circle cx="15.5" cy="4.5" r="2" fill="currentColor" stroke="none"/>'),
  transition:SVG('<path d="M4 8.5h13.5L14 5M20 15.5H6.5L10 19"/>'),
  done:SVG('<path d="M6 21V4M6 5h11l-2.2 4L17 13H6"/>'),
  dnf:SVG('<circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/>'),
  on:SVG('<circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.8 2.8 5.2-5.6"/>'),
  off:SVG('<circle cx="12" cy="12" r="8.5" stroke-dasharray="3 3"/>'),
  tabT:SVG('<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 3h5"/>'),
  tabL:SVG('<path d="M9 6.5h11M9 12h11M9 17.5h11"/>','<circle cx="4.5" cy="6.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="17.5" r="1.1" fill="currentColor" stroke="none"/>'),
  tabR:SVG('<path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8.5 20h7M10 17h4"/>'),
  ok:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1e9e4a"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
