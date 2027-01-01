# Segurança

Projeto de portfólio, sem uso comercial. Apenas o ramo `main` recebe correções.

## Como relatar uma falha

Use **Security → Report a vulnerability** neste repositório (relato privado).
Não abra uma issue pública com detalhes da falha.

Não teste a demonstração publicada com ataques de negação de serviço ou
varreduras automatizadas: ela roda em planos gratuitos.

## Senhas presentes no repositório

Os valores `dev-*` e `ci-*` existem apenas para o banco local e o banco
descartável da CI, ambos sem acesso externo. A API recusa iniciar em produção
com eles.
