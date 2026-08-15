// Maps the backend's fixed amenity list (see backend/src/constants/amenities.js)
// to a Material Symbols icon name. Kept in sync manually since amenities are a
// closed, predefined set on the backend.
export const AMENITY_ICONS = {
  WiFi: 'wifi',
  Parking: 'local_parking',
  'Lake View': 'water',
  Electricity: 'bolt',
  'Hot Water': 'water_drop',
  Kitchen: 'kitchen',
  'Traditional Meals': 'restaurant',
  'Boat Pickup': 'directions_boat',
  'Life Jackets': 'safety_check',
  'Solar Lighting': 'wb_sunny',
  'Power Backup': 'power',
  Campfire: 'local_fire_department',
  BBQ: 'outdoor_grill',
};

export const getAmenityIcon = (name) => AMENITY_ICONS[name] || 'check_circle';
