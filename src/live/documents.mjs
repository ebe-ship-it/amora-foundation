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
function ticketArtwork(g,data,qr,logo){
  const ink="#142f26",paper="#fbf4e5",gold="#f4d990",soft="#d7e5da",mono="ui-monospace,monospace",serif="Georgia,serif";
  const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const type=(v,x,y,w,s,c,b="normal",f="system-ui")=>{g.fillStyle=c;fit(g,v,x,y,w,s,b,f);};
  const line=(x,y,u,v,c,d=[])=>{g.strokeStyle=c;g.lineWidth=2;g.setLineDash(d);g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();g.setLineDash([]);};
  const dot=(x,y)=>{g.fillStyle=paper;g.beginPath();g.arc(x,y,20,0,Math.PI*2);g.fill();};
  const title=String(data.title||"AMORA event").trim();
  let size=84,lines=[];
  do{g.font="bold "+size+"px "+serif;lines=wrapCell(g,title,1010);if(lines.length<=2||size===32)break;size=Math.max(32,size-4);}while(true);
  if(lines.length>2){let end=lines.slice(1).join(" ");while(end&&g.measureText(end+"…").width>1010)end=end.slice(0,-1);lines=[lines[0],end.trimEnd()+"…"];}
  box(0,0,1600,760,paper);box(0,0,1118,760,ink);box(0,0,1118,10,gold);box(1118,0,482,10,"#cab084");
  border(g,31,31,1538,698,"#8e8b6b",1);line(1118,42,1118,718,"#8d7250",[5,9]);dot(1118,0);dot(1118,760);
  logo(68,52,68);type("AMORA FOUNDATION",154,79,895,26,"#fff","bold");type("YOUTH-LED COMMUNITY  /  EVENT ADMISSION",154,111,895,16,soft,"bold",mono);line(68,146,1048,146,"#547061");
  type(data.status==="sample"?"DESIGN SAMPLE / NOT VALID FOR ENTRY":data.status==="used"?"ALREADY ADMITTED / KEEP FOR YOUR RECORDS":"OFFICIAL EVENT PASS",68,193,980,19,gold,"bold",mono);
  lines.forEach((t,i)=>type(t,68,(lines.length===1?320:276)+i*Math.min(85,size+12),1010,size,"#fff","bold",serif));
  line(68,400,1048,400,"#547061");type("ATTENDEE",68,449,440,18,gold,"bold",mono);type("DATE & VENUE",573,449,475,18,gold,"bold",mono);
  type(data.name||"—",68,498,460,35,"#fff","bold");type(data.date||"Date to be announced",573,498,475,26,"#fff","bold");type(data.detail||"Check the event page for the venue.",573,535,475,22,soft);
  line(68,563,1048,563,"#547061");type(data.status==="sample"?"Fictional sample. Not for use at the entrance.":data.status==="used"?"This pass has already been used.":"Keep this pass private. Show the QR at the entrance.",68,607,980,25,soft);type("TICKET ID  "+String(data.serial||"—"),68,686,980,20,soft,"normal",mono);
  type("AMORA / ADMISSION",1165,98,380,19,ink,"bold",mono);type(data.status==="sample"?"Sample QR":"Scan at entry",1165,160,380,46,ink,"bold",serif);
  box(1163,187,394,394,"#fff");border(g,1163,187,394,394,"#c4a771",1);const smooth=g.imageSmoothingEnabled;g.imageSmoothingEnabled=false;g.drawImage(qr,1180,204);g.imageSmoothingEnabled=smooth;
  type("STAFF FALLBACK / PRIVATE CODE",1165,624,390,18,ink,"bold",mono);type(data.token,1165,661,390,17,ink,"normal",mono);
}

const ticketTemplatePath="/assets/amora-garden-ticket.webp";
async function loadTicketTemplate(){
  const image=new Image();
  image.src=ticketTemplatePath;
  try{await image.decode();return image;}catch{return null;}
}

