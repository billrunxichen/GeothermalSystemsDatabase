// Geothermal Systems Database Prototype
// - Leaflet map + filters
// - Story section with scrolly steps (ArcGIS StoryMap-ish)

const DATA_URL = './data/projects.json';

let map, markerLayer;
let allProjects = [];
let filtered = [];
let markersById = new Map();

// ---------- STORY SCROLLY ----------
function setupStory() {
  const steps = Array.from(document.querySelectorAll('.step'));
  const caption = document.getElementById('vizCaption');
  const mini = document.getElementById('miniDiagram');

  const captions = [
    'Most geothermal here means ground-source heat pumps (not electricity generation).',
    'GSHPs serve individual buildings (schools, offices, apartments) using a borefield or ground loop.',
    '4GDHC often upgrades campus steam/hot-water systems into low-carbon heating & cooling networks.',
    '5GDHC / thermal networks use an ambient loop; buildings use heat pumps to heat/cool locally.',
    'Scroll down to explore projects on the interactive map.'
  ];

  function setActive(idx){
    steps.forEach((s,i)=>s.classList.toggle('is-active', i===idx));
    caption.textContent = captions[idx] || captions[0];

    // Simple visual tweak: change the outline colors by system type
    const chipHeat = mini.querySelector('.chip--heat');
    const chipLoop = mini.querySelector('.chip--loop');

    if(idx===1){ // GSHP
      chipHeat.textContent = 'Heat pump (building)';
      chipLoop.textContent = 'Borefield / ground loop';
      chipHeat.style.outlineColor = 'rgba(125,211,252,.55)';
      chipLoop.style.outlineColor = 'rgba(52,211,153,.45)';
    } else if(idx===2){ // 4GDHC
      chipHeat.textContent = 'Energy station + heat pumps';
      chipLoop.textContent = 'District distribution';
      chipHeat.style.outlineColor = 'rgba(167,139,250,.55)';
      chipLoop.style.outlineColor = 'rgba(125,211,252,.35)';
    } else if(idx===3){ // 5GDHC
      chipHeat.textContent = 'Building heat pumps';
      chipLoop.textContent = 'Ambient loop (thermal network)';
      chipHeat.style.outlineColor = 'rgba(52,211,153,.55)';
      chipLoop.style.outlineColor = 'rgba(167,139,250,.35)';
    } else { // general
      chipHeat.textContent = 'Heat pump';
      chipLoop.textContent = 'Ground loop';
      chipHeat.style.outlineColor = 'rgba(125,211,252,.35)';
      chipLoop.style.outlineColor = 'rgba(52,211,153,.35)';
    }
  }

  const io = new IntersectionObserver((entries)=>{
    // Choose the step most in view
    const visible = entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
    if(visible){
      setActive(parseInt(visible.target.dataset.step, 10));
    }
  }, { threshold: [0.3, 0.6, 0.9] });

  steps.forEach(s=>io.observe(s));
  setActive(0);
}

// ---------- DATA ----------
async function loadProjects() {
  const res = await fetch(DATA_URL);
  if(!res.ok) throw new Error(`Failed to load ${DATA_URL}`);
  const data = await res.json();
  // Only include projects with coordinates. (You can extend by adding more lat/lon.)
  allProjects = (data.projects || []).map(p => ({
    ...p,
    system: (p.system || 'Unknown').trim(),
    status: (p.status || 'Unknown').trim(),
    siteType: (p.siteType || 'Unknown').trim(),
    state: (p.state || '').trim(),
    city: (p.city || '').trim(),
    projectName: (p.projectName || '').trim(),
  }));
}

// ---------- MAP ----------
function initMap() {
  map = L.map('map', {
    zoomControl: true,
    scrollWheelZoom: true
  }).setView([39.5, -98.35], 4);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  markerLayer = L.layerGroup().addTo(map);
}

