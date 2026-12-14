import assert from "node:assert/strict";
import {test} from "node:test";
import {money,tableRecords} from "../src/live/ui/ui.mjs";
test("whole TZS formatting preserves large integers",()=>{
 assert.equal(money(7500),"TZS 7,500");
 assert.equal(money(-5000n),"−TZS 5,000");
 assert.equal(money("9007199254740993"),"TZS 9,007,199,254,740,993");
 assert.equal(money(null),"TZS 0");
 assert.throws(()=>money(1.5));
});
test("filtering and sorting preserve loaded records",()=>{
 const rows=[{id:1,purpose:"Event",amount:"9007199254740993",status:"verified"},{id:2,purpose:"Gift",amount:"2",status:"pending"},{id:3,purpose:"Event",amount:"9007199254740992",status:"verified"}];
 const cols=[{key:"amount",type:"money",sort:true,value:r=>r.amount},{key:"purpose",value:r=>r.purpose},{key:"status",value:r=>r.status}];
 assert.deepEqual(tableRecords(rows,cols,"event",["purpose"],[{key:"status",value:"verified"}],{key:"amount",desc:false}).map(r=>r.id),[3,1]);
 assert.deepEqual(rows.map(r=>r.id),[1,2,3]);
});
