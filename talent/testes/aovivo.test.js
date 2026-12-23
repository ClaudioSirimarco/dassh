// Textos e regras da telinha ao vivo do robô. node talent/testes/aovivo.test.js
const assert=require('assert');
global.window={TalentPilot:{ui:{}}};global.document={};require('../app/aovivo.js');
const {etapa,fim,quando,proxima,ultima,feitas,resumo,FASES}=window.TalentAoVivo.puras;
const agora=Date.parse('2026-12-23T12:00:00-03:00');
assert.strictEqual(quando('2026-12-23T09:05:00-03:00',agora),'hoje às 9h05');assert.strictEqual(quando('2026-12-24T09:25:00-03:00',agora),'amanhã às 9h25');
assert.strictEqual(quando('2026-12-22T23:40:00-03:00',agora),'ontem às 23h40');assert.strictEqual(quando('2026-12-19T18:40:00-03:00',agora),'19/12 às 18h40');assert.strictEqual(quando(null,agora),'');assert.strictEqual(quando('x',agora),'');
// parado: nunca vazio, e pausado nunca promete rodada
assert.strictEqual(proxima({pausado:true,proxima:'2026-12-23T15:25:00-03:00'},agora),'Nenhuma: o robô está pausado.');
assert.strictEqual(proxima({pausado:false,proxima:'2026-12-23T15:25:00-03:00'},agora),'Hoje, por volta das 15h25.');assert.strictEqual(proxima({},agora),'Sem horário marcado.');
assert.strictEqual(ultima({},agora),'Nenhuma atividade registrada ainda.');assert.strictEqual(ultima({ultima:{em:'2026-12-23T09:31:00-03:00',resultado:'enviada'}},agora),'Hoje às 9h31. Inscrição confirmada pelo site.');
assert.deepStrictEqual(resumo({pausado:true},agora),[false,'Nenhuma rodada marcada.','Ver o robô']);
assert.deepStrictEqual(resumo({pausado:true,proxima:null,ultima:{em:'2026-12-22T18:40:00-03:00'}},agora),[false,'Última atividade: ontem às 18h40.','Ver o robô']);
assert.deepStrictEqual(resumo({proxima:'2026-12-24T09:25:00-03:00'},agora),[false,'Próxima rodada: amanhã, por volta das 9h25.','Ver o robô']);
assert.deepStrictEqual(resumo({pausado:true,sessoes:[{etapa:'perguntas',empresa:'Aurora'}]},agora),[true,'Trabalhando agora: respondendo às perguntas · Aurora','Ver ao vivo'],'rodada à mão aparece mesmo com o robô pausado');
// a barra só completa com a confirmação do site; ensaio nunca acende "Enviar"
assert.strictEqual(feitas({resultado:'enviada'}),FASES.length);assert.strictEqual(FASES[feitas({resultado:'ensaio'})],'Enviar');assert.strictEqual(feitas({resultado:'pergunta_pendente',etapa:'perguntas'}),2);assert.strictEqual(feitas({resultado:'interrompida',etapa:null}),0);
for(const e of ['abrir_vaga','login','curriculo','dados_pessoais','perguntas','revisao','confirmacao'])assert(etapa(e)[0]!=='Trabalhando na vaga',e);
assert.strictEqual(etapa('nova_etapa')[0],'Trabalhando na vaga');
for(const r of ['pergunta_pendente','falhou','encerrada','bloqueado','cancelada','interrompida','sem_sinal','ensaio','nunca_visto'])assert(!/confirmada|enviada com|inscrição feita/i.test(fim(r)),r+' não pode parecer inscrição feita');
console.log('ok: telinha ao vivo (horários, etapas, resultados, parado e pausado)');
