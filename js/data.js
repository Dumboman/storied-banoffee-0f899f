// =========================================================
// PHILLIZ — ALL YOUR PRODUCTS AND SHOPS LIVE HERE.
// Add a frame  → copy one { ... } block in PRODUCTS, change values.
// Add a shop   → copy one { ... } block in SHOPS.
// Every page (frames, sunglasses, product, shops) reads from this file.
// The values below are SAMPLES — replace them with your real range.
// =========================================================

var SHOPS = [
  // id: short code you use in PRODUCTS.shops   area: north | east | central | west
  { id: 'shop1', name: '[SHOP NAME 1]', area: 'east',    address: '[ADDRESS]', hours: '[HOURS]', phone: '[PHONE]', whatsapp: '65XXXXXXXX', maps: '#' },
  { id: 'shop2', name: '[SHOP NAME 2]', area: 'central', address: '[ADDRESS]', hours: '[HOURS]', phone: '[PHONE]', whatsapp: '65XXXXXXXX', maps: '#' },
  { id: 'shop3', name: '[SHOP NAME 3]', area: 'north',   address: '[ADDRESS]', hours: '[HOURS]', phone: '[PHONE]', whatsapp: '65XXXXXXXX', maps: '#' },
  { id: 'shop4', name: '[SHOP NAME 4]', area: 'west',    address: '[ADDRESS]', hours: '[HOURS]', phone: '[PHONE]', whatsapp: '65XXXXXXXX', maps: '#' },
  { id: 'shop5', name: '[SHOP NAME 5]', area: 'east',    address: '[ADDRESS]', hours: '[HOURS]', phone: '[PHONE]', whatsapp: '65XXXXXXXX', maps: '#' }
];

// Colour names → dot colour. Add new colours here once.
var COLOURS = {
  'Black':        '#1A1A1A',
  'Tortoise':     '#8A5A2B',
  'Crystal Grey': '#B8BEC6',
  'Gold':         '#C9A64B',
  'Silver':       '#A7ADB4',
  'Navy':         '#1F3A68',
  'Rose':         '#D9A3A0',
  'Brown':        '#4A3426'
};

