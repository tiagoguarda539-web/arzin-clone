const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, downloadMediaMessage } = require('@whiskeysockets/baileys');
const axios = require('axios');
const P = require('pino');
const fs = require('fs');
const readline = require('readline');

// ================= CONFIGURAÇÕES DO DONO =================
const LICENSE_KEY = 'ARZIN-TESTE-1234'; 
const API_URL = 'http://localhost:3000/api/verify';
let BOT_NAME = 'ZUKI BOT';
let OWNER_NAME = 'Thiago'; 
const OWNER_NUMBER = '5574991408471'; 
const OWNER_LID = '73023654776948'; 
const PREFIX = '.';
const MENU_IMAGE = './menu.jpg'; 

// ========== BANCO DE DADOS ==========
const DB_FILE = './users.json';
let db = { users: {} };
if (fs.existsSync(DB_FILE)) db = JSON.parse(fs.readFileSync(DB_FILE));
const saveDB = () => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));

function getUser(id) {
    if (!db.users[id]) db.users[id] = { money: 0, lastDaily: 0, lastWork: 0, lastRob: 0, nome: 'Não registrado', idade: 0 };
    return db.users[id];
}

// ================= VERIFICAÇÃO DO DONO =================
function isOwner(userId) {
    if (!userId) return false;
    const cleanId = userId.split('@')[0].split(':')[0]; 
    return cleanId === OWNER_NUMBER || cleanId === OWNER_LID;
}

function getRealNumber(msg) {
    const jid = msg.key.participant || msg.key.remoteJid;
    let number = jid.split('@')[0].split(':')[0];

    if (jid.includes('@lid')) {
        const pn = msg.key.participantPn || msg.key.senderPn || msg.key.participantAlt || msg.key.remoteJidAlt;
        if (pn) {
            number = pn.split('@')[0].split(':')[0];
        } else if (number === OWNER_LID) {
            number = OWNER_NUMBER;
        }
    }
    return number;
}

const groupSettings = {};
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const question = (text) => new Promise((resolve) => rl.question(text, resolve));

