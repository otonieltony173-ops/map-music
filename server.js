const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const cors = require('cors');
const path = require('path');

const app = express();
const PORTA = process.env.PORT || 3000;

// ==============================================
// CONEXÃO — usando os nomes que JÁ estão no Render
// ==============================================
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SECRET_KEY;

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const CAMPOS_STATUS_PERMITIDOS = new Set([
  'statusteclado',
  'statusguitarra',
  'statuscontrabaixo',
  'statusviolao',
  'statusbateria',
  'statusprojecao',
  'statusministro',
  'statusbackvocal1',
  'statusbackvocal2',
  'statusbackvocal3',
  'statusvocal',
  'statuslider'
]);

const VALORES_STATUS_PERMITIDOS = new Set([
  'pendente',
  'confirmado',
  'recusado'
]);

const EVENTOS_PERMITIDOS = new Set([
  'login',
  'abriu_materiais',
  'clicou_musica'
]);

// ==============================================
// CONFIGURAÇÕES
// ==============================================
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '.')));

// Helper simples para validar se o solicitante é líder
async function exigirLider(req, res, next) {
  const solicitante = (req.headers['x-usuario'] || '').trim();
  if (!solicitante) {
    return res.status(401).json({ sucesso: false, mensagem: 'Usuário não identificado' });
  }

  try {
    const { data, error } = await supabase
      .from('usuarios')
      .select('usuario, nivel, ativo')
      .eq('usuario', solicitante)
      .maybeSingle();

    if (error || !data || data.ativo === false || data.nivel !== 'lider') {
      return res.status(403).json({ sucesso: false, mensagem: 'Acesso restrito ao líder' });
    }
    next();
  } catch {
    return res.status(500).json({ sucesso: false, mensagem: 'Erro ao validar permissão' });
  }
}

// ==============================================
// LOGIN
// ==============================================
app.post('/api/login', async (req, res) => {
  const { usuario, senha } = req.body;
  try {
    const { data } = await supabase
      .from('usuarios')
      .select('*')
      .eq('usuario', usuario)
      .eq('senha', senha)
      .single();

    if (!data) {
      return res.json({ sucesso: false, mensagem: 'Usuário ou senha incorretos' });
    }

    if (data.ativo === false) {
      return res.json({ sucesso: false, mensagem: 'Usuário desativado pelo líder' });
    }

    res.json({
      sucesso: true,
      usuario: data.usuario,
      nomeExibicao: data.nome_exibicao || data.usuario,
      nivel: data.nivel
    });
  } catch {
    res.json({ sucesso: false, mensagem: 'Usuário ou senha incorretos' });
  }
});

// ==============================================
// GESTÃO DE USUÁRIOS (LÍDER)
// ==============================================
app.get('/api/usuarios', exigirLider, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('usuarios')
      .select('id, usuario, nome_exibicao, nivel, ativo')
      .order('usuario', { ascending: true });

    if (error) throw error;
    res.json(data || []);
  } catch {
    res.status(500).json({ sucesso: false, mensagem: 'Erro ao listar usuários' });
  }
});

app.post('/api/usuarios', exigirLider, async (req, res) => {
  const { usuario, senha, nome_exibicao, nivel = 'membro', ativo = true } = req.body;
  const loginLimpo = (usuario || '').trim().toLowerCase();

  if (!loginLimpo || !senha) {
    return res.status(400).json({ sucesso: false, mensagem: 'Informe usuário e senha' });
  }

  const nivelValido = nivel === 'lider' ? 'lider' : 'membro';

  try {
    const { data, error } = await supabase
      .from('usuarios')
      .upsert(
        {
          usuario: loginLimpo,
          senha,
          nome_exibicao: (nome_exibicao || loginLimpo).trim(),
          nivel: nivelValido,
          ativo: Boolean(ativo)
        },
        { onConflict: 'usuario' }
      )
      .select('id, usuario, nome_exibicao, nivel, ativo');

    if (error) throw error;
    res.json({ sucesso: true, usuario: data?.[0] || null });
  } catch (erro) {
    console.log('❌ Erro ao salvar usuário:', erro);
    res.status(500).json({ sucesso: false, mensagem: 'Erro ao salvar usuário' });
  }
});

app.patch('/api/usuarios/:id/status', exigirLider, async (req, res) => {
  const idNum = parseInt(req.params.id, 10);
  const { ativo } = req.body;

  if (Number.isNaN(idNum) || typeof ativo !== 'boolean') {
    return res.status(400).json({ sucesso: false, mensagem: 'Dados inválidos' });
  }

  try {
    const { error } = await supabase
      .from('usuarios')
      .update({ ativo })
      .eq('id', idNum);

    if (error) throw error;
    res.json({ sucesso: true });
  } catch {
    res.status(500).json({ sucesso: false, mensagem: 'Erro ao atualizar status' });
  }
});