// Color coding by system type
function systemClass(sys){
  const s = (sys || '').toUpperCase();
  if(s.includes('GSHP')) return 'gshp';
  if(s.includes('4')) return '4';
  if(s.includes('5')) return '5';
  if(s.includes('GDH')) return 'gdh';
  return 'gshp';
}

function markerColor(sys){
  // Keep it simple: hue shift by system type
  const s = (sys || '').toUpperCase();
  if(s.includes('4')) return '#a78bfa';
  if(s.includes('5')) return '#34d399';
  if(s.includes('GDH')) return '#fbbf24';
  return '#7dd3fc';
}

function renderMarkers(projects){
  markerLayer.clearLayers();
  markersById.clear();

  const hasCoords = projects.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  hasCoords.forEach(p=>{
    const m = L.circleMarker([p.lat, p.lon], {
      radius: 8,
      color: markerColor(p.system),
      weight: 2,
      fillColor: markerColor(p.system),
      fillOpacity: 0.7
    }).addTo(markerLayer);

    m.bindTooltip(`<strong>${escapeHtml(p.projectName)}</strong><br>${escapeHtml(p.city)}, ${escapeHtml(p.state)}`, {
      direction: 'top',
      opacity: 0.95
    });

    m.on('click', ()=>showProject(p.id));
    markersById.set(p.id, m);
  });

  // Fit bounds if reasonable
  if(hasCoords.length >= 2){
    const bounds = L.latLngBounds(hasCoords.map(p => [p.lat, p.lon]));
    map.fitBounds(bounds.pad(0.15));
  }
}

// ---------- FILTERING ----------
function unique(arr){ return Array.from(new Set(arr)).sort(); }

function initSiteTypeOptions(){
  const sel = document.getElementById('siteType');
  const types = unique(allProjects.map(p=>p.siteType).filter(Boolean));
  // Keep ALL first
  sel.innerHTML = '<option value="ALL">All</option>' + types.map(t=>`<option value="${escapeAttr(t)}">${escapeHtml(t)}</option>`).join('');
}

function getFilterState(){
  const q = document.getElementById('q').value.trim().toLowerCase();
  const status = document.getElementById('status').value;
  const siteType = document.getElementById('siteType').value;
  const systems = Array.from(document.querySelectorAll('.f-system'))
    .filter(cb=>cb.checked)
    .map(cb=>cb.value);

  return { q, status, siteType, systems };
}

function applyFilters(){
  const { q, status, siteType, systems } = getFilterState();

  filtered = allProjects.filter(p=>{
    const hay = `${p.projectName} ${p.city} ${p.state}`.toLowerCase();
    const matchesQ = !q || hay.includes(q);

    const matchesStatus = (status === 'ALL') || normalizeStatus(p.status) === status;
    const matchesSite = (siteType === 'ALL') || p.siteType === siteType;

    const matchesSystem = systems.includes(normalizeSystem(p.system));

    return matchesQ && matchesStatus && matchesSite && matchesSystem;
  });

  updateStats(filtered);
  renderMarkers(filtered);

  // If a selected project is filtered out, clear the panel
  const panel = document.getElementById('panel');
  const currentId = panel.dataset.currentId;
  if(currentId && !filtered.some(p=>p.id === currentId)){
    panel.dataset.currentId = '';
    panel.innerHTML = `<div class="panel__empty">
      <h3>Click a project</h3>
      <p>Project details, funding notes, emissions impacts, and source links will appear here.</p>
    </div>`;
  }
}

function normalizeSystem(sys){
  const s = (sys||'').toUpperCase();
  if(s.includes('4')) return '4GDHC';
  if(s.includes('5')) return '5GDHC';
  if(s.includes('GDH')) return 'GDH';
  return 'GSHP';
}

function normalizeStatus(st){
  const s = (st||'').toLowerCase();
  if(s.includes('operat')) return 'Operating';
  if(s.includes('under') || s.includes('construction')) return 'Under Construction';
  if(s.includes('design')) return 'Design Phase';
  if(s.includes('plan')) return 'Planned';
  if(s.includes('decomm')) return 'Decommissioned';
  if(s.includes('pre')) return 'Planned';
  return 'Unknown';
}

