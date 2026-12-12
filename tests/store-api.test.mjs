import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createHash, randomUUID } from "node:crypto";

// Node's test runner reads the same TS handlers as Next. Resolve the project alias
// and the server-only marker the way the Next server bundle does.
const hook = registerHooks({
  resolve(name, ctx, next) {
    if (name === "next/server") return next("next/server.js", ctx);
    if (name === "server-only")
      return { url: "data:text/javascript,export {};", shortCircuit: true };
    if (name.startsWith("@/"))
      return next(
        new URL("../src/" + name.slice(2) + ".ts", import.meta.url).href,
        ctx,
      );
    if (ctx.parentURL?.includes("/src/lib/store/") && name.startsWith("."))
      return next(name + ".ts", ctx);
    return next(name, ctx);
  },
});
const billing = await import("../src/app/api/suscripciones/cobro/route.ts");
const events = await import("../src/app/api/suscripciones/eventos/route.ts");
const renewal = await import("../src/app/api/suscripciones/renovar/route.ts");
const merchant =
  await import("../src/app/api/suscripciones/contratos/route.ts");
const recipes = await import("../src/app/api/suscripciones/paquetes/route.ts");
const catalogRoute =
  await import("../src/app/api/suscripciones/catalogo/route.ts");
const productRoute =
  await import("../src/app/api/suscripciones/productos/route.ts");
const { productCatalog } = await import("../src/lib/store/products.ts");
const { catalog } = await import("../src/lib/store/catalog.ts");
const { storeDb } = await import("../src/lib/store/server.ts");
const reports = await import("../src/app/api/suscripciones/informes/route.ts");
hook.deregister();

