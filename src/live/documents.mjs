// QR and PDF export from verified records only. PDF image encoder adapted from the original AMORA prototype.
function pdfBlob(c){const jpg=Uint8Array.from(atob(c.toDataURL('image/jpeg',.93).split(',')[1]),s=>s.charCodeAt(0)), enc=new TextEncoder(), parts=[],offsets=[0];let len=0;const add=s=>{let b=typeof s==='string'?enc.encode(s):s;parts.push(b);len+=b.length};add('%PDF-1.4\n');let w=595,h=Math.round(w*c.height/c.width);const content=`q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q\n`;let objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,null,`<< /Length ${content.length} >>\nstream\n${content}endstream`];objs.forEach((o,i)=>{offsets.push(len);add(`${i+1} 0 obj\n`);if(i===3){add(`<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);add(jpg);add('\nendstream')}else add(o);add('\nendobj\n')});let x=len;add('xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);return new Blob(parts,{type:'application/pdf'})}

export async function qrCanvas(canvas,text,branded=true) {
  const qr=new window.QRCode(-1,2);qr.addData(text);qr.make();
  const g=canvas.getContext("2d"),n=qr.getModuleCount(),unit=Math.floor(canvas.width/(n+8)),margin=Math.floor((canvas.width-n*unit)/2);
  if(unit<1)throw Error("QR code is too small.");
  g.fillStyle="#fff";g.fillRect(0,0,canvas.width,canvas.height);
  g.fillStyle="#10291c";
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))g.fillRect(margin+x*unit,margin+y*unit,unit,unit);
  if(!branded)return;
  const original=g.getImageData(0,0,canvas.width,canvas.height);
  try{
    const image=new Image();image.src="./assets/amora-emblem.svg";await image.decode();
    const w=Math.floor(n*unit*.13);
    g.fillStyle="#fff";g.fillRect(Math.floor((canvas.width-w-2*unit)/2),Math.floor((canvas.height-w-2*unit)/2),w+2*unit,w+2*unit);
    g.drawImage(image,Math.floor((canvas.width-w)/2),Math.floor((canvas.height-w)/2),w,w);
    if("BarcodeDetector" in window){
      const detector=new window.BarcodeDetector({formats:["qr_code"]});
      const results=await detector.detect(canvas);
      if(!results.some(result=>result.rawValue===text))g.putImageData(original,0,0);
    }
  }catch{g.putImageData(original,0,0);}
}
export async function documentDownload(data,format="pdf") {
  if(!["member","receipt","ticket","certificate"].includes(data.kind)||!data.token)throw Error("Document has not been issued.");
  const c=document.createElement("canvas");c.width=1000;c.height=1320;
  const g=c.getContext("2d");
  g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);
  g.fillStyle="#123b29";g.fillRect(0,0,1000,240);
  const mark=new Image();mark.src="./assets/amora-emblem.svg";try{await mark.decode();g.drawImage(mark,60,40,110,110);}catch{}
  g.fillStyle="#fff";g.font="bold 45px system-ui";g.fillText("AMORA FOUNDATION",190,98,750);
  g.font="20px system-ui";g.fillText("FOR THE YOUTH FOR FUTURE",193,140,750);
  g.font="bold 34px system-ui";g.fillText(({member:"MEMBERSHIP CARD",receipt:"CONTRIBUTION RECEIPT",ticket:"EVENT PASS",certificate:"CERTIFICATE OF RECOGNITION"})[data.kind],60,210,880);
  g.fillStyle="#17372a";g.font="bold 45px system-ui";g.fillText(data.title,60,320,880);
  g.font="32px system-ui";g.fillText(data.name,60,390,880);
  g.font="26px system-ui";g.fillText(data.date||"",60,450,880);
  if(data.amount!==undefined){g.fillStyle="#147a42";g.font="bold 58px system-ui";g.fillText(new Intl.NumberFormat("en-TZ").format(data.amount)+" TZS",60,535,880);}
  else if(data.detail){g.font="26px system-ui";g.fillText(data.detail,60,510,880);}
  g.fillStyle="#dce5de";g.fillRect(60,575,880,2);
  const qr=document.createElement("canvas");qr.width=qr.height=460;
  const link=new URL(location.origin+location.pathname);link.searchParams.set("verify",data.kind);link.searchParams.set("token",data.token);
  await qrCanvas(qr,data.kind==="ticket"?data.token:link.href,!data.unbranded);
  g.drawImage(qr,270,600);
  g.fillStyle="#17372a";g.font="25px system-ui";g.textAlign="center";g.fillText(data.kind==="ticket"?"Save this QR code for event admission.":"Scan to verify the document with AMORA.",500,1090,880);g.textAlign="left";
  g.font="21px system-ui";g.fillText("Document ID: "+data.serial,60,1190,880);
  g.fillStyle="#53695b";g.fillText("Validity is checked against the AMORA database.",60,1260,880);
  const blob=format==="png"?await new Promise(resolve=>c.toBlob(resolve,"image/png")):pdfBlob(c);
  if(!blob)throw Error("Document export failed.");
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="amora-"+data.kind+"-"+String(data.serial).replace(/[^a-z0-9-]/gi,"")+"."+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
