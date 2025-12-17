const searchInput = document.getElementById('address-search');
const autocompleteList = document.getElementById('autocomplete-list');
const searchView = document.querySelector('.search-view');
const resultView = document.getElementById('result-view');
const addressHeader = document.getElementById('address-header');
const pickupList = document.getElementById('pickup-list');

const ICON_BASE = 'https://firebasestorage.googleapis.com/v0/b/perfect-waste.appspot.com/o/fragments%2F';

let debounceTimeout;

searchInput.addEventListener('input', () => {
  clearTimeout(debounceTimeout);
  const query = searchInput.value.trim();
  autocompleteList.innerHTML = '';

  if (query.length < 3) return;

  debounceTimeout = setTimeout(() => {
    fetch(`https://dawa.aws.dk/adresser/autocomplete?q=${encodeURIComponent(query)}&per_side=20`)
      .then(res => res.json())
      .then(results => {
        results.forEach(item => {
          const div = document.createElement('div');
          div.className = 'autocomplete-item';
          div.textContent = item.tekst;
          div.onclick = () => selectAddress(item.tekst);
          autocompleteList.appendChild(div);
        });
      });
  }, 350);
});

function selectAddress(fullAddressText) {
  searchInput.value = fullAddressText;
  autocompleteList.innerHTML = '';
  searchView.classList.add('hidden');
  resultView.classList.remove('hidden');
  addressHeader.textContent = fullAddressText;
  pickupList.innerHTML = '<div style="text-align:center;padding:4rem;color:#666;font-size:1.1rem;">Henter tømningsplan...</div>';

  const query = fullAddressText.toLowerCase();
  const municipality = 376;

  fetch('https://europe-west3-perfect-waste.cloudfunctions.net/searchExternalAddresses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: { query, municipality, page: 1, onlyManual: false } })
  })
  .then(r => r.json())
  .then(data => {
    if (!data.result?.length) throw new Error('Adresse ikke fundet');
    const { addressID } = data.result[0];
    return fetchCollections(addressID, municipality);
  })
  .then(displayPickups)
  .catch(() => {
    pickupList.innerHTML = '<div style="text-align:center;padding:4rem;color:#f66;font-size:1.1rem;">Kunne ikke hente data. Prøv igen.</div>';
  });
}

async function fetchCollections(addressID, municipality) {
  const resp = await fetch('https://europe-west3-perfect-waste.cloudfunctions.net/getAddressCollections', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: { addressID, municipality } })
  });
  const json = await resp.json();
  return json.result;
}

function displayPickups(collections) {
  if (collections.length === 0) {
    pickupList.innerHTML = '<div style="text-align:center;padding:4rem;color:#888;font-size:1.1rem;">Ingen kommende tømninger fundet.</div>';
    return;
  }

  pickupList.innerHTML = '';

  collections.forEach(col => {
    const pickupDate = new Date(col.date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((pickupDate - today) / (1000 * 60 * 60 * 24));

    let daysText = '';
    if (diffDays === 0) daysText = 'i dag';
    else if (diffDays === 1) daysText = 'i morgen';
    else daysText = `om ${diffDays} dage`;

    const formattedDate = pickupDate.toLocaleDateString('da-DK', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });

    const allIcons = new Set();
    col.fractions.forEach(f => f.icons.forEach(i => allIcons.add(i)));

    const item = document.createElement('div');
    item.className = 'pickup-item';
    item.innerHTML = `
      <div class="pickup-date">
        ${formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1)}
        <div class="days-remaining">${daysText}</div>
      </div>
      <div class="pickup-icons">
        ${Array.from(allIcons).map(icon => 
          `<img src="${ICON_BASE}${icon}?alt=media" alt="${icon}">`
        ).join('')}
      </div>
    `;
    pickupList.appendChild(item);
  });
}

document.addEventListener('click', e => {
  if (!searchInput.contains(e.target) && !autocompleteList.contains(e.target)) {
    autocompleteList.innerHTML = '';
  }
});
