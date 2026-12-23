const paths = {
 phone:'<path d="M5.2 3h3a1.6 1.6 0 0 1 1.6 1.4l.5 3.3c.1.6-.1 1.2-.6 1.6l-1.7 1.4c1.1 2.4 2.8 4.1 5.3 5.3l1.5-1.8c.4-.4.9-.6 1.5-.5l3.3.5a1.7 1.7 0 0 1 1.4 1.7v2.9c0 1.3-1 2.3-2.4 2.2C10.3 20.2 3.8 13.8 3 5.4 2.9 4.1 4 3 5.2 3Z"/>',
 send:'<path d="m21.4 2.8-6.5 18.3c-.2.6-.9.6-1.2.1l-3.4-7.4-7.5-3.4c-.6-.3-.5-1 .1-1.2l17.8-7c.5-.2.9.1.7.6ZM10.3 13.8l6-6"/>',
 sliders:'<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
 mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1m-7 9v3"/>',
 coins:'<ellipse cx="9" cy="6" rx="7" ry="3"/><path d="M2 6v10c0 2 3 3 7 3M2 11c0 2 3 3 6 3m8-8v2"/><circle cx="16.2" cy="15.8" r="5.6"/><path d="M15 14.5l.6 2.8.7-2.1.7 2.1.6-2.8" stroke-width="1.25"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-12 5 2 2 4-4"/>',
 home:'<path d="M3 11 12 3l9 8v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M12 18s-4-2.5-4-4.5a2.2 2.2 0 0 1 4-1.2 2.2 2.2 0 0 1 4 1.2c0 2-4 4.5-4 4.5Z"/>',
 heart:'<path d="M20.6 5a5.2 5.2 0 0 0-7.5 0L12 6l-1.1-1a5.2 5.2 0 0 0-7.5 0c-2 2.1-2 5.5 0 7.6L12 21l8.6-8.4c2-2.1 2-5.5 0-7.6Z"/><path d="M5.5 12h3l1.7-3 2.8 6 1.6-3h3.8"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
 book:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18m4-12h4m-4 4h3M3 8h3M3 16h3"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>',menu:'<path d="M3 5h18M3 12h18M3 19h18"/>',down:'<path d="m5 9 7 7 7-7"/>',
 back:'<path d="m15 5-7 7 7 7"/>',check:'<path d="m4 12 5 5 11-11"/>',copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2"/>',
 edit:'<path d="M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5M9 15l.7-3.6 9-9c1-1.1 4.9 2.2 3.3 3.8l-9 8.5-4 .3Z"/>',
 spark:'<path d="M11 3q1.4 8 8 9-6.6 1-8 9-1.4-8-8-9 6.6-1 8-9Zm8-1v5m-2.5-2.5h5"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 meal:'<path d="M3 3v5q0 4 4 4t4-4V3M7 3v18M20 21V3q-5 3-5 11h5"/>',
 moon:'<path d="M20.7 14A8.9 8.9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z"/>',
 walker:'<circle cx="14" cy="4" r="2"/><path d="m5 13 2.5-4 5-1 4 5h4M13 8l-2 6 4 3 1 5M4 21l5-3 2-4"/>',
 map:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
 shield:'<path d="M12 2c3 2 6 3 9 3v6c0 5.5-4 9-9 11-5-2-9-5.5-9-11V5c3 0 6-1 9-3Z"/><path d="m8 12 3 3 5-6"/>',
 chat:'<path d="M21 11.5c0 5-4 8.5-9 8.5-1.2 0-2.6-.2-3.8-.7L3 21l1.6-4.8A8.2 8.2 0 0 1 3 11.5C3 6.8 7 3 12 3s9 3.8 9 8.5Z"/><path d="M8 10h8m-8 4h5"/>',
 stop:'<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
 refresh:'<path d="M3 4v6h6M3 10a9 9 0 1 1 .5 6"/>'
};
const icon=(k)=>'<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[k]+'</svg>';
document.querySelectorAll('i[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
