# Suscripciones en pruebas

La identificación provisional se configura en `subscriptionIdentity` en `src/lib/store/identity.ts`. La portada y los títulos de las páginas utilizan esa configuración. La ruta funcional `/suscripciones` permite cambiar la denominación sin mover enlaces.

El catálogo de `/suscripciones` comparte las nueve referencias y fotografías del directorio Tajiri. Las fichas permiten seleccionar productos para una receta. Desde Paquetes se puede personalizar una combinación de la casa o crear una propia. Guardar una receta requiere iniciar sesión. Cada cliente encuentra sus recetas en Mi perfil y puede reutilizarlas.

El carrito lateral acepta paquetes completos. En el cobro, el servidor resuelve las recetas privadas de la cuenta autenticada y calcula el total a partir de los productos. La composición y los precios quedan guardados con la suscripción. El catálogo usa los precios unitarios en COP definidos por Tajiri. El suero costeño y el yogurt griego de cuchara se pueden combinar en 9 y 16 oz. En la selección de la casa y en las recetas anteriores que no indicaban tamaño se usa la presentación de 16 oz para nuevas cotizaciones. Los importes ya registrados de cada suscripción se conservan para sus renovaciones.

## Vista de pago

Desde el carrito, **Continuar al pago** abre `/suscripciones/pago` con el método, los paquetes y la frecuencia elegidos. El importe corresponde a una entrega. Las renovaciones semanales vencen a los 7 días, las quincenales a los 15 días y las mensuales al mes calendario. Para actualizar una instalación existente, aplica las migraciones en el orden indicado en **Calendario y gestión de las entregas**. Los acuerdos mensuales y bimestrales anteriores mantienen su frecuencia. Sin las llaves de Wompi Sandbox, la pantalla permite completar una simulación local con **Usar datos de prueba**. Los campos de tarjeta se usan únicamente en memoria. La simulación conserva el carrito y no registra pedidos ni renovaciones. Con las llaves de Sandbox configuradas al compilar, el pago usa la cuenta, los datos de entrega, los contratos y el instrumento de prueba del proveedor.

## Verificación local

Con Node 24, ejecuta `npm ci`, `npm run test:suscripciones` y `npm run dev`. Abre `/suscripciones`. El catálogo y el carrito funcionan en desarrollo sin credenciales. Las pruebas automatizadas de cobro usan datos sintéticos. Los botones del perfil y del pago usan la cuenta y la pasarela configuradas a continuación.

## Conectar un entorno de pruebas

