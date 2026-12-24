// Regras de tela dos convites. node talent/testes/cuidar-logica.test.js
const assert=require('assert'),L=require('../app/cuidar-logica.js');
const c='a1'.repeat(32),agora=Date.parse('2026-12-23T15:00:00Z');
assert.strictEqual(L.codigoDe('#convite='+c),c);assert.strictEqual(L.codigoDe('#'+c),c);
for(const ruim of ['','#','#convite=','#convite='+c+'0','#convite='+c.slice(1),'#convite='+c.toUpperCase(),'#perfil','#convite=<script>',null,'#x&convite='+c])assert.strictEqual(L.codigoDe(ruim),'',String(ruim));
assert.strictEqual(L.linkDe(c,'https://dassh.com.br/talent/app/?view=app#perfil'),'https://dassh.com.br/talent/convite/#'+c);
assert.strictEqual(L.iniciais('Ana Prado'),'AP');assert.strictEqual(L.iniciais('Élida'),'ÉL');assert.strictEqual(L.iniciais(' ana  de souza lima '),'AL');assert.strictEqual(L.iniciais(''),'?');assert.strictEqual(L.primeiro(' Bruno Reis'),'Bruno');
assert.strictEqual(L.quando('2026-12-23T14:10:00Z',agora),'hoje, 11:10');assert.strictEqual(L.quando('2026-12-23T01:00:00Z',agora),'ontem, 22:00');assert.strictEqual(L.quando('2026-12-12T14:10:00Z',agora),'12 de dezembro');assert.strictEqual(L.quando('x',agora),'');
assert.strictEqual(L.prazo('2026-12-29T14:00:00Z',agora),'Vale por 6 dias');assert.strictEqual(L.prazo('2026-12-23T20:00:00Z',agora),'Vence em menos de 1 dia');assert.strictEqual(L.prazo('2026-12-22T20:00:00Z',agora),'Venceu');
const bom={email:' Bia@Exemplo.com ',nome:'Bia',acordo:true};
assert.strictEqual(L.falta(bom,'ana@exemplo.com'),'');assert.strictEqual(L.falta(bom,'BIA@exemplo.com')[0],'email');assert.strictEqual(L.falta({...bom,email:'bia'})[0],'email');assert.strictEqual(L.falta({...bom,nome:'  '})[0],'nome');assert.strictEqual(L.falta({...bom,acordo:false})[0],'acordo');
for(const e of ['usado','vencido','invalido','outro_email','confirme_email','sem_lugar','perfis_demais','novidade'])assert.strictEqual(L.porque(e).length,3);
assert(!L.serve(null)&&!L.serve([])&&!L.serve({message:'x'})&&L.serve({limite:0,pessoas:[],convites:[],cuido:[]}));
const s={limite:2,pessoas:[],convites:[],cuido:[],sugestoes:[]};
assert.strictEqual(L.resumo(s),'Convide alguém para acompanhar');assert.strictEqual(L.resumo({...s,limite:0}),'A partir do plano Plus');assert.strictEqual(L.resumo({...s,pessoas:[{apelido:'Bia'},{apelido:'Caio'}]}),'Bia e Caio');assert.strictEqual(L.resumo({...s,sugestoes:[1]}),'1 sugestão espera o seu OK');
assert(L.mensagem('Bia Reis','https://x/#1').startsWith('Oi, Bia!'));assert.strictEqual(L.feito({acao:'convite_aceito'}),'Aceitou o convite');assert.strictEqual(L.feito({acao:'nova'}),'Usou o perfil');
console.log('ok: convites (código, prazo, frases, estados)');
