import type {LiveApi} from './api.mjs';
import type {LiveDocument} from './documents.mjs';
import type {MemberModel} from '../MembershipExperience';
import type {Recap} from '../gallery/CodropsFrame';
type Action=(name:string)=>void|Promise<void>;
type Report=(error:Error)=>void;
export function mountPortal(host:HTMLElement,api:LiveApi,adapters?:{
intakeLocked?:boolean;
publicContact?:string;
decorate?:(view:HTMLElement,page:string,options:{reduced:boolean})=>void|(()=>void);
qr?:(canvas:HTMLCanvasElement,text:string,branded?:boolean)=>Promise<void>;
document?:(data:LiveDocument,format?:string)=>Promise<void>;
events?:(host:HTMLElement,events:UpcomingEvent[],action:Action,report:Report)=>()=>void;
membership?:(host:HTMLElement,member:MemberModel,action:Action,report:Report)=>()=>void;
gallery?:(host:HTMLElement,recap:Recap)=>()=>void;
}):void;