function updateStats(projects){
  document.getElementById('statCount').textContent = projects.length.toString();
  const states = unique(projects.map(p=>p.state).filter(Boolean));
  document.getElementById('statStates').textContent = states.length.toString();
}

// ---------- PROJECT DETAILS PANEL ----------
function showProject(id){
  const p = allProjects.find(x=>x.id === id);
  if(!p) return;

  const panel = document.getElementById('panel');
  panel.dataset.currentId = id;

  // Pan to marker
  const m = markersById.get(id);
  if(m){
    map.flyTo(m.getLatLng(), Math.max(map.getZoom(), 7), { duration: 0.8 });
  }

  const badgeClass = systemClass(p.system);

  const sources = (p.sources || []).map(s=>`<a href="${escapeAttr(s.url)}" target="_blank" rel="noopener">Source</a>`).join(' ');
  const notes = p.notes ? `<div class="kv__row"><div class="kv__k">Notes</div><div class="kv__v">${escapeHtml(p.notes)}</div></div>` : '';

  panel.innerHTML = `
    <div class="card">
      <h3>${escapeHtml(p.projectName)}</h3>
      <div class="badges">
        <span class="badge badge--${badgeClass}">${escapeHtml(normalizeSystem(p.system))}</span>
        <span class="badge">${escapeHtml(normalizeStatus(p.status))}</span>
        <span class="badge">${escapeHtml(p.siteType || 'Unknown')}</span>
      </div>

      <div class="kv">
        <div class="kv__row"><div class="kv__k">Location</div><div class="kv__v">${escapeHtml(p.city)}, ${escapeHtml(p.state)}</div></div>
        <div class="kv__row"><div class="kv__k">Scale</div><div class="kv__v">${escapeHtml(p.size || 'Unknown')}</div></div>
        <div class="kv__row"><div class="kv__k">Users</div><div class="kv__v">${escapeHtml(p.users || 'Unknown')}</div></div>
        <div class="kv__row"><div class="kv__k">Ownership</div><div class="kv__v">${escapeHtml(p.ownership || 'Unknown')}</div></div>
        <div class="kv__row"><div class="kv__k">Funding</div><div class="kv__v">${escapeHtml(p.funding || 'Unknown')}</div></div>
        <div class="kv__row"><div class="kv__k">Emissions impact</div><div class="kv__v">${escapeHtml(p.emissions || 'Unknown')}</div></div>
        ${notes}
      </div>

      <div class="links">
        ${sources || '<span class="muted">No links provided yet.</span>'}
      </div>
    </div>
  `;
}

// ---------- WIRING ----------
function wireControls(){
  const q = document.getElementById('q');
  const status = document.getElementById('status');
  const siteType = document.getElementById('siteType');
  const systems = document.querySelectorAll('.f-system');
  const reset = document.getElementById('reset');

  q.addEventListener('input', debounce(applyFilters, 120));
  status.addEventListener('change', applyFilters);
  siteType.addEventListener('change', applyFilters);
  systems.forEach(cb => cb.addEventListener('change', applyFilters));

  reset.addEventListener('click', ()=>{
    q.value = '';
    status.value = 'ALL';
    siteType.value = 'ALL';
    systems.forEach(cb => cb.checked = true);
    applyFilters();
  });
}

// ---------- UTILS ----------
function debounce(fn, ms){
  let t;
  return (...args)=>{
    clearTimeout(t);
    t = setTimeout(()=>fn(...args), ms);
  };
}
function escapeHtml(str){
  return (str ?? '').toString()
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'","&#039;");
}
function escapeAttr(str){ return escapeHtml(str).replaceAll('`','&#096;'); }

// ---------- INIT ----------
(async function init(){
  setupStory();
  initMap();
  await loadProjects();
  initSiteTypeOptions();
  wireControls();
  applyFilters();
})();
