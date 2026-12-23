"""Banco fictício da conta do titular (com robô) para os testes de tela. Nada aqui é real e nada sai da máquina."""
import json
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse, parse_qs, unquote

UID = '00000000-0000-4000-8000-0000000000aa'
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
EMP = ['Aurora Sistemas', 'Banco Horizonte', 'Cooperativa Serra Azul', 'Delta Telecom', 'Estrela Varejo', 'Fábrica Norte', 'Grupo Mirante de Tecnologia', 'Hospital Vale Verde']
CARGO = ['Coordenador de Infraestrutura', 'Analista de Segurança da Informação Sênior', 'Gerente de Tecnologia', 'Especialista em Nuvem', 'Líder de Suporte e Operações']
SP = timezone(timedelta(hours=-3))
REVISAO = dict(user_id=UID, revisao='11111111-1111-4111-8111-1111111111aa', criado_em='2026-12-01T10:00:00Z', nome='Marcos Modelo', areas=['Infraestrutura', 'Cloud', 'Segurança'], niveis=['Coordenação'], regimes=['CLT'], modalidades=['Remoto'],
               escopo='brasil', salario_modo='inteligente', resposta_empresa='perguntar', resposta_indicacao='perguntar', candidaturas_automaticas=True, portais=None, termos_personalizados=[])


def radar(i, **k):
    return dict(dict(source_key=f'gupy:portal:{9000+i}', portal='gupy', empresa=EMP[i % 8], vaga=CARGO[i % 5], id_vaga=str(9000 + i), local='Brasil (Remoto)' if i % 2 else 'Rio de Janeiro, RJ', link=f'https://exemplo.invalid/vaga/{i}',
                     triagem='RJ' if i % 2 == 0 else 'remoto_BR_a_validar', primeira_observacao='2026-12-20T10:00:00Z', ultima_observacao='2026-12-22T10:00:00Z', criterio='Área compatível com o perfil'), **k)


def cartoes():
    """Os quatro tipos de cartão, como public.dassh_cartoes() devolve. Os textos são os da migration 20261223095100, no repositório do Talent."""
    fiz, volta = 'Anotado. A vaga fica em Minhas vagas até você conferir no portal.', 'A vaga voltou para a fila do robô.'
    desistir = ['desistir', 'Desistir', 'Vaga encerrada. O robô não tenta mais.', 'O robô não tenta mais esta vaga. Quer mesmo desistir?']
    c = lambda i, titulo, detalhe, falta, acoes, **k: dict(dict(id=f'00000000-0000-4000-8000-0000000000{i}', projeto='talent', skill='inscricao', site='gupy', tarefa=f'gupy:portal:{i}', escopo='tarefa', codigo='etapa', titulo=titulo, detalhe=detalhe,
                                                                falta=falta, link=f'https://exemplo.invalid/vaga/{i}', acoes=acoes, criado_em='2026-12-23T10:00:00Z', parado=False), **k)
    return [c(71, 'Gupy', None, 'O site não aceitou o login do robô. Veja se a senha mudou.', [['tentar_de_novo', 'Tentar de novo', 'O robô volta a este site na próxima rodada.']], escopo='site', codigo='entrar', parado=True),
            c(72, EMP[6] + ' e Serviços Integrados', CARGO[1], 'Falta você concluir no site: o site pede um arquivo além do currículo.', [['fiz_no_portal', 'Concluí no site', fiz], desistir]),
            c(73, EMP[1], CARGO[0], 'O robô tentou três vezes e não conseguiu terminar.', [['fiz_no_portal', 'Concluí no site', fiz], ['tentar_de_novo', 'Tentar de novo', volta], desistir], codigo='outro'),
            c(74, EMP[2], CARGO[3], 'O site não confirmou o envio. Veja lá, ou no seu e-mail, se a inscrição entrou.', [['fiz_no_portal', 'Entrou', fiz], ['tentar_de_novo', 'Não entrou', volta], desistir], codigo='conferir_envio')]


