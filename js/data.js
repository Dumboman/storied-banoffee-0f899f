// =========================================================
// PHILLIZ — ALL PRODUCTS AND SHOPS.
// This file is written by the admin page (admin.html). Edit there, not here.
// Updated 2026-12-20 12:47 UTC
// =========================================================

var SHOPS = [
  {"id":"shop1","name":"[SHOP NAME 1]","area":"east","address":"[ADDRESS]","hours":"[HOURS]","phone":"[PHONE]","whatsapp":"65XXXXXXXX","maps":"#"},
  {"id":"shop2","name":"[SHOP NAME 2]","area":"central","address":"[ADDRESS]","hours":"[HOURS]","phone":"[PHONE]","whatsapp":"65XXXXXXXX","maps":"#"},
  {"id":"shop3","name":"[SHOP NAME 3]","area":"north","address":"[ADDRESS]","hours":"[HOURS]","phone":"[PHONE]","whatsapp":"65XXXXXXXX","maps":"#"},
  {"id":"shop4","name":"[SHOP NAME 4]","area":"west","address":"[ADDRESS]","hours":"[HOURS]","phone":"[PHONE]","whatsapp":"65XXXXXXXX","maps":"#"},
  {"id":"shop5","name":"[SHOP NAME 5]","area":"east","address":"[ADDRESS]","hours":"[HOURS]","phone":"[PHONE]","whatsapp":"65XXXXXXXX","maps":"#"}
];

var COLOURS = {
  "Black": "#1A1A1A",
  "Tortoise": "#8A5A2B",
  "Crystal Grey": "#B8BEC6",
  "Gold": "#C9A64B",
  "Silver": "#A7ADB4",
  "Navy": "#1F3A68",
  "Rose": "#D9A3A0",
  "Brown": "#4A3426",
  "Grey": "#c7c7c7",
  "Dark Grey": "#575757",
  "Clear": "#ffffff"
};

