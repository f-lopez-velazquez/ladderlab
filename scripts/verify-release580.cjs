// Read-only post-deployment verification. Private projects must remain absent.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const roots=[
  ['https://study-do.web.app/','public'],
  ['https://zolvek.com.mx/productos/codego-industrial/app/','../zolvek-mx/stitch/site/productos/codego-industrial/app'],
];
const files=['index.html','sw.js','pwa.js','tokens.css','skin.css','plant-art.css','engineering.css','polish.css',
  'icons.js','plant-motion.js','assets/fonts/manrope-latin.woff2','assets/fonts/plex-mono-latin-400.woff2','assets/fonts/plex-mono-latin-500.woff2',
  'component-help.js','machines.css','main.js','workbench.css','plant-art.js','plant-engine.js','plant-editor.js','practice-plant.js','workbench.js',
  'practicas/index.html','practicas/curso.css','practicas/portal.js',
  'assets/components/crate-560.webp','assets/components/pulley-560.webp',
  'practicas/Cuaderno_12_practicas_CodeGO_Industrial.pdf','practicas/Materiales_12_practicas.zip',
  ...Array.from({length:12},(_,i)=>`practicas/P${String(i+1).padStart(2,'0')}-demo.json`),
  ...['gato','simon','targets','reflex','race','memory','vault','horses','reactor'].map(k=>`practicas/arcade-${k}-demo.json`)];
(async()=>{
  for(const [base,root]of roots){
    for(const file of files){
      const r=await fetch(new URL(file,base));assert.equal(r.status,200,base+file);
      assert.ok(Buffer.from(await r.arrayBuffer()).equals(fs.readFileSync(path.join(root,file))),`stale resource: ${base+file}`);
    }
    for(const file of ['private/carrera-cuatro-caballos.ladder','private/cruce-cuatro-semaforos.ladder']){
      const r=await fetch(new URL(file,base));assert.equal(r.status,404,`private resource exposed: ${base+file}`);
    }
    console.log(JSON.stringify({base,matchingFiles:files.length,version:'5.8.0',privateProjects:404}));
  }
  const home=await fetch('https://zolvek.com.mx/');assert.equal(home.status,200);
  console.log('Zolvek home: HTTP 200');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
