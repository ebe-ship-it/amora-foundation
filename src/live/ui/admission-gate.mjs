// A check result authorizes only one explicit admission attempt for that same ticket/event.
// The server still enforces assignment, payment validity and one-time admission.
export function createAdmissionGate(){
  let generation=0,eligible=false,consumed=false;
  const clear=()=>{generation++;eligible=false;consumed=false;};
  const begin=()=>{clear();return generation;};
  const current=id=>id===generation;
  const accept=(id,state)=>{if(!current(id)||consumed)return false;eligible=state==="eligible";return true;};
  const take=id=>{if(!current(id)||!eligible||consumed)return false;consumed=true;eligible=false;return true;};
  return {clear,begin,current,accept,take};
}
