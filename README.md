# Nosso lar — tarefas

Aplicativo de tarefas compartilhado para duas pessoas, feito com HTML, CSS e JavaScript. É uma PWA: depois de publicado em HTTPS, pode ser instalada no Android pelo Chrome. A API executa no Vercel e é a única parte que acessa o MongoDB; a URI e as senhas ficam em variáveis privadas do servidor.

## Recursos

- Login individual para duas pessoas, sessão segura em cookie `HttpOnly`.
- Tarefas de dia a dia, projetos e manutenção, com prioridade, prazo, detalhes e responsável.
- Repetição automática a cada quantidade de dias (por exemplo, 1 para louça ou 15 para grama) ou em dias específicos da semana, com data final opcional. Tarefas recorrentes precisam de um primeiro prazo. Ao concluir uma ocorrência, ela fica no histórico e a próxima é criada automaticamente; ocorrências recorrentes concluídas não podem ser reabertas.
- Criar, editar, concluir, reabrir tarefas avulsas, filtrar e excluir tarefas compartilhadas.
- Filtros combináveis por situação, tipo, responsável, prioridade, prazo, intervalo de datas e repetição, além de busca por texto. A lista mostra até 10 tarefas por página.
- Layout adaptável a celular e instalação como app; o cache offline guarda apenas a interface, não sincroniza alterações sem internet.

## Publicar sem custo nos planos gratuitos

Os níveis gratuitos e seus limites podem mudar. Vercel Hobby e MongoDB Atlas M0 costumam ser suficientes para um app pessoal pequeno, mas confirme as regras vigentes antes de publicar. Não cadastre cartão se não quiser habilitar cobrança e acompanhe os limites de uso.

### 1. Criar o banco MongoDB Atlas

1. Crie uma conta no MongoDB Atlas e um cluster **M0 Free**.
2. Crie um usuário de banco com senha forte. Não use as credenciais da conta Atlas.
3. Em **Network Access**, autorize o acesso de qualquer IP (`0.0.0.0/0`), necessário para funções serverless com IP variável. Proteja essa opção usando usuário de banco com senha forte e não compartilhe a URI.
4. Em **Connect → Drivers**, copie a URI `mongodb+srv://...`, substitua os marcadores de usuário/senha e use um nome de banco como `nosso_lar`.

### 2. Publicar no Vercel

1. Suba esta pasta para um repositório GitHub privado, sem incluir `.env` ou segredos.
2. Importe o repositório no Vercel usando o plano Hobby.
3. Em **Settings → Environment Variables**, configure estas variáveis para Production (e Preview, se quiser):

   | Variável | Valor |
   | --- | --- |
   | `MONGODB_URI` | URI privada copiada do Atlas |
   | `MONGODB_DB` | `nosso_lar` |
   | `SESSION_SECRET` | Segredo aleatório com pelo menos 32 caracteres |
   | `USER_1_NAME` / `USER_1_EMAIL` / `USER_1_PASSWORD` | Seu nome, e-mail e senha de login |
   | `USER_2_NAME` / `USER_2_EMAIL` / `USER_2_PASSWORD` | Nome, e-mail e senha da sua esposa |

   Gere um segredo, por exemplo, com `openssl rand -base64 36`. Use senhas diferentes e fortes para os dois logins.
4. Faça o deploy. Se adicionar ou alterar variáveis depois, faça um novo deploy para aplicá-las.

### 3. Instalar no Android

1. Abra o endereço HTTPS terminado em `vercel.app` no Chrome do celular.
2. Faça login e abra o menu ⋮ do Chrome.
3. Toque em **Instalar app** ou **Adicionar à tela inicial**. Repita no outro celular.

## Desenvolvimento local

Requer Node.js 20 ou superior e acesso ao MongoDB configurado.

1. Copie `.env.example` para `.env` e preencha as variáveis.
2. Instale as dependências com `npm install`.
3. Instale a CLI do Vercel com `npm install --global vercel` e execute `vercel dev` na pasta do projeto. A CLI carrega as funções em `api/` e serve a interface local.

O aplicativo não grava tarefas no navegador: o banco é a fonte compartilhada dos dois celulares. Sem internet, somente a interface previamente carregada fica disponível; tarefas não são editadas offline.

## Dados

Cada ocorrência é um documento independente na coleção `tasks`, com título, detalhes, categoria, prioridade, prazo, responsável, status, autor e datas de criação/conclusão. Tarefas recorrentes também armazenam sua regra de repetição; ao concluir uma ocorrência, uma transação grava o histórico e cria a próxima ocorrência de forma consistente. Assim, a lista pode crescer sem uma matriz ilimitada dentro de um único documento.
