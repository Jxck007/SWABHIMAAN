export const faceSVG = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
<defs>
<linearGradient id="body" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#0D3124"/><stop offset=".54" stop-color="#164A31"/><stop offset="1" stop-color="#164A31"/></linearGradient>
<linearGradient id="foil" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#F4B84A"/><stop offset=".29" stop-color="#D6AA5F"/><stop offset=".49" stop-color="#F7DB91"/><stop offset=".56" stop-color="#EAC57B"/><stop offset=".79" stop-color="#B88945"/><stop offset="1" stop-color="#F4B84A"/></linearGradient>
<linearGradient id="edge" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#f8e5a9"/><stop offset=".53" stop-color="#8B7545"/><stop offset="1" stop-color="#ffde90"/></linearGradient>
<linearGradient id="sweep"><stop stop-color="#ffedb4" stop-opacity="0"/><stop offset=".52" stop-color="#fff2ce" stop-opacity=".065"/><stop offset="1" stop-color="#fff2ce" stop-opacity="0"/></linearGradient>
<clipPath id="shape"><path d="M20 0H474C474 9 481 16 490 16S506 9 506 0H620Q640 0 640 20V380Q640 400 620 400H506C506 391 499 384 490 384S474 391 474 400H20Q0 400 0 380V20Q0 0 20 0Z"/></clipPath>
<pattern id="lines" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M-6 23 23-6M6 35 35 6" stroke="#7d3f38" stroke-opacity=".18" stroke-width="1"/></pattern>
<pattern id="fiber" width="25" height="23" patternUnits="userSpaceOnUse">
  <path d="m2 2 3 1m9 8 2 1m8 7 3 1m-18-3 2 1" stroke="#ffefcf" stroke-opacity=".14" stroke-width=".8"/>
  <path d="m8 6 2 1m11 4 3 1m-11 9 3 1m-16 0 2 1" stroke="#07180f" stroke-opacity=".25" stroke-width="1"/>
</pattern>
<pattern id="micro" width="22" height="18" patternUnits="userSpaceOnUse">
  <path d="M-1 9Q5 0 10 9T21 9m-22 0q6 9 11 0t11 0" fill="none" stroke="#7b4e30" stroke-width=".65" stroke-opacity=".25"/>
</pattern>
<mask id="perforation" maskUnits="userSpaceOnUse" x="0" y="0" width="640" height="400"><path fill="#fff" d="M0 0h640v400H0z"/><g fill="#000"><circle cx="490" cy="35" r="5.5"/><circle cx="490" cy="57" r="5.5"/><circle cx="490" cy="79" r="5.5"/><circle cx="490" cy="101" r="5.5"/><circle cx="490" cy="123" r="5.5"/><circle cx="490" cy="145" r="5.5"/><circle cx="490" cy="167" r="5.5"/><circle cx="490" cy="189" r="5.5"/><circle cx="490" cy="211" r="5.5"/><circle cx="490" cy="233" r="5.5"/><circle cx="490" cy="255" r="5.5"/><circle cx="490" cy="277" r="5.5"/><circle cx="490" cy="299" r="5.5"/><circle cx="490" cy="321" r="5.5"/><circle cx="490" cy="343" r="5.5"/><circle cx="490" cy="365" r="5.5"/></g></mask>
</defs>
<g clip-path="url(#shape)"><g mask="url(#perforation)">
<path fill="url(#body)" d="M0 0h640v400H0z"/>
<path fill="url(#foil)" d="M490 0h150v400H490z"/>


<g fill="none" stroke="#8B7545" stroke-width="2" stroke-opacity=".8">
<circle cx="488" cy="434" r="96"/><circle cx="488" cy="434" r="116"/><circle cx="488" cy="434" r="136"/>
</g>
<path d="m103 400 273-400 88 0-267 400Z" fill="url(#sweep)"/>
<rect x="7" y="7" width="626" height="386" rx="14" fill="none" stroke="url(#edge)" stroke-width="2"/>
<rect x="16" y="16" width="608" height="368" rx="9" fill="none" stroke="#ffeaad" stroke-opacity=".45" stroke-width=".8"/>
<g font-family="Arial,Helvetica,sans-serif">
<text x="55" y="99" fill="#f4d98a" font-size="26" font-weight="700" letter-spacing="4">SWABHIMAAN</text>
<path d="M57 125h52" stroke="#e6bb6d" stroke-width="2.5"/>
<text x="53" y="217" fill="#fff8df" font-size="64" font-weight="700" letter-spacing="-2">1 free contact</text>
<text x="57" y="273" fill="#f0e4b7" font-size="37">Use it on one bid.</text>
</g>
<circle cx="565" cy="193" r="48" fill="#fff2c4" fill-opacity=".14" stroke="#532f23" stroke-opacity=".30" stroke-width="2"/>
<circle cx="565" cy="193" r="40" fill="none" stroke="#fff4ca" stroke-opacity=".53" stroke-width="1.5"/>
<g transform="translate(528 165)" fill="none" stroke="#473020" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
<path d="M7 9h59v15c-11 0-11 14 0 14v14H7V38c11 0 11-14 0-14Z"/><path d="M46 13v5m0 11v5m0 11v3"/>
</g>
</g></g>
</svg>

`;
