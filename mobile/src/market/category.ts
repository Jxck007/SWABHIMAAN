export const produceCategories=['All','Fruits','Vegetables','Grains','Spices','Pulses','Other'] as const;
export type ProduceCategory=typeof produceCategories[number];
/** The catalogue's four groups are always offered; Spices and Other appear only when a lot has them. */
const coreCategories:readonly ProduceCategory[]=['All','Fruits','Vegetables','Grains','Pulses'];
export function normalizeProduceCategory(raw:string):Exclude<ProduceCategory,'All'> {
 const value=raw.trim().toLowerCase();
 if(value==='fruit'||value==='fruits')return 'Fruits';
 if(value==='vegetable'||value==='vegetables')return 'Vegetables';
 if(value==='grain'||value==='grains')return 'Grains';
 if(value==='spice'||value==='spices')return 'Spices';
 if(value==='pulse'||value==='pulses')return 'Pulses';
 return 'Other';
}
export function availableProduceCategories(lots:{category:Exclude<ProduceCategory,'All'>}[]):ProduceCategory[]{
 const found=new Set<ProduceCategory>(lots.map(lot=>lot.category));
 return produceCategories.filter(category=>coreCategories.includes(category)||found.has(category));
}