class Banco:
    def __init__(s, pausado=False, enviadas=24, hoje=3, abertas=11, descartadas=9, fila=14, match=12, perguntas=True, radar_n=60, config=True, vazio=False, novo=True, candidatura=False, cartoes=None):
        s.cartoes = cartoes  # None = servidor ainda sem os cartões
        s.vivo = None  # resposta de talent_ao_vivo; None = servidor ainda sem a telinha
        s.novo = novo  # False = banco de produção sem as migrations 20261222210000 e 20261222210100
        agora = datetime.now(SP); s.pausado, s.config, s.fora, s.recusar, s.chamadas, s.lento, s.presas = pausado, config, False, False, [], False, []
        s.vagas, s.fila, s.radar, s.perg = [], [], [], []
        if vazio: enviadas = hoje = abertas = descartadas = fila = match = radar_n = 0; perguntas = False
        def nova(i, classe, status, situacao, data=None, **f):
            r = radar(i); s.radar.append(r)
            s.vagas.append(dict(chave=f'v|gupy|{r["id_vaga"]}', plataforma='Gupy', empresa=r['empresa'], vaga=r['vaga'], id_vaga=r['id_vaga'], id_candidatura=str(700000 + i) if classe == 'enviada' else '', status=status, classe=classe, situacao=situacao,
                                data_inscricao=data, link=r['link'], origens=['radar:' + r['source_key']], atualizada_em=(agora - timedelta(hours=i)).isoformat(), ficha=dict(local=r['local'], modalidade='Remoto' if i % 2 else 'Híbrido', **f)))
        n = 0
        for i in range(enviadas):
            d = agora - timedelta(minutes=5 * i) if i < hoje else agora - timedelta(days=1 + i // 3, hours=i % 5)
            nova(n, 'enviada', 'enviada_e_encerrada' if i % 9 == 8 else 'enviada_confirmada', 'enviada', d.isoformat(), etapa='Entrevista marcada' if i == 4 else 'Inscrição enviada')
            s.fila.append(dict(source_key=f'gupy:portal:{9000+n}', portal='gupy', estado='enviada', aderencia=95 - i, perguntas=[], motivo=None, atualizado_em='2026-12-22T09:00:00Z')); n += 1
        sit = [('robo', 'formulario_pendente'), ('voce', 'requisito_nao_confirmado'), ('conferir', 'tentativa_sem_recibo'), ('decidir', 'mapeada')]
        for i in range(abertas): nova(n, 'em_aberto', sit[i % 4][1], sit[i % 4][0], proximo_passo='Conferir o requisito de certificação no anúncio' if i % 4 == 1 else ''); n += 1
        for i in range(descartadas): nova(n, 'descartada', 'anuncio_encerrado', 'descartada'); n += 1
        for i in range(fila): s.radar.append(radar(n)); s.fila.append(dict(source_key=f'gupy:portal:{9000+n}', portal='gupy', estado='liberada', aderencia=93 - i, perguntas=[], motivo=None, atualizado_em='2026-12-22T09:00:00Z')); n += 1
        s.deck = []
        for i in range(match):
            r = radar(n); s.radar.append(r); n += 1
            s.deck.append(dict(r, modalidade='Remoto' if i % 2 else 'Híbrido', aderencia=92 - i, motivos=['Infraestrutura', 'Nível Coordenação', 'Remoto', 'CLT ok']))
        if perguntas:
            for j, (tx, tipo, ops) in enumerate([('Você tem disponibilidade para viagens?', 'escolha', ['Sim', 'Não']), ('Descreva um projeto de migração para a nuvem.', 'texto', []), ('Qual sua experiência com gestão de contratos?', 'texto', [])]):
                r = radar(n); s.radar.append(r); n += 1
                s.fila.append(dict(source_key=r['source_key'], portal='gupy', estado='pergunta_pendente', aderencia=90 - j, perguntas=[f'p{j}'], motivo=None, atualizado_em='2026-12-22T09:00:00Z'))
                s.perg.append(dict(pergunta_id=f'p{j}', texto=tx, tipo=tipo, opcoes=ops, escopo='vaga', estado='aberta', criado_em='2026-12-20T10:00:00Z', contexto=dict(source_key=r['source_key'], empresa=r['empresa'], vaga=r['vaga'], portal='gupy', texto_original=tx)))
            s.fila.append(dict(source_key=s.perg[0]['contexto']['source_key'] + '9', portal='gupy', estado='pergunta_pendente', aderencia=81, perguntas=['geral'], motivo=None, atualizado_em='2026-12-22T09:00:00Z')); s.radar.append(radar(n, source_key=s.fila[-1]['source_key'])); n += 1
            s.perg.append(dict(pergunta_id='geral', texto='Aceita contratação como PJ?', tipo='escolha', opcoes=['Sim', 'Não'], escopo='global', estado='aberta', criado_em='2026-12-20T10:00:00Z', contexto={}))
        if candidatura:  # começada na Gupy: fora do radar, com pergunta própria
            s.fila.append(dict(source_key='Gupy:candidatura:777', portal='gupy', estado='pergunta_pendente', aderencia=None, perguntas=['c777'], motivo=None, atualizado_em='2026-12-22T09:00:00Z'))
            s.perg.append(dict(pergunta_id='c777', texto='Qual sua experiência com redes sem fio?', tipo='texto', opcoes=[], escopo='vaga', estado='aberta', criado_em='2026-12-20T10:00:00Z', contexto=dict(source_key='Gupy:candidatura:777', empresa='Indústria Candeia', vaga='Supervisor de Redes', portal='gupy', texto_original='Qual sua experiência com redes sem fio?')))
        s.novas = [radar(500 + i, **(dict(portal='linkedin', source_key=f'linkedin:portal:{i}') if i % 5 == 4 else {})) for i in range(radar_n)]; s.radar += s.novas

    def conta(s, c): return sum(v['classe'] == c for v in s.vagas)

    def resumo(s):
        hoje = datetime.now(SP).date().isoformat(); sit = lambda k: sum(v['situacao'] == k for v in s.vagas)
        r = dict(total=len(s.vagas), enviadas=s.conta('enviada'), descartadas=s.conta('descartada'), em_aberto=s.conta('em_aberto'), enviadas_hoje=sum(v['classe'] == 'enviada' and v['data_inscricao'][:10] == hoje for v in s.vagas),
                    aberto_robo=sit('robo'), aberto_voce=sit('voce'), aberto_conferir=sit('conferir'), aberto_decidir=sit('decidir'), esteira_fila=sum(f['estado'] == 'liberada' for f in s.fila), esteira_match=len(s.deck),
                    vagas_esperando=len({f['source_key'] for f in s.fila if f['estado'] == 'pergunta_pendente'}))
        if not s.novo: del r['vagas_esperando']
        return r

    def j(s, route, dado, status=200): route.fulfill(status=status, headers=CORS, content_type='application/json', body=json.dumps(dado))

    def tratar(s, route):
        q = route.request; u = urlparse(q.url); p = u.path; m = q.method
        if m == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
        if s.fora and '/auth/' not in p: return route.abort()
        qs = {k: v[0] for k, v in parse_qs(u.query).items()}; c = json.loads(q.post_data) if q.post_data else None
        s.chamadas.append((p.split('/')[-1], c)); fim = lambda x: p.endswith('/' + x)
        if fim('token'): return s.j(route, dict(access_token='t', refresh_token='r', expires_in=3600, user=dict(id=UID, email='pessoa@exemplo.com', user_metadata={})))
        if fim('talent_acesso'): return s.j(route, [dict(user_id=UID)])
        if fim('talent_ao_vivo'): return s.j(route, s.vivo, 200) if s.vivo else s.j(route, dict(code='PGRST202', message='Could not find the function public.talent_ao_vivo in the schema cache'), 404)
        if fim('dassh_cartoes'): return s.j(route, dict(code='PGRST202', message='Could not find the function public.dassh_cartoes in the schema cache'), 404) if s.cartoes is None else s.j(route, dict(total=len(s.cartoes), itens=s.cartoes))
        if fim('dassh_responder'):
            if s.recusar: return s.j(route, dict(message='falha simulada'), 500)
            s.cartoes = [x for x in s.cartoes if x['id'] != c['p_id']]; return s.j(route, dict(repetida=False, resolucao=c['p_acao']))
        if fim('talent_meu_plano'):
            if s.recusar: return s.j(route, dict(message='falha simulada'), 500)
            nv = [('essencial', 'Essencial', 5, 1), ('plus', 'Plus', 15, 1), ('pro', 'Pro', 40, 1), ('ilimitado', 'Ilimitado', None, 4)]; pl = getattr(s, 'plano', 'ilimitado')
            pls = [dict(codigo=a, nome=n, inscricoes_por_dia=d, robos_max=r) for a, n, d, r in nv]; meu = next((x for x in pls if x['codigo'] == pl), None)
            return s.j(route, dict(plano=meu and dict(meu, robos=meu['robos_max']), ate=None, hoje=3, planos=pls))
        if fim('talent_vagas_resumo'): return s.j(route, [s.resumo()])
        if fim('talent_vagas'): return s.j(route, s.vagas[int(qs.get('offset', 0)):][:1000])
        if fim('talent_executor_config'): return s.j(route, [dict(pausado=s.pausado)]) if s.config else s.j(route, dict(message='x'), 403)
        if fim('talent_portais_catalogo'): return s.j(route, [dict(codigo='gupy', nome='Gupy', ativo=True, busca=True, inscricao=True), dict(codigo='linkedin', nome='LinkedIn', ativo=True, busca=True, inscricao=False)][:1 if 'inscricao' in qs else 2])
        if fim('talent_perfil_revisoes'): return s.j(route, [REVISAO])
        if fim('talent_perfil_profissional_iniciar') or fim('talent_perfil_profissional'):
            linha = dict(user_id=UID, nome_exibicao='Marcos Modelo', experiencias=[], formacao=[], certificacoes=[], idiomas=[], competencias=['Azure', 'Redes'], origem={}, onboarding_concluido_em='2026-12-01T10:00:00Z', onboarding_passo='pronto', onboarding_respostas={})
            return s.j(route, linha if m == 'POST' else [linha])
        if fim('talent_fila_envio'):
            l = [f for f in s.fila if f['perguntas']] if 'perguntas' in qs else s.fila
            if 'disponivel_em' in qs: return s.j(route, [dict(portal=f['portal']) for f in s.fila if f['estado'] == 'liberada' and not f.get('espera')])  # o que o robô pode tentar agora
            if s.lento and 'perguntas' not in qs: s.presas.append(lambda: s.j(route, l[int(qs.get('offset', 0)):][:1000])); return  # o teste solta quando quiser
            return s.j(route, l[int(qs.get('offset', 0)):][:1000])
        if fim('talent_perguntas'): return s.j(route, s.perg)
        if fim('talent_cloud_radar'):
            l = [r for r in s.radar if r['source_key'] in unquote(qs['source_key'])] if 'source_key' in qs else s.radar
            return s.j(route, l[int(qs.get('offset', 0)):][:500])
        if fim('talent_radar_por_perfil'):
            return s.j(route, s.novas + s.radar[:4])
        if fim('talent_match_deck'): return s.j(route, s.deck if c['p_modo'] == 'escolha' else [])
        if fim('talent_match_decidir'):
            if s.recusar: return s.j(route, dict(message='falha simulada'), 500)
            k, d = c['p_source_key'], c['p_decisao']; s.deck = [x for x in s.deck if x['source_key'] != k]; f = next((x for x in s.fila if x['source_key'] == k), None)
            if d == 'direita':
                if f: f['estado'] = 'liberada'
                else: s.fila.append(dict(source_key=k, portal='gupy', estado='liberada', aderencia=None, perguntas=[], motivo=None, atualizado_em='2026-12-22T12:00:00Z'))
                return s.j(route, dict(decisao=d, fila='liberada'))
            if f: f['estado'] = 'cancelada'
            return s.j(route, dict(decisao=d))
        if fim('talent_vaga_desistir'):
            if not s.novo: return s.j(route, dict(code='PGRST202', message='Could not find the function public.talent_vaga_desistir in the schema cache'), 404)
            if m == 'GET': return s.j(route, dict(code='P0001', message='só para candidatura começada na Gupy'), 400)
            k = c['p_source_key']; next(x for x in s.fila if x['source_key'] == k).update(estado='cancelada', perguntas=[]); s.perg = [x for x in s.perg if x['contexto'].get('source_key') != k]
            return s.j(route, dict(decisao='desistir', estado='cancelada'))
        if fim('talent_pergunta_responder'):
            s.perg = [x for x in s.perg if x['pergunta_id'] != c['p_pergunta_id']]
            for f in s.fila:
                if c['p_pergunta_id'] in f['perguntas']: f['perguntas'].remove(c['p_pergunta_id']); f['estado'] = 'liberada'
            return s.j(route, dict(vagas_liberadas=1))
        return s.j(route, [] if m == 'GET' else None)
