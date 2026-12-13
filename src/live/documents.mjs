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
    const image=new Image();image.src="/assets/amora-emblem.svg";await image.decode();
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
// Recognition and event-pass layouts use issued database records only.
function fit(g,text,x,y,width,size=36,weight="normal",family="system-ui"){
  g.font=weight+" "+size+"px "+family;
  g.fillText(String(text||""),x,y,width);
}
function border(g,x,y,w,h,color,width=2){g.strokeStyle=color;g.lineWidth=width;g.strokeRect(x,y,w,h);}
export async function documentDownload(data,format="pdf") {
  if(!["member","receipt","ticket","certificate"].includes(data.kind)||!data.token||!["pdf","png"].includes(format))throw Error("Document has not been issued.");
  const c=document.createElement("canvas"),g=c.getContext("2d");
  const landscape=["certificate","ticket"].includes(data.kind);
  c.width=landscape?1600:1000;c.height=data.kind==="certificate"?1100:data.kind==="ticket"?760:1320;
  const mark=new Image();mark.src="/assets/amora-emblem.svg";try{await mark.decode();}catch{}
  const logo=(x,y,size)=>{if(mark.complete&&mark.naturalWidth)g.drawImage(mark,x,y,size,size);};
  const link=new URL(location.origin+"/verify");link.searchParams.set("verify",data.kind);link.searchParams.set("token",data.token);
  const qr=document.createElement("canvas");qr.width=qr.height=data.kind==="certificate"?240:data.kind==="ticket"?360:460;
  await qrCanvas(qr,data.kind==="ticket"?data.token:link.href,!data.unbranded);
  g.fillStyle="#f8faf5";g.fillRect(0,0,c.width,c.height);
  if(data.kind==="certificate"){
    border(g,32,32,1536,1036,"#193d2d",10);border(g,52,52,1496,996,"#aa8b43",2);
    g.fillStyle="#193d2d";g.fillRect(75,75,1450,13);g.fillRect(75,1012,1450,13);
    logo(748,108,104);g.textAlign="center";g.fillStyle="#183d2d";fit(g,"AMORA FOUNDATION",800,260,1200,32,"bold");
    g.fillStyle="#8a733c";fit(g,"R E C O G N I T I O N",800,315,1000,23,"bold");
    g.fillStyle="#193d2d";fit(g,"Certificate of Recognition",800,395,1350,64,"normal","Georgia, serif");
    g.fillStyle="#607165";fit(g,"Presented to",800,455,1200,24);
    g.fillStyle="#193d2d";fit(g,data.name,800,545,1320,66,"bold","Georgia, serif");
    g.fillStyle="#aa8b43";g.fillRect(300,570,1000,2);
    g.fillStyle="#284638";fit(g,data.title,800,635,1300,39,"bold");
    fit(g,data.date||"",800,680,1200,24);g.textAlign="left";
    g.fillStyle="#193d2d";fit(g,data.detail||"AMORA Foundation",150,830,900,30,"bold");g.fillStyle="#607165";fit(g,"Authorized recognition",150,870,900,22);
    g.drawImage(qr,1240,735);g.fillStyle="#607165";fit(g,"Scan to verify",1240,1000,240,19);
    fit(g,"Document ID: "+data.serial,150,940,1010,20);fit(g,"Verification token: "+data.token,150,972,1010,19);
  }else if(data.kind==="ticket"){
    g.fillStyle="#153c2b";g.fillRect(0,0,1120,760);g.fillStyle="#e5b74c";g.fillRect(0,0,1120,12);logo(55,45,80);
    g.fillStyle="#fff";fit(g,"AMORA FOUNDATION",155,93,900,33,"bold");g.fillStyle="#c7ddca";fit(g,"E V E N T   A D M I S S I O N",55,185,1000,25,"bold");
    g.fillStyle="#fff";fit(g,data.title,55,295,1000,70,"bold","Georgia, serif");fit(g,data.name,55,380,1000,38,"bold");
    g.fillStyle="#c7ddca";fit(g,data.date||"",55,440,1000,30);fit(g,data.detail||"",55,490,1000,26);
    g.strokeStyle="#aec9b3";g.setLineDash([9,9]);g.beginPath();g.moveTo(55,530);g.lineTo(1065,530);g.stroke();g.setLineDash([]);
    g.fillStyle="#fff";fit(g,"Download and keep this QR code.",55,590,1000,28,"bold");fit(g,"You’ll need it at the entrance. Keep it private.",55,635,1000,25);
    g.fillStyle="#c7ddca";fit(g,"Ticket ID: "+data.serial,55,705,1000,19);
    g.strokeStyle="#9ba99d";g.setLineDash([12,10]);g.beginPath();g.moveTo(1120,20);g.lineTo(1120,740);g.stroke();g.setLineDash([]);
    g.drawImage(qr,1180,155);g.fillStyle="#153c2b";g.textAlign="center";fit(g,"SCAN AT ENTRY",1360,560,370,24,"bold");g.textAlign="left";
    for(let x=1180;x<1540;x+=10){g.fillStyle="#153c2b";g.fillRect(x,620,(x%30===10?6:3),65);}
  }else{
    g.fillStyle="#123b29";g.fillRect(0,0,1000,240);logo(60,40,110);
    g.fillStyle="#fff";fit(g,"AMORA FOUNDATION",190,98,750,45,"bold");fit(g,"FOR THE YOUTH FOR FUTURE",193,140,750,20);
    fit(g,data.kind==="member"?"MEMBERSHIP CARD":"CONTRIBUTION RECEIPT",60,210,880,34,"bold");
    g.fillStyle="#17372a";fit(g,data.title,60,320,880,45,"bold");fit(g,data.name,60,390,880,32);fit(g,data.date||"",60,450,880,26);
    if(data.amount!==undefined){g.fillStyle="#147a42";fit(g,new Intl.NumberFormat("en-TZ").format(data.amount)+" TZS",60,535,880,58,"bold");}
    else if(data.detail)fit(g,data.detail,60,510,880,26);
    g.fillStyle="#dce5de";g.fillRect(60,575,880,2);g.drawImage(qr,270,600);
    g.fillStyle="#17372a";g.textAlign="center";fit(g,"Scan to verify this document with AMORA.",500,1090,880,25);g.textAlign="left";
    fit(g,"Document ID: "+data.serial,60,1165,880,21);fit(g,"Verification token: "+data.token,60,1205,880,20);g.fillStyle="#53695b";fit(g,"Validity is checked against the AMORA database.",60,1260,880,21);
  }
  const blob=format==="png"?await new Promise(resolve=>c.toBlob(resolve,"image/png")):pdfBlob(c);
  if(!blob)throw Error("Document export failed.");
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="amora-"+data.kind+"-"+String(data.serial).replace(/[^a-z0-9-]/gi,"")+"."+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
