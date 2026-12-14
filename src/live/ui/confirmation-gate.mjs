// The deletion prompt compares the full typed ID without trimming or case folding.
// Ordinary reason prompts still require nonblank text.
export function confirmationReasonValid(value,exactReason){
  const text=String(value??"");
  return exactReason===undefined?text.trim().length>0:text===exactReason;
}
