export interface LiveApi {
  rpc(name:string,body?:Record<string,unknown>,authenticated?:boolean):Promise<any>;
  rows(table:string,query?:Record<string,string>,authenticated?:boolean):Promise<any[]>;
  insert(table:string,body:Record<string,unknown>):Promise<any[]>;
  patch(table:string,id:string,body:Record<string,unknown>):Promise<any[]>;
  login(id:string,password:string):Promise<any>;
  issueAccount(body:Record<string,unknown>):Promise<any>;
  changePassword(id:string,current:string,password:string):Promise<any>;
  changeId(id:string,next:string,current:string):Promise<any>;
  guestRequest(data:FormData):Promise<any>;
  submitProof(data:FormData):Promise<any>;
  signOut():Promise<void>;
  restore():Promise<any|null>;
  enroll():Promise<any>;
  mfaVerify(id:string,code:string):Promise<any>;
  upload(bucket:string,path:string,file:File):Promise<any>;
  signedUrl(bucket:string,path:string,authenticated?:boolean):Promise<string>;
  clearSession():void;
  remove(table:string,id:string):Promise<any>;
  removeObjects(bucket:string,paths:string[]):Promise<any>;
}
export const signOutKey: string;
export function makeApi(config?:{origin?:string},fetcher?:typeof fetch):LiveApi;
