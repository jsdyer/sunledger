// Approximate city centres (degrees north and east). Supply a custom location for precision.
export const places = [
  ['Halifax, NS',44.6488,-63.5752,'America/Halifax'],
  ['St. John’s, NL',47.5615,-52.7126,'America/St_Johns'],
  ['Charlottetown, PE',46.2382,-63.1311,'America/Halifax'],
  ['Fredericton, NB',45.9636,-66.6431,'America/Moncton'],
  ['Québec, QC',46.8139,-71.208,'America/Toronto'],
  ['Montréal, QC',45.5017,-73.5673,'America/Toronto'],
  ['Ottawa, ON',45.4215,-75.6972,'America/Toronto'],
  ['Toronto, ON',43.6532,-79.3832,'America/Toronto'],
  ['Winnipeg, MB',49.8951,-97.1384,'America/Winnipeg'],
  ['Regina, SK',50.4452,-104.6189,'America/Regina'],
  ['Calgary, AB',51.0447,-114.0719,'America/Edmonton'],
  ['Edmonton, AB',53.5461,-113.4938,'America/Edmonton'],
  ['Langley, BC',49.1044,-122.6604,'America/Vancouver'],
  ['Vancouver, BC',49.2827,-123.1207,'America/Vancouver'],
  ['Victoria, BC',48.4284,-123.3656,'America/Vancouver'],
  ['Whitehorse, YT',60.7212,-135.0568,'America/Whitehorse'],
  ['Yellowknife, NT',62.454,-114.3718,'America/Yellowknife'],
  ['Iqaluit, NU',63.7467,-68.517,'America/Iqaluit'],
  ['London, UK',51.5074,-0.1278,'Europe/London'],
  ['Tokyo, Japan',35.6762,139.6503,'Asia/Tokyo'],
  ['Sydney, Australia',-33.8688,151.2093,'Australia/Sydney']
];
export const examples = [
  {name:'Canada Day', city:'Halifax, NS', date:'2027-07-01', time:'13:15', word:'NOVA'},
  {name:'West coast', city:'Langley, BC', date:'2027-05-01', time:'15:45', word:'GLOW'},
  {name:'Winter noon', city:'Toronto, ON', date:'2027-12-21', time:'12:15', word:'SNOW'}
];
export const limits = {firstYear:2000,lastYear:2099,minAltitude:15,maxAltitude:71,previewMinutes:60};
