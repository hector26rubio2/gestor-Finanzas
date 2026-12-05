-- ============================================================
-- Revisión de tipos: cuentas y tarjetas de TODOS los usuarios
-- Solo lectura. Correr en producción contra la DB de Render.
-- Objetivo: detectar cuentas/tarjetas creadas con el tipo equivocado
-- (cuenta con tipo de tarjeta o viceversa) para corregirlas todas.
-- ============================================================

-- 1) Resumen por organización y tipo
SELECT o."Slug" AS organizacion,
       CASE a."Kind" WHEN 1 THEN 'Efectivo' WHEN 2 THEN 'Cuenta corriente'
                     WHEN 3 THEN 'Ahorros' WHEN 4 THEN 'Billetera' ELSE 'Otra' END AS tipo,
       COUNT(*) AS cuentas,
       COUNT(*) FILTER (WHERE a."IsActive") AS activas
FROM finanzas.accounts a
JOIN finanzas.organizations o ON o."Id" = a."OrganizationId"
GROUP BY o."Slug", a."Kind"
ORDER BY o."Slug", tipo;

-- 2) Listado completo de cuentas de todos los usuarios, con su dueño y movimientos
SELECT u."Email" AS propietario,
       o."Slug" AS organizacion,
       a."Id", a."Name",
       CASE a."Kind" WHEN 1 THEN 'Efectivo' WHEN 2 THEN 'Cuenta corriente'
                     WHEN 3 THEN 'Ahorros' WHEN 4 THEN 'Billetera' ELSE 'Otra' END AS tipo,
       a."Currency", a."IsActive" AS activa, a."IsDefault" AS predeterminada,
       (SELECT COUNT(*) FROM finanzas.movements m
         WHERE m."AccountId" = a."Id" AND m."OwnerUserId" = a."OwnerUserId") AS movimientos
FROM finanzas.accounts a
JOIN finanzas.users u ON u."Id" = a."OwnerUserId"
JOIN finanzas.organizations o ON o."Id" = a."OrganizationId"
ORDER BY u."Email", a."Name";

-- 3) Listado completo de tarjetas de todos los usuarios, con movimientos
SELECT u."Email" AS propietario,
       o."Slug" AS organizacion,
       c."Id", c."Name", c."Currency", c."IsActive" AS activa,
       c."CreditLimit", c."ClosingDay" AS corte, c."DueDay" AS vencimiento,
       (SELECT COUNT(*) FROM finanzas.movements m
         WHERE m."CardId" = c."Id" AND m."OwnerUserId" = c."OwnerUserId") AS movimientos,
       (SELECT COUNT(*) FROM finanzas.movements m
         WHERE m."CardId" = c."Id" AND m."OwnerUserId" = c."OwnerUserId"
           AND m."Kind" NOT IN (20, 21, 22, 23, 24)) AS clasesQueNoSonDeTarjeta
FROM finanzas.cards c
JOIN finanzas.users u ON u."Id" = c."OwnerUserId"
JOIN finanzas.organizations o ON o."Id" = c."OrganizationId"
ORDER BY u."Email", c."Name";

-- 4) Sospechosos por nombre (heurística):
--    cuentas que se llaman como tarjetas y tarjetas que se llaman como cuentas
--    (pedir que a un humano confirme antes de corregir)
SELECT 'cuentaConNombreDeTarjeta' AS signo, u."Email", o."Slug", a."Id", a."Name",
       CASE a."Kind" WHEN 1 THEN 'Efectivo' WHEN 2 THEN 'Cuenta corriente'
                     WHEN 3 THEN 'Ahorros' WHEN 4 THEN 'Billetera' ELSE 'Otra' END AS tipo
FROM finanzas.accounts a
JOIN finanzas.users u ON u."Id" = a."OwnerUserId"
JOIN finanzas.organizations o ON o."Id" = a."OrganizationId"
WHERE a."Name" ~* '(tarjeta|cr[eé]dito|credit)'

UNION ALL

SELECT 'tarjetaConNombreDeCuenta', u."Email", o."Slug", c."Id", c."Name", NULL
FROM finanzas.cards c
JOIN finanzas.users u ON u."Id" = c."OwnerUserId"
JOIN finanzas.organizations o ON o."Id" = c."OrganizationId"
WHERE c."Name" ~* '(ahorro|n[oó]mina|nomina|corriente|efectivo|billetera|cuenta|savings|checking)';
