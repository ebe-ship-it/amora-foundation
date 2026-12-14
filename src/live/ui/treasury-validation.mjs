// Pure presentation gate; the server remains the authority for payment review.
export function approvalMissing({checked,time,amount,reference,date,waiting=false}){
 if(waiting)return "Wait for the member’s reply.";
 if(!checked)return "Tick the box to continue.";
 if(!time)return "Add the time from the M-Pesa message.";
 if(!/^\d{1,10}$/.test(String(amount))||Number(amount)<1||Number(amount)>1000000000)return "Enter the amount.";
 if(!String(reference||"").trim()||String(reference).trim().length>100)return "Enter the reference.";
 if(!date||!Number.isFinite(Date.parse(date+"T"+time+"+03:00")))return "Enter the transfer date.";
 return "";
}