1. En el proyecto Supabase compartido de Tajiri, activa el acceso de clientes con correo y contraseña y configura la URL de retorno de confirmación. Ejecuta `supabase/store-sandbox.sql` en ese proyecto.
2. En el entorno de Next, define `TAJIRI_STORE_MODE=sandbox`. Define `NEXT_PUBLIC_STORE_SUPABASE_URL` y `NEXT_PUBLIC_STORE_SUPABASE_KEY` con la URL y la llave publicable. Guarda `STORE_SUPABASE_SECRET_KEY` en el servidor. Configura estas variables antes de compilar también.
3. En el comercio de Wompi Sandbox, configura `WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET` y `WOMPI_EVENTS_SECRET`. Registra la URL HTTPS de pruebas que termina en `/api/suscripciones/eventos` como URL de eventos. El backend usa exclusivamente `sandbox.wompi.co` y comprueba los prefijos de las llaves. [Ambientes de Wompi](https://docs.wompi.co/docs/colombia/ambientes-y-llaves/)
4. Genera un secreto aleatorio para `STORE_CRON_SECRET`. En Vault del proyecto de pruebas, guarda el mismo valor como `tajiri_store_cron_secret` y el origen HTTPS del despliegue, sin barra final, como `tajiri_store_test_url`. Ejecuta `supabase/store-sandbox-cron.sql` para reconciliar transacciones pendientes y procesar los vencimientos de tarjeta cada 15 minutos. Para detener la tarea ejecuta `select cron.unschedule('tajiri-suscripciones-pruebas');`.
5. Crea una cuenta de prueba desde Iniciar sesión con nombre completo, teléfono, ciudad, dirección, correo y contraseña. Confirma el correo si Supabase lo solicita. Puedes editar los datos de entrega en Mi perfil. Selecciona una caja y autoriza sus condiciones desde el carrito.

## Primer pedido con Wompi Sandbox

1. Entra al [panel de comercios de Wompi](https://comercios.wompi.co/) y abre los datos de integración del ambiente de pruebas. En `.env.local`, completa `WOMPI_PUBLIC_KEY` (prefijo `pub_test_`), `WOMPI_PRIVATE_KEY` (`prv_test_`), `WOMPI_INTEGRITY_SECRET` (`test_integrity_`) y `WOMPI_EVENTS_SECRET` (`test_events_`). Reinicia `npm run dev`. Si pruebas el sitio desplegado, configura las mismas variables en el entorno de pruebas y vuelve a compilarlo.
2. Para recibir confirmaciones automáticas, configura en Wompi la URL de eventos de Sandbox con el origen HTTPS accesible del sitio seguido de `/api/suscripciones/eventos`. La URL debe admitir solicitudes públicas del proveedor. Para una primera prueba desde localhost, puedes consultar el cobro manualmente desde el perfil.
3. En el proyecto Supabase de la tienda, comprueba que ya existen las tablas de suscripciones y que el usuario administrativo está en `tajiri_admins`. Para habilitar **Pedidos** y **Clientes**, ejecuta `supabase/store-admin-orders.sql` y `supabase/store-admin-customers.sql` en SQL Editor si aún no los aplicaste.
4. Inicia sesión como cliente de prueba. Si la cuenta es anterior al nuevo registro, completa los datos que falten en **Mi perfil**. Añade tres unidades de **Chakula Café y Cacao**, elige frecuencia mensual, tarjeta y una primera fecha habilitada, y pulsa **Continuar al pago**. Debes ver **Wompi Sandbox**, el total de **$72.000 COP** y las autorizaciones. Al confirmar, el servidor usa la tarjeta Sandbox terminada en 4242. Si ves **Simulador de pago**, revisa las variables y el entorno donde compilaste.
5. En **Mi perfil** espera el resultado o pulsa **Consultar estado del pago** si aparece pendiente. Tras la aprobación verás la suscripción activa. En otra ventana, entra a **/admin → Clientes** y comprueba que figura un pago aprobado. En **Pedidos** debe haber un solo pedido de $72.000 para esa cuenta. Avánzalo hasta **Entregado**.
6. Para probar PSE, crea otra suscripción de prueba con ese método. Si queda pendiente, usa **Consultar estado del pago** en Mi perfil y completa la autorización de pruebas si Wompi te redirige. Para comprobar las renovaciones de tarjeta configura el cron descrito arriba. Para adelantar un vencimiento en Sandbox, localiza exclusivamente tu suscripción de prueba en `tajiri_test_boxes` y cambia su `due_at` a unos minutos en el pasado. La tarjeta se procesa en la siguiente ejecución del cron. Con PSE la renovación se inicia desde el perfil mediante **Autorizar pago PSE**. Al cancelar una suscripción, verifica el estado **Cancelada** en Clientes y que posteriores ejecuciones no creen nuevos cobros para ella.

## Ciclo de cobro

- **Tarjeta.** Al confirmar se tokeniza la tarjeta aprobada de prueba del proveedor y se crea una fuente de pago. La primera entrega y las renovaciones utilizan esa fuente. El cliente puede cancelar desde Mi perfil. [Fuentes de pago](https://docs.wompi.co/docs/colombia/fuentes-de-pago/)
- **PSE.** El primer pago se solicita al confirmar la caja. Las siguientes entregas requieren la acción del cliente en Mi perfil. Se utiliza el banco de prueba aprobado de Wompi. [Instrumentos de prueba](https://docs.wompi.co/docs/colombia/datos-de-prueba-en-sandbox/)
- **Confirmación.** Un cobro pendiente conserva su referencia entre reintentos. El servidor valida el importe, la moneda, la referencia y el método. Solo una aprobación avanza la fecha; los rechazos se pueden reintentar desde Mi perfil. La recepción repetida de un evento conserva el mismo resultado. [Eventos de Wompi](https://docs.wompi.co/docs/colombia/eventos/)

Para la habilitación comercial queda sustituir los instrumentos de prueba por la captura alojada de Wompi y validar el ciclo completo con el comercio. La compilación de producción oculta la tienda salvo que se configure expresamente el modo de pruebas.

## Pedidos en administración

Para gestionar las entregas en el proyecto compartido de Supabase, ejecuta `supabase/store-admin-orders.sql` después del esquema de suscripciones y del de analítica. Entra en `/admin` con un usuario incluido en `tajiri_admins` y selecciona **Pedidos**. La sección se habilita con `TAJIRI_STORE_MODE=sandbox`. El panel usa la URL y la clave pública de administración del mismo proyecto.

Cada cobro aprobado genera un pedido con los productos y los datos de entrega de ese momento. La primera ejecución también incorpora los cobros ya aprobados usando la dirección disponible en la suscripción. El administrador puede filtrar por correo o estado y avanzar cada entrega de **Por preparar** a **En preparación**, **Enviado** y **Entregado**.

## Clientes en administración

En el SQL Editor del mismo proyecto, ejecuta `supabase/store-admin-customers.sql` después de `analytics-setup.sql` y `store-sandbox.sql`. Entra en `/admin` y abre **Clientes**. Usa el mismo modo de pruebas y la misma lista de administradores que Pedidos.

La consulta muestra el nombre y la ciudad guardados en el perfil, el correo y la fecha de registro. Incluye las cuentas sin suscripción y omite las cuentas administrativas que nunca han contratado una. Cada suscripción conserva su propio estado, número de pagos aprobados y resultado del último intento de cobro. Una simulación local del formulario de pago no genera registros de cobro.

## Paquetes de la casa en administración

Ejecuta `supabase/store-admin-packages.sql` en el SQL Editor del mismo proyecto después de `supabase/analytics-setup.sql`. En **/admin → Paquetes** puedes crear una combinación, editar su nombre y cantidades o confirmar su eliminación. El catálogo público usa las presentaciones y los precios unitarios de la tienda. El cambio se refleja al volver a cargar el catálogo.

La tabla guarda las modificaciones de la selección inicial y los paquetes nuevos. Eliminar retira el paquete de la tienda. Las suscripciones ya contratadas y los pedidos conservan su composición e importe registrados. Las recetas personales siguen en Mi perfil.

### Administrar productos

Ejecuta `supabase/store-admin-products.sql` en el SQL Editor del mismo proyecto donde está `tajiri_admins`. En `/admin`, abre **Productos** con una cuenta administradora. Los nueve productos iniciales ya aparecen con sus presentaciones y precios en COP. Puedes crear fichas, elegir una foto del catálogo o introducir una URL HTTPS pública, editar precios y retirar o volver a publicar productos.

Los cambios se aplican al catálogo de suscripciones y a los paquetes en la siguiente carga. Al retirar un producto se ocultan los paquetes de la casa que lo incluyen. En el perfil, las recetas privadas afectadas se conservan y aparecen inhabilitadas para comprar. Los pedidos y renovaciones existentes conservan el importe contratado.


## Calendario y gestión de las entregas

1. En el SQL Editor del proyecto compartido aplica `analytics-setup.sql`, `store-sandbox.sql` y `store-admin-orders.sql` si faltan. Ejecuta la versión actual de `store-admin-customers.sql` y por último `store-fulfillment.sql`. Si reinstalas los scripts anteriores vuelve a aplicar `store-fulfillment.sql` al final, pues actualiza las funciones de cobro.
2. En **/admin → Calendario** habilita una o más fechas futuras. Retirar una fecha afecta las nuevas reservas. La primera entrega la elige el cliente. Las siguientes se calculan desde esa fecha cada 7 días, 15 días o mes calendario. Una suscripción del 31 vuelve al 31 en marzo.
3. El mínimo es de $50.000 por entrega, con domicilio incluido. La cobertura se determina usando el municipio declarado en la dirección: Bucaramanga, Floridablanca, Girón y Piedecuesta. [Municipios del AMB](https://www.amb.gov.co/preguntas-frecuentes/)
4. Como el calendario utiliza días completos, el límite de 72 horas se calcula desde las 00:00 de la fecha de entrega en Colombia. El primer cobro se solicita al confirmar. Los cambios de importe se aplican a entregas sin cobrar. Los cambios tardíos se guardan para el ciclo posterior. Las direcciones de pedidos ya pagados pueden actualizarse antes del límite mientras están por preparar o en preparación.
5. El perfil muestra las entregas pagadas con la fecha, dirección, estado e importes históricos. Para suscripciones anteriores sin desglose unitario, el cliente confirma una nueva selección antes del próximo cobro. Los precios históricos desconocidos quedan sin completar.
6. Después de cada rechazo se guarda un aviso en **Mi perfil**. Hay un máximo de tres intentos por entrega. El cron intenta de nuevo la tarjeta a partir de una hora después del rechazo. PSE requiere autorización manual. Las consultas sobre una transacción pendiente conservan su referencia.
7. En Supabase → **Authentication → URL Configuration**, añade a las URL de redirección permitidas el origen de tu tienda seguido de `/suscripciones/recuperar` (también el origen local para probar). Desde **Olvidé mi contraseña**, solicita el correo y abre el enlace para elegir la nueva clave.
8. Para probar el rechazo en Wompi configura temporalmente `WOMPI_SANDBOX_RESULT=declined`, reinicia el servidor y crea una suscripción de prueba nueva. Con tarjeta se utiliza el instrumento de prueba que termina en 1111 y con PSE el banco de rechazo. Elimina la variable y reinicia al acabar. Verifica el aviso en el perfil, que el rechazo no genera pedido y que se bloquea el cuarto intento. [Datos oficiales de prueba](https://docs.wompi.co/docs/colombia/datos-de-prueba-en-sandbox/)
