// Stored amounts are integer piastres. Exactly 5,000 EGP does not trigger the alert.
export const LOW_BALANCE_THRESHOLD=5000*100;
export const isLowBalance=(amount:number)=>Number.isFinite(amount)&&amount<LOW_BALANCE_THRESHOLD;
