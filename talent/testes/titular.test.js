// Textos e regras das telas do titular no celular. node talent/testes/titular.test.js
const assert=require('assert');
global.window={TalentPilot:{ui:{}}};global.document={};require('../app/titular.js');
const {textosRobo,proximoPasso,situacaoRadar,automatico,dataHora}=window.TalentTitular.puras;
const junta=p=>Object.values(textosRobo(p)).join(' | ');
assert(!/se inscreve|vai se inscrever|envia /.test(junta(true)),'pausado não promete envio');
for(const k of ['inicio','vagas','quero','match'])assert(/pausad/.test(textosRobo(true)[k]),k);
assert(!/pausad|ligado|se inscreve/.test(junta(null)),'sem saber, não afirma nada');
for(const p of [true,false,null])assert(!/você se inscreve|sua inscrição/i.test(junta(p)),'quem se inscreve é o robô');
assert.deepStrictEqual(proximoPasso(1,5),['Responder 1 vaga','fazer']);assert.deepStrictEqual(proximoPasso(4,0),['Responder 4 vagas','fazer']);
assert.strictEqual(proximoPasso(0,5)[1],'match');assert.strictEqual(proximoPasso(0,0)[1],'cands');
assert.strictEqual(situacaoRadar(null,null),null);assert.strictEqual(situacaoRadar({estado:'cancelada'},null),null,'descartada no Match ainda pode ser escolhida');
assert.strictEqual(situacaoRadar({estado:'liberada'},null)[0],'Na fila do robô');assert.strictEqual(situacaoRadar({estado:'liberada'},['Envio confirmado','avancou'])[0],'Envio confirmado');
const cat=[{codigo:'gupy',inscricao:true},{codigo:'linkedin',inscricao:false}];
assert(automatico(cat,'Gupy')&&!automatico(cat,'linkedin')&&automatico(null,'gupy')&&!automatico(null,'catho'));
assert.strictEqual(dataHora('2026-12-22'),'22/12/2026');assert.strictEqual(dataHora('2026-12-22T18:35:00Z'),'22/12/2026 às 15:35');assert.strictEqual(dataHora('x'),'');
console.log('ok: telas do titular (textos por estado do robô, próximo passo, radar, datas)');
