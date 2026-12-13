export interface LiveDocument {kind:'member'|'receipt'|'ticket'|'certificate';title:string;name:string;serial:string;token:string;date:string;amount?:number;detail?:string}
export function qrCanvas(canvas:HTMLCanvasElement,text:string):void;
export function documentDownload(data:LiveDocument,format?:string):Promise<void>;
