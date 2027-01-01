# Isolamento na aplicação e em chaves compostas, sem Row-Level Security

**Decisão.** A empresa vem sempre da sessão e toda consulta filtra por `company_id`.
Chaves estrangeiras compostas impedem ligar registros de empresas diferentes. Um teste
percorre toda rota que recebe ID com o registro de outra empresa e espera `404`.

**Alternativa recusada.** Row-Level Security é uma boa segunda barreira, mas complica o
pool de conexões, os testes e a manutenção. Neste tamanho, os testes de abuso bastam.

**Consequências.** Uma rota nova precisa entrar na matriz de permissões e, se receber ID,
no teste de isolamento.
