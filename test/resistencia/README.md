# Pruebas de resistencia

```
cd test/resistencia
npm install
npm run concurrencia   # muchas personas operando a la vez: stock, saldos, caja, pedidos web
npm run volumen        # 2 años de datos: cuánto tardan las pantallas (PEDIDOS=15000 para cambiar)
npm run web            # carga de solo lectura contra la dirección de prueba
```

`concurrencia` y `volumen` levantan un Postgres 17 local descartable con las
migraciones del repo: **no tocan producción**. `HASTA=20261210100001` corre con
la base como estaba hasta esa migración, para comparar.

No correr `web` contra rutas que escriban datos del sitio real.
