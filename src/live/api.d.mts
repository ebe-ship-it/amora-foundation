export interface LiveApi {
  rpc(name:string,body?:Record<string,unknown>,authenticated?:boolean):Promise<any>;
  rows(table:string,query?:Record<string,string>,authenticated?:boolean):Promise<any[]>;
  insert(table:string,body:Record<string,unknown>):Promise<any[]>;
  patch(table:string,id:string,body:Record<string,unknown>):Promise<any[]>;
  login(email:string,password:string):Promise<any>;
  sendCode(email:string,createUser:boolean):Promise<any>;
  verifyCode(email:string,code:string):Promise<any>;
  signOut():Promise<void>;
  enroll():Promise<any>;
  mfaVerify(id:string,code:string):Promise<any>;
  upload(bucket:string,path:string,file:File):Promise<any>;
  signedUrl(bucket:string,path:string,authenticated?:boolean):Promise<string>;
  clearSession():void;
}
export function makeApi(config:{url?:string;key?:string},fetcher?:typeof fetch):LiveApi;
