# Auditoria e histórico somente com inserção

**Decisão.** A API conecta como `stockpulse_app`, que só tem `SELECT` e `INSERT` em
`audit_logs` e `stock_movements`. Migrações e manutenção usam `stockpulse_owner`.

**Consequências.** Nem um erro na API reescreve o passado. As duas exceções rodam fora
dela, por linha de comando: restaurar a demonstração e apagar empresas de teste antigas.
