# Sessão opaca no banco, e não JWT

**Contexto.** Desativar um usuário ou trocar uma senha precisa valer na hora.

**Decisão.** O cookie leva um token aleatório de 256 bits; o banco guarda só o SHA-256.
Papel e situação do usuário são lidos a cada requisição.

**Consequências.** Revogar é apagar uma linha, e não há refresh token para administrar.
O custo é uma consulta por requisição, irrelevante neste volume.
