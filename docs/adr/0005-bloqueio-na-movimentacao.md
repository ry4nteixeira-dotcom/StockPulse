# Bloqueio de linha na movimentação

**Contexto.** Duas saídas simultâneas do mesmo produto não podem usar o mesmo saldo.

**Decisão.** A movimentação bloqueia o produto com `SELECT … FOR UPDATE`, valida, grava
saldo, movimentação e auditoria, e confirma tudo de uma vez. O ajuste leva o saldo que a
pessoa viu; se mudou, a API recusa com `409 stock_changed`.

**Consequências.** Movimentações do mesmo produto entram em fila; as de produtos
diferentes não se esperam. Um `CHECK` no banco recusa saldo negativo de qualquer forma.
