// DOM elements for map markers, shared by the Explore Map and the homestay
// detail map. The map adapter anchors each element at its bottom-centre (the
// pin's tip), on Leaflet and Google alike. Styles: `.pm-marker` in index.css.

// A teal teardrop pin with a house icon and, optionally, the homestay name
// on a dark label beside it. setSelected(true) turns it terracotta.
export function createHomestayMarker({ name, showLabel = true } = {}) {
  const element = document.createElement('div');
  element.className = 'pm-marker';

  const pin = document.createElement('div');
  pin.className = 'pm-marker__pin';
  const icon = document.createElement('span');
  icon.className = 'material-symbols-outlined filled pm-marker__icon';
  icon.textContent = 'home';
  icon.setAttribute('aria-hidden', 'true');
  pin.appendChild(icon);
  element.appendChild(pin);

  if (showLabel && name) {
    const label = document.createElement('div');
    label.className = 'pm-marker__label';
    label.textContent = name;
    element.appendChild(label);
  }

  return {
    element,
    setSelected: (selected) => element.classList.toggle('is-selected', !!selected),
  };
}

// Our own lake name label (satellite imagery has no labels).
export function createLakeLabel(text = 'Loktak Lake') {
  const element = document.createElement('div');
  element.className = 'pm-lake-label';
  element.textContent = text;
  element.setAttribute('aria-hidden', 'true');
  return element;
}

// Blue "you are here" dot for the locate-me button.
export function createUserDot() {
  const element = document.createElement('div');
  element.className = 'pm-user-dot';
  element.setAttribute('aria-label', 'Your location');
  return element;
}
