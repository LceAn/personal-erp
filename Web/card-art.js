// The account stores a preset ID or an image re-encoded by the picker.
// Do not accept external URLs or executable formats in imported ledgers.
export const faceNames = {ridge:'青峰',tide:'海潮',orbit:'星轨',silk:'鎏金',lotus:'花绽',city:'夜航'};
export const validPhoto = value => typeof value==='string' && value.length<=150000 && /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(value);
// Suggestions stay on the individual account. A card never inherits a design
// from another card in the same credit pool.
export const faceOptions = card => Array.isArray(card?.cardFaceOptions)
  ? card.cardFaceOptions.slice(0,6).filter(item=>typeof item?.key==='string' &&
    /^option-[a-z0-9-]{1,32}$/.test(item.key) && typeof item.name==='string' && validPhoto(item.image))
  : [];
export const faceOption = (card,value) => typeof value==='string' && value.startsWith('option-')
  ? faceOptions(card).find(item=>item.key===value) : undefined;
export const validFace = (value,card) => typeof value==='string' &&
  (!value || Object.hasOwn(faceNames,value) || validPhoto(value) || Boolean(faceOption(card,value)));