test("HTTP: cuenta, caja con extras, Sandbox tarjeta/PSE, idempotencia y eventos", async (t) => {
  const conf = {
    TAJIRI_STORE_MODE: "sandbox",
    NEXT_PUBLIC_STORE_SUPABASE_URL: "https://store.example.test",
    STORE_SUPABASE_SECRET_KEY: "sb_secret_test_fixture",
    WOMPI_PUBLIC_KEY: "pub_test_mock",
    WOMPI_PRIVATE_KEY: "prv_test_mock",
    WOMPI_INTEGRITY_SECRET: "test_integrity_mock",
    WOMPI_EVENTS_SECRET: "test_events_mock",
  };
  Object.assign(process.env, conf);
  const buyer = randomUUID(),
    ref = randomUUID();
  const boxes = new Map(),
    txs = new Map(),
    settlements = [];
  const json = (data, status = 200) => Response.json(data, { status });
  const make = (method, body, token = "customer") =>
    new Request("http://localhost/api/suscripciones", {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  t.mock.method(globalThis, "fetch", async (dest, init) => {
    const request = new Request(dest, init),
      url = new URL(request.url);
    const body = request.method === "GET" ? null : await request.json();
    if (url.hostname === "store.example.test") {
      if (url.pathname === "/auth/v1/user") {
        if (request.headers.get("authorization") !== "Bearer customer")
          return json({ message: "invalid" }, 401);
        return json({
          id: buyer,
          email: "cliente@example.test",
          user_metadata: {
            name: "Test",
            phone: "+57 311 000 0000",
            address: "Entrega de prueba",
            city: "Bucaramanga",
          },
        });
      }
      if (
        url.pathname.endsWith("tajiri_test_catalog_packages") ||
        url.pathname.endsWith("tajiri_test_catalog_products")
      )
        return json([]);
      if (url.pathname.endsWith("/rpc/tajiri_test_claim")) return json(ref);
      if (url.pathname.endsWith("/rpc/tajiri_test_settle")) {
        settlements.push(body);
        return json(null);
      }
      if (url.pathname.endsWith("tajiri_test_boxes")) {
        if (request.method === "POST") {
          if (boxes.has(body.id)) return json([]);
          boxes.set(body.id, body);
          return json([{ id: body.id }]);
        }
        const box = boxes.get(url.searchParams.get("id")?.slice(3));
        if (request.method === "PATCH") {
          Object.assign(box, body);
          return new Response(null, { status: 204 });
        }
        if (url.searchParams.has("customer"))
          return json(box?.customer === buyer ? [{ id: box.id }] : []);
        return json(box);
      }
    }
    assert.equal(url.origin, "https://sandbox.wompi.co");
    if (url.pathname === "/v1/merchants/info")
      return json({
        data: {
          presigned_acceptance: { acceptance_token: "terms" },
          presigned_personal_data_auth: { acceptance_token: "auth" },
        },
      });
    if (url.pathname === "/v1/tokens/cards")
      return json({ data: { id: "tok_test_fixture" } });
    if (url.pathname === "/v1/payment_sources") {
      assert.equal(body.token, "tok_test_fixture");
      return json({ data: { id: 123, status: "AVAILABLE" } });
    }
    if (url.pathname.startsWith("/v1/transactions/"))
      return json({ data: txs.get(url.pathname.split("/").pop()) });
    assert.equal(url.pathname, "/v1/transactions");
    assert.equal(body.amount_in_cents, 7200000);
    assert.equal(
      body.signature,
      createHash("sha256")
        .update(ref + "7200000COPtest_integrity_mock")
        .digest("hex"),
    );
    const card = body.payment_source_id === 123;
    if (card) assert.equal(body.recurrent, true);
    else {
      assert.equal(body.payment_method.type, "PSE");
      assert.equal(body.recurrent, undefined);
    }
    const tx = {
      id: randomUUID(),
      reference: ref,
      currency: "COP",
      amount_in_cents: body.amount_in_cents,
      payment_method_type: card ? "CARD" : "PSE",
      status: "PENDING",
    };
    txs.set(tx.id, tx);
    return json({ data: tx });
  });
  assert.equal(
    (await billing.GET(new Request("http://localhost"))).status,
    401,
  );
  assert.equal((await renewal.POST(make("POST", {}))).status, 401);
  assert.equal(
    (await (await merchant.GET(make("GET"))).json()).terms.acceptance_token,
    "terms",
  );
  for (const method of ["card", "pse"]) {
    const body = {
      id: randomUUID(),
      method,
      frequency: "fortnightly",
      firstDay: "2099-05-15",
      items: [{ id: "duo-chakula", quantity: 3, price: 1 }],
      terms: "terms",
      personal: "auth",
      authorized: true,
    };
    assert.equal(
      (await billing.POST(make("POST", { ...body, authorized: false }))).status,
      400,
    );
    assert.equal(
      (
        await billing.POST(
          make("POST", {
            ...body,
            items: [{ id: "duo-chakula", quantity: 2 }],
          }),
        )
      ).status,
      400,
    );
    assert.equal(
      (await billing.POST(make("POST", { ...body, firstDay: "2020-01-01" })))
        .status,
      400,
    );
    const first = await billing.POST(make("POST", body));
    assert.deepEqual(await first.json(), { id: body.id });
    assert.equal(boxes.get(body.id).frequency, "fortnightly");
    assert.equal(boxes.get(body.id).delivery.phone, "+57 311 000 0000");
    const n = txs.size;
    assert.equal((await billing.POST(make("POST", body))).status, 200);
    assert.equal(txs.size, n);
  }
  const latest = [...txs.values()].at(-1);
  latest.status = "APPROVED";
  const timestamp = 1797000000;
  const checksum = createHash("sha256")
    .update(
      latest.id +
        latest.status +
        latest.amount_in_cents +
        timestamp +
        conf.WOMPI_EVENTS_SECRET,
    )
    .digest("hex");
  const event = {
    environment: "test",
    event: "transaction.updated",
    timestamp,
    data: { transaction: latest },
    signature: {
      properties: [
        "transaction.id",
        "transaction.status",
        "transaction.amount_in_cents",
      ],
      checksum,
    },
  };
  assert.equal((await events.POST(make("POST", event))).status, 200);
  assert.equal(settlements.at(-1).p_status, "APPROVED");
  event.signature.checksum = "0".repeat(64);
  assert.equal((await events.POST(make("POST", event))).status, 401);
});

test("las recetas son privadas al crearlas, listarlas y cotizarlas", async (t) => {
  process.env.TAJIRI_STORE_MODE = "sandbox";
  process.env.NEXT_PUBLIC_STORE_SUPABASE_URL = "https://store.example.test";
  process.env.STORE_SUPABASE_SECRET_KEY = "sb_secret_test_fixture";
  const alice = randomUUID(),
    bob = randomUUID(),
    recipeId = randomUUID();
  const records = [];
  const req = (owner, body) =>
    new Request("http://localhost/api/suscripciones/paquetes", {
      method: body ? "POST" : "GET",
      headers: owner ? { authorization: "Bearer " + owner } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  t.mock.method(globalThis, "fetch", async (dest, init) => {
    const request = new Request(dest, init),
      url = new URL(request.url);
    if (url.pathname === "/auth/v1/user")
      return Response.json({
        id: request.headers.get("authorization").slice(7),
        email: "cliente@example.test",
        user_metadata: {
          name: "Test",
          phone: "3110000000",
          address: "Test",
          city: "Floridablanca",
        },
      });
    if (
      url.pathname.endsWith("tajiri_test_catalog_packages") ||
      url.pathname.endsWith("tajiri_test_catalog_products")
    )
      return Response.json([]);
    assert.ok(url.pathname.endsWith("/tajiri_test_packages"));
    if (request.method === "POST") {
      const row = await request.json();
      if (records.some((r) => r.id === row.id))
        return Response.json(
          { code: "23505", message: "duplicate" },
          { status: 409 },
        );
      records.push(row);
      return new Response(null, { status: 201 });
    }
    const scoped = url.searchParams.get("customer");
    assert.ok(scoped);
    return Response.json(
      records
        .filter((r) => scoped === "eq." + r.customer)
        .map(({ id, name, contents }) => ({ id, name, contents })),
    );
  });
  assert.equal((await recipes.GET(req(null))).status, 401);
  const draft = {
    id: recipeId,
    name: "Mi cacao",
    customer: bob,
    contents: [{ id: "chakula-cacao", quantity: 2, price: 1 }],
  };
  assert.equal((await recipes.POST(req(alice, draft))).status, 200);
  assert.equal((await recipes.POST(req(alice, draft))).status, 200);
  assert.equal((await recipes.POST(req(bob, draft))).status, 409);
  assert.equal(records.length, 1);
  assert.equal(records[0].customer, alice);
  assert.equal(
    (await (await recipes.GET(req(alice))).json()).packages[0].id,
    recipeId,
  );
  assert.deepEqual((await (await recipes.GET(req(bob))).json()).packages, []);
  assert.equal(
    (
      await billing.POST(
        req(bob, {
          id: randomUUID(),
          method: "pse",
          frequency: "fortnightly",
          firstDay: "2099-05-15",
          items: [{ id: recipeId, quantity: 1 }],
          authorized: true,
          terms: "t",
          personal: "p",
        }),
      )
    ).status,
    400,
  );
});

test("catálogo de la casa: permisos, creación, edición, eliminación y revisión al pagar", async (t) => {
  Object.assign(process.env, {
    TAJIRI_STORE_MODE: "sandbox",
    NEXT_PUBLIC_STORE_SUPABASE_URL: "https://store.example.test",
    STORE_SUPABASE_SECRET_KEY: "sb_secret_test_fixture",
  });
  const packRows = new Map(),
    productRows = new Map();
  let subscription;
  const admin = randomUUID(),
    buyer = randomUUID();
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const request = new Request(url, init),
      u = new URL(request.url);
    if (u.pathname.endsWith("/auth/v1/user"))
      return Response.json({
        id:
          request.headers.get("authorization") === "Bearer admin"
            ? admin
            : buyer,
        email: "cuenta@example.test",
        user_metadata: {
          name: "Prueba",
          phone: "3100000000",
          city: "Girón",
          address: "Calle de prueba",
        },
      });
    if (u.pathname.endsWith("tajiri_admins"))
      return Response.json(
        u.searchParams.get("user_id") === "eq." + admin
          ? [{ user_id: admin }]
          : [],
      );
    if (u.pathname.endsWith("tajiri_test_boxes")) {
      if (request.method === "POST") subscription = await request.json();
      return Response.json([{ id: subscription.id }]);
    }
    if (u.pathname.endsWith("tajiri_test_claim")) return Response.json(null);
    const isProduct = u.pathname.endsWith("tajiri_test_catalog_products");
    assert.ok(isProduct || u.pathname.endsWith("tajiri_test_catalog_packages"));
    const rows = isProduct ? productRows : packRows;
    if (request.method === "GET") {
      const id = u.searchParams.get("id")?.slice(3);
      const data = id
        ? [...rows.values()].filter(
            (row) =>
              row.id === id &&
              u.searchParams.get("revision") === "eq." + row.revision,
          )
        : [...rows.values()];
      return Response.json(data);
    }
    const body = await request.json();
    if (request.method === "POST") {
      if (rows.has(body.id))
        return Response.json({ code: "23505" }, { status: 409 });
      rows.set(body.id, body);
      return Response.json([body], { status: 201 });
    }
    const row = rows.get(u.searchParams.get("id")?.slice(3));
    if (
      !row ||
      (!isProduct && row.archived) ||
      u.searchParams.get("revision") !== "eq." + row.revision
    )
      return Response.json([]);
    Object.assign(row, body);
    return Response.json([row]);
  });
  const req = (method, body, token) =>
    new Request("http://localhost/api/suscripciones/catalogo", {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(body),
    });
  const write = (method, pack, token = "admin") =>
    catalogRoute[method](req(method, pack, token));
  const list = () => catalog(storeDb());
  const seed = (await list())[0],
    fresh = {
      id: "casa-" + randomUUID(),
      revision: 0,
      name: "Mi selección",
      contents: [{ id: "imara-asili-9oz", quantity: 2 }],
    };
  assert.equal((await catalogRoute.POST(req("POST", fresh))).status, 401);
  assert.equal((await write("POST", fresh, "customer")).status, 403);
  assert.equal(
    (
      await write("POST", {
        ...fresh,
        contents: [{ id: "inventado", quantity: 1 }],
      })
    ).status,
    400,
  );
  assert.equal((await write("POST", fresh)).status, 200);
  assert.equal((await write("POST", fresh)).status, 409);
  assert.equal((await list()).at(-1).revision, 1);
  assert.equal(
    (await write("PATCH", { ...seed, name: "Chakula editado" })).status,
    200,
  );
  assert.equal((await list())[0].name, "Chakula editado");
  const checkout = {
    id: randomUUID(),
    frequency: "weekly",
    firstDay: "2099-05-15",
    method: "card",
    items: [{ id: seed.id, quantity: 1, revision: 0 }],
    terms: "t",
    personal: "p",
    authorized: true,
  };
  assert.equal(
    (await billing.POST(req("POST", checkout, "customer"))).status,
    409,
  );
  const accepted = {
    ...checkout,
    items: [{ id: fresh.id, quantity: 4, revision: 1, price: 1 }],
  };
  assert.equal(
    (await billing.POST(req("POST", accepted, "customer"))).status,
    200,
  );
  assert.equal(subscription.amount, 5600000);
  assert.deepEqual(
    subscription.items[0].contents,
    fresh.contents.map((line) => ({
      ...line,
      name: "Suero costeño · 9 oz",
      unitPrice: 7000,
    })),
  );
  assert.equal((await write("DELETE", seed)).status, 409);
  assert.equal((await write("DELETE", { ...seed, revision: 1 })).status, 200);
  assert.ok(!(await list()).some((p) => p.id === seed.id));
  assert.equal(
    (await billing.POST(req("POST", checkout, "customer"))).status,
    400,
  );
  assert.equal((await write("DELETE", { ...fresh, revision: 1 })).status, 200);
  assert.ok(!(await list()).some((p) => p.id === fresh.id));
  const changeProduct = (method, p, token = "admin") =>
    productRoute[method](req(method, p, token));
  const product = (await productCatalog(storeDb())).find(
    (p) => p.id === "sara-dulce",
  );
  const updated = {
    ...product,
    variants: [{ ...product.variants[0], price: 3100 }],
  };
  assert.equal((await changeProduct("PATCH", updated, null)).status, 401);
  assert.equal((await changeProduct("PATCH", updated, "buyer")).status, 403);
  assert.equal(
    (await changeProduct("PATCH", { ...updated, variants: [] })).status,
    400,
  );
  assert.equal((await changeProduct("PATCH", updated)).status, 200);
  assert.equal((await changeProduct("PATCH", updated)).status, 409);
  const id = "producto-" + randomUUID();
  const custom = {
    ...product,
    id,
    name: "Producto de prueba",
    variants: [{ id: id + "-v1", price: 4400, label: "Unidad" }],
  };
  assert.equal((await changeProduct("POST", custom)).status, 200);
  const pack = {
    ...fresh,
    id: "casa-" + randomUUID(),
    contents: [
      { id: custom.variants[0].id, quantity: 1 },
      { id: product.id, quantity: 1 },
    ],
  };
  assert.equal((await write("POST", pack)).status, 200);
  const cart = {
    ...checkout,
    id: randomUUID(),
    items: [{ id: pack.id, quantity: 8, revision: 1 }],
    expectedAmount: 640000,
  };
  assert.equal((await billing.POST(req("POST", cart, "customer"))).status, 409);
  assert.equal(
    (
      await billing.POST(
        req("POST", { ...cart, expectedAmount: 6000000 }, "customer"),
      )
    ).status,
    200,
  );
  assert.equal(subscription.amount, 6000000);
  assert.equal(
    subscription.items[0].contents[0].name,
    "Producto de prueba · Unidad",
  );
  assert.equal(
    (await changeProduct("PATCH", { ...custom, revision: 1, archived: true }))
      .status,
    200,
  );
  assert.equal(
    (
      await billing.POST(
        req(
          "POST",
          { ...cart, id: randomUUID(), expectedAmount: 6000000 },
          "customer",
        ),
      )
    ).status,
    400,
  );
  assert.equal(
    (await changeProduct("PATCH", { ...custom, revision: 2 })).status,
    200,
  );
  assert.equal(
    (await productCatalog(storeDb())).find((p) => p.id === custom.id).archived,
    false,
  );
});

test("Informes privados, ventas comparables y producción por presentación", async (t) => {
  Object.assign(process.env, {
    TAJIRI_STORE_MODE: "sandbox",
    NEXT_PUBLIC_STORE_SUPABASE_URL: "https://store.example.test",
    STORE_SUPABASE_SECRET_KEY: "sb_secret_test_fixture",
  });
  const get = (query, token = "admin") =>
    reports.GET(
      new Request("https://localhost/api/suscripciones/informes?" + query, {
        headers: token ? { authorization: "Bearer " + token } : {},
      }),
    );
  const items = (quantity, units) => [
    {
      quantity,
      contents: [
        { id: "imara-asili-9oz", quantity: units },
        { id: "imara-asili", quantity: 1 },
      ],
    },
  ];
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const { pathname, searchParams: q } = new URL(input.url ?? input);
    if (pathname.endsWith("/user"))
      return Response.json({
        id: new Headers(init?.headers ?? input.headers)
          .get("authorization")
          .split(" ")[1],
        email: "test@example.test",
      });
    if (pathname.endsWith("/tajiri_admins"))
      return Response.json(
        q.get("user_id") === "eq.admin" ? [{ user_id: "admin" }] : [],
      );
    const orders = pathname.endsWith("/tajiri_test_orders");
    if (q.has("delivery_day")) {
      assert.equal(q.get("delivery_day"), "eq.2026-12-11");
      assert.equal(
        q.get("state"),
        orders ? "in.(pending,preparing)" : "eq.active",
      );
      return Response.json(
        orders
          ? [
              { id: "1", box: "a", state: "pending", items: items(2, 3) },
              { id: "2", box: "b", state: "preparing", items: items(1, 1) },
            ]
          : [
              { id: "a", state: "active", items: items(2, 3) },
              { id: "c", state: "active", items: items(2, 2) },
            ],
      );
    }
    if (!orders)
      return Response.json([
        { id: "a", state: "active" },
        { id: "b", state: "cancelled" },
      ]);
    const end = Date.parse(
      q
        .getAll("created_at")
        .find((x) => x.startsWith("lt."))
        .slice(3),
    );
    return Response.json(
      [1, 2, 8].map((days) => ({
        id: String(days),
        created_at: new Date(end - days * 86400000).toISOString(),
        amount: days * 5000000,
        method: days === 1 ? "card" : "pse",
      })),
    );
  });
  assert.equal((await get("dias=7", "")).status, 401);
  assert.equal((await get("dias=7", "buyer")).status, 403);
  assert.equal((await get("dias=8")).status, 400);
  assert.equal((await get("fecha=2026-02-30")).status, 400);
  const sales = await (await get("dias=7")).json();
  assert.equal(sales.amount, 15000000);
  assert.equal(sales.priorAmount, 40000000);
  assert.equal(sales.daily.length, 7);
  assert.equal(sales.daily.at(-1).amount, 5000000);
  assert.equal(sales.card, 5000000);
  assert.equal(sales.subscriptions.cancelled, 1);
  const plan = await (await get("fecha=2026-12-11")).json();
  assert.equal(plan.renewals, 1);
  assert.deepEqual(
    plan.products.map(({ id, pending, preparing, forecast }) => [
      id,
      pending,
      preparing,
      forecast,
    ]),
    [
      ["imara-asili-9oz", 6, 1, 4],
      ["imara-asili-16oz", 2, 1, 2],
    ],
  );
});
