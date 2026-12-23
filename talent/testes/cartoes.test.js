// Cartões do robô: o que o servidor manda e o que a tela aceita. node talent/testes/cartoes.test.js
const assert=require('assert');
global.window={};require('../app/cartoes.js');
const {entender,https,sozinho}=window.DasshCartoes.puras;
const bom={id:'a',titulo:'Gupy',detalhe:null,falta:'O site pediu um código.',link:'https://exemplo.test/entrar',parado:true,acoes:[['tentar_de_novo','Tentar de novo','Volta já.'],['desistir','Desistir','Encerrada.','Desistir?']]};
assert.deepStrictEqual(entender({itens:[bom]}),[{id:'a',parado:true,titulo:'Gupy',detalhe:'',falta:'O site pediu um código.',link:'https://exemplo.test/entrar',
 acoes:[{id:'tentar_de_novo',rotulo:'Tentar de novo',depois:'Volta já.',confirmar:''},{id:'desistir',rotulo:'Desistir',depois:'Encerrada.',confirmar:'Desistir?'}]}]);
// resposta torta nunca derruba a tela
for(const r of [null,undefined,[],{},{itens:null},{itens:'x'},{itens:[null,1,'x',{}]}])assert.deepStrictEqual(entender(r),[]);
for(const k of ['id','titulo','falta','acoes'])assert.deepStrictEqual(entender({itens:[{...bom,[k]:k==='acoes'?[]:''}]}),[],k+' vazio não vira cartão');
assert.strictEqual(entender({itens:[{...bom,acoes:[['x'],'y',null,['tentar_de_novo','Tentar de novo']]}]})[0].acoes.length,1);assert.strictEqual(entender({itens:[{...bom,acoes:[['a','A']]}]})[0].acoes[0].depois,'Anotado.');
assert.strictEqual(entender({itens:[{...bom,parado:'false'}]})[0].parado,false);
// só abre site com https
for(const u of ['javascript:alert(1)','http://exemplo.test/','data:text/html,x','//exemplo.test','https://','https://a b',' https://exemplo.test',null,undefined,{}])assert.strictEqual(https(u),'',String(u));
assert.strictEqual(https('https://exemplo.test/a?b=1'),'https://exemplo.test/a?b=1');
assert.deepStrictEqual([1,2,3,4].map(sozinho),[true,false,true,false]);
console.log('ok: cartões do robô (o que aceita, links, respostas)');
