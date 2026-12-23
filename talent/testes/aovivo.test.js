// Textos e regras da telinha ao vivo do robô. node talent/testes/aovivo.test.js
const assert=require('assert');
global.window={TalentPilot:{ui:{}}};global.document={};require('../app/aovivo.js');
const {etapa,fim,quando,rodada,ultima,feitas,estado,lugares,findos,destacar,aoSoltar,FASES}=window.TalentAoVivo.puras;
const agora=Date.parse('2026-12-23T12:00:00-03:00');
assert.strictEqual(quando('2026-12-23T09:05:00-03:00',agora),'hoje às 9h05');assert.strictEqual(quando('2026-12-24T09:25:00-03:00',agora),'amanhã às 9h25');
assert.strictEqual(quando('2026-12-22T23:40:00-03:00',agora),'ontem às 23h40');assert.strictEqual(quando('2026-12-19T18:40:00-03:00',agora),'19/12 às 18h40');assert.strictEqual(quando(null,agora),'');assert.strictEqual(quando('x',agora),'');
// a agenda atrasa: a hora é sempre aproximada, e a que já passou não é prometida
assert.strictEqual(rodada({proxima:'2026-12-23T15:25:00-03:00'},agora),'por volta das 15h25');assert.strictEqual(rodada({proxima:'2026-12-24T09:25:00-03:00'},agora),'amanhã, por volta das 9h25');
assert.strictEqual(rodada({proxima:'2026-12-23T09:25:00-03:00'},agora),'');assert.strictEqual(rodada({},agora),'');
// só o que tem id é do robô; o resto foi inscrição feita por outro caminho
assert.strictEqual(ultima({ultima:{id:'a',em:'2026-12-23T09:31:00-03:00',resultado:'enviada'}},agora),'Hoje às 9h31. Inscrição confirmada pelo site.');
assert.strictEqual(ultima({ultima:{id:null,em:'2026-12-23T09:31:00-03:00',resultado:'enviada'}},agora),'');assert.strictEqual(ultima({},agora),'');
// um estado por vez
const E=(r,x)=>{const e=estado(r,x,agora);return [e.k,e.titulo+(e.detalhe?' · '+e.detalhe:''),e.apoio];},hoje={pausado:false,proxima:'2026-12-23T15:25:00-03:00'},S=[{empresa:'Aurora',etapa:'perguntas'},{empresa:'Horizonte'},{empresa:'Delta'}];
assert.deepStrictEqual(E({...hoje,sessoes:S.slice(0,1)}),['vivo','Trabalhando agora','Aurora\nRespondendo às perguntas']);assert.deepStrictEqual(E({...hoje,sessoes:S}),['vivo','3 robôs trabalhando','Aurora · Horizonte e mais 1']);
assert.deepStrictEqual(E({...hoje,sessoes:S.slice(0,2)}),['vivo','2 robôs trabalhando','Aurora · Horizonte']);
assert.strictEqual(E({pausado:true,sessoes:S.slice(0,1)})[0],'vivo','rodada à mão aparece mesmo com o robô pausado');
assert.deepStrictEqual(E(hoje,{prontas:8}),['espera','Em espera · próxima rodada por volta das 15h25','8 vagas prontas para o robô']);assert.deepStrictEqual(E(hoje,{prontas:1})[2],'1 vaga pronta para o robô');
assert.deepStrictEqual(E(hoje),['espera','Em espera · próxima rodada por volta das 15h25',''],'sem saber a contagem, não inventa');
assert.strictEqual(E({...hoje,proxima:'2026-12-23T09:25:00-03:00'},{prontas:3})[1],'Em espera','hora passada não é prometida');
assert.deepStrictEqual(E(hoje,{prontas:0,esperando:4}),['voce','Precisa de você','Próxima rodada por volta das 15h25']);assert.strictEqual(E(hoje,{prontas:0})[1],'Sem vagas para tentar');
assert.strictEqual(E(hoje,{prontas:2,esperando:4})[0],'espera','com vaga pronta ele segue sozinho');
assert.deepStrictEqual(E({pausado:true},{prontas:3,esperando:2}),['pausado','Pausado','3 vagas prontas para o robô']);
assert.strictEqual(E(null,{pausado:false})[1],'Em espera');assert.strictEqual(E(null,{pausado:true})[1],'Pausado');assert.strictEqual(E(null)[0],'','sem saber, não afirma nada');
for(const x of [[hoje],[hoje,{prontas:0}],[{pausado:true}],[{...hoje,sessoes:S}]])assert(!/ligado|ligando/i.test(E(...x).join(' ')));
// o banco novo manda prontas e atrasada; sem os campos nada muda
assert.strictEqual(E({...hoje,prontas:0},{prontas:9})[1],'Sem vagas para tentar','a conta do banco vale mais');assert.strictEqual(E({...hoje,prontas:0,atrasada:'2026-12-23T11:25:00-03:00'},{esperando:2})[1],'Precisa de você','sem vaga pronta não há atraso a dizer');
assert.deepStrictEqual(E({...hoje,prontas:3,atrasada:'2026-12-23T11:25:00-03:00'}),['espera','Em espera · a rodada das 11h25 está atrasada','3 vagas prontas para o robô']);
assert.strictEqual(E({...hoje,prontas:3,atrasada:'2026-12-22T18:25:00-03:00'})[1],'Em espera · a rodada de ontem às 18h25 está atrasada');assert.deepStrictEqual(E({...hoje,prontas:null,atrasada:null},{prontas:8}),E(hoje,{prontas:8}));
// vários robôs: ninguém pula de lugar quando o banco muda a ordem; tocar troca só os dois
const L=(...ids)=>ids.map((id,i)=>({id,comecou_ha:{a:90,b:60,c:30,d:5}[id]}));
assert.deepStrictEqual(lugares([],L('c','a','b')),['a','b','c']);assert.deepStrictEqual(lugares(['a','b','c'],L('c','b','a')),['a','b','c']);assert.deepStrictEqual(lugares(['c','b','a'],L('d','b','c')),['c','b','d']);
// com o lugar vindo do banco, a vaga seguinte do mesmo robô fica onde a anterior estava
assert.deepStrictEqual(lugares(['b','a','c'],[{id:'c',lugar:3},{id:'z',lugar:1},{id:'b',lugar:2}],{a:1,b:2,c:3}),['b','z','c']);assert.deepStrictEqual(lugares([],[{id:'c',lugar:3},{id:'a',lugar:1}]),['a','c']);assert.deepStrictEqual(lugares(['a','b'],[{id:'b',lugar:2}],{a:1,b:2}),['b']);
assert.deepStrictEqual(findos({sessoes:[{id:'n',lugar:1}],terminaram:[{id:'a',lugar:1,ha:5},{id:'b',lugar:2,ha:90}]}).map(x=>x.id),['b']);assert.deepStrictEqual(findos({sessoes:[],terminaram:[{id:'b',lugar:2,ha:90},{id:'c',lugar:3,ha:9}]}).map(x=>x.id),['c']);assert.deepStrictEqual(findos({sessoes:[]}),[]);
assert.deepStrictEqual(destacar(['a','b','c'],'c'),['c','b','a']);assert.deepStrictEqual(destacar(['a','b'],'a'),['a','b']);assert.deepStrictEqual(destacar(['a','b'],'x'),['a','b']);
// janela de 300 numa tela de 390: só recolhe quando passa da borda ou é jogada para fora
assert.strictEqual(aoSoltar(80,300,0,390),'');assert.strictEqual(aoSoltar(160,300,0,390),'dir');assert.strictEqual(aoSoltar(-70,300,0,390),'esq');assert.strictEqual(aoSoltar(100,300,0,390,1),'dir');assert.strictEqual(aoSoltar(100,300,0,390),'');assert.strictEqual(aoSoltar(40,300,0,390,3),'','rápido, mas dentro da tela');
// a barra só completa com a confirmação do site; ensaio nunca acende "Enviar"
assert.strictEqual(feitas({resultado:'enviada'}),FASES.length);assert.strictEqual(FASES[feitas({resultado:'ensaio'})],'Enviar');assert.strictEqual(feitas({resultado:'pergunta_pendente',etapa:'perguntas'}),2);assert.strictEqual(feitas({resultado:'interrompida',etapa:null}),0);
for(const e of ['abrir_vaga','login','curriculo','dados_pessoais','perguntas','revisao','confirmacao'])assert(etapa(e)[0]!=='Trabalhando na vaga',e);
assert.strictEqual(etapa('nova_etapa')[0],'Trabalhando na vaga');
for(const r of ['pergunta_pendente','falhou','encerrada','bloqueado','cancelada','interrompida','sem_sinal','ensaio','nunca_visto'])assert(!/confirmada|enviada com|inscrição feita/i.test(fim(r)),r+' não pode parecer inscrição feita');
console.log('ok: telinha ao vivo (horários, etapas, resultados, estados, lugares dos robôs e borda)');