// Code 39 is the printed ticket ID; the QR remains the admission credential.
function ticketBarcode(g,serial,x,y,w,h){
  const alphabet="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%";
  const words=[0x034,0x121,0x061,0x160,0x031,0x130,0x070,0x025,0x124,0x064,0x109,0x049,0x148,0x019,0x118,0x058,0x00d,0x10c,0x04c,0x01c,0x103,0x043,0x142,0x013,0x112,0x052,0x007,0x106,0x046,0x016,0x181,0x0c1,0x1c0,0x091,0x190,0x0d0,0x085,0x184,0x0c4,0x0a8,0x0a2,0x08a,0x02a];
  const value=String(serial||"").toUpperCase();
  if(!value||value.length>40||[...value].some(c=>!alphabet.includes(c)))return false;
  const patterns=[0x094,...[...value].map(c=>words[alphabet.indexOf(c)]),0x094];
  const unit=w/(patterns.length*13+19);
  let left=x+10*unit;
  g.fillStyle="#0b100b";
  for(const pattern of patterns){
    for(let p=0;p<9;p++){
      const stride=(pattern&(1<<(8-p))?2:1)*unit;
      if(p%2===0)g.fillRect(Math.round(left),y,Math.max(1,Math.round(left+stride)-Math.round(left)),h);
      left+=stride;
    }
    left+=unit;
  }
  return true;
}