var PRODUCTS = [
  // ---------- OPTICAL FRAMES (type: 'frame') ----------
  // shape: round | square | rectangle | cat-eye | aviator
  // rim:   full | half | rimless          (frames only)
  // gender: men | women | unisex
  // PHOTOS (optional) — one set per colour. Leave out until you have them; drawings show instead.
  //   photos: {
  //     'Black':    { front: 'images/products/PZ1001/black-front.jpg', side: 'images/products/PZ1001/black-side.jpg', model3d: 'images/products/PZ1001/black.glb' },
  //     (optional) fit: a front picture with NO arms and a see-through background, used on the Try-on page
  //     'Tortoise': { front: 'images/products/PZ1001/tort-front.jpg',  side: 'images/products/PZ1001/tort-side.jpg',  model3d: 'images/products/PZ1001/tort.glb' }
  //   }
  // A colour without its own model3d uses the product's first model3d it can find.
  { id: 'PZ1001', type: 'frame', name: 'Frame 01', gender: 'unisex', shape: 'round',     rim: 'full',    material: 'acetate',  colours: ['Black', 'Tortoise'],       shops: ['shop1', 'shop2', 'shop3'], isNew: true,  photo: '',
    size: '48□21-145', fits: 'Small–medium face', price: '[FROM $XX]' },
  { id: 'PZ1002', type: 'frame', name: 'Frame 02', gender: 'men',    shape: 'square',    rim: 'full',    material: 'acetate',  colours: ['Black', 'Navy'],           shops: ['shop2', 'shop4'],          isNew: true,  photo: '',
    size: '52□18-145', fits: 'Medium face',      price: '[FROM $XX]' },
  { id: 'PZ1003', type: 'frame', name: 'Frame 03', gender: 'women',  shape: 'cat-eye',   rim: 'full',    material: 'acetate',  colours: ['Tortoise', 'Rose'],        shops: ['shop1', 'shop5'],          isNew: false, photo: '',
    size: '51□17-140', fits: 'Medium face',      price: '[FROM $XX]' },
  { id: 'PZ1004', type: 'frame', name: 'Frame 04', gender: 'unisex', shape: 'round',     rim: 'full',    material: 'titanium', colours: ['Gold', 'Silver'],          shops: ['shop1', 'shop2', 'shop3', 'shop4'], isNew: false, photo: '',
    size: '49□20-145', fits: 'Small–medium face', price: '[FROM $XX]' },
  { id: 'PZ1005', type: 'frame', name: 'Frame 05', gender: 'men',    shape: 'rectangle', rim: 'half',    material: 'metal',    colours: ['Black', 'Silver'],         shops: ['shop3'],                   isNew: false, photo: '',
    size: '54□17-145', fits: 'Medium–large face', price: '[FROM $XX]' },
  { id: 'PZ1006', type: 'frame', name: 'Frame 06', gender: 'women',  shape: 'round',     rim: 'rimless', material: 'titanium', colours: ['Gold', 'Rose'],            shops: ['shop2', 'shop5'],          isNew: true,  photo: '',
    size: '50□19-140', fits: 'Small–medium face', price: '[FROM $XX]' },
  { id: 'PZ1007', type: 'frame', name: 'Frame 07', gender: 'unisex', shape: 'square',    rim: 'full',    material: 'acetate',  colours: ['Crystal Grey', 'Black'],   shops: ['shop1', 'shop4', 'shop5'], isNew: false, photo: '',
    size: '50□20-145', fits: 'Medium face',      price: '[FROM $XX]' },
  { id: 'PZ1008', type: 'frame', name: 'Frame 08', gender: 'men',    shape: 'aviator',   rim: 'full',    material: 'metal',    colours: ['Gold', 'Black'],           shops: ['shop2'],                   isNew: false, photo: '',
    size: '56□15-145', fits: 'Large face',       price: '[FROM $XX]' },

  // ---------- KNANI KN6085 — REAL FRAME (3D model from Meshy, front & side pictures rendered from it) ----------
  // fit: the size in mm used by the Try-on / fit check (lens, bridge, temple).
  { id: 'KN6085', type: 'frame', name: 'KNANI KN6085', gender: 'unisex', shape: 'round', rim: 'full', material: 'acetate', colours: ['Tortoise'], shops: ['shop1', 'shop2'], isNew: true, photo: '',
    size: '52□17-145', fits: 'Small–medium face', price: '[FROM $XX]', fit: { lens: 52, bridge: 17, temple: 145 }, hinge: [0.439, 0.312],
    photos: { 'Tortoise': { front: 'images/products/KN6085/tortoise-front.png', side: 'images/products/KN6085/tortoise-side.png', fit: 'images/products/KN6085/tortoise-fit.png', model3d: 'images/products/KN6085/tortoise.glb' } } },
  // ---------- KNANI KN6082 — REAL FRAME (3D model) ----------
  // [SIZE] and shops are placeholders — fill in the real size (e.g. 52□18-145) and the shops that carry it.
  // hinge: where the try-on arms start on the -fit picture (fraction of picture width / height from the centre).
  { id: 'KN6082', type: 'frame', name: 'KNANI KN6082', gender: 'unisex', shape: 'square', rim: 'full', material: 'acetate', colours: ['Black'], shops: ['shop1', 'shop2'], isNew: true, photo: '',
    size: '[SIZE]', fits: '[FITS]', price: '[FROM $XX]', hinge: [0.430, 0.178],
    photos: { 'Black': { front: 'images/products/KN6082/black-front.png', side: 'images/products/KN6082/black-side.png', fit: 'images/products/KN6082/black-fit.png', model3d: 'images/products/KN6082/black.glb' } } },
  // ---------- RESTING — REAL FRAME (3D model; name and code are placeholders) ----------
  { id: 'RESTING', type: 'frame', name: '[NAME]', gender: 'unisex', shape: 'rectangle', rim: 'half', material: 'metal', colours: ['Black'], shops: ['shop1', 'shop2'], isNew: true, photo: '',
    size: '[SIZE]', fits: '[FITS]', price: '[FROM $XX]', hinge: [0.430, 0.346],
    photos: { 'Black': { front: 'images/products/RESTING/black-front.png', side: 'images/products/RESTING/black-side.png', fit: 'images/products/RESTING/black-fit.png', model3d: 'images/products/RESTING/black.glb' } } },
  // ---------- KNANI crystal clear — REAL FRAME (3D model; code is a placeholder) ----------
  { id: 'KNCRYSTAL', type: 'frame', name: 'KNANI [CODE]', gender: 'unisex', shape: 'rectangle', rim: 'full', material: 'acetate', colours: ['Crystal Grey'], shops: ['shop1', 'shop2'], isNew: true, photo: '',
    size: '[SIZE]', fits: '[FITS]', price: '[FROM $XX]', hinge: [0.430, 0.321],
    photos: { 'Crystal Grey': { front: 'images/products/KNCRYSTAL/crystal-grey-front.png', side: 'images/products/KNCRYSTAL/crystal-grey-side.png', fit: 'images/products/KNCRYSTAL/crystal-grey-fit.png', model3d: 'images/products/KNCRYSTAL/crystal-grey.glb' } } },
  // ---------- "Rose Tinted Clarity" — REAL FRAME (3D model; name and code are placeholders) ----------
  { id: 'ROSE', type: 'frame', name: '[NAME]', gender: 'unisex', shape: 'square', rim: 'full', material: 'acetate', colours: ['Brown'], shops: ['shop1', 'shop2'], isNew: true, photo: '',
    size: '[SIZE]', fits: '[FITS]', price: '[FROM $XX]', hinge: [0.430, 0.312],
    photos: { 'Brown': { front: 'images/products/ROSE/brown-front.png', side: 'images/products/ROSE/brown-side.png', fit: 'images/products/ROSE/brown-fit.png', model3d: 'images/products/ROSE/brown.glb' } } },
  // ---------- SUNGLASSES (type: 'sunglasses') ----------
  // polarised: true | false
  { id: 'PZ2001', type: 'sunglasses', name: 'Sun 01', gender: 'unisex', shape: 'round',     polarised: true,  material: 'acetate',  colours: ['Black', 'Tortoise'],  shops: ['shop1', 'shop2'],          isNew: true,  photo: '',
    size: '50□21-145', fits: 'Medium face', price: '[FROM $XX]' },
  { id: 'PZ2002', type: 'sunglasses', name: 'Sun 02', gender: 'men',    shape: 'aviator',   polarised: true,  material: 'metal',    colours: ['Gold', 'Silver'],     shops: ['shop2', 'shop3', 'shop4'], isNew: true,  photo: '',
    size: '58□14-140', fits: 'Large face',  price: '[FROM $XX]' },
  { id: 'PZ2003', type: 'sunglasses', name: 'Sun 03', gender: 'women',  shape: 'cat-eye',   polarised: false, material: 'acetate',  colours: ['Black', 'Rose'],      shops: ['shop1', 'shop5'],          isNew: false, photo: '',
    size: '53□18-140', fits: 'Medium face', price: '[FROM $XX]' },
  { id: 'PZ2004', type: 'sunglasses', name: 'Sun 04', gender: 'unisex', shape: 'square',    polarised: true,  material: 'acetate',  colours: ['Black', 'Navy'],      shops: ['shop3', 'shop4'],          isNew: false, photo: '',
    size: '54□19-145', fits: 'Medium–large face', price: '[FROM $XX]' },
  { id: 'PZ2005', type: 'sunglasses', name: 'Sun 05', gender: 'women',  shape: 'round',     polarised: false, material: 'metal',    colours: ['Gold', 'Rose'],       shops: ['shop2'],                   isNew: false, photo: '',
    size: '51□20-140', fits: 'Small–medium face', price: '[FROM $XX]' },
  { id: 'PZ2006', type: 'sunglasses', name: 'Sun 06', gender: 'men',    shape: 'rectangle', polarised: true,  material: 'acetate',  colours: ['Black', 'Tortoise'],  shops: ['shop1', 'shop3', 'shop5'], isNew: false, photo: '',
    size: '56□17-145', fits: 'Large face',  price: '[FROM $XX]' }
];
