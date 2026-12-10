/* package.json is the release source; run before checks and exports. */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),{version}=require('../package.json');
function write(file,change){const name=path.join(root,file),source=fs.readFileSync(name,'utf8'),next=change(source);if(source!==next)fs.writeFileSync(name,next);}
write('public/index.html',s=>s.replace(/\s*<meta name="codego-release" content="[^"]*"\s*\/>/g,'').replace('<meta charset="UTF-8" />',`<meta charset="UTF-8" />\n    <meta name="codego-release" content="${version}" />`).replace(/<span class="app-version"[^>]*>[^<]*<\/span>/,`<span class="app-version" aria-label="Versión ${version}">Versión ${version}</span>`).replace(/ACTUALIZACIÓN \d+\.\d+\.\d+/g,'ACTUALIZACIÓN '+version));
function walk(dir){for(const item of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){if(item.isSymbolicLink()||item.name==='vendor'||item.name==='downloads')continue;const file=dir+'/'+item.name;if(item.isDirectory())walk(file);else if(/\.(js|css|html)$/.test(item.name))write(file,s=>s.replace(/\?v=\d+\.\d+\.\d+/g,'?v='+version));}}
walk('public');
write('public/sw.js',s=>s.replace(/const CACHE = "ladderlab-[^"]+"/,`const CACHE = "ladderlab-${version}"`));
for(const [file,name]of [['public/identity-ui.js','APP'],['public/incident-report-model.js','APP_VERSION']])write(file,s=>s.replace(new RegExp('const '+name+' = "[^"]+"'),`const ${name} = "${version}"`));
console.log('Versión pública sincronizada: '+version);