// ==============================================
// ATIVIDADE E RELATÓRIOS
// ==============================================
app.post('/api/atividade', async (req, res) => {
  const usuario = (req.body.usuario || req.headers['x-usuario'] || '').trim();
  const tipoEvento = (req.body.tipo_evento || '').trim();
  const referencia = req.body.referencia ? String(req.body.referencia).slice(0, 200) : null;

  if (!usuario || !EVENTOS_PERMITIDOS.has(tipoEvento)) {
    return res.status(400).json({ sucesso: false, mensagem: 'Evento inválido' });
  }

  try {
    const { error } = await supabase
      .from('logs_atividade')
      .insert({
        usuario,
        tipo_evento: tipoEvento,
        referencia
      });

    if (error) throw error;
    res.json({ sucesso: true });
  } catch (erro) {
    console.log('❌ Erro ao registrar atividade:', erro);
    res.status(500).json({ sucesso: false });
  }
});

app.get('/api/relatorio', exigirLider, async (req, res) => {
  const mes = (req.query.mes || '').trim(); // formato esperado: YYYY-MM

  try {
    let query = supabase
      .from('logs_atividade')
      .select('usuario, tipo_evento, referencia, criado_em')
      .order('criado_em', { ascending: false });

    if (/^\d{4}-\d{2}$/.test(mes)) {
      const [ano, mesNum] = mes.split('-').map(Number);
      const inicio = new Date(Date.UTC(ano, mesNum - 1, 1, 0, 0, 0)).toISOString();
      const fim = new Date(Date.UTC(ano, mesNum, 1, 0, 0, 0)).toISOString();
      query = query.gte('criado_em', inicio).lt('criado_em', fim);
    }

    const [{ data: logs, error: erroLogs }, { data: usuarios }] = await Promise.all([
      query,
      supabase.from('usuarios').select('usuario, nome_exibicao, nivel, ativo')
    ]);

    if (erroLogs) throw erroLogs;

    const nomesMap = new Map();
    for (const u of usuarios || []) {
      nomesMap.set(u.usuario, {
        nomeExibicao: u.nome_exibicao || u.usuario,
        nivel: u.nivel || 'membro',
        ativo: u.ativo !== false
      });
    }

    const resumoMap = new Map();
    for (const log of logs || []) {
      const chave = log.usuario;
      if (!resumoMap.has(chave)) {
        const info = nomesMap.get(chave) || {
          nomeExibicao: chave,
          nivel: 'membro',
          ativo: true
        };
        resumoMap.set(chave, {
          usuario: chave,
          nomeExibicao: info.nomeExibicao,
          nivel: info.nivel,
          ativo: info.ativo,
          logins: 0,
          abriuMateriais: 0,
          cliquesMusicas: 0,
          totalEventos: 0,
          ultimoAcesso: log.criado_em
        });
      }

      const item = resumoMap.get(chave);
      item.totalEventos += 1;
      if (log.tipo_evento === 'login') item.logins += 1;
      if (log.tipo_evento === 'abriu_materiais') item.abriuMateriais += 1;
      if (log.tipo_evento === 'clicou_musica') item.cliquesMusicas += 1;
      if (new Date(log.criado_em) > new Date(item.ultimoAcesso)) {
        item.ultimoAcesso = log.criado_em;
      }
    }

    const resumo = Array.from(resumoMap.values()).sort((a, b) => b.logins - a.logins);
    res.json({ mes: mes || 'todos', resumo });
  } catch (erro) {
    console.log('❌ Erro ao gerar relatório:', erro);
    res.status(500).json({ sucesso: false, mensagem: 'Erro ao gerar relatório' });
  }
});

// ==============================================
// ESCALA
// ==============================================
app.get('/api/escalas', async (req, res) => {
  try {
    const { data } = await supabase
      .from('escala')
      .select('*')
      .order('dataexibicao', { ascending: true });

    res.json(data || []);
  } catch {
    res.json([]);
  }
});

