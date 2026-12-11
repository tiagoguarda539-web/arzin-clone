const express = require('express');
const { readDB, writeDB } = require('./db');
const cors = require('cors');
const app = express();
app.use(express.json());
app.use(cors());

app.post('/api/verify', (req, res) => {
    const { license_key } = req.body;
    if (!license_key) return res.status(400).json({ error: 'License key required' });
    
    const db = readDB();
    const license = db.licenses.find(l => l.key === license_key && l.active === 1);
    
    if (!license) return res.status(404).json({ valid: false, error: 'Licença inválida' });
    if (new Date() > new Date(license.expires_at)) return res.status(403).json({ valid: false, error: 'Licença expirada' });
    
    res.json({ valid: true, owner: license.owner_name, expires: license.expires_at });
});

app.post('/api/admin/create-license', (req, res) => {
    const { key, days, admin_password } = req.body;
    if (admin_password !== 'SENHA_SECRETA_AQUI') return res.status(401).json({ error: 'Acesso negado' });
    
    const expires = new Date(Date.now() + days*24*60*60*1000).toISOString();
    const db = readDB();
    
    db.licenses.push({ key, owner_name: 'Cliente', expires_at: expires, active: 1 });
    writeDB(db);
    
    res.json({ success: true, key: key, expires: expires });
});

app.listen(3000, () => console.log('API rodando na porta 3000 (Modo JSON)'));
