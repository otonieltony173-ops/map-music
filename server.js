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

// ==============================================
// CONFIGURAÇÕES
// ==============================================
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '.')));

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

    if (data) {
      res.json({ sucesso: true, usuario: data.usuario, nivel: data.nivel });
    } else {
      res.json({ sucesso: false, mensagem: 'Usuário ou senha incorretos' });
    }
  } catch {
    res.json({ sucesso: false, mensagem: 'Usuário ou senha incorretos' });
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