app.get('/api/escala/:id', async (req, res) => {
  const idNum = parseInt(req.params.id, 10);
  if (Number.isNaN(idNum)) return res.status(400).json({ erro: 'ID inválido' });

  try {
    const { data } = await supabase
      .from('escala')
      .select('*')
      .eq('id', idNum)
      .maybeSingle();

    if (!data) return res.json({ id: idNum });

    res.json({
      id: data.id,
      titulo: data.titulo || '',
      dataExibicao: data.dataexibicao,
      local: data.local,
      teclado: data.teclado,
      guitarra: data.guitarra,
      contrabaixo: data.contrabaixo,
      violao: data.violao,
      bateria: data.bateria,
      projecao: data.projecao,
      ministro: data.ministro,
      backvocal1: data.backvocal1,
      backvocal2: data.backvocal2,
      backvocal3: data.backvocal3,
      vocal: data.vocal,
      lider: data.lider,
      statusTeclado: data.statusteclado || 'pendente',
      statusGuitarra: data.statusguitarra || 'pendente',
      statusContrabaixo: data.statuscontrabaixo || 'pendente',
      statusViolao: data.statusviolao || 'pendente',
      statusBateria: data.statusbateria || 'pendente',
      statusProjecao: data.statusprojecao || 'pendente',
      statusMinistro: data.statusministro || 'pendente',
      statusBackvocal1: data.statusbackvocal1 || 'pendente',
      statusBackvocal2: data.statusbackvocal2 || 'pendente',
      statusBackvocal3: data.statusbackvocal3 || 'pendente',
      statusVocal: data.statusvocal || 'pendente',
      statusLider: data.statuslider || 'pendente',
      cultoMusicas: data.cultomusicas || []
    });
  } catch {
    res.json({ id: idNum });
  }
});

app.get('/api/escala', async (req, res) => {
  try {
    const { data } = await supabase
      .from('escala')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (!data) return res.json({ id: 1 });

    res.json({
      id: data.id,
      titulo: data.titulo || '',
      dataExibicao: data.dataexibicao,
      local: data.local,
      teclado: data.teclado,
      guitarra: data.guitarra,
      contrabaixo: data.contrabaixo,
      violao: data.violao,
      bateria: data.bateria,
      projecao: data.projecao,
      ministro: data.ministro,
      backvocal1: data.backvocal1,
      backvocal2: data.backvocal2,
      backvocal3: data.backvocal3,
      vocal: data.vocal,
      lider: data.lider,
      statusTeclado: data.statusteclado || 'pendente',
      statusGuitarra: data.statusguitarra || 'pendente',
      statusContrabaixo: data.statuscontrabaixo || 'pendente',
      statusViolao: data.statusviolao || 'pendente',
      statusBateria: data.statusbateria || 'pendente',
      statusProjecao: data.statusprojecao || 'pendente',
      statusMinistro: data.statusministro || 'pendente',
      statusBackvocal1: data.statusbackvocal1 || 'pendente',
      statusBackvocal2: data.statusbackvocal2 || 'pendente',
      statusBackvocal3: data.statusbackvocal3 || 'pendente',
      statusVocal: data.statusvocal || 'pendente',
      statusLider: data.statuslider || 'pendente',
      cultoMusicas: data.cultomusicas || []
    });
  } catch {
    res.json({ id: 1 });
  }
});

app.post('/api/escala', async (req, res) => {
  try {
    const d = req.body;
    const idEscala = d.id || 1;

    const { error } = await supabase.from('escala').upsert({
      id: idEscala,
      titulo: d.titulo || 'Escala',
      dataexibicao: d.dataExibicao,
      local: d.local,
      teclado: d.teclado,
      guitarra: d.guitarra,
      contrabaixo: d.contrabaixo,
      violao: d.violao,
      bateria: d.bateria,
      projecao: d.projecao,
      ministro: d.ministro,
      backvocal1: d.backvocal1,
      backvocal2: d.backvocal2,
      backvocal3: d.backvocal3,
      vocal: d.vocal,
      lider: d.lider,
      statusteclado: d.statusTeclado,
      statusguitarra: d.statusGuitarra,
      statuscontrabaixo: d.statusContrabaixo,
      statusviolao: d.statusViolao,
      statusbateria: d.statusBateria,
      statusprojecao: d.statusProjecao,
      statusministro: d.statusMinistro,
      statusbackvocal1: d.statusBackvocal1,
      statusbackvocal2: d.statusBackvocal2,
      statusbackvocal3: d.statusBackvocal3,
      statusvocal: d.statusVocal,
      statuslider: d.statusLider,
      cultomusicas: d.cultoMusicas
    }, { onConflict: 'id' }).select();

    if (error) {
      console.log('❌ ERRO:', error);
      return res.json({ sucesso: false, mensagem: error.message });
    }

    res.json({ sucesso: true, mensagem: '✅ Escala salva com sucesso!' });
  } catch (erro) {
    console.log('❌ EXCEÇÃO:', erro);
    res.json({ sucesso: false, mensagem: 'Erro ao salvar' });
  }
});

