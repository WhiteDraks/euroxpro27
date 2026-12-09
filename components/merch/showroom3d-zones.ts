// Which camera corner of the 3D merch store each product sits in
// (0 = whole store, 1 = rail, 2 = shelves, 3 = bags & plinth). Kept
// apart from showroom3d.ts so the page can use it without loading three.js.
export const PRODUCT_ZONE: Record<string, number> = {
  "hoodie-navy": 1,
  "tshirt-white": 1,
  "cap-navy": 2,
  notebook: 2,
  "pin-set": 2,
  "sticker-pack": 2,
  "tote-bag": 3,
  keychain: 3,
};
