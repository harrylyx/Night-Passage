'use strict';
const fs=require('node:fs'),path=require('node:path');
const dir=process.argv[2]||path.join(__dirname,'design');
const data={};
// These four tables are internal, with comma-free names and numeric fields.
for(const name of ['voyages','stages','gear','purchases']){
 const [head,...rows]=fs.readFileSync(path.join(dir,name+'.csv'),'utf8').trim().split('\n').map(r=>r.split(','));
 if(rows.some(row=>row.length!==head.length))throw Error('Column mismatch in '+name);
 data[name]=rows;
}
const html=fs.readFileSync(path.join(__dirname,'design-report.html'),'utf8');
fs.writeFileSync(path.join(dir,'index.html'),html.replace('/*RESULTS*/',()=>JSON.stringify(data)));
