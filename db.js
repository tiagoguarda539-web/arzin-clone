const fs = require('fs');
const path = './database.json';

function readDB() {
    if (!fs.existsSync(path)) fs.writeFileSync(path, JSON.stringify({ licenses: [] }));
    return JSON.parse(fs.readFileSync(path));
}
function writeDB(data) {
    fs.writeFileSync(path, JSON.stringify(data, null, 2));
}

// Cria a licença de teste se não existir
let db = readDB();
if (db.licenses.length === 0) {
    db.licenses.push({
        key: 'ARZIN-TESTE-1234',
        owner_name: 'Admin',
        expires_at: new Date(Date.now() + 30*24*60*60*1000).toISOString(),
        active: 1
    });
    writeDB(db);
}

module.exports = { readDB, writeDB };