var PRODUCTS = [
  {"id":"PZ1001","type":"frame","name":"Frame 01","gender":"unisex","shape":"round","rim":"full","material":"acetate","colours":["Black","Tortoise"],"shops":["shop1","shop2","shop3"],"isNew":true,"photo":"","size":"48□21-145","fits":"Small–medium face","price":"[FROM $XX]"},
  {"id":"PZ1002","type":"frame","name":"Frame 02","gender":"men","shape":"square","rim":"full","material":"acetate","colours":["Black","Navy"],"shops":["shop2","shop4"],"isNew":true,"photo":"","size":"52□18-145","fits":"Medium face","price":"[FROM $XX]"},
  {"id":"PZ1003","type":"frame","name":"Frame 03","gender":"women","shape":"cat-eye","rim":"full","material":"acetate","colours":["Tortoise","Rose"],"shops":["shop1","shop5"],"isNew":false,"photo":"","size":"51□17-140","fits":"Medium face","price":"[FROM $XX]"},
  {"id":"PZ1004","type":"frame","name":"Frame 04","gender":"unisex","shape":"round","rim":"full","material":"titanium","colours":["Gold","Silver"],"shops":["shop1","shop2","shop3","shop4"],"isNew":false,"photo":"","size":"49□20-145","fits":"Small–medium face","price":"[FROM $XX]"},
  {"id":"PZ1005","type":"frame","name":"Frame 05","gender":"men","shape":"rectangle","rim":"half","material":"metal","colours":["Black","Silver"],"shops":["shop3"],"isNew":false,"photo":"","size":"54□17-145","fits":"Medium–large face","price":"[FROM $XX]"},
  {"id":"M874","type":"frame","name":"Ellis","gender":"women","shape":"round","rim":"rimless","material":"titanium","colours":["Silver","Rose","Tortoise"],"shops":["shop2","shop5"],"isNew":true,"photo":"","size":"52□17-145","fits":"Small–medium face","price":"[FROM $XX]","fit":{"lens":52,"bridge":17,"temple":145},"hinge":[0.428,0.117],"photos":{"Silver":{"front":"images/products/M874/silver-front.png","side":"images/products/M874/silver-side.png","fit":"images/products/M874/silver-fit.png","model3d":"images/products/M874/silver.glb"},"Rose":{"front":"images/products/M874/rose-front.png","side":"images/products/M874/rose-side.png","fit":"images/products/M874/rose-fit.png","model3d":"images/products/M874/rose.glb"},"Tortoise":{"front":"images/products/M874/tortoise-front.png","side":"images/products/M874/tortoise-side.png","fit":"images/products/M874/tortoise-fit.png","model3d":"images/products/M874/tortoise.glb"}}},
  {"id":"M921","type":"frame","name":"Leo Half-Rim","gender":"unisex","shape":"rectangle","rim":"half","material":"acetate","colours":["Black"],"shops":["shop1","shop4","shop5"],"isNew":false,"photo":"","size":"55□18-148","fits":"Medium face","price":"[FROM $XX]","fit":{"lens":55,"bridge":18,"temple":148},"hinge":[0.427,0.299],"photos":{"Black":{"front":"images/products/M921/black-front.png","side":"images/products/M921/black-side.png","fit":"images/products/M921/black-fit.png","model3d":"images/products/M921/black.glb"}}},
  {"id":"M943","type":"frame","name":"Halo Rimless","gender":"men","shape":"aviator","rim":"full","material":"metal","colours":["Silver","Grey","Rose"],"shops":["shop2"],"isNew":false,"photo":"","size":"52□18-148","fits":"Large face","price":"[FROM $XX]","fit":{"lens":52,"bridge":18,"temple":148},"hinge":[0.427,0.12],"photos":{"Silver":{"front":"images/products/M943/silver-front.png","side":"images/products/M943/silver-side.png","fit":"images/products/M943/silver-fit.png","model3d":"images/products/M943/silver.glb"},"Grey":{"front":"images/products/M943/grey-front.png","side":"images/products/M943/grey-side.png","fit":"images/products/M943/grey-fit.png","model3d":"images/products/M943/grey.glb"},"Rose":{"front":"images/products/M943/rose-front.png","side":"images/products/M943/rose-side.png","fit":"images/products/M943/rose-fit.png","model3d":"images/products/M943/rose.glb"}}},
  {"id":"KN6085","type":"frame","name":"Oscar","gender":"unisex","shape":"round","rim":"full","material":"acetate","colours":["Tortoise"],"shops":["shop1","shop2"],"isNew":true,"photo":"","size":"52□17-145","fits":"Small–medium face","price":"[FROM $XX]","fit":{"lens":52,"bridge":17,"temple":145},"hinge":[0.428,0.287],"photos":{"Tortoise":{"front":"images/products/KN6085/tortoise-front.png","side":"images/products/KN6085/tortoise-side.png","fit":"images/products/KN6085/tortoise-fit.png","model3d":"images/products/KN6085/tortoise.glb"}}},
  {"id":"KN6082","type":"frame","name":"KNANI KN6082","gender":"unisex","shape":"square","rim":"full","material":"acetate","colours":["Black"],"shops":["shop1","shop2"],"isNew":true,"photo":"","size":"53□17-145","fits":"Small–medium face","price":"[FROM $XX]","hinge":[0.429,0.177],"photos":{"Black":{"front":"images/products/KN6082/black-front.png","side":"images/products/KN6082/black-side.png","fit":"images/products/KN6082/black-fit.png","model3d":"images/products/KN6082/black.glb"}},"fit":{"lens":53,"bridge":17,"temple":145}},
  {"id":"M872","type":"frame","name":"Clark Bowline","gender":"unisex","shape":"rectangle","rim":"half","material":"metal","colours":["Black","Gold","Dark Grey"],"shops":["shop1","shop2"],"isNew":true,"photo":"","size":"52□18-150","fits":"Small–medium face","price":"[FROM $XX]","hinge":[0.43,0.346],"photos":{"Black":{"front":"images/products/M872/black-front.png","side":"images/products/M872/black-side.png","fit":"images/products/M872/black-fit.png","model3d":"images/products/M872/black.glb"},"Gold":{"front":"images/products/M872/gold-front.png","side":"images/products/M872/gold-side.png","fit":"images/products/M872/gold-fit.png","model3d":"images/products/M872/gold.glb"},"Dark Grey":{"front":"images/products/M872/dark-grey-front.png","side":"images/products/M872/dark-grey-side.png","fit":"images/products/M872/dark-grey-fit.png","model3d":"images/products/M872/dark-grey.glb"}},"fit":{"lens":52,"bridge":18,"temple":150}},
  {"id":"KN6045","type":"frame","name":"FROST","gender":"unisex","shape":"rectangle","rim":"full","material":"acetate","colours":["Clear"],"shops":["shop1","shop2"],"isNew":true,"photo":"","size":"51□20-150","fits":"Medium face","price":"[FROM $XX]","hinge":[0.428,0.319],"photos":{"Clear":{"front":"images/products/KN6045/clear-front.png","side":"images/products/KN6045/clear-side.png","fit":"images/products/KN6045/clear-fit.png","model3d":"images/products/KN6045/clear.glb"}},"fit":{"lens":51,"bridge":20,"temple":150}},
  {"id":"M888","type":"frame","name":"Rosa","gender":"unisex","shape":"square","rim":"full","material":"acetate + metal","colours":["Rose"],"shops":["shop1","shop2"],"isNew":true,"photo":"","size":"50□18.5-145","fits":"Small–medium face","price":"[FROM $XX]","hinge":[0.428,0.297],"photos":{"Rose":{"front":"images/products/M888/rose-front.png","side":"images/products/M888/rose-side.png","fit":"images/products/M888/rose-fit.png","model3d":"images/products/M888/rose.glb"}},"fit":{"lens":50,"bridge":18.5,"temple":145}},
  {"id":"PZ2001","type":"sunglasses","name":"Sun 01","gender":"unisex","shape":"round","polarised":true,"material":"acetate","colours":["Black","Tortoise"],"shops":["shop1","shop2"],"isNew":true,"photo":"","size":"50□21-145","fits":"Medium face","price":"[FROM $XX]"},
  {"id":"PZ2002","type":"sunglasses","name":"Sun 02","gender":"men","shape":"aviator","polarised":true,"material":"metal","colours":["Gold","Silver"],"shops":["shop2","shop3","shop4"],"isNew":true,"photo":"","size":"58□14-140","fits":"Large face","price":"[FROM $XX]"},
  {"id":"PZ2003","type":"sunglasses","name":"Sun 03","gender":"women","shape":"cat-eye","polarised":false,"material":"acetate","colours":["Black","Rose"],"shops":["shop1","shop5"],"isNew":false,"photo":"","size":"53□18-140","fits":"Medium face","price":"[FROM $XX]"},
  {"id":"PZ2004","type":"sunglasses","name":"Sun 04","gender":"unisex","shape":"square","polarised":true,"material":"acetate","colours":["Black","Navy"],"shops":["shop3","shop4"],"isNew":false,"photo":"","size":"54□19-145","fits":"Medium–large face","price":"[FROM $XX]"},
  {"id":"PZ2005","type":"sunglasses","name":"Sun 05","gender":"women","shape":"round","polarised":false,"material":"metal","colours":["Gold","Rose"],"shops":["shop2"],"isNew":false,"photo":"","size":"51□20-140","fits":"Small–medium face","price":"[FROM $XX]"},
  {"id":"PZ2006","type":"sunglasses","name":"Sun 06","gender":"men","shape":"rectangle","polarised":true,"material":"acetate","colours":["Black","Tortoise"],"shops":["shop1","shop3","shop5"],"isNew":false,"photo":"","size":"56□17-145","fits":"Large face","price":"[FROM $XX]"}
];
