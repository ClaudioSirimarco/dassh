// node --test tests/talent-reconcile.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const window={};
vm.runInNewContext(fs.readFileSync(require.resolve('../talent/app/reconcile.js'),'utf8'),{window,URL});
const count=(history,cloud)=>window.TalentReconcile.count(history,cloud,'2026-12-12T00:21:49');
const old={id:'C001',portal:'Gupy',link:'https://a.gupy.io/jobs/100?ref=demo'};
const fresh={plataforma:'GUPY',id_vaga:'101',id_candidatura:'203',data_inscricao:'2026-12-12T03:22:00Z'};
test('vincula pelo link oficial e inclui apenas a inscrição posterior',()=>{
  const r=count([old],[{...fresh,id_vaga:'100',id_candidatura:'201'},fresh]);
  assert.equal(r.total,2);
  assert.equal(r.linked,1);
  assert.equal(r.added[0],fresh);
});
test('evita repetição no próprio diário e no histórico',()=>{
  const r=count([old,{...old}],[fresh,{...fresh,id_vaga:null}]);
  assert.equal(r.total,2);
  assert.equal(r.repeated,1);
  assert.equal(r.linked,1);
});
test('datas sem hora, ausentes ou anteriores ao corte ficam para conferência',()=>{
  for(const data_inscricao of [null,'2026-12-12','2026-12-12T03:21:49Z','2026-12-11T23:00:00-03:00']){
    const r=count([old],[{...fresh,data_inscricao}]);
    assert.equal(r.total,1);
    assert.equal(r.review.length,1);
  }
  assert.equal(count([old],[{...fresh,data_inscricao:'2026-12-13'}]).total,2);
});
test('IDs contraditórios e coincidências múltiplas não aumentam o total',()=>{
  const history=[old,{id:'C002',portal:'gupy',id_vaga:'200'}];
  for(const row of [{...fresh,id_talent:'C001'},{...fresh,id_talent:'C001',id_vaga:'200'},{...fresh,evidencia_url:'https://a.gupy.io/jobs/200'}]){
    const r=count(history,[row]);
    assert.equal(r.total,2);
    assert.equal(r.review.length,1);
  }
});
test('identificadores por plataforma, sem juntar por nome',()=>{
  assert.equal(count([old],[{...fresh,plataforma:'InfoJobs',id_vaga:'100'}]).total,2);
  assert.equal(count([old],[{empresa:'Teste',vaga:'Analista',data_inscricao:fresh.data_inscricao}]).review.length,1);
  assert.equal(count([old],[{id_talent:'c001'}]).linked,1);
});
test('vínculos por candidatura e anúncio em portais oficiais',()=>{
  assert.equal(count([{link:'https://empresa.gupy.io/candidates/applications/203'}],[fresh]).linked,1);
  assert.equal(count([{link:'https://br.linkedin.com/jobs/view/vaga-101'}],[{...fresh,plataforma:'LinkedIn'}]).linked,1);
  assert.equal(count([{link:'https://fakegupy.io/jobs/101'}],[fresh]).linked,0);
});
test('quando o histórico passa a conter o envio, o total fica estável',()=>{
  assert.equal(count([old],[fresh]).total,count([old,{...fresh}],[fresh]).total);
  assert.equal(count([],[]).total,0);
});