function referenceTicket(g,data,qr,art){
  const cream="#fff6e6",green="#06180e",gold="#efcc79",serif="Georgia,serif",mono="ui-monospace,monospace";
  const sample=data.status==="sample", used=data.status==="used";
  const garden=/^(?:AMORA[’'sS]*\s+)?GARDEN\s+SOIR[ÉE]E(?:\s*[-–—:]\s*BLACK\s*(?:&|AND)\s*WHITE)?$/i.test(String(data.title||"").trim());
  g.save();
  g.drawImage(art,0,0,1774,887);
  const flat=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const type=(v,x,y,w,s,c,b="normal",f="system-ui")=>{g.fillStyle=c;fit(g,v,x,y,w,s,b,f);};
  function patch(x,y,w,h,start,end=start){
    const paint=g.createLinearGradient(x,y,x+w,y+h);
    paint.addColorStop(0,start);paint.addColorStop(1,end);
    flat(x,y,w,h,paint);
  }
  function feather(x,y,w,h,a,b){
    const mask=document.createElement("canvas");mask.width=w;mask.height=h;
    const m=mask.getContext("2d");
    const horizontal=m.createLinearGradient(0,0,w,0);
    horizontal.addColorStop(0,a+"00");horizontal.addColorStop(.04,a);
    horizontal.addColorStop(.95,b);horizontal.addColorStop(1,b+"00");
    m.fillStyle=horizontal;m.fillRect(0,0,w,h);
    const vert=m.createLinearGradient(0,0,0,h);vert.addColorStop(0,"transparent");vert.addColorStop(Math.min(.18,12/h),"black");vert.addColorStop(Math.max(.82,1-12/h),"black");vert.addColorStop(1,"transparent");
    m.globalCompositeOperation="destination-in";m.fillStyle=vert;m.fillRect(0,0,w,h);
    g.drawImage(mask,x,y);
  }
  if(!garden){
    feather(95,178,840,315,"#071910","#0a1c12");
    type("AMORA FOUNDATION",130,242,680,36,cream,"bold",serif);
    g.font="italic 83px "+serif;
    let lines=wrapCell(g,String(data.title||"AMORA event").trim(),750);
    if(lines.length>2)lines=[lines[0],lines.slice(1).join(" ")];
    lines.filter(Boolean).forEach((t,i)=>type(t,128,323+i*88,750,83,gold,"italic",serif));
    type("A CHARITY EVENT BY AMORA",132,466,740,19,cream,"bold",mono);
  }
  const dated=String(data.date||"").trim().match(/^(.*?)\s*(?:·|,|\bat\b)\s*(\d{1,2}:\d{2}.*)$/i);
  const dateValue=dated?.[1]||data.date||"To be announced";
  const rawTime=dated?.[2]||"";
  const timeValue=rawTime?rawTime+(rawTime.includes("EAT")?"":" EAT"):"See event details";
  // Replace only the data zones, preserving the frame, artwork, headings and icons.
  feather(197,573,239,49,"#091c10","#0a1c11");
  feather(545,573,220,49,"#0e2418","#10291d");
  feather(870,572,239,50,"#102619","#182c1c");
  feather(463,661,400,62,"#0b1f14","#0d2418");
  type(dateValue,208,606,222,30,cream,"bold",serif);
  type(timeValue,556,606,220,30,cream,"bold",serif);
  type(data.detail||"See event details",880,606,228,30,cream,"bold",serif);
  type(data.name||"—",472,705,685,35,cream,"bold");
  // Opaque paper ensures the artwork's example QR cannot show through.
  flat(1355,247,313,312,"#fffaf0");
  g.imageSmoothingEnabled=false;
  g.drawImage(qr,1355,247,312,312);
  g.imageSmoothingEnabled=true;
  const serial=String(data.serial||"").toUpperCase();
  const id=/^[A-F0-9-]{36}$/.test(serial)?serial.slice(-12):serial.slice(0,16)||"—";
  patch(1505,657,183,34,"#061c13","#081f15");
  type(id,1523,684,169,26,cream,"bold",mono);
  patch(1328,727,379,65,"#f5e9cf","#faf0d8");
  ticketBarcode(g,id,1330,731,374,53);
  type(data.token,1337,809,365,14,green,"bold",mono);
  if(sample||used){
    if(used){feather(117,754,663,58,"#091b12","#112a19");type("ALREADY ADMITTED / KEEP FOR YOUR RECORDS",137,792,615,22,gold,"bold",mono);}
    patch(1379,581,269,28,"#f6ead3","#f7ebd5");
    type(sample?"SAMPLE / NOT VALID":"ALREADY ADMITTED",1390,602,251,20,green,"bold",mono);
  }
  g.restore();
}

export async function renderTicket(canvas,data){
  if(data.kind!=="ticket"||!data.token)throw Error("This ticket has not been issued.");
  const art=await loadTicketTemplate();
  canvas.width=art?1774:1600;canvas.height=art?887:760;
  const qr=document.createElement("canvas");qr.width=qr.height=360;
  await qrCanvas(qr,data.token,!data.unbranded);
  const g=canvas.getContext("2d");
  if(art){referenceTicket(g,data,qr,art);return;}
  const mark=new Image();mark.src="/assets/amora-emblem.svg";try{await mark.decode();}catch{}
  ticketArtwork(g,data,qr,(x,y,size)=>{if(mark.complete&&mark.naturalWidth)g.drawImage(mark,x,y,size,size);});
}

export async function documentDownload(data,format="pdf") {
  if(!["member","receipt","ticket","certificate"].includes(data.kind)||!data.token||!["pdf","png"].includes(format))throw Error("Document has not been issued.");
  const c=document.createElement("canvas"),g=c.getContext("2d");
  if(data.kind==="ticket"){await renderTicket(c,data);}else{
  const landscape=data.kind==="certificate";
  c.width=landscape?1600:1000;c.height=landscape?1100:1320;
  const mark=new Image();mark.src="/assets/amora-emblem.svg";try{await mark.decode();}catch{}
  const logo=(x,y,size)=>{if(mark.complete&&mark.naturalWidth)g.drawImage(mark,x,y,size,size);};
  const link=new URL(location.origin+"/verify");link.searchParams.set("verify",data.kind);link.searchParams.set("token",data.token);
  const qr=document.createElement("canvas");qr.width=qr.height=data.kind==="certificate"?240:460;
  await qrCanvas(qr,link.href,!data.unbranded);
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
  }
  const blob=format==="png"?await new Promise(resolve=>c.toBlob(resolve,"image/png")):pdfBlob(c);
  if(!blob)throw Error("Document export failed.");
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="amora-"+data.kind+"-"+String(data.serial).replace(/[^a-z0-9-]/gi,"")+"."+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}

// Finance PDFs are generated locally from the records already authorized for the viewer.
function wrapCell(context, value, width) {
  const lines = [];
  for (const paragraph of String(value ?? "").split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (context.measureText(next).width <= width) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const character of word) {
        if (line && context.measureText(line + character).width > width) {
          lines.push(line);
          line = "";
        }
        line += character;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function reportDownload(title, columns, records) {
  const width = 1600, height = 1130, margin = 72, tableWidth = width - 2 * margin;
  const tableTop = 242, headerHeight = 52, rowLimit = height - 98;
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d");
  const sumWeights = columns.reduce((sum, [,weight]) => sum + weight, 0);
  const widths = columns.map(([,weight]) => tableWidth * weight / sumWeights);
  const lineHeight = 26;
  const font = index => (index === 0 ? "bold" : "normal") + " 21px system-ui";
  const pages = [[]];
  let rowTop = tableTop + headerHeight;
  for (const record of records) {
    const cells = columns.map((_, index) => {
      context.font = font(index);
      return wrapCell(context, record[index], widths[index] - 24);
    });
    const rowHeight = Math.max(50, Math.max(...cells.map(cell=>cell.length)) * lineHeight + 20);
    if (rowTop + rowHeight > rowLimit && pages.at(-1).length) {
      pages.push([]);
      rowTop = tableTop + headerHeight;
    }
    pages.at(-1).push({ cells, height: rowHeight });
    rowTop += rowHeight;
  }

  const mark = new Image();
  mark.src = "/assets/amora-emblem.svg";
  try { await mark.decode(); } catch { /* The report remains legible without the mark. */ }
  const today = new Intl.DateTimeFormat("en-GB", {dateStyle:"medium",timeZone:"Africa/Dar_es_Salaam"}).format(new Date());
  const encoder = new TextEncoder(), parts = [], offsets = [0];
  let length = 0;
  function add(value) {
    const bytes = typeof value === "string" ? encoder.encode(value) : value;
    parts.push(bytes);
    length += bytes.length;
  }
  function object(id, body, bytes) {
    offsets[id] = length;
    add(id + " 0 obj\n" + body);
    if (bytes) { add("\nstream\n"); add(bytes); add("\nendstream"); }
    add("\nendobj\n");
  }
  add("%PDF-1.4\n");
  object(1,"<< /Type /Catalog /Pages 2 0 R >>");
  object(2,"<< /Type /Pages /Kids ["+pages.map((_,i)=>(3+i*3)+" 0 R").join(" ")+"] /Count "+pages.length+" >>");

  for (const [page, rows] of pages.entries()) {
    context.fillStyle = "#fff";
    context.fillRect(0,0,width,height);
    context.fillStyle = "#22243c";
    context.fillRect(0,0,width,160);
    if(mark.naturalWidth)context.drawImage(mark,margin,34,68,68);
    context.fillStyle = "#fff";
    fit(context,"AMORA FOUNDATION",160,70,1300,24,"bold");
    fit(context,title,160,118,1350,37,"bold","Georgia");
    context.fillStyle = "#535663";
    fit(context,"Confidential · " + today,margin,209,1400,23);

    context.fillStyle = "#efeee7";
    context.fillRect(margin,tableTop,tableWidth,headerHeight);
    let x = margin;
    columns.forEach(([label],i)=>{
      context.fillStyle="#24253a";fit(context,label,x+12,tableTop+33,widths[i]-24,21,"bold");x+=widths[i];
    });
    let y = tableTop + headerHeight;
    rows.forEach((row,index)=>{
      x=margin;
      context.fillStyle=index%2?"#f8f6f0":"#fff";
      context.fillRect(margin,y,tableWidth,row.height);
      row.cells.forEach((cell,i)=>{
        context.font=font(i);
        context.fillStyle="#24253a";
        cell.forEach((line,j)=>context.fillText(line,x+12,y+28+j*lineHeight));
        x+=widths[i];
      });
      context.fillStyle="#dcd8cf";
      context.fillRect(margin,y+row.height-1,tableWidth,1);
      y+=row.height;
    });
    if(!rows.length)fit(context,"No records for this selection.",margin,360,tableWidth,24);
    context.fillStyle="#535663";
    fit(context,records.length+" records · Page "+(page+1)+" of "+pages.length,margin,1082,tableWidth,21);
    const jpeg = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .91));
    if (!jpeg) throw Error("The report page could not be prepared.");
    const bytes = new Uint8Array(await jpeg.arrayBuffer());
    const id = 3 + page * 3;
    const content = encoder.encode("q 842 0 0 595 0 0 cm /Im0 Do Q\n");
    object(id,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im0 "+(id+1)+" 0 R >> >> /Contents "+(id+2)+" 0 R >>");
    object(id+1,"<< /Type /XObject /Subtype /Image /Width "+width+" /Height "+height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+bytes.length+" >>",bytes);
    object(id+2,"<< /Length "+content.length+" >>",content);
  }

  const cross = length, count = 3 + pages.length * 3;
  add("xref\n0 "+count+"\n0000000000 65535 f \n"+offsets.slice(1).map(value=>String(value).padStart(10,"0")+" 00000 n \n").join("")+
    "trailer\n<< /Size "+count+" /Root 1 0 R >>\nstartxref\n"+cross+"\n%%EOF");
  const url = URL.createObjectURL(new Blob(parts,{type:"application/pdf"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "amora-"+title.toLowerCase().replace(/[^a-z0-9]+/g,"-").slice(0,120)+".pdf";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
