// Troca de versão do app instalado: quando compara, quando pode recarregar e quando espera. node talent/testes/atualiza.test.js
const assert=require('assert'),fs=require('fs'),path=require('path');
const {assinatura,pode,repetida}=require('../app/atualiza.js').puras;
const app=p=>fs.readFileSync(path.join(__dirname,'../app',p),'utf8');
const html=app('index.html'),v=assinatura(html);
assert(v.includes('app.js?v=')&&v.includes('app.css?v=')&&v.includes('titular.js?v='),'lê scripts e estilos');
assert.strictEqual(assinatura(html.replace(/\r?\n/g,' ')),v,'espaço em branco não conta como versão nova');
assert.notStrictEqual(assinatura(html.replace(/app\.js\?v=(\d+)/,(_,n)=>'app.js?v='+(+n+1))),v);
assert.strictEqual(assinatura('<h1>Página não encontrada</h1>'),'','página de erro não vira versão');
const livre={digitando:false,aberto:false,gravando:false,sujo:false,tocando:false,voltou:false,paradoHa:30000};
assert(pode(livre));assert(!pode({...livre,paradoHa:5000}),'em uso: espera');assert(pode({...livre,paradoHa:0,voltou:true}),'na chegada troca logo');
for(const k of ['digitando','aberto','gravando','sujo','tocando'])assert(!pode({...livre,voltou:true,[k]:true}),k+' segura a troca');
assert(repetida('1000|a b','a b',2000)&&!repetida('1000|a b','a c',2000)&&!repetida('1000|a b','a b',1000+11*60000)&&!repetida('','a',1));
// O casco guarda exatamente os arquivos que a página usa.
const casco=app('sw.js');for(const a of v.split(' '))assert(casco.includes("'"+a+"'"),'fora do casco: '+a);
console.log('ok: troca de versão (assinatura, espera segura, sem laço, casco completo)');