app.post('/api/escala/nova', async (req, res) => {
  try {
    const { titulo, dataExibicao, local } = req.body;

    const { data, error } = await supabase.from('escala').insert({
      titulo: titulo || 'Nova Escala',
      dataexibicao: dataExibicao,
      local: local,
      statusteclado: 'pendente',
      statusguitarra: 'pendente',
      statuscontrabaixo: 'pendente',
      statusviolao: 'pendente',
      statusbateria: 'pendente',
      statusprojecao: 'pendente',
      statusministro: 'pendente',
      statusbackvocal1: 'pendente',
      statusbackvocal2: 'pendente',
      statusbackvocal3: 'pendente',
      statusvocal: 'pendente',
      statuslider: 'pendente'
    }).select();

    if (error) throw error;
    res.json({ sucesso: true, escala: data[0] });
  } catch (erro) {
    console.log('❌ Erro ao criar escala:', erro);
    res.json({ sucesso: false });
  }
});

// SALVAR STATUS AUTOMATICAMENTE (com lista branca)
app.patch('/api/escala/:id/status', async (req, res) => {
  const idNum = parseInt(req.params.id, 10);
  const { campo, valor } = req.body;

  if (Number.isNaN(idNum) || !CAMPOS_STATUS_PERMITIDOS.has(campo) || !VALORES_STATUS_PERMITIDOS.has(valor)) {
    return res.status(400).json({ sucesso: false, mensagem: 'Campo ou status inválido' });
  }

  try {
    const { error } = await supabase
      .from('escala')
      .update({ [campo]: valor })
      .eq('id', idNum);

    if (error) throw error;
    res.json({ sucesso: true });
  } catch (erro) {
    console.log('❌ Erro ao atualizar status:', erro);
    res.json({ sucesso: false });
  }
});

app.delete('/api/escala/:id', async (req, res) => {
  const idNum = parseInt(req.params.id, 10);
  if (Number.isNaN(idNum)) return res.status(400).json({ sucesso: false });

  try {
    const { error } = await supabase
      .from('escala')
      .delete()
      .eq('id', idNum);

    if (error) throw error;
    res.json({ sucesso: true });
  } catch (erro) {
    console.log('❌ Erro ao excluir escala:', erro);
    res.json({ sucesso: false, mensagem: 'Erro ao excluir no banco' });
  }
});

// ==============================================
// EQUIPE
// ==============================================
app.get('/api/equipe', async (req, res) => {
  try {
    const { data } = await supabase.from('equipe').select('*').order('id');
    res.json(data || []);
  } catch { res.json([]); }
});

app.post('/api/equipe', async (req, res) => {
  try {
    const { data, error } = await supabase.from('equipe').insert(req.body).select();
    if (error) throw error;
    res.json({ sucesso: true, data });
  } catch (erro) {
    console.log('Erro ao salvar membro:', erro);
    res.json({ sucesso: false });
  }
});

app.delete('/api/equipe/:id', async (req, res) => {
  try {
    const { error } = await supabase.from('equipe').delete().eq('id', req.params.id);
    if (error) throw error;
    res.json({ sucesso: true });
  } catch { res.json({ sucesso: false }); }
});

// ==============================================
// REPERTÓRIO
// ==============================================
app.get('/api/repertorio', async (req, res) => {
  try {
    const { data } = await supabase.from('repertorio').select('*').order('id');
    res.json(data || []);
  } catch { res.json([]); }
});

app.post('/api/repertorio', async (req, res) => {
  try {
    const { data, error } = await supabase.from('repertorio').insert(req.body).select();
    if (error) throw error;
    res.json({ sucesso: true, data });
  } catch (erro) {
    console.log('Erro ao salvar música:', erro);
    res.json({ sucesso: false });
  }
});

app.put('/api/repertorio/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('repertorio')
      .update(req.body)
      .eq('id', req.params.id)
      .select();
    if (error) throw error;
    res.json({ sucesso: true, data });
  } catch { res.json({ sucesso: false }); }
});

app.delete('/api/repertorio/:id', async (req, res) => {
  try {
    const { error } = await supabase.from('repertorio').delete().eq('id', req.params.id);
    if (error) throw error;
    res.json({ sucesso: true });
  } catch { res.json({ sucesso: false }); }
});

// ==============================================
// INICIAR SERVIDOR
// ==============================================
app.listen(PORTA, () => {
  console.log(`🚀 Servidor rodando na porta ${PORTA}`);
});
