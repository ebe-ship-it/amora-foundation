export interface LiveDocument {kind:'member'|'receipt'|'ticket'|'certificate';title:string;name:string;serial:string;token:string;date:string;amount?:number;detail?:string;unbranded?:boolean}
export function qrCanvas(canvas:HTMLCanvasElement,text:string,branded?:boolean):Promise<void>;
export function documentDownload(data:LiveDocument,format?:string):Promise<void>;