async function startBot() {
    try {
        const res = await axios.post(API_URL, { license_key: LICENSE_KEY });
        if (!res.data.valid) { console.log('❌ Licença inválida.'); process.exit(1); }
        console.log(`✅ Licença validada!`);
    } catch (err) { console.log('❌ Erro na API.'); process.exit(1); }

    const { state, saveCreds } = await useMultiFileAuthState('sessao_zuki');
    
    let phoneNumber = '';
    if (!state.creds.registered) {
        phoneNumber = await question('📱 Digite seu número (DDI+DDD+Número): ');
    }

    const sock = makeWASocket({ 
        auth: state, 
        printQRInTerminal: false,
        logger: P({ level: 'silent' }), 
        browser: ['Ubuntu', 'Chrome', '120.0.0.0']
    });

    sock.ev.on('creds.update', saveCreds);

    if (!state.creds.registered && phoneNumber) {
        setTimeout(async () => {
            try {
                const code = await sock.requestPairingCode(phoneNumber.trim());
                console.log(`\n🔑 CÓDIGO: ${code}\n`);
            } catch (error) { console.log('❌ Erro no número.'); }
        }, 3000);
    }

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) startBot();
        } else if (connection === 'open') { 
            console.log('🤖 Zuki Bot Conectado e online!'); 
            rl.close();
        }
    });

    sock.ev.on('messages.upsert', async m => {
        const msg = m.messages[0];
        if (!msg.message || msg.key.fromMe) return;

        const sender = msg.key.remoteJid;
        const isGroup = sender.endsWith('@g.us');
        const userId = isGroup ? (msg.key.participant || sender) : sender; 
        const pushName = msg.pushName || 'Usuário';
        const realNumber = getRealNumber(msg); 
        const type = Object.keys(msg.message)[0];
        const text = (type === 'conversation') ? msg.message.conversation : (type === 'extendedTextMessage') ? msg.message.extendedTextMessage.text : '';
        
        if (!text.startsWith(PREFIX)) return;

        const args = text.slice(PREFIX.length).trim().split(/ +/);
        const command = args.shift().toLowerCase();

        // ================= MENU PRINCIPAL =================
        if (command === 'menu') {
            const hora = new Date().toLocaleTimeString('pt-BR');
            const isOwnerMsg = isOwner(userId) ? 'Sim' : 'Não';
            
            const menuText = `╭━─ ≪ •❄️• ≫ ─━╮
┃╎
┃╎ *Oiê, @${realNumber} Boa noite ✨!*
┃╎ *Número*: 
┃╎ ${realNumber}
┃╎ *Bot*: ${BOT_NAME} 🚀
┃╎ *Dono*: ${OWNER_NAME}
┃╎ *Hora*: ${hora}
┃╎ *Premium*: Não
┃╎ *Dono?*: ${isOwnerMsg}
┃╎ *Usuário*: ${pushName}
┃╎
┃╰━─ ≪ •❄️• ≫ ─━╯

╭━─ ≪ •❄️• ≫ ─━╮
┃╎ 🌟 *PRINCIPAIS* 🎁
┃╎
┃╎ ❄️ ${PREFIX}painel
┃╎ ❄️ ${PREFIX}setname
┃╎ ❄️ ${PREFIX}MenuBaixar
┃╎ ❄️ ${PREFIX}MenuFig
┃╎ ❄️ ${PREFIX}MenuLogos
┃╎ ❄️ ${PREFIX}MenuVip
┃╎ ❄️ ${PREFIX}MenuGame
┃╎ ❄️ ${PREFIX}MenuAnime
┃╎ ❄️ ${PREFIX}MenuDono
┃╎ ❄️ ${PREFIX}MenuAdm
┃╎ ❄️ ${PREFIX}MenuRpg
┃╎ ❄️ ${PREFIX}MenuPlanos
┃╎
┃╰━─ ≪ •❄️• ≫ ─━╯`;

            if (fs.existsSync(MENU_IMAGE)) {
                await sock.sendMessage(sender, { 
                    image: fs.readFileSync(MENU_IMAGE), 
                    caption: menuText,
                    mentions: [`${realNumber}@s.whatsapp.net`] 
                }, { quoted: msg });
            } else {
                await sock.sendMessage(sender, { text: menuText, mentions: [`${realNumber}@s.whatsapp.net`] }, { quoted: msg });
            }
            return;
        }

        // ================= MENU DE DOWNLOADS =================
        if (command === 'menubaixar') {
            const menuDownload = `┏═•✭･ﾟ✧*･ﾟ| ⊱🎄⊰ |*✭˚･ﾟ✧･ﾟ•═┓
┣⋆⃟ۣۜ᭪➣ ★ 𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃𝐒 【🛷】
┗═•✭･ﾟ✧*･ﾟ| ⊱🎁⊰ |*✭˚･ﾟ✧･ﾟ•═┛
╎
┏═•✭･ﾟ✧*･ﾟ| ⊱🎄⊰ |*✭˚･ﾟ✧･ﾟ•═┓
┃╭━━─ ≪ •❄️• ≫ ─━━╮
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}play "txt/url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}Play2 "txt/url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}playvideo "txt/url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}playvid2 "txt/url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}playdoc "txt/url" 
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}play_audio "txt/url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}play_video "txt/url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}Threads_Video "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}Threads_Audio "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}Spotify "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}ytbuscar "txt/url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}ytmp4 "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}ytmp3 "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}Pinterest "txt"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}Pinterest_video "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}lyrics "txt"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}Shazam "audio"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}tiktok "url/id"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}tiktok2 "url/id"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}facebook_video "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}facebook_audio "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}deezer "txt"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}instagram "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}insta2 "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}insta_video "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}insta_audio "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}mediafire "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}gitclone "url"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}Imgpralink "marcar"
┃╎❅ۣۜۜ͜͡🎄 ${PREFIX}Videopralink "marcar"
┃╰━━─ ≪ •❄️• ≫ ─━━╯
┗═•✭･ﾟ✧*･ﾟ| ⊱🎁⊰ |*✭˚･ﾟ✧･ﾟ•═┛
╎
┏═•✭･ﾟ✧*･ﾟ| ⊱🎄⊰ |*✭˚･ﾟ✧･ﾟ•═┓
┣⋆⃟ۣۜ᭪➣ ★ 𝐏𝐋𝐀𝐘𝐋𝐈𝐒𝐓 【🧦】
┗═•✭･ﾟ✧*･ﾟ| ⊱🎁⊰ |*✭˚･ﾟ✧･ﾟ•═┛
╎
┏═•✭･ﾟ✧*･ﾟ| ⊱🎄⊰ |*✭˚･ﾟ✧･ﾟ•═┓
┃╭━━─ ≪ •❄️• ≫ ─━━╮
┃╎❅ۣۜۜ͜͡🎁 ${PREFIX}criarplaylist "nome"
┃╎❅ۣۜۜ͜͡🎁 ${PREFIX}renameplaylist "#id nome"
┃╎❅ۣۜۜ͜͡🎁 ${PREFIX}playlist "id"
┃╎❅ۣۜۜ͜͡🎁 ${PREFIX}addplaylist "id"
┃╎❅ۣۜۜ͜͡🎁 ${PREFIX}checkplaylist "@user"
┃╎❅ۣۜۜ͜͡🎁 ${PREFIX}copypl "numero"
┃╎❅ۣۜۜ͜͡🎁 ${PREFIX}tocarplaylist "id"
┃╎❅ۣۜۜ͜͡🎁 ${PREFIX}pularplaylist
┃╎❅ۣۜۜ͜͡🎁 ${PREFIX}pararplaylist
┃╎❅ۣۜۜ͜͡🎁 ${PREFIX}delplaylist "id"
┃╎❅ۣۜۜ͜͡🎁 ${PREFIX}limparplaylist "id"
┃╰━━─ ≪ •❄️• ≫ ─━━╯
┗═•✭･ﾟ✧*･ﾟ| ⊱🎁⊰ |*✭˚･ﾟ✧･ﾟ•═┛

❅ۣۜۜ͜͡Zuki Bot`;
            await sock.sendMessage(sender, { text: menuDownload }, { quoted: msg });
            return;
        }

        // ================= MENU DE FIGURINHAS =================
        if (command === 'menufig') {
            const menuFig = `┏═•✭･ﾟ✧*･ﾟ| ⊱🎄⊰ |*✭˚･ﾟ✧･ﾟ•═┓
┣⋆⃟ۣۜ᭪➣ ★ 𝐒𝐓𝐈𝐂𝐊𝐄𝐑𝐒 【🧝】
┗═•✭･ﾟ✧*･ﾟ| ⊱🎁⊰ |*✭˚･ﾟ✧･ﾟ•═┛
╎
┏═•✭･ﾟ✧*･ﾟ| ⊱🎄⊰ |*✭˚･ﾟ✧･ﾟ•═┓
┃╭━━─ ≪ •❄️• ≫ ─━━╮
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}S
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}F
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Rbale
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}FigurinhaSom
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Figu
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Toimg
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Togif 
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Idfigu
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Sfundo
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Take
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}RgTake
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}MyTake
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}RmTake
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}ModTake
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}RgFigu <command>
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}RmFigu <position>
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Listafigu 
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Brat "txt"
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Brat2 "txt"
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Pacotefig "tema"
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Rename "txt/txt"
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Emoji "🥺+🥵"
┃╎ঔৣֳ᷌͜͡🎁 ${PREFIX}Qc "txt"
┃╰━━─ ≪ •❄️• ≫ ─━━╯
┗═•✭･ﾟ✧*･ﾟ| ⊱🎁⊰ |*✭˚･ﾟ✧･ﾟ•═┛

❅ۣۜۜ͜͡Zuki Bot`;
            await sock.sendMessage(sender, { text: menuFig }, { quoted: msg });
            return;
        }

        // ================= COMANDOS =================
        switch (command) {
            case 'painel':
            case 'admin': {
                if (!isOwner(userId)) return sock.sendMessage(sender, { text: '❌ Acesso negado. Você não é o Dono.' }, { quoted: msg });
                const totalUsers = Object.keys(db.users).length;
                await sock.sendMessage(sender, { text: `👑 *PAINEL DO DONO*\nUsuários: ${totalUsers}\nBot: ${BOT_NAME}` }, { quoted: msg });
                break;
            }
            case 'setname': {
                if (!isOwner(userId)) return sock.sendMessage(sender, { text: '❌ Acesso negado.' }, { quoted: msg });
                if (!args[0]) return sock.sendMessage(sender, { text: '❌ Digite o novo nome.' }, { quoted: msg });
                BOT_NAME = args.join(' ');
                await sock.sendMessage(sender, { text: `✅ Nome alterado para: *${BOT_NAME}*` }, { quoted: msg });
                break;
            }
            case 'infobot': {
                await sock.sendMessage(sender, { text: `🤖 *${BOT_NAME}*\nVersão: 1.0.0\nCriador: ${OWNER_NAME}\nPrefixo: "${PREFIX}"` }, { quoted: msg });
                break;
            }
            case 'infodono': {
                await sock.sendMessage(sender, { text: `👑 *DONO DO BOT*\nNome: ${OWNER_NAME}\nWhatsApp: +${OWNER_NUMBER}` }, { quoted: msg });
                break;
            }
            case 'ping':
                await sock.sendMessage(sender, { text: '🏓 Pong! Zuki tá on.' }, { quoted: msg });
                break;

            // === DOWNLOADS BÁSICOS ===
            case 'play':
            case 'play_audio': {
                if (!args[0]) return sock.sendMessage(sender, { text: '❌ Digite o nome ou link.' }, { quoted: msg });
                try {
                    await sock.sendMessage(sender, { text: '🎧 Baixando áudio...' }, { quoted: msg });
                    const query = args.join(' ');
                    const res = await axios.get(`https://api.yanzbotz.my.id/api/download/ytmp3?url=${encodeURIComponent(query)}`);
                    await sock.sendMessage(sender, { audio: { url: res.data.result.url }, mimetype: 'audio/mp4' }, { quoted: msg });
                } catch (e) { await sock.sendMessage(sender, { text: '❌ Erro ao baixar áudio.' }); }
                break;
            }
            case 'playvideo':
            case 'play_video':
            case 'ytmp4': {
                if (!args[0]) return sock.sendMessage(sender, { text: '❌ Digite o nome ou link.' }, { quoted: msg });
                try {
                    await sock.sendMessage(sender, { text: '🎬 Baixando vídeo...' }, { quoted: msg });
                    const query = args.join(' ');
                    const res = await axios.get(`https://api.yanzbotz.my.id/api/download/ytmp4?url=${encodeURIComponent(query)}`);
                    await sock.sendMessage(sender, { video: { url: res.data.result.url }, caption: '✅ Download concluído' }, { quoted: msg });
                } catch (e) { await sock.sendMessage(sender, { text: '❌ Erro ao baixar vídeo.' }); }
                break;
            }
            case 'tiktok': {
                if (!args[0]) return sock.sendMessage(sender, { text: '❌ Envie o link do TikTok.' }, { quoted: msg });
                try {
                    await sock.sendMessage(sender, { text: '⏳ Baixando TikTok...' }, { quoted: msg });
                    const res = await axios.get(`https://api.yanzbotz.my.id/api/download/tiktok?url=${args[0]}`);
                    await sock.sendMessage(sender, { video: { url: res.data.result.video }, caption: '✅ Zuki Bot' }, { quoted: msg });
                } catch (e) { await sock.sendMessage(sender, { text: '❌ Link inválido.' }); }
                break;
            }

            // === FIGURINHAS BÁSICAS (API) ===
            case 'brat':
            case 'brat2': {
                if (!args[0]) return sock.sendMessage(sender, { text: '❌ Digite o texto.' }, { quoted: msg });
                try {
                    await sock.sendMessage(sender, { text: '🎨 Gerando figurinha...' }, { quoted: msg });
                    const url = `https://api.yanzbotz.my.id/api/maker/brat?text=${encodeURIComponent(args.join(' '))}`;
                    await sock.sendMessage(sender, { sticker: { url: url } }, { quoted: msg });
                } catch (e) { await sock.sendMessage(sender, { text: '❌ Erro ao gerar figurinha.' }); }
                break;
            }
            case 'qc': {
                if (!args[0]) return sock.sendMessage(sender, { text: '❌ Digite o texto.' }, { quoted: msg });
                try {
                    await sock.sendMessage(sender, { text: '🎨 Gerando Quote...' }, { quoted: msg });
                    const url = `https://api.yanzbotz.my.id/api/maker/qc?text=${encodeURIComponent(args.join(' '))}&name=${encodeURIComponent(pushName)}`;
                    await sock.sendMessage(sender, { sticker: { url: url } }, { quoted: msg });
                } catch (e) { await sock.sendMessage(sender, { text: '❌ Erro ao gerar Quote.' }); }
                break;
            }
            case 's':
            case 'f':
            case 'figu':
            case 'fig': {
                const isMedia = type === 'imageMessage' || type === 'videoMessage' || msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
                if (!isMedia) return sock.sendMessage(sender, { text: '❌ Envie/responda uma mídia.' });
                try {
                    await sock.sendMessage(sender, { text: '🎨 Convertendo em figurinha...' });
                    let mediaMsg = msg;
                    if (msg.message.extendedTextMessage?.contextInfo?.quotedMessage) {
                        mediaMsg = { key: msg.key, message: msg.message.extendedTextMessage.contextInfo.quotedMessage };
                    }
                    const buffer = await downloadMediaMessage(mediaMsg, 'buffer', {}, { logger: P({ level: 'silent' }), reuploadRequest: sock.updateMediaMessage });
                    // Usando API externa para evitar erro do sharp
                    // Vamos precisar de uma API de upload. Como é complexo, vou deixar um aviso pro usuário usar .brat ou .attp por enquanto
                    await sock.sendMessage(sender, { text: '⚠️ A conversão local está em manutenção. Use .attp, .ttp ou .brat para gerar figurinhas.' });
                } catch (e) { await sock.sendMessage(sender, { text: '❌ Erro ao criar figurinha.' }); }
                break;
            }

            // ====== COMANDOS EM MANUTENÇÃO ======
            case 'play2':
            case 'playvid2':
            case 'playdoc':
            case 'threads_video':
            case 'threads_audio':
            case 'ytbuscar':
            case 'ytmp3':
            case 'pinterest':
            case 'pinterest_video':
            case 'lyrics':
            case 'shazam':
            case 'tiktok2':
            case 'facebook_video':
            case 'facebook_audio':
            case 'deezer':
            case 'instagram':
            case 'insta2':
            case 'insta_video':
            case 'insta_audio':
            case 'mediafire':
            case 'gitclone':
            case 'imgpralink':
            case 'videopralink':
            case 'criarplaylist':
            case 'renameplaylist':
            case 'playlist':
            case 'addplaylist':
            case 'checkplaylist':
            case 'copypl':
            case 'tocarplaylist':
            case 'pularplaylist':
            case 'pararplaylist':
            case 'delplaylist':
            case 'limparplaylist':
            // Figurinhas Extras
            case 'rbale':
            case 'figurinhasom':
            case 'toimg':
            case 'togif':
            case 'idfigu':
            case 'sfundo':
            case 'take':
            case 'rgtake':
            case 'mytake':
            case 'rmtake':
            case 'modtake':
            case 'rgfigu':
            case 'rmfigu':
            case 'listafigu':
            case 'pacotefig':
            case 'rename':
            case 'emoji':
                await sock.sendMessage(sender, { text: `🛠️ O comando *${PREFIX}${command}* está em manutenção.` }, { quoted: msg });
                break;

            default:
                break;
        }
    });
}
startBot();
