# Casa Lar — Painel Administrativo

Projeto simples de painel administrativo para gerenciar pontuação de crianças e educadores.

Instalação

```bash
cd casa-lar
npm install
npm run dev
```

Servidor disponível em `http://localhost:3000`.

Credenciais padrão de acesso:
- usuário: `admin`
- senha: `admin123`

Arquitetura

- `server.js` - entrada do aplicativo
- `routes/` - definições de rotas REST
- `services/dbService.js` - leitura/escrita de `database.json`
- `public/` - frontend estático
